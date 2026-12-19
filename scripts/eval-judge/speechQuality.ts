/**
 * Model comparison, lot 2 — the candidates' replies against the reference model's, two by two.
 *
 *   npm run eval:speech-quality -- --reference output/eval-judge/bench-….json --runs a.json,b.json       (dry-run)
 *   npm run eval:speech-quality -- … --confirm-cost --max-cost-usd 1
 *
 * Reads runs of `eval:bench --candidate` (same frozen turns), measures variety without a model
 * (`src/services/speechModelComparison.ts`) and has the naturalness judge choose between the two
 * replies to the same question, both orders (`naturalnessPairs.ts`). Raw readings with the texts in
 * output/eval-judge/ (ignored by git); the printed table holds numbers only.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import { pairCost, readPairs } from "./naturalnessJudge";
import { projectDeliveredConversation } from "@/services/responseDelivery";
import { NATURALNESS_PAIRS_VERSION, summarizePairs, type NaturalnessPair } from "@/services/naturalnessPairs";
import { measureModelQuality, pairRuns } from "@/services/speechModelComparison";
import type { BenchFile, BenchRun } from "@/services/conversationBench";

const read = <T>(file: string) => JSON.parse(readFileSync(path.resolve(process.cwd(), file), "utf8")) as T;
const NAMES: Record<string, string> = { max: "Max", emma: "Emma", user: "L'autre personne" };
const percent = (value: { count: number; total: number }) => `${value.count}/${value.total}`;
const note = (value: number | null) => (value === null ? "–" : value.toFixed(2).replace(".", ","));

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const referenceFile = args.get("reference") ?? fail("--reference obligatoire (passage du témoin).");
  const files = (args.get("runs") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  const paid = args.has("confirm-cost");
  const cap = args.has("max-cost-usd") ? Number(args.get("max-cost-usd")!.replace(",", ".")) : null;
  if (paid && !(cap && cap > 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");
  const scenarios = new Map(read<BenchFile>(args.get("file") ?? "scripts/eval-judge/benchScenarios.json").scenarios.map((scenario) => [scenario.id, scenario]));
  const heard = (id: string) => projectDeliveredConversation(scenarios.get(id)!.history);
  const previousReplies = (id: string) => heard(id).filter((message) => message.role === scenarios.get(id)!.character).map((message) => message.content);
  const context = (id: string) => heard(id).slice(-6).map((message) => `${NAMES[message.role] ?? message.role} : ${message.content.trim()}`).join("\n");

  const reference = read<BenchRun>(referenceFile);
  const models = files.map((file) => ({ file, run: read<BenchRun>(file) }));
  const pairsOf = (run: BenchRun): NaturalnessPair[] => pairRuns(run, reference).map((pair) => ({
    id: `${run.label}:${pair.id}`, context: context(pair.scenario),
    first: { question: pair.question, reply: pair.candidate }, second: { question: pair.question, reply: pair.reference },
  }));
  const pairs = models.flatMap(({ run }) => pairsOf(run));
  const estimate = pairs.reduce((sum, pair) => sum + pairCost(pair), 0);
  log(`• ${models.length} candidat(s), ${pairs.length} paires × 2 ordres contre ${reference.label} · coût annoncé ≈ ${estimate.toFixed(2)} $`);
  if (paid && estimate > cap!) fail("Estimation au-dessus du plafond.", 2);

  let readings: Awaited<ReturnType<typeof readPairs>> | null = null;
  if (paid && pairs.length) {
    const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
    const { EVAL_DEFAULT_JUDGE_MODEL } = await import("@/services/evalJudgePipeline");
    readings = await readPairs(pairs, EVAL_DEFAULT_JUDGE_MODEL, cap!, (result) => log(`  ${result.id} · ${result.points ?? "non lu"}${result.errors.length ? ` · ${result.errors.join(" ; ")}` : ""}`));
    await session.close();
  }
  const points = new Map(readings?.results.map((result) => [result.id, result.points]) ?? []);
  const rows = [{ run: reference, pairs: null }, ...models.map(({ run }) => ({ run, pairs: readings ? summarizePairs(pairsOf(run).map((pair) => points.get(pair.id) ?? null)) : null }))]
    .map(({ run, pairs: summary }) => ({ label: run.label, costUsd: run.costUsd, quality: measureModelQuality(run, previousReplies), pairs: summary }));

  process.stdout.write([
    "| Modèle | Répliques (échecs) | Mots | Répond | Personnage | Fidèle | Fait inventé ou contredit | Formule « IA » | Redit l'appel | Se répète d'une question à l'autre | Préféré au témoin |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map(({ label, quality, pairs: summary }) => `| ${label} | ${quality.replies} (${quality.errors}) | ${quality.words?.toFixed(0) ?? "–"} | ${note(quality.grid.answers)} | ${note(quality.grid.inCharacter)} | ${note(quality.grid.faithful)} | ${percent(quality.unfaithful)} | ${percent(quality.aiFormula)} | ${percent(quality.repeatsCall)} | ${percent(quality.repeatsItself)} | ${summary?.rate == null ? "–" : `${Math.round(summary.rate * 100)} % (${summary.interval!.map((value) => Math.round(value * 100)).join(" à ")} ; ${summary.pairs - summary.unread} paires)`} |`),
    "",
  ].join("\n"));

  const out = path.resolve(process.cwd(), "output/eval-judge");
  mkdirSync(out, { recursive: true });
  const raw = path.join(out, `speech-quality-${new Date().toISOString().replace(/[:.]/g, "-")}${paid ? "" : "-simulation"}.json`);
  writeFileSync(raw, `${JSON.stringify({ version: NATURALNESS_PAIRS_VERSION, reference: referenceFile, runs: files, rows, costUsd: readings?.costUsd ?? 0, stopped: readings?.stopped ?? false, pairs, readings: readings?.results ?? [] }, null, 2)}\n`, "utf8");
  log(`✓ ${(readings?.costUsd ?? 0).toFixed(3)} $${readings?.stopped ? " · plafond atteint, lecture incomplète" : ""} · ${path.relative(process.cwd(), raw)}`);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

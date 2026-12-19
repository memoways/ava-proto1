/**
 * Model comparison, lot 1 — naturalness judge on real calls.
 *
 *   npm run eval:naturalness -- --envs all --since 2026-12-01 --calls 8 [--repeats 2]   (dry-run by default)
 *   npm run eval:naturalness -- … --confirm-cost --max-cost-usd 1
 *
 * Reads `sessions` (read-only, sandboxes only), French calls, heard text, scripted lines
 * left out, and gives whole conversations to the judge of `src/services/evalJudgeNaturalness.ts`.
 * Calls with both characters come first, then the most recent ones. With two passes or more,
 * it also draws ten replies the judge sorted the same way every time: the blind sheet that
 * checks the judge against Ulrich (docs/eval/controle_juge_naturel_<date>.md, answers apart in .json).
 * Raw output goes to output/eval-judge/ (ignored by git). Run it outside Ulrich's calls: shared quota.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import { scriptedLineTexts } from "./scriptedLines";
import { extractCallLines, normalizeTicText, type CallLine } from "@/services/replyTics";
import {
  buildNaturalnessJudgePrompt, buildNaturalnessTranscript, NATURALNESS_CRITERIA, NATURALNESS_JUDGE_VERSION, NATURALNESS_LABELS,
  parseNaturalnessJudgeResponse, summarizeNaturalness, type NaturalnessTranscript, type NaturalnessVerdict,
} from "@/services/evalJudgeNaturalness";
import type { ConversationMessage, RuntimeCharacter } from "@/types";

const CHARS_PER_TOKEN = 3.6;
/** Claude Sonnet 5.5 on OpenRouter (19 December 2026), USD per token. */
const PRICE = { input: 2 / 1e6, output: 10 / 1e6 };
/** Notes, reasons and the thinking the model cannot turn off. */
const OUTPUT_TOKENS_ESTIMATE = 1500;
const MAX_TOKENS = 4000;
const CONTROL_REPLIES = 10;
const NAMES: Record<RuntimeCharacter, string> = { max: "Max", emma: "Emma" };

interface Call { env: string; session: string; startedAt: string; transcript: NaturalnessTranscript }
interface Judged { call: Call; pass: number; verdict: NaturalnessVerdict | null; costUsd: number; error?: string }

/** Same order for the same seed: a sheet can be drawn again. */
function shuffled<T>(items: T[], keyOf: (item: T) => string): T[] {
  const hash = (text: string) => [...text].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 7);
  return [...items].sort((a, b) => hash(keyOf(a)) - hash(keyOf(b)));
}

interface ControlReply { session: string; reply: number; line: CallLine; good: boolean; reason: string }

/** Five good and five bad replies, sorted the same way on every pass, from as many calls as possible. */
function drawControl(judged: Judged[], repeats: number): ControlReply[] {
  const votes = new Map<string, ControlReply & { seen: number; agree: boolean }>();
  for (const { call, verdict } of judged) {
    for (const item of verdict?.replies ?? []) {
      const line = call.transcript.replies[item.reply - 1];
      if (line.text.trim().split(/\s+/).length < 8) continue;
      const key = `${call.session}/${item.reply}`;
      const known = votes.get(key);
      if (known) { known.seen += 1; known.agree &&= known.good === item.good; } else votes.set(key, { session: call.session, reply: item.reply, line, good: item.good, reason: item.reason, seen: 1, agree: true });
    }
  }
  const stable = [...votes.values()].filter((item) => item.agree && item.seen === repeats);
  return shuffled([true, false].flatMap((good) => {
    const pool = shuffled(stable.filter((item) => item.good === good), (item) => `${item.session}/${item.reply}`);
    const picked: typeof pool = [];
    for (let perCall = 1; picked.length < CONTROL_REPLIES / 2 && perCall <= 4; perCall += 1) {
      for (const item of pool) {
        if (picked.length >= CONTROL_REPLIES / 2) break;
        if (!picked.includes(item) && picked.filter((other) => other.session === item.session).length < perCall) picked.push(item);
      }
    }
    return picked;
  }), (item) => `sheet/${item.session}/${item.reply}`);
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const { ENVIRONMENTS } = await import("@/services/environmentContext");
  const envsArg = args.get("envs") ?? "all";
  const envs: string[] = envsArg === "all" ? ENVIRONMENTS.filter((env) => env.type === "sandbox").map((env) => env.id) : envsArg.split(",").map((env) => env.trim());
  if (envs.includes("prod")) fail("Production refusée.");
  const since = args.get("since") ?? "2026-12-01";
  const wanted = Number(args.get("calls") ?? 8);
  const repeats = Number(args.get("repeats") ?? 2);
  const minReplies = Number(args.get("min-replies") ?? 8);
  const cap = args.has("max-cost-usd") ? Number(args.get("max-cost-usd")!.replace(",", ".")) : null;
  const paid = args.has("confirm-cost") && !args.has("dry-run");
  if (![wanted, repeats, minReplies].every((value) => Number.isInteger(value) && value > 0)) fail("Options numériques invalides.");
  if (paid && !(cap !== null && cap > 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");

  const scripted = await scriptedLineTexts();
  const calls: Call[] = [];
  for (const env of envs) {
    const session = await openEvalSession(env);
    const { data, error } = await session.supabase.from("sessions").select("id, started_at, conversation_log, locale")
      .eq("environment_id", env).gte("started_at", since).order("started_at");
    if (error) fail(`${env} : lecture des sessions refusée (${error.message})`);
    for (const row of data ?? []) {
      if ((row.locale ?? "fr") !== "fr") continue;
      const lines = extractCallLines((Array.isArray(row.conversation_log) ? row.conversation_log : []) as unknown as ConversationMessage[])
        .filter((line) => line.kind === "opening" || (line.text.trim() && !scripted.has(normalizeTicText(line.text))));
      const transcript = buildNaturalnessTranscript(lines);
      if (transcript.replies.length >= minReplies) calls.push({ env, session: row.id, startedAt: row.started_at, transcript });
    }
    await session.close();
  }
  calls.sort((a, b) => b.transcript.characters.length - a.transcript.characters.length || b.startedAt.localeCompare(a.startedAt));
  const chosen = calls.slice(0, wanted);
  if (!chosen.length) fail("Aucun appel assez long.");
  const { EVAL_DEFAULT_JUDGE_MODEL, EVAL_FEATURE_KEY } = await import("@/services/evalJudgePipeline");
  const model = args.get("judge") ?? EVAL_DEFAULT_JUDGE_MODEL;
  const prompts = new Map(chosen.map((call) => [call.session, buildNaturalnessJudgePrompt(call.transcript)]));
  const costOf = (session: string) => (prompts.get(session)!.length / CHARS_PER_TOKEN) * PRICE.input + OUTPUT_TOKENS_ESTIMATE * PRICE.output;
  const estimate = repeats * chosen.reduce((sum, call) => sum + costOf(call.session), 0);
  for (const call of chosen) log(`  ${call.session.slice(0, 8)} ${call.env} ${call.startedAt.slice(0, 10)} · ${call.transcript.replies.length} répliques · ${call.transcript.characters.map((who) => NAMES[who]).join(" + ")}`);
  log(`• ${chosen.length} appels sur ${calls.length} × ${repeats} passages · juge ${model} · coût annoncé ≈ ${estimate.toFixed(2)} $${cap ? ` · plafond ${cap} $` : ""}`);
  if (!paid) { log("✓ Dry-run (défaut) : aucun appel parti. Appels réels : --confirm-cost --max-cost-usd X"); return; }
  if (estimate > cap!) fail("Estimation au-dessus du plafond.", 2);

  const { callLLMWithUsage } = await import("@/services/openRouterLLM");
  const { withRateLimitRetry } = await import("@/services/evalJudgeRunner");
  const session = await openEvalSession(envs[0]);
  const judged: Judged[] = [];
  let spent = 0;
  // One call at a time: the quota is shared with the real calls.
  for (let pass = 1; pass <= repeats; pass += 1) {
    for (const call of chosen) {
      if (spent + costOf(call.session) > cap!) { log(`✖ Plafond atteint (${spent.toFixed(3)} $) : arrêt.`); pass = repeats; break; }
      try {
        const result = await withRateLimitRetry(() => callLLMWithUsage([{ role: "user", content: prompts.get(call.session)! }], {
          model, max_tokens: MAX_TOKENS, reasoning: false, reasoningEffort: "low", feature_key: EVAL_FEATURE_KEY, timeoutMs: 60_000,
        }), new AbortController().signal, {});
        const reported = (result.usage as { cost?: unknown } | null)?.cost;
        const costUsd = typeof reported === "number" ? reported : costOf(call.session);
        spent += costUsd;
        const verdict = parseNaturalnessJudgeResponse(result.content, call.transcript);
        judged.push({ call, pass, verdict, costUsd, ...(verdict ? {} : { error: `illisible (${result.finishReason ?? "?"})` }) });
        log(`  p${pass} ${call.session.slice(0, 8)} · ${verdict ? JSON.stringify(verdict.scores) : "illisible"} · ${costUsd.toFixed(4)} $`);
      } catch (error) {
        judged.push({ call, pass, verdict: null, costUsd: 0, error: error instanceof Error ? error.message.slice(0, 300) : String(error) });
        log(`  ✖ p${pass} ${call.session.slice(0, 8)} · ${judged.at(-1)!.error}`);
      }
    }
  }
  await session.close();

  const now = new Date().toISOString();
  const day = now.slice(0, 10);
  const compact = day.replace(/-/g, "");
  const write = (file: string, content: string) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, content, "utf8"); log(`✓ ${path.relative(process.cwd(), file)}`); };
  write(path.resolve(args.get("out") ?? "output/eval-judge", `naturalness-${now.replace(/[:.]/g, "-")}.json`),
    `${JSON.stringify({ version: NATURALNESS_JUDGE_VERSION, model, since, repeats, costUsd: spent, judged }, null, 2)}\n`);

  const readable = judged.filter((item): item is Judged & { verdict: NaturalnessVerdict } => Boolean(item.verdict));
  const summary = summarizeNaturalness(readable.map((item) => item.verdict));
  const score = (value: number | null) => (value === null ? "–" : value.toFixed(1).replace(".", ","));
  // Gap between two passes on the same call: a later difference below it is noise.
  const gaps = chosen.flatMap((call) => (["max", "emma"] as const).flatMap((who) => NATURALNESS_CRITERIA.map((key) => {
    const values = readable.filter((item) => item.call === call).map((item) => item.verdict.scores[who]?.[key]).filter((value): value is number => typeof value === "number");
    return values.length > 1 ? Math.max(...values) - Math.min(...values) : null;
  }))).filter((value): value is number => value !== null);
  const report = [
    "# Juge du naturel — appels réels", "",
    `- Date : ${day} · juge \`${model}\` · consigne \`${NATURALNESS_JUDGE_VERSION}\` (src/services/evalJudgeNaturalness.ts).`,
    `- ${chosen.length} appels en français depuis le ${since} (${envs.map((env) => `\`${env}\``).join(", ")}), ${repeats} passages, conversation entière ; appels avec les deux personnages d'abord, puis les plus récents. Production non lue.`,
    `- Lectures utilisables : ${readable.length} sur ${judged.length}. Coût mesuré : ${spent.toFixed(2)} $.`,
    "- **Juge pas encore contrôlé** : ses notes ne valent rien avant comparaison avec les dix verdicts d'Ulrich.", "",
    "| Note sur 5 | Max | Emma |", "|---|---|---|",
    ...NATURALNESS_CRITERIA.map((key) => `| ${NATURALNESS_LABELS[key]} | ${summary.map((row) => score(row.means[key])).join(" | ")} |`),
    `| **Moyenne** | ${summary.map((row) => score(row.score)).join(" | ")} |`,
    `| Lectures | ${summary.map((row) => row.conversations).join(" | ")} |`, "",
    gaps.length ? `Écart moyen entre deux passages sur le même appel : ${score(gaps.reduce((a, b) => a + b, 0) / gaps.length)} point (au plus ${score(Math.max(...gaps))}).` : "Un seul passage : stabilité non mesurée.", "",
    "## Par appel", "", "| Appel | Répliques | Passage | Max | Emma |", "|---|---|---|---|---|",
    ...judged.map(({ call, pass, verdict, error }) => {
      const notes = (who: RuntimeCharacter) => (verdict?.scores[who] ? NATURALNESS_CRITERIA.map((key) => score(verdict.scores[who]![key])).join(" / ") : "–");
      return `| \`${call.session.slice(0, 8)}\` (${call.env}, ${call.startedAt.slice(0, 10)}) | ${call.transcript.replies.length} | ${pass} | ${error ? "erreur" : notes("max")} | ${error ? "erreur" : notes("emma")} |`;
    }), "", `Ordre des notes : ${NATURALNESS_CRITERIA.map((key) => NATURALNESS_LABELS[key].toLocaleLowerCase("fr")).join(" / ")}.`, "",
  ].join("\n");
  write(path.resolve(args.get("report") ?? `docs/eval/naturel_${compact}_appels.md`), report);

  const control = repeats > 1 ? drawControl(judged, repeats) : [];
  if (control.length < CONTROL_REPLIES) { log(`ℹ Contrôle : ${control.length} répliques jugées pareil à chaque passage, feuille non écrite.`); return; }
  const sheet = path.resolve(`docs/eval/controle_juge_naturel_${compact}`);
  write(`${sheet}.json`, `${JSON.stringify({ version: NATURALNESS_JUDGE_VERSION, model, replies: control.map((item, index) => ({ id: index + 1, session: item.session, reply: item.reply, character: item.line.character, judge: item.good ? "bon" : "mauvais", reason: item.reason, ulrich: null })) }, null, 2)}\n`);
  write(`${sheet}.md`, `${[
    "# Contrôle du juge du naturel — dix répliques à noter", "",
    "Pour Ulrich : **bon** ou **mauvais**, sur la seule façon de parler, pas sur les faits. Le verdict du juge est à part, à ne pas ouvrir avant.", "",
    ...control.flatMap((item, index) => [`**${index + 1}. ${NAMES[item.line.character]}** (\`${item.session.slice(0, 8)}\`)`, "", `- Joueur : « ${item.line.question.replace(/\s+/g, " ").trim() || "…"} »`, `- ${NAMES[item.line.character]} : « ${item.line.text.replace(/\s+/g, " ").trim()} »`, ""]),
  ].join("\n")}`);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

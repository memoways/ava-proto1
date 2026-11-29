/**
 * Questionnaire v2 lot 2 — bench of the inferred score (choose the model).
 *
 *   npm run eval:questionnaire-score -- --dry-run
 *   npm run eval:questionnaire-score -- [--candidates a,b] [--repeats 1] [--max-cost-usd 0.2] [--pace-ms 1100]
 *
 * Corpus read at run time (never committed): real `conversational-v1`
 * answers scored by the participants themselves (`sessions`, read-only).
 * Each answer goes through proxy-llm with the default score prompt and the
 * JSON schema of the app. Raw records and a Markdown summary go to
 * output/eval-judge/ (ignored by git). Sandbox only; cost announced before
 * any paid call and capped.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const bench = await import("@/services/questionnaireScoreBench");
  const requested = args.get("candidates")?.split(",").map((s) => s.trim()).filter(Boolean);
  const candidates = requested ? bench.SCORE_BENCH_CANDIDATES.filter((c) => requested.includes(c.id)) : [...bench.SCORE_BENCH_CANDIDATES];
  if (requested && candidates.length !== requested.length) fail(`Candidats inconnus. Connus : ${bench.SCORE_BENCH_CANDIDATES.map((c) => c.id).join(", ")}`);
  const repeats = Math.max(1, Number(args.get("repeats") ?? 1));
  const capUsd = Number((args.get("max-cost-usd") ?? "0.2").replace(",", "."));
  // proxy-llm allows 60 calls per minute and per player.
  const paceMs = Math.max(0, Number(args.get("pace-ms") ?? 1100));

  const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
  const { data, error } = await session.supabase
    .from("sessions")
    .select("id, questionnaire_responses")
    .eq("questionnaire_responses->>version", "conversational-v1");
  if (error) fail(`Lecture du corpus refusée : ${error.message}`);
  const items = bench.corpusFromV1(data ?? []);
  if (!items.length) fail("Aucune réponse v1 notée par un participant.");

  const [{ DEFAULT_QUESTIONNAIRE_SCORE_PROMPT }, scoring, { callLLMWithUsage }] = await Promise.all([
    import("@/services/settingsService"),
    import("@/services/conversationalScoreInference"),
    import("@/services/openRouterLLM"),
  ]);
  const estimate = bench.estimateCostUsd(items, candidates, DEFAULT_QUESTIONNAIRE_SCORE_PROMPT.length, repeats);
  log(`Corpus : ${items.length} réponses · ${candidates.length} modèles × ${repeats} · estimation ≈ ${estimate.toFixed(3)} $ (plafond ${capUsd} $)`);
  if (args.has("dry-run")) { await session.close(); return; }
  if (estimate > capUsd) fail(`Estimation au-dessus du plafond (${capUsd} $).`);

  const records: import("@/services/questionnaireScoreBench").BenchRecord[] = [];
  let spent = 0;
  for (const candidate of candidates) {
    for (let r = 0; r < repeats; r += 1) {
      for (const item of items) {
        if (spent > capUsd) fail(`Plafond atteint (${spent.toFixed(4)} $).`);
        if (records.length) await new Promise((resolve) => setTimeout(resolve, paceMs));
        const started = performance.now();
        try {
          const result = await callLLMWithUsage(
            scoring.buildScoreMessages(DEFAULT_QUESTIONNAIRE_SCORE_PROMPT, item),
            {
              model: candidate.model, timeoutMs: 15000, temperature: 0, max_tokens: 60, reasoning: false,
              disableReasoning: true, response_format: scoring.SCORE_RESPONSE_FORMAT as unknown as Record<string, unknown>,
              feature_key: "questionnaire_score_bench",
            },
          );
          const cost = typeof (result.usage as { cost?: unknown } | null)?.cost === "number" ? (result.usage as { cost: number }).cost : null;
          spent += cost ?? 0;
          records.push({ candidate: candidate.id, itemId: item.id, truth: item.truth, result: scoring.parseScoreResponse(result.content),
            latencyMs: result.latencyMs, costUsd: cost });
        } catch (err) {
          records.push({ candidate: candidate.id, itemId: item.id, truth: item.truth, result: null,
            latencyMs: Math.round(performance.now() - started), costUsd: null, error: err instanceof Error ? err.message.slice(0, 200) : String(err) });
        }
      }
      log(`✓ ${candidate.id} (${r + 1}/${repeats}) · dépensé ${spent.toFixed(4)} $`);
    }
  }

  const outDir = path.resolve(process.cwd(), args.get("out") ?? "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  writeFileSync(path.join(outDir, `questionnaire-score-${stamp}.json`), JSON.stringify(records, null, 2));
  const markdown = bench.summaryMarkdown(bench.summarize(records), items.length);
  writeFileSync(path.join(outDir, `questionnaire-score-${stamp}.md`), `${markdown}\n`);
  process.stdout.write(`${markdown}\n\nDépense mesurée : ${spent.toFixed(4)} $\n`);
  await session.close();
}

main().catch((error) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

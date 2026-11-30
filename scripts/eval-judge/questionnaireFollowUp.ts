/**
 * Questionnaire v2 lot 4 — follow-up bench (after Ulrich's voice recette).
 *
 *   npm run eval:questionnaire-followup -- --dry-run
 *   npm run eval:questionnaire-followup -- [--repeats 1] [--max-cost-usd 0.05] [--pace-ms 1100]
 *
 * Replays the default follow-up prompt through proxy-llm with the app's
 * model and options on the real answers of two complete sessions (read-only,
 * never committed) and on invented answers. Output to output/eval-judge/
 * (ignored by git). Sandbox only; cost announced before any paid call and capped.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const bench = await import("@/services/questionnaireFollowUpBench");
  const repeats = Math.max(1, Number(args.get("repeats") ?? 1));
  const capUsd = Number((args.get("max-cost-usd") ?? "0.05").replace(",", "."));
  const paceMs = Math.max(0, Number(args.get("pace-ms") ?? 1100));

  const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
  const { data, error } = await session.supabase
    .from("sessions")
    .select("id, questionnaire_responses")
    .in("id", [...bench.FOLLOW_UP_BENCH_SESSIONS]);
  if (error) fail(`Lecture des sessions refusée : ${error.message}`);
  const fromSessions = bench.corpusFromSessions(data ?? []);
  log(`Sessions lues : ${(data ?? []).length}/${bench.FOLLOW_UP_BENCH_SESSIONS.length} · réponses réelles ${fromSessions.length}`);
  const items = [...fromSessions, ...bench.SYNTHETIC_ITEMS, ...bench.COMPLEMENTARY_ITEMS];

  const [settings, followUp, { callLLMWithUsage }, questionnaire] = await Promise.all([
    import("@/services/settingsService"),
    import("@/services/conversationalFollowUp"),
    import("@/services/openRouterLLM"),
    import("@/services/conversationalQuestionnaire"),
  ]);
  const model = args.get("model") ?? (settings.getQuestionnaireFollowUpSettings().model || settings.getLLMSettings().LLM_MODEL);
  const prompt = settings.DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT;
  // Measured on 29 November: ≈ 600 input and 15 output tokens, ≈ 0,00013 $ per call; doubled for safety.
  const estimate = items.length * repeats * 0.0003;
  log(`Modèle ${model} · ${items.length} réponses × ${repeats} · estimation ≤ ${estimate.toFixed(3)} $ (plafond ${capUsd} $)`);
  if (args.has("dry-run")) { await session.close(); return; }
  if (estimate > capUsd) fail(`Estimation au-dessus du plafond (${capUsd} $).`);

  const context = questionnaire.buildSessionContext({
    sessionId: null, film: "vu", teaserSeen: true, teaserSkipped: false, startingCharacter: "max",
    conversation: [{ role: "max", content: "…" }] as never, watchedVideos: [], durationSeconds: 240, turnLatenciesMs: [],
    micErrors: 0, handsFree: false, endReason: "user_end_experience", deviceClass: "smartphone", callMode: "tts",
    avatarFallback: false, roleProfile: null, posture: null,
  });
  const records: import("@/services/questionnaireFollowUpBench").FollowUpBenchRecord[] = [];
  let spent = 0;
  for (let r = 0; r < repeats; r += 1) {
    for (const item of items) {
      if (spent > capUsd) fail(`Plafond atteint (${spent.toFixed(4)} $).`);
      if (records.length) await new Promise((resolve) => setTimeout(resolve, paceMs));
      const started = performance.now();
      try {
        // Same options as conversationalFollowUpClient.ts.
        const result = await callLLMWithUsage(
          followUp.buildFollowUpMessages(prompt, {
            dimension: item.dimension, question: item.question, answer: item.answer, context,
            // The lists of the short cases only: real and long answers are replayed without any.
            complementary: followUp.complementaryCandidates(item.answer, item.complementary ?? [], 8),
          }),
          { model, timeoutMs: 15000, temperature: 0.2, max_tokens: 120, reasoning: false, feature_key: "questionnaire_follow_up_bench" },
        );
        const cost = typeof (result.usage as { cost?: unknown } | null)?.cost === "number" ? (result.usage as { cost: number }).cost : null;
        spent += cost ?? 0;
        records.push({ itemId: item.id, origin: item.origin, expectFollowUp: item.expectFollowUp,
          complementary: item.complementary,
          followUp: followUp.parseFollowUpResponse(result.content, item.complementary), latencyMs: result.latencyMs, costUsd: cost });
      } catch (err) {
        records.push({ itemId: item.id, origin: item.origin, expectFollowUp: item.expectFollowUp, followUp: null,
          latencyMs: Math.round(performance.now() - started), costUsd: null, error: err instanceof Error ? err.message.slice(0, 200) : String(err) });
      }
    }
  }

  const outDir = path.resolve(process.cwd(), args.get("out") ?? "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  writeFileSync(path.join(outDir, `questionnaire-followup-${stamp}.json`), JSON.stringify(records, null, 2));
  const markdown = bench.followUpSummaryMarkdown(bench.summarizeFollowUps(records), records, model);
  writeFileSync(path.join(outDir, `questionnaire-followup-${stamp}.md`), `${markdown}\n`);
  process.stdout.write(`${markdown}\n\nDépense mesurée : ${spent.toFixed(4)} $\n`);
  await session.close();
}

main().catch((error) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

/**
 * Multilingual lot M4 — `npm run eval:language`.
 *
 *   npm run eval:language                                        (simulation, free: corpus and estimate)
 *   npm run eval:language -- --confirm-cost --max-cost-usd 0.40  (paid run)
 *
 * One call per character in the corpus language, through the live chain
 * (`processPRD4Turn`, code of this checkout, live souvenir search), then each
 * reply scored by the `native_language` criterion. No session is recorded and
 * the Game Master is not called. Production refused.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { codeSha, fail, log, openEvalSession, readArgs } from "./session";
import { buildNativeLanguageJudgePrompt, formatNativeLanguageReport, parseNativeLanguageVerdict, type LanguageExchange } from "@/services/nativeLanguageJudge";
import { isLocale } from "@/services/locale/locales";
import type { ConversationMessage } from "@/types";

const COST_PER_REPLY_USD = 0.0042 * 1.15;
const COST_PER_JUDGE_USD = 0.01;
const LANGUAGE_NAMES: Record<string, string> = { en: "English", de: "German", es: "Spanish" };
const CHARACTERS = [{ key: "max", name: "Max" }, { key: "emma", name: "Emma" }] as const;

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const file = path.resolve(process.cwd(), args.get("file") ?? "scripts/eval-judge/languageCorpus.en.json");
  const corpus = JSON.parse(readFileSync(file, "utf8")) as { language: string; characters: Record<"max" | "emma", string[]> };
  const locale = corpus.language;
  if (!isLocale(locale) || !LANGUAGE_NAMES[locale]) fail(`Langue du corpus non prise en charge : ${locale}`);
  const env = args.get("env") ?? "sandbox-ulrich";
  const turns = corpus.characters.max.length + corpus.characters.emma.length;
  const estimate = Number((turns * (COST_PER_REPLY_USD + COST_PER_JUDGE_USD)).toFixed(2));
  const confirm = args.has("confirm-cost");
  const cap = Number(args.get("max-cost-usd")?.replace(",", ".") ?? NaN);
  log(`• ${turns} échange(s) en ${LANGUAGE_NAMES[locale]} · coût annoncé ≈ ${estimate.toFixed(2)} $`);
  if (!confirm) { log("• Simulation : aucun appel. Relancer avec --confirm-cost --max-cost-usd."); return; }
  if (!Number.isFinite(cap) || cap <= 0) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");
  if (estimate > cap) fail(`Estimation ${estimate.toFixed(2)} $ au-dessus du plafond ${cap.toFixed(2)} $.`, 2);

  const evalSession = await openEvalSession(env);
  const [pipeline, { setSessionLocale }, { processPRD4Turn }, { callLLMWithUsage }, { getLLMSettings }, { EVAL_COST_FEATURE_KEYS, sumUsageCost },
    { createEmptyConversationMemory }, { getSheetCompressionSettings, sheetCompressionFor }] = await Promise.all([
    import("@/services/evalJudgePipeline"),
    import("@/services/locale/runtime"),
    import("@/services/prd4Orchestrator"),
    import("@/services/openRouterLLM"),
    import("@/services/settingsService"),
    import("@/services/evalJudgeHeadless"),
    import("@/services/conversationMemoryV1"),
    import("@/services/characterSheetCompression"),
  ]);
  setSessionLocale(locale);
  const judgeModel = args.get("judge-model") ?? pipeline.EVAL_DEFAULT_JUDGE_MODEL;
  const startedAt = new Date().toISOString();
  const exchanges: LanguageExchange[] = [];
  let spent = 0;

  for (const { key, name } of CHARACTERS) {
    const { characterContext } = await pipeline.resolveEvalCharacterContext(name);
    const history: ConversationMessage[] = [];
    for (const [index, question] of corpus.characters[key].entries()) {
      if (spent + COST_PER_REPLY_USD + COST_PER_JUDGE_USD > cap) { log("✖ Plafond atteint : arrêt."); break; }
      spent += COST_PER_REPLY_USD + COST_PER_JUDGE_USD;
      let reply = "";
      let error: string | null = null;
      try {
        const result = await processPRD4Turn({
          sessionId: null, conversationHistory: [...history], userMessage: question, userRole: null,
          hasSeenFilm: null, userPostureRaw: null, timeElapsedSeconds: 30 * (index + 1), characterContext: characterContext as never,
          turnIndex: index + 1, sheetCompression: sheetCompressionFor(getSheetCompressionSettings(), key),
          evaluationOverrides: { featureKey: pipeline.EVAL_FEATURE_KEY, conversationMemory: createEmptyConversationMemory(), sessionSummary: null, skipPostTurn: true },
        });
        result.labelPromise.catch(() => {});
        await result.postTurnPromise.catch(() => null);
        reply = result.maxResponse;
        error = result.characterError ?? null;
      } catch (caught) {
        error = caught instanceof Error ? caught.message : String(caught);
      }
      history.push({ role: "user", content: question, timestamp: Date.now(), spokenWith: key },
        { role: key, content: reply, timestamp: Date.now(), spokenWith: key });
      let verdict = null;
      if (reply && !error) {
        const judged = await callLLMWithUsage(
          [{ role: "system", content: buildNativeLanguageJudgePrompt({ language: LANGUAGE_NAMES[locale], character: name, question, reply }) }],
          { model: judgeModel, temperature: 0, max_tokens: 800, feature_key: pipeline.EVAL_FEATURE_KEY, timeoutMs: 60_000 },
        ).catch((caught: unknown) => { log(`  ⚠ juge : ${caught instanceof Error ? caught.message : String(caught)}`); return null; });
        verdict = judged ? parseNativeLanguageVerdict(judged.content) : null;
      }
      exchanges.push({ character: name, question, reply, error, verdict });
      log(`  ${name} ${index + 1} · ${verdict ? `note ${verdict.score}` : "sans note"}${error ? ` · ✖ ${error}` : ""}`);
    }
  }

  const readActual = async () => {
    const { data, error } = await evalSession.supabase.from("llm_usage").select("cost_usd,status")
      .gte("created_at", startedAt).in("feature_key", [...EVAL_COST_FEATURE_KEYS]).is("session_id", null);
    return error ? null : sumUsageCost(data ?? []);
  };
  // Costs are reconciled after the call: wait a little, then report the figure only if complete.
  let actual = await readActual();
  for (let waited = 0; actual && actual.pendingCalls > 0 && waited < 60_000; waited += 10_000) {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    actual = await readActual();
  }
  await evalSession.close();
  const date = startedAt.slice(0, 10);
  const report = formatNativeLanguageReport({
    date, language: LANGUAGE_NAMES[locale], locale, corpus: path.relative(process.cwd(), file), environment: env, codeSha: codeSha(), model: getLLMSettings().LLM_MODEL, judgeModel,
    estimateUsd: estimate, costUsd: actual && actual.pendingCalls === 0 ? actual.usd : null, exchanges,
  });
  const target = path.resolve(process.cwd(), args.get("report") ?? `docs/eval/langue_${locale}_${date.replace(/-/g, "")}.md`);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, report, "utf8");
  process.stdout.write(report);
  log(`✓ Rapport : ${path.relative(process.cwd(), target)}`);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

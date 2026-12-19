/**
 * S1 lot 2 — conversation bench (`npm run eval:bench`).
 *
 *   npm run eval:bench                                                    (simulation, free: origins measured)
 *   npm run eval:bench -- --repeats 3 --confirm-cost --max-cost-usd 2     (paid run with the judge)
 *   npm run eval:bench -- … --baseline output/eval-judge/bench-….json     (before / after between two runs)
 *   npm run eval:bench -- --extract-spec FILE --env sandbox-ulrich        (freeze scenarios from sandbox calls)
 *
 * Every scenario of scripts/eval-judge/benchScenarios.json is one real turn,
 * frozen: the bench replays it through the live chain (`replayCharacterTurn`,
 * code of this checkout), measures each reply without a model
 * (`src/services/conversationBench.ts`), and has it scored by the written grid
 * (judge `llm_as_judge`). The original reply is measured and judged once: it is
 * the « before » of a first run. Two runs compare with `--baseline`.
 *
 * Read-only on the database, except the cost rows of `llm_usage`. Production
 * refused. Simulation unless `--confirm-cost` with a `--max-cost-usd` cap. Raw
 * output in output/eval-judge/ (ignored by git); Markdown report in
 * docs/eval/banc_conversation_<date>_<label>.md. Plan: docs/plan_banc_conversation.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { codeSha, fail, log, openEvalSession, readArgs, uuidRange } from "./session";
import { captureCharacterInputs, replayCharacterTurn, writeCapturedInputs, type CapturedInputs } from "./replayCharacterTurn";
import {
  BENCH_KINDS,
  CONVERSATION_BENCH_VERSION,
  buildBenchJudgePrompt,
  formatBenchReport,
  measureBenchReply,
  parseBenchJudge,
  scenarioFromReplayTurn,
  validateBenchFile,
  type BenchExpectation,
  type BenchFile,
  type BenchKind,
  type BenchReply,
  type BenchRun,
  type BenchScenario,
  type BenchScenarioResult,
  type BenchSouvenir,
} from "@/services/conversationBench";
import { buildReplayTurns, type RecordedCall, type RecordedSummary } from "@/services/callReplay";
import type { RAGMatch } from "@/services/ragService";

const USAGE = `npm run eval:bench -- [options]
  --file FICHIER            scénarios (défaut scripts/eval-judge/benchScenarios.json)
  --env SANDBOX             environnement où rejouer (défaut sandbox-ulrich ; prod refusé)
  --only id,id              quelques scénarios
  --repeats N               passages par scénario (défaut 3, 1 à 5)
  --no-judge                sans juge (mesures seules)
  --judge-model MODÈLE      modèle du juge (défaut celui du juge LLM d'Ava)
  --baseline FICHIER.json   passage précédent à comparer (avant / après)
  --candidate ID            joue le personnage avec un autre modèle (liste : eval:llm-latency -- --list), en mémoire,
                            réglages de tirage par défaut du proxy ; la réplique d'origine n'est pas rejugée
  --label TEXTE             nom du passage (défaut SHA du code)
  --inputs-only             relève seulement les entrées du prompt de chaque scénario, sans appeler le modèle
                            (gratuit ; preuve d'identité avant / après, chantier S4)
  --confirm-cost            appels réels (avec --max-cost-usd) ; sinon simulation gratuite
  --max-cost-usd X          plafond obligatoire des appels réels
  --rejudge-missing F.json  rejuge seulement les répliques sans note d'un passage (répliques inchangées), réécrit
                            son JSON et son rapport ; avec --confirm-cost
  --report FICHIER|none     rapport Markdown (défaut docs/eval/banc_conversation_<date>_<label>.md)

  --extract-spec FICHIER    fige les tours listés (JSON : [{id, kind, env, session, turn, expect}]) de --env
                            dans le fichier de scénarios ; lecture seule, gratuit`;

/** Cost of one character reply with the full sheet (bench of 28 November, proxy-llm) + 15 %. */
const COST_PER_REPLY_USD = 0.0042 * 1.15;
/** One judge call: souvenirs, end of the call and the reply, ~4 000 tokens in, 200 out (estimate, read back from llm_usage). */
const COST_PER_JUDGE_USD = 0.015;
/** The judge reasons before answering (~360 tokens on 7 December): 400 cut the JSON on a third of the calls. */
const JUDGE_MAX_TOKENS = 1_200;
/** Character prompt with the full sheet on 19 December, for a candidate's announced cost. */
const CANDIDATE_TOKENS = { input: 18_000, output: 400 };
const DEFAULT_FILE = "scripts/eval-judge/benchScenarios.json";
const SOUVENIR_CODE = /\b[JS]-\d+\.\d+\b/;

interface ExtractSpec {
  id: string;
  kind: BenchKind;
  env: string;
  session: string;
  turn: number;
  expect: BenchExpectation;
}

function readBenchFile(file: string): BenchFile {
  if (!existsSync(file)) return { description: "", version: CONVERSATION_BENCH_VERSION, configs: {}, scenarios: [] };
  return JSON.parse(readFileSync(file, "utf8")) as BenchFile;
}

async function extract(args: Map<string, string>, file: string): Promise<void> {
  const specFile = args.get("extract-spec")!;
  const env = args.get("env") ?? "sandbox-ulrich";
  const specs = (JSON.parse(readFileSync(specFile, "utf8")) as ExtractSpec[]).filter((spec) => spec.env === env);
  if (!specs.length) fail(`Aucun tour de ${env} dans ${specFile}.`);
  for (const spec of specs) if (!BENCH_KINDS.includes(spec.kind)) fail(`${spec.id} : catégorie inconnue ${spec.kind}`);
  const bench = readBenchFile(file);
  const evalSession = await openEvalSession(env);
  const { supabase } = evalSession;
  const [{ getGameplaySettings }, { normalizeDirectorConfig }] = await Promise.all([
    import("@/services/settingsService"),
    import("@/services/experienceOrchestration"),
  ]);
  const summaryEvery = getGameplaySettings().RAG_SUMMARY_EVERY_N_TURNS ?? 4;
  for (const spec of specs) {
    const range = uuidRange(spec.session);
    if (!range) fail(`${spec.id} : session illisible ${spec.session}`);
    const { data: rows, error } = await supabase.from("sessions")
      .select("id, environment_id, started_at, conversation_log, gm_post_turn_log, has_seen_film, user_posture_raw, orchestration_version_id, character_prompt_versions, character_speech_runtime, output_mode")
      .gte("id", range[0]).lte("id", range[1]).limit(2);
    if (error) fail(`${spec.id} : lecture refusée (${error.message})`);
    if (rows?.length !== 1) fail(`${spec.id} : ${rows?.length ?? 0} session(s) pour ${spec.session}`);
    const call = rows[0] as unknown as RecordedCall;
    const { data: summaries } = await supabase.from("session_summaries").select("character_key, summary, last_turn, updated_at").eq("session_id", call.id);
    const turn = buildReplayTurns(call, { summaries: (summaries ?? []) as RecordedSummary[], summaryEvery }).find((item) => item.turn === spec.turn);
    if (!turn) fail(`${spec.id} : tour ${spec.turn} non rejouable dans ${call.id}`);

    let souvenirs: BenchSouvenir[] | null = null;
    if (turn.souvenirIds) {
      const { data: chunks, error: chunkError } = turn.souvenirIds.length
        ? await supabase.from("embeddings").select("id, content, source_table, source_id, character_id").in("id", turn.souvenirIds)
        : { data: [], error: null };
      if (chunkError) fail(`${spec.id} : souvenirs illisibles (${chunkError.message})`);
      const byId = new Map((chunks ?? []).map((chunk) => [chunk.id, chunk]));
      const missing = turn.souvenirIds.filter((id) => !byId.has(id));
      if (missing.length) log(`  ⚠ ${spec.id} : ${missing.length} souvenir(s) introuvable(s), figé(s) sans texte`);
      souvenirs = turn.souvenirIds.filter((id) => byId.has(id)).map((id) => {
        const chunk = byId.get(id)!;
        return {
          id, content: chunk.content, source_table: chunk.source_table, source_id: chunk.source_id, character_id: chunk.character_id,
          label: chunk.content.match(SOUVENIR_CODE)?.[0] ?? chunk.content.slice(0, 40).replace(/\s+/g, " "),
        };
      });
    }

    let versionId = turn.director?.versionId ?? null;
    if (turn.director?.config && versionId) bench.configs[versionId] = turn.director.config;
    if (!turn.director && call.orchestration_version_id) {
      const { data } = await supabase.from("experience_orchestration_versions").select("config").eq("id", call.orchestration_version_id).maybeSingle();
      if (data?.config) { versionId = call.orchestration_version_id; bench.configs[versionId] = normalizeDirectorConfig(data.config as never); }
    }

    const scenario = scenarioFromReplayTurn({
      turn, id: spec.id, kind: spec.kind, expect: spec.expect, env, session: call.id, souvenirs,
      sessionMeta: {
        hasSeenFilm: call.has_seen_film ?? null,
        userPostureRaw: call.user_posture_raw ?? null,
        promptVersion: call.character_prompt_versions?.[turn.character] ?? null,
        speechRuntime: call.character_speech_runtime?.[turn.character] ?? null,
      },
    });
    scenario.directorVersionId = versionId;
    const index = bench.scenarios.findIndex((item) => item.id === spec.id);
    if (index >= 0) bench.scenarios[index] = scenario; else bench.scenarios.push(scenario);
    log(`✓ ${spec.id} · ${turn.character} · tour ${turn.turn} de ${call.id.slice(0, 8)} · ${souvenirs?.length ?? 0} souvenir(s)`);
  }
  await evalSession.close();
  bench.version = CONVERSATION_BENCH_VERSION;
  const used = new Set(bench.scenarios.map((scenario) => scenario.directorVersionId).filter(Boolean));
  for (const key of Object.keys(bench.configs)) if (!used.has(key)) delete bench.configs[key];
  writeFileSync(file, `${JSON.stringify(bench, null, 1)}\n`, "utf8");
  log(`✓ ${bench.scenarios.length} scénario(s) dans ${path.relative(process.cwd(), file)}`);
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (args.has("help")) { log(USAGE); return; }
  const file = path.resolve(process.cwd(), args.get("file") ?? DEFAULT_FILE);
  if (args.has("extract-spec")) { await extract(args, file); return; }

  const bench = readBenchFile(file);
  const errors = validateBenchFile(bench);
  if (errors.length) fail(`Scénarios invalides :\n  ${errors.join("\n  ")}`);
  const only = args.get("only")?.split(",").map((value) => value.trim()).filter(Boolean) ?? null;
  const scenarios = only ? bench.scenarios.filter((scenario) => only.includes(scenario.id)) : bench.scenarios;
  if (!scenarios.length) fail("Aucun scénario à rejouer.");
  const env = args.get("env") ?? "sandbox-ulrich";
  const repeats = Number(args.get("repeats") ?? 3);
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 5) fail("--repeats : 1 à 5.");
  const judgeOn = !args.has("no-judge");
  const confirm = args.has("confirm-cost");
  const capArg = args.get("max-cost-usd");
  const cap = capArg === undefined ? null : Number(capArg.replace(",", "."));
  if (confirm && (cap === null || !Number.isFinite(cap) || cap <= 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");
  const baseline = args.get("baseline") ? JSON.parse(readFileSync(path.resolve(process.cwd(), args.get("baseline")!), "utf8")) as BenchRun : null;
  const dryRun = !confirm;
  const inputsOnly = args.has("inputs-only");
  if (inputsOnly && confirm) fail("--inputs-only n'appelle aucun modèle : retirer --confirm-cost.");
  const captured: CapturedInputs[] = [];
  const rejudgeFile = args.get("rejudge-missing") ? path.resolve(process.cwd(), args.get("rejudge-missing")!) : null;
  const rejudge = rejudgeFile ? JSON.parse(readFileSync(rejudgeFile, "utf8")) as BenchRun : null;
  if (rejudge && !confirm) fail("--rejudge-missing exige --confirm-cost et --max-cost-usd.");
  let spentRejudge = 0;

  const { estimateCallCostUsd, selectBenchCandidates } = await import("@/services/llmLatencyBench");
  const candidateArg = args.get("candidate");
  const candidate = candidateArg ? selectBenchCandidates([candidateArg]).candidates[0] ?? fail(`Candidat inconnu : ${candidateArg}`) : null;
  if (candidate && candidate.transport !== "proxy") fail("--candidate : proxy-llm seulement.");
  const costPerReply = candidate ? estimateCallCostUsd(candidate.price, CANDIDATE_TOKENS.input, CANDIDATE_TOKENS.output) : COST_PER_REPLY_USD;
  const judgeOrigin = judgeOn && !candidate;

  const replies = scenarios.length * repeats;
  const judgeCalls = rejudge
    ? rejudge.scenarios.flatMap((item) => [item.origin, ...item.runs]).filter((reply) => !reply.judge && !reply.error && reply.text.trim()).length
    : judgeOn ? replies + (judgeOrigin ? scenarios.length : 0) : 0;
  const estimate = Number(((rejudge ? 0 : replies * costPerReply) + judgeCalls * COST_PER_JUDGE_USD).toFixed(4));
  log(`• ${scenarios.length} scénario(s) × ${repeats} passage(s) · ${judgeCalls} appel(s) du juge · coût annoncé ≈ ${estimate.toFixed(3)} $${cap !== null ? ` · plafond ${cap.toFixed(2)} $` : ""}`);
  if (!dryRun && estimate > cap!) fail(`Estimation ${estimate.toFixed(3)} $ au-dessus du plafond ${cap!.toFixed(2)} $.`, 2);

  const evalSession = await openEvalSession(env);
  const { supabase } = evalSession;
  const [{ getLLMSettings }, pipeline, { EVAL_COST_FEATURE_KEYS, sumUsageCost }, { callLLMWithUsage }] = await Promise.all([
    import("@/services/settingsService"),
    import("@/services/evalJudgePipeline"),
    import("@/services/evalJudgeHeadless"),
    import("@/services/openRouterLLM"),
  ]);
  const judgeModel = judgeOn ? args.get("judge-model") ?? pipeline.EVAL_DEFAULT_JUDGE_MODEL : null;
  const llm = getLLMSettings();
  const tally = candidate ? (await import("./characterModelOverride")).overrideCharacterModel(candidate, llm.LLM_MODEL) : null;
  const contexts = new Map<string, Awaited<ReturnType<typeof pipeline.resolveEvalCharacterContext>>>();
  for (const character of new Set(scenarios.map((scenario) => scenario.character))) {
    contexts.set(character, await pipeline.resolveEvalCharacterContext(character === "max" ? "Max" : "Emma"));
  }
  const sheetChanged = scenarios.filter((scenario) => scenario.session.promptVersion !== contexts.get(scenario.character)!.characterContext.promptUpdatedAt).length;
  const otherEnvs = [...new Set(scenarios.map((scenario) => scenario.source.env).filter((source) => source !== env))];
  const differences = [
    `Code : celui de ce checkout (\`${codeSha() ?? "?"}\`), c'est ce qui est mesuré.`,
    candidate ? `Modèle du personnage remplacé en mémoire : ${candidate.model}${candidate.reasoningEffort ? `, réflexion ${candidate.reasoningEffort}` : ""}, réglages de tirage par défaut du proxy, plafond ${llm.LLM_MAX_TOKENS} jetons.`
      : `Modèle du personnage : ${llm.LLM_MODEL}, température ${llm.LLM_TEMPERATURE}, plafond ${llm.LLM_MAX_TOKENS} jetons (réglages actuels de ${env}).`,
    "Réglages de jeu (rythme de parole, recherche, niveau de fiche) : valeurs actuelles de l'environnement de rejeu, pas celles de l'appel.",
    `Fiches : ${sheetChanged} scénario(s) sur ${scenarios.length} ont été enregistrés avec une autre version de fiche que l'actuelle.`,
    otherEnvs.length ? `Scénarios venus de ${otherEnvs.join(", ")} rejoués sur ${env} (entrées figées identiques, réglages de ${env}).` : "",
    "Chemin de génération : réplique entière (batch), sans texte en flux.",
  ].filter(Boolean);

  const judge = async (scenario: BenchScenario, text: string): Promise<BenchScenarioResult["origin"]["judge"]> => {
    if (!judgeModel || (dryRun && !rejudge) || !text.trim()) return null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const result = await callLLMWithUsage([{ role: "system", content: buildBenchJudgePrompt(scenario, text) }], {
          model: judgeModel, temperature: 0, max_tokens: JUDGE_MAX_TOKENS, feature_key: pipeline.EVAL_FEATURE_KEY, timeoutMs: 60_000,
        });
        const verdict = parseBenchJudge(result.content);
        if (verdict) return verdict;
        log(`  ⚠ juge illisible (fin : ${result.finishReason ?? "?"}, ${result.usage?.completion_tokens ?? "?"} jetons) : nouvel essai`);
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : String(caught);
        if (/429|rate/i.test(message)) { log("  ⏳ juge 429 : attente 20 s"); await new Promise((resolve) => setTimeout(resolve, 20_000)); continue; }
        log(`  ⚠ juge : ${message}`);
      }
    }
    return null;
  };

  const startedAt = new Date().toISOString();
  if (rejudge) {
    // Judge again only the replies left without a note, replies untouched.
    const byId = new Map(bench.scenarios.map((scenario) => [scenario.id, scenario]));
    let calls = 0;
    for (const result of rejudge.scenarios) {
      const scenario = byId.get(result.id);
      if (!scenario) continue;
      for (const reply of [result.origin, ...result.runs]) {
        if (reply.judge || reply.error || !reply.text.trim()) continue;
        if (spentRejudge + COST_PER_JUDGE_USD > cap!) { log(`✖ Plafond estimé atteint (${spentRejudge.toFixed(3)} $) : arrêt.`); break; }
        reply.judge = await judge(scenario, reply.text);
        spentRejudge += COST_PER_JUDGE_USD;
        calls += 1;
      }
      for (const reply of [result.origin, ...result.runs]) reply.measure = measureBenchReply(reply.text, scenario);
    }
    const { data } = await supabase.from("llm_usage").select("cost_usd,status").gte("created_at", startedAt).in("feature_key", [...EVAL_COST_FEATURE_KEYS]).is("session_id", null);
    const extra = sumUsageCost(data ?? []).usd;
    rejudge.costUsd = (rejudge.costUsd ?? 0) + extra;
    rejudge.differences = [...rejudge.differences.filter((item) => !item.startsWith("Juge relancé")),
      `Juge relancé le ${startedAt.slice(0, 10)} sur ${calls} réplique(s) restées sans note (réponse coupée à 400 jetons), pour ${extra.toFixed(4)} $ ; répliques inchangées.`];
    await evalSession.close();
    writeFileSync(rejudgeFile!, `${JSON.stringify(rejudge, null, 2)}\n`, "utf8");
    const markdown = formatBenchReport(rejudge, { baseline, scenarioFile: path.relative(process.cwd(), file) });
    const target = path.resolve(process.cwd(), args.get("report") ?? `docs/eval/banc_conversation_${rejudge.date.replace(/-/g, "")}_${rejudge.label.replace(/[^a-z0-9._-]+/gi, "-")}.md`);
    writeFileSync(target, markdown, "utf8");
    log(`✓ ${calls} réplique(s) rejugée(s) · ${path.relative(process.cwd(), rejudgeFile!)} · ${path.relative(process.cwd(), target)}`);
    return;
  }
  const results: BenchScenarioResult[] = [];
  let spent = 0;
  let stop = false;
  process.on("SIGINT", () => { if (stop) process.exit(130); stop = true; log("\n⏸ Arrêt demandé : fin du scénario en cours."); });
  for (const scenario of scenarios) {
    if (stop) break;
    const originText = scenario.original.heard || scenario.original.generated;
    const origin: BenchReply = { text: originText, error: null, measure: measureBenchReply(originText, scenario), judge: null };
    if (!dryRun && judgeModel && judgeOrigin) {
      if (spent + COST_PER_JUDGE_USD > cap!) { stop = true; break; }
      origin.judge = await judge(scenario, originText);
      spent += COST_PER_JUDGE_USD;
    }
    const result: BenchScenarioResult = { id: scenario.id, kind: scenario.kind, character: scenario.character, question: scenario.userMessage, origin, runs: [] };
    const matches: RAGMatch[] = (scenario.souvenirs ?? []).map((souvenir) => ({
      id: souvenir.id, content: souvenir.content, source_table: souvenir.source_table, source_id: souvenir.source_id, character_id: souvenir.character_id, similarity: 1,
    }) as RAGMatch);
    const config = scenario.directorVersionId ? bench.configs[scenario.directorVersionId] ?? null : null;
    log(`  ${scenario.id} · ${scenario.character} · ${matches.length} souvenir(s)`);
    const frozen = {
      character: scenario.character, turn: scenario.source.turn, history: scenario.history, userMessage: scenario.userMessage,
      hasSeenFilm: scenario.session.hasSeenFilm, userPostureRaw: scenario.session.userPostureRaw,
      timeElapsedSeconds: scenario.timeElapsedSeconds, injected: scenario.injected, characterStateUsed: scenario.characterStateUsed,
      memory: scenario.memory, matches, director: config ? { versionId: scenario.directorVersionId, config } : null,
      snapshot: scenario.session.speechRuntime, recentSpeechStates: scenario.recentSpeechStates, summary: scenario.summary, env,
    };
    if (inputsOnly) {
      const captureResult = await captureCharacterInputs(frozen, contexts.get(scenario.character)!.characterContext);
      captured.push({ key: scenario.id, ...captureResult });
      log(`    entrées ${captureResult.error ? `✖ ${captureResult.error}` : "relevées"}`);
      continue;
    }
    for (let pass = 1; pass <= repeats && !dryRun && !stop; pass += 1) {
      const step = costPerReply + (judgeModel ? COST_PER_JUDGE_USD : 0);
      if (spent + step > cap!) { stop = true; log(`✖ Plafond estimé atteint (${spent.toFixed(3)} $) : arrêt.`); break; }
      const reply = await replayCharacterTurn(frozen, contexts.get(scenario.character)!.characterContext);
      const verdict = reply.error ? null : await judge(scenario, reply.text);
      spent += step;
      result.runs.push({ text: reply.text, error: reply.error, measure: measureBenchReply(reply.text, scenario), judge: verdict });
      log(`    p${pass} · ${result.runs.at(-1)!.measure.words} mots${verdict ? ` · juge ${verdict.answers + verdict.inCharacter + verdict.faithful}/6` : ""}${reply.error ? ` · ✖ ${reply.error}` : ""}`);
    }
    results.push(result);
  }

  if (inputsOnly) {
    await evalSession.close();
    const inputsFile = writeCapturedInputs(path.resolve(process.cwd(), args.get("out") ?? "output/eval-judge"), "bench", captured);
    log(`✓ Entrées du prompt (${captured.filter((item) => !item.error).length}/${captured.length} scénarios) : ${path.relative(process.cwd(), inputsFile)}`);
    return;
  }

  let costUsd: number | null = null;
  if (tally && !dryRun) {
    // Own tally: several candidates can run side by side, llm_usage would mix them.
    costUsd = tally.costUsd;
    differences.push(`Appels du personnage : ${tally.rewritten}, fins ${JSON.stringify(tally.finishReasons)}, ${tally.reasoningTokens} jetons de réflexion.`);
    if (!tally.rewritten) fail("Aucun appel du personnage n'a été redirigé vers le candidat : mesure nulle.");
  } else if (!dryRun) {
    const readActual = async () => {
      const { data, error: usageError } = await supabase.from("llm_usage").select("cost_usd,status")
        .gte("created_at", startedAt).in("feature_key", [...EVAL_COST_FEATURE_KEYS]).is("session_id", null);
      if (usageError) throw new Error(usageError.message);
      return sumUsageCost(data ?? []);
    };
    let actual = await readActual().catch(() => null);
    for (let waited = 0; actual && actual.pendingCalls > 0 && waited < 60_000; waited += 10_000) {
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      actual = await readActual().catch(() => actual);
    }
    costUsd = actual?.usd ?? spent;
  }
  await evalSession.close();

  const date = new Date().toISOString().slice(0, 10);
  const label = args.get("label") ?? (codeSha() ?? "local");
  const run: BenchRun = {
    version: CONVERSATION_BENCH_VERSION, date, label, codeSha: codeSha(), env, judgeModel, repeats: dryRun ? 0 : repeats,
    estimateUsd: estimate, costUsd, differences, scenarios: results,
  };
  const outDir = path.resolve(process.cwd(), "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const slug = label.replace(/[^a-z0-9._-]+/gi, "-");
  const rawFile = path.join(outDir, `bench-${date.replace(/-/g, "")}-${slug}-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}${dryRun ? "-simulation" : ""}.json`);
  writeFileSync(rawFile, `${JSON.stringify(run, null, 2)}\n`, "utf8");
  log(`✓ Sortie brute : ${path.relative(process.cwd(), rawFile)}`);
  const markdown = formatBenchReport(run, { baseline, scenarioFile: path.relative(process.cwd(), file) });
  process.stdout.write(markdown);
  const reportArg = args.get("report");
  if (reportArg !== "none") {
    let target = path.resolve(process.cwd(), reportArg ?? `docs/eval/banc_conversation_${date.replace(/-/g, "")}_${slug}${dryRun ? "_simulation" : ""}.md`);
    for (let index = 2; !reportArg && existsSync(target); index += 1) target = target.replace(/(?:_\d+)?\.md$/, `_${index}.md`);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, markdown, "utf8");
    log(`✓ Rapport : ${path.relative(process.cwd(), target)}`);
  }
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

/**
 * Facts bench F1 (`npm run eval:facts`): does the character keep the facts of
 * its sheet, and which cause weighs most when it does not?
 *
 *   npm run eval:facts -- --check                                         (quotes of the register, free)
 *   npm run eval:facts -- --turns 2,4,6 --repeats 3                       (simulation: plan and estimate, free)
 *   npm run eval:facts -- … --confirm-cost --max-cost-usd 2               (paid replay + judge)
 *
 * Reads a facts file (`docs/eval/faits_*.json`, see `src/services/factsBench.ts`)
 * and replays, on the turns of its recorded call, four variants through the live
 * chain without a session (current code and sheet, inputs read from the call):
 * (a) as recorded, (b) a lower character temperature, (c) without what the
 * character said about itself fed back as facts (memory « Déjà révélé » and last
 * exchange, session summary, « Déjà dit par toi », its last reply in the souvenir
 * search, which then runs again), (d) b and c. Everything goes through the
 * sessionless evaluation overrides: no setting, sheet or session is written.
 * A judge then reads the whole sheet plus the expected register and lists the
 * contradictions of every reply (the original one included, as a calibration
 * against the tester's notes), anonymised and shuffled, one call per turn.
 *
 * Read-only: `sessions`, `session_summaries`, `embeddings`, `character_prompts`,
 * `llm_usage`, `experience_orchestration_versions`; cost rows `llm_as_judge`.
 * Production refused. Raw JSON in output/eval-judge/ (ignored by git), report in
 * docs/eval/fidelite_faits_f1_<date>_rejeu.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { codeSha, fail, log, openEvalSession, readArgs, uuidRange } from "./session";
import { replayCharacterTurn, type FrozenCharacterTurn, type ReplayVariantOptions } from "./replayCharacterTurn";
import {
  FACTS_BENCH_VERSION,
  buildFactsJudgePrompt,
  cutSelfCopyFromMemory,
  factsVariants,
  formatFactsReport,
  parseFactsJudge,
  sheetTextForJudge,
  shuffledLabels,
  validateFactsFile,
  type FactsFile,
  type FactsReply,
  type FactsRun,
  type FactsTurnResult,
  type FactsVariantId,
} from "@/services/factsBench";
import { buildReplayTurns, type RecordedCall, type RecordedSummary } from "@/services/callReplay";
import type { RAGMatch } from "@/services/ragService";

const USAGE = `npm run eval:facts -- [options]
  --file FICHIER            registre de faits (défaut docs/eval/faits_romed_20261208.json)
  --check                   vérifie mot pour mot chaque citation du registre dans la fiche et les souvenirs (gratuit)
  --turns n,n               tours rejoués (défaut : tous les tours du registre)
  --variants a,b,c,d        variantes (défaut toutes)
  --repeats N               passages par variante (défaut 3)
  --low-temperature X       température des variantes b et d (défaut 0.7)
  --judge-model MODÈLE      juge (défaut celui du juge LLM d'Ava)
  --confirm-cost            appels réels (avec --max-cost-usd) ; sinon simulation gratuite
  --max-cost-usd X          plafond obligatoire des appels réels
  --rejudge FICHIER.json    rejuge un passage déjà fait (répliques inchangées), avec --confirm-cost
  --only-missing            avec --rejudge : seulement les tours sans verdict (erreur du juge)
  --report FICHIER|none     rapport (défaut docs/eval/fidelite_faits_f1_<date>_rejeu.md)`;

/** Cost of one character reply with the full sheet (bench of 28 November, proxy-llm) + 15 %. */
const COST_PER_REPLY_USD = 0.0042 * 1.15;
/** Judge price (Sonnet class, per million tokens), for the estimate only; the real cost is read from llm_usage. */
const JUDGE_INPUT_USD_PER_M = 3;
const JUDGE_OUTPUT_USD_PER_M = 15;
/** proxy-llm refuses more than 4 000 for this judge. */
const JUDGE_MAX_TOKENS = 4_000;
/** Replies judged per call: 13 at once ran out of answer tokens. */
const JUDGE_GROUP_SIZE = 7;
const CHARS_PER_TOKEN = 3.3;
const SOUVENIR_CODE = /\b[JS]-\d+\.\d+\b|\b(?:permanent|aujourd'hui)\.\d+\b/;

const normalize = (text: string) => text.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (args.has("help")) { log(USAGE); return; }
  const filePath = path.resolve(process.cwd(), args.get("file") ?? "docs/eval/faits_romed_20261208.json");
  const facts = JSON.parse(readFileSync(filePath, "utf8")) as FactsFile;
  const errors = validateFactsFile(facts);
  if (errors.length) fail(`Registre invalide :\n- ${errors.join("\n- ")}`);
  const env = args.get("env") ?? facts.source.env;
  const repeats = Number(args.get("repeats") ?? 3);
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 5) fail("--repeats : 1 à 5.");
  const lowTemperature = Number((args.get("low-temperature") ?? "0.7").replace(",", "."));
  if (!Number.isFinite(lowTemperature) || lowTemperature < 0 || lowTemperature > 2) fail("--low-temperature : 0 à 2.");
  const wantedVariants = (args.get("variants") ?? "a,b,c,d").split(",").map((value) => value.trim()) as FactsVariantId[];
  const variants = factsVariants(lowTemperature).filter((variant) => wantedVariants.includes(variant.id));
  if (!variants.length) fail("--variants : a, b, c ou d.");
  const confirm = args.has("confirm-cost");
  const capArg = args.get("max-cost-usd");
  const cap = capArg === undefined ? null : Number(capArg.replace(",", "."));
  if (confirm && (cap === null || !Number.isFinite(cap) || cap <= 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");
  const dryRun = !confirm;

  const evalSession = await openEvalSession(env);
  const { supabase } = evalSession;
  const [{ getGameplaySettings, getLLMSettings }, pipeline, { loadCharacterPrompt }, { EVAL_COST_FEATURE_KEYS, sumUsageCost }, { callLLMWithUsage }, { normalizeDirectorConfig }] = await Promise.all([
    import("@/services/settingsService"),
    import("@/services/evalJudgePipeline"),
    import("@/services/characterPromptService"),
    import("@/services/evalJudgeHeadless"),
    import("@/services/openRouterLLM"),
    import("@/services/experienceOrchestration"),
  ]);

  const characters = [...new Set(facts.questions.map((question) => question.character))];
  const contexts = new Map<string, Awaited<ReturnType<typeof pipeline.resolveEvalCharacterContext>>>();
  const sheets = new Map<string, Record<string, unknown>>();
  for (const character of characters) {
    const resolved = await pipeline.resolveEvalCharacterContext(character === "max" ? "Max" : "Emma");
    contexts.set(character, resolved);
    const sheet = await loadCharacterPrompt(resolved.characterContext.characterId);
    if (!sheet) fail(`Fiche ${character} introuvable dans ${env}.`);
    sheets.set(character, sheet as unknown as Record<string, unknown>);
  }

  // --check: every quote must be found word for word in the sheet field or the souvenir it names.
  if (args.has("check")) {
    let missing = 0;
    for (const question of facts.questions) {
      for (const item of question.evidence) {
        const [kind, ref] = [item.source.slice(0, item.source.indexOf(":")), item.source.slice(item.source.indexOf(":") + 1)];
        let haystack = "";
        if (kind === "fiche") haystack = String(sheets.get(question.character)?.[ref] ?? "");
        else {
          const { data } = await supabase.from("embeddings").select("content").ilike("content", `%SOUVENIR ${ref} %`).limit(5);
          haystack = (data ?? []).map((row) => row.content).join("\n");
        }
        const found = haystack && normalize(haystack).includes(normalize(item.quote));
        if (!found) missing += 1;
        log(`${found ? "✓" : "✖"} ${question.id} · ${item.source}${found ? "" : ` : « ${item.quote} » introuvable`}`);
      }
    }
    await evalSession.close();
    if (missing) fail(`${missing} citation(s) introuvable(s) : corriger le registre (aucune invention).`);
    log(`✓ ${facts.questions.length} questions, toutes les citations trouvées mot pour mot (${env}).`);
    return;
  }

  // The recorded call.
  const sessionArg = args.get("session") ?? facts.source.session;
  const range = sessionArg.length >= 36 ? [sessionArg, sessionArg] as const : uuidRange(sessionArg);
  if (!range) fail(`Identifiant de session illisible : ${sessionArg}`);
  const { data: rows, error } = await supabase.from("sessions")
    .select("id, environment_id, started_at, conversation_log, gm_post_turn_log, has_seen_film, user_posture_raw, player_role, orchestration_version_id, character_prompt_versions, character_speech_runtime, output_mode")
    .gte("id", range[0]).lte("id", range[1]).limit(2);
  if (error) fail(`Lecture de la session refusée : ${error.message}`);
  if (rows?.length !== 1) fail(`Session ${sessionArg} introuvable ou ambiguë dans ${env}.`);
  const call = rows[0] as unknown as RecordedCall;
  const { data: summaries } = await supabase.from("session_summaries").select("character_key, summary, last_turn, updated_at").eq("session_id", call.id);
  const gameplay = getGameplaySettings();
  const registerTurns = [...new Set(facts.questions.flatMap((question) => question.replayTurns ?? []))].sort((left, right) => left - right);
  const rejudgeFile = args.get("rejudge") ? path.resolve(process.cwd(), args.get("rejudge")!) : null;
  const previous = rejudgeFile ? JSON.parse(readFileSync(rejudgeFile, "utf8")) as FactsRun : null;
  const onlyMissing = args.has("only-missing");
  const needsJudge = (result: FactsTurnResult) => !onlyMissing || Boolean(result.judgeError) || !result.replies.some((reply) => reply.verdict);
  if (previous && dryRun) fail("--rejudge exige --confirm-cost et --max-cost-usd.");
  const wanted = previous ? previous.turns.filter(needsJudge).map((turn) => turn.turn) : args.get("turns")?.split(",").map((value) => Number(value.trim())).filter(Number.isInteger) ?? registerTurns;
  const turns = buildReplayTurns(call, { summaries: (summaries ?? []) as RecordedSummary[], summaryEvery: gameplay.RAG_SUMMARY_EVERY_N_TURNS ?? 4 })
    .filter((turn) => wanted.includes(turn.turn));
  if (!turns.length) fail("Aucun tour rejouable parmi ceux demandés.");
  const ids = [...new Set(turns.flatMap((turn) => turn.souvenirIds ?? []))];
  const { data: chunks } = ids.length ? await supabase.from("embeddings").select("id, content, source_table, source_id, character_id").in("id", ids) : { data: [] };
  const byId = new Map((chunks ?? []).map((chunk) => [chunk.id, chunk]));
  let pinnedConfig: ReturnType<typeof normalizeDirectorConfig> | null = null;
  if (turns.some((turn) => !turn.director) && call.orchestration_version_id) {
    const { data } = await supabase.from("experience_orchestration_versions").select("config").eq("id", call.orchestration_version_id).maybeSingle();
    pinnedConfig = data?.config ? normalizeDirectorConfig(data.config as never) : null;
  }

  const llm = getLLMSettings();
  const judgeModel = args.get("judge-model") ?? pipeline.EVAL_DEFAULT_JUDGE_MODEL;
  const register = (character: string) => facts.questions.filter((question) => question.character === character);
  const sheetText = (character: string) => sheetTextForJudge(sheets.get(character)!);
  const replyCount = previous ? 0 : turns.length * variants.length * repeats;
  const judgeInputChars = turns.reduce((sum, turn) => sum + sheetText(turn.character).length + 6_000 + (previous ? (previous.turns.find((result) => result.turn === turn.turn)?.replies.length ?? 1) : 1 + variants.length * repeats) * 600, 0);
  const judgeEstimate = (judgeInputChars / CHARS_PER_TOKEN) * JUDGE_INPUT_USD_PER_M / 1e6 + turns.length * 2_500 * JUDGE_OUTPUT_USD_PER_M / 1e6;
  const estimate = Number((replyCount * COST_PER_REPLY_USD + judgeEstimate).toFixed(4));
  log(`• ${turns.length} tour(s) × ${variants.length} variante(s) × ${repeats} passage(s) = ${replyCount} répliques + ${turns.length} appel(s) du juge`);
  log(`• coût annoncé ≈ ${estimate.toFixed(3)} $ (répliques ${(replyCount * COST_PER_REPLY_USD).toFixed(3)} $, juge ${judgeEstimate.toFixed(3)} $)${cap !== null ? ` · plafond ${cap.toFixed(2)} $` : ""}`);
  if (!dryRun && estimate > cap!) fail(`Estimation ${estimate.toFixed(3)} $ au-dessus du plafond ${cap!.toFixed(2)} $.`, 2);

  const differences = [
    `Code : celui de ce checkout (\`${codeSha() ?? "?"}\`).`,
    `Modèle du personnage : ${llm.LLM_MODEL}, plafond ${llm.LLM_MAX_TOKENS} jetons ; température de l'environnement ${llm.LLM_TEMPERATURE} (variantes a et c), ${lowTemperature} (b et d), par override d'évaluation sans session : aucun réglage changé.`,
    "Variantes a et b : souvenirs envoyés à l'appel (figés). Variantes c et d : nouvelle recherche de souvenirs sur les messages du joueur seuls (réglages de recherche actuels), donc souvenirs parfois différents.",
    "Variantes c et d : mémoire de l'appel sans « Déjà révélé » ni dernier échange (ni éléments venus du personnage), sans résumé de session, sans « Déjà dit par toi ». L'historique récent reste celui de l'appel : les répliques fautives d'origine y sont encore.",
    "Une réplique par tour : l'historique reste celui de l'appel d'origine ; chemin batch, sans texte en flux.",
    `Juge ${judgeModel}, température 0 : fiche entière (sans « manière de parler » ni « références intellectuelles ») + registre ; réponses anonymes et mélangées, la réplique d'origine incluse. Non calibré au-delà de la comparaison avec les notes de Romed.`,
  ];

  /** Judge cost from its tokens, for the stop only (llm_usage fills the real cost a little later). */
  let judgeUsd = 0;
  const judgeTurn = async (result: FactsTurnResult) => {
      const judged = result.replies.filter((reply) => reply.text.trim() && !reply.error);
      const labelled = shuffledLabels(judged, result.turn * 7_919);
      result.judgeError = null;
      // 13 replies in one call overflow the 4 000-token answer: judge in groups.
      for (let start = 0; start < labelled.length; start += JUDGE_GROUP_SIZE) {
        const group = labelled.slice(start, start + JUDGE_GROUP_SIZE);
        const prompt = buildFactsJudgePrompt({
          characterName: result.character === "max" ? "Max" : "Emma", sheetText: sheetText(result.character), register: register(result.character),
          playerQuestion: result.question, replies: group.map(({ label, item }) => ({ label, text: item.text })),
        });
        let groupError: string | null = null;
        for (let attempt = 1; attempt <= 3; attempt += 1) {
          try {
            const answer = await callLLMWithUsage([{ role: "system", content: prompt }], {
              model: judgeModel, temperature: 0, max_tokens: JUDGE_MAX_TOKENS, feature_key: pipeline.EVAL_FEATURE_KEY, timeoutMs: 180_000,
            });
            judgeUsd += ((answer.usage?.prompt_tokens ?? 0) * JUDGE_INPUT_USD_PER_M + (answer.usage?.completion_tokens ?? 0) * JUDGE_OUTPUT_USD_PER_M) / 1e6;
            const verdicts = parseFactsJudge(answer.content, group.map(({ label }) => label));
            if (verdicts) {
              for (const { label, item } of group) (item as FactsReply).verdict = verdicts.find((verdict) => verdict.id === label) ?? null;
              groupError = null;
              break;
            }
            groupError = `réponse illisible (fin : ${answer.finishReason ?? "?"})`;
            log(`    ⚠ juge illisible, essai ${attempt}`);
          } catch (caught) {
            const message = caught instanceof Error ? caught.message : String(caught);
            groupError = message;
            log(`    ⚠ juge : ${message}`);
            await new Promise((resolve) => setTimeout(resolve, /429|rate/i.test(message) ? 20_000 : 3_000));
          }
        }
        if (groupError) result.judgeError = groupError;
      }
      const contradicted = result.replies.filter((reply) => reply.verdict?.contradictions.length).map((reply) => reply.variant === "origin" ? "origine" : `${reply.variant}${reply.pass}`);
      log(`    tour ${result.turn} · juge : contradictions sur ${contradicted.join(", ") || "aucune"}`);
  };

  const startedAt = new Date().toISOString();
  const results: FactsTurnResult[] = [];
  let spent = 0;
  let stop = false;
  process.on("SIGINT", () => { if (stop) process.exit(130); stop = true; log("\n⏸ Arrêt demandé : fin du tour en cours."); });
  if (previous) {
    for (const result of previous.turns) {
      if (!needsJudge(result)) { results.push(result); continue; }
      for (const reply of result.replies) reply.verdict = null;
      result.character ??= turns.find((turn) => turn.turn === result.turn)?.character as FactsTurnResult["character"];
      await judgeTurn(result);
      results.push(result);
    }
  }
  for (const turn of previous ? [] : turns) {
    if (stop) break;
    const facts_ = register(turn.character).filter((question) => question.replayTurns?.includes(turn.turn)).map((question) => question.id);
    const matches: RAGMatch[] = (turn.souvenirIds ?? []).flatMap((id) => {
      const chunk = byId.get(id);
      return chunk ? [{ id, content: chunk.content, source_table: chunk.source_table, source_id: chunk.source_id, character_id: chunk.character_id, similarity: 1 }] : [];
    });
    const labelOfSouvenir = (content: string) => content.match(SOUVENIR_CODE)?.[0] ?? content.slice(0, 30).replace(/\s+/g, " ");
    const frozen: FrozenCharacterTurn = {
      character: turn.character, turn: turn.turn, history: turn.history, userMessage: turn.userMessage,
      hasSeenFilm: call.has_seen_film ?? null, userPostureRaw: call.user_posture_raw ?? null,
      timeElapsedSeconds: turn.timeElapsedSeconds, injected: turn.injected, characterStateUsed: turn.characterStateUsed,
      memory: turn.memory, matches,
      director: turn.director ?? (pinnedConfig ? { versionId: call.orchestration_version_id ?? null, config: pinnedConfig } : null),
      snapshot: call.character_speech_runtime?.[turn.character], recentSpeechStates: turn.recentSpeechStates, summary: turn.summary, env,
    };
    const result: FactsTurnResult = {
      turn: turn.turn, character: turn.character, question: turn.userMessage, facts: facts_, judgeError: null,
      replies: [{ variant: "origin", pass: 0, text: turn.original.heard || turn.original.generated, error: null, souvenirs: matches.map((match) => labelOfSouvenir(match.content)), verdict: null }],
    };
    log(`  tour ${turn.turn} · ${facts_.join(", ") || "—"}`);
    for (const variant of variants) {
      for (let pass = 1; pass <= repeats && !dryRun && !stop; pass += 1) {
        if (spent + judgeUsd + COST_PER_REPLY_USD > cap!) { stop = true; log(`✖ Plafond estimé atteint (${spent.toFixed(3)} $) : arrêt.`); break; }
        let souvenirs: string[] = result.replies[0].souvenirs;
        const options: ReplayVariantOptions = {
          freshSearch: variant.cutSelfCopy,
          overrides: {
            ...(variant.temperature !== null ? { llm: { model: llm.LLM_MODEL, temperature: variant.temperature, maxTokens: llm.LLM_MAX_TOKENS, topP: llm.LLM_TOP_P } } : {}),
            ...(variant.cutSelfCopy ? {
              alreadySaid: false, ragQueryPlayerOnly: true,
              onCharacterInput: ({ maxInput }) => { souvenirs = (maxInput.ragCandidates ?? []).map((candidate) => labelOfSouvenir(candidate.content)); },
            } : {}),
          },
        };
        const turnForVariant = variant.cutSelfCopy ? { ...frozen, memory: cutSelfCopyFromMemory(frozen.memory), summary: null } : frozen;
        const { text, error: failure } = await replayCharacterTurn(turnForVariant, contexts.get(turn.character)!.characterContext, options);
        spent += COST_PER_REPLY_USD;
        result.replies.push({ variant: variant.id, pass, text, error: failure, souvenirs, verdict: null });
        log(`    (${variant.id}) p${pass} · ${text.split(/\s+/).filter(Boolean).length} mots${failure ? ` · ✖ ${failure}` : ""}`);
      }
    }
    if (!dryRun && !stop) await judgeTurn(result);
    results.push(result);
  }

  let costUsd: number | null = null;
  if (!dryRun) {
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
    costUsd = actual ? Number(actual.usd.toFixed(4)) : null;
  }
  await evalSession.close();

  const date = new Date().toISOString().slice(0, 10);
  const run: FactsRun = {
    version: FACTS_BENCH_VERSION, date, session: call.id, env, codeSha: codeSha(), dryRun, judgeModel: dryRun ? null : judgeModel,
    characterModel: llm.LLM_MODEL, liveTemperature: llm.LLM_TEMPERATURE, variants, repeats, estimateUsd: estimate, costUsd,
    differences, register: facts.questions.filter((question) => turns.some((turn) => turn.character === question.character)), turns: results,
  };
  const outDir = path.resolve(process.cwd(), "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const rawFile = path.join(outDir, `facts-${call.id.slice(0, 8)}-${new Date().toISOString().replace(/[:.]/g, "-")}${dryRun ? "-simulation" : ""}.json`);
  writeFileSync(rawFile, `${JSON.stringify(run, null, 2)}\n`, "utf8");
  log(`✓ Sortie brute : ${path.relative(process.cwd(), rawFile)}`);
  const reportArg = args.get("report");
  if (reportArg !== "none" && !dryRun) {
    let target = path.resolve(process.cwd(), reportArg ?? `docs/eval/fidelite_faits_f1_${date.replace(/-/g, "")}_rejeu.md`);
    for (let index = 2; !reportArg && existsSync(target); index += 1) target = target.replace(/(?:_\d+)?\.md$/, `_${index}.md`);
    writeFileSync(target, formatFactsReport(run), "utf8");
    log(`✓ Rapport : ${path.relative(process.cwd(), target)}`);
  }
  if (costUsd !== null) log(`✓ Coût réel (llm_usage) : ${costUsd.toFixed(3)} $ (juge estimé par ses jetons : ${judgeUsd.toFixed(3)} $, compté pour l'arrêt seulement) pour ${estimate.toFixed(3)} $ annoncés.`);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

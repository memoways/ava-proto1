/**
 * Campaign defects report (`npm run eval:campaign`), tests of 11–26 December 2026.
 *
 *   npm run eval:campaign -- --env sandbox-benoit --list                          (recent calls, free)
 *   npm run eval:campaign -- --env sandbox-benoit --session 1a2b3c4d               (measures only, judge planned: free)
 *   npm run eval:campaign -- … --confirm-cost --max-cost-usd 1                     (with the facts judge)
 *   npm run eval:campaign -- --env sandbox-benoit --latest 2 --confirm-cost …      (the two latest calls)
 *   npm run eval:campaign -- --synthesis                                           (cumulates output/eval-campaign/*.json)
 *
 * One real call becomes a short Markdown report of measured defects, most
 * frequent first, with the turns quoted. Nothing is replayed and nothing in the
 * game changes: the reply the player heard is measured with the S1 bench rules
 * (`conversationBench.ts`) and judged with the facts judge of `eval:facts`
 * (`factsBench.ts`: whole sheet + the register of facts), several turns per call.
 * Inputs the call did not record for a faithful replay are listed.
 *
 * Read-only: `sessions`, `session_summaries`, `embeddings`, `character_prompts`,
 * `conversation_turn_traces` (count), `llm_usage` (cost rows `llm_as_judge`).
 * Production refused. The judge runs only with `--confirm-cost` and a cap.
 * Reports hold the testers' words: output/eval-campaign/ (ignored by git) only.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { codeSha, fail, log, openEvalSession, readArgs, uuidRange } from "./session";
import { buildReplayTurns, previousHeardReplies, type RecordedCall, type RecordedSummary } from "@/services/callReplay";
import { measureBenchReply, type BenchSouvenir } from "@/services/conversationBench";
import { buildFactsJudgePrompt, parseFactsJudge, sheetTextForJudge, validateFactsFile, type FactsFile } from "@/services/factsBench";
import {
  CAMPAIGN_REPORT_VERSION,
  formatCampaignReport,
  formatCampaignSynthesis,
  rankDefects,
  souvenirChronology,
  type CampaignReport,
  type CampaignTurn,
} from "@/services/campaignDefects";

const USAGE = `npm run eval:campaign -- [options]
  --env SANDBOX             environnement des appels (défaut sandbox-benoit ; prod refusé)
  --list                    liste les appels récents (gratuit)
  --session ID|PRÉFIXE      un appel
  --latest N                les N appels les plus récents ayant au moins --min-turns répliques
  --min-turns N             défaut 3
  --confirm-cost            lance le juge des faits (avec --max-cost-usd) ; sinon mesures seules et coût annoncé
  --max-cost-usd X          plafond obligatoire du juge, pour toute la commande
  --file FICHIER            registre de faits (défaut docs/eval/faits_romed_20261208.json)
  --out DOSSIER             sortie (défaut output/eval-campaign, ignoré par git)
  --synthesis               cumule les rapports JSON de --out en une synthèse (comptes seulement)`;

/** Judge price (Sonnet class, per million tokens), for the estimate and the stop; the real cost comes from llm_usage. */
const JUDGE_INPUT_USD_PER_M = 3;
const JUDGE_OUTPUT_USD_PER_M = 15;
const JUDGE_MAX_TOKENS = 4_000;
/** Replies per judge call, as in eval:facts (13 ran out of answer tokens). */
const JUDGE_GROUP_SIZE = 7;
const CHARS_PER_TOKEN = 3.3;
const SOUVENIR_CODE = /\b[JS]-\d+\.\d+\b|\b(?:permanent|aujourd'hui)\.\d+\b/;
const SESSION_COLUMNS = "id, environment_id, started_at, locale, conversation_log, gm_post_turn_log, has_seen_film, user_posture_raw, orchestration_version_id, character_prompt_versions, character_speech_runtime, output_mode";

type Call = RecordedCall & { locale?: string | null };

function replyCount(log: unknown): number {
  return Array.isArray(log) ? log.filter((message: { role?: string; pipeline?: unknown }) => (message.role === "max" || message.role === "emma") && message.pipeline).length : 0;
}

function synthesis(outDir: string): void {
  if (!existsSync(outDir)) fail(`${outDir} n'existe pas.`);
  // Latest report per call, a judged one before a measures-only one (file names sort by time).
  const latest = new Map<string, CampaignReport>();
  for (const file of readdirSync(outDir).filter((name) => /^campaign-[0-9a-f]{8}-.*\.json$/.test(name)).sort()) {
    const report = JSON.parse(readFileSync(path.join(outDir, file), "utf8")) as CampaignReport;
    if (report.version !== CAMPAIGN_REPORT_VERSION) continue;
    const known = latest.get(report.session);
    if (!known || !report.dryRun || known.dryRun) latest.set(report.session, report);
  }
  if (!latest.size) fail(`Aucun rapport ${CAMPAIGN_REPORT_VERSION} dans ${outDir}.`);
  const target = path.join(outDir, "synthese.md");
  writeFileSync(target, formatCampaignSynthesis([...latest.values()]), "utf8");
  log(`✓ Synthèse de ${latest.size} appel(s) : ${path.relative(process.cwd(), target)}`);
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (args.has("help")) { log(USAGE); return; }
  const outDir = path.resolve(process.cwd(), args.get("out") ?? "output/eval-campaign");
  if (args.has("synthesis")) { synthesis(outDir); return; }

  const env = args.get("env") ?? "sandbox-benoit";
  const minTurns = Number(args.get("min-turns") ?? 3);
  const confirm = args.has("confirm-cost");
  const capArg = args.get("max-cost-usd");
  const cap = capArg === undefined ? null : Number(capArg.replace(",", "."));
  if (confirm && (cap === null || !Number.isFinite(cap) || cap <= 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");
  const registerFile = args.get("file") ?? "docs/eval/faits_romed_20261208.json";
  const facts = JSON.parse(readFileSync(path.resolve(process.cwd(), registerFile), "utf8")) as FactsFile;
  const registerErrors = validateFactsFile(facts);
  if (registerErrors.length) fail(`Registre invalide :\n- ${registerErrors.join("\n- ")}`);

  const evalSession = await openEvalSession(env);
  const { supabase } = evalSession;

  // Which calls.
  let calls: Call[] = [];
  if (args.has("list") || args.has("latest")) {
    const { data, error } = await supabase.from("sessions").select(SESSION_COLUMNS)
      .eq("environment_id", evalSession.environment).order("started_at", { ascending: false }).limit(40);
    if (error) fail(`Lecture des sessions refusée : ${error.message}`);
    const playable = ((data ?? []) as unknown as Call[]).filter((call) => replyCount(call.conversation_log) >= minTurns);
    if (args.has("list")) {
      for (const call of playable.slice(0, 15)) log(`  ${call.id.slice(0, 8)} · ${call.started_at.slice(0, 16)} · ${call.locale ?? "?"} · ${replyCount(call.conversation_log)} répliques · ${call.output_mode ?? "?"}`);
      await evalSession.close();
      return;
    }
    const latest = Number(args.get("latest"));
    if (!Number.isInteger(latest) || latest < 1 || latest > 10) fail("--latest : 1 à 10.");
    calls = playable.slice(0, latest);
  } else {
    const sessionArg = args.get("session");
    if (!sessionArg) fail(`--session, --latest ou --list requis.\n\n${USAGE}`);
    const range = sessionArg.length >= 36 ? [sessionArg, sessionArg] as const : uuidRange(sessionArg);
    if (!range) fail(`Identifiant de session illisible : ${sessionArg}`);
    const { data, error } = await supabase.from("sessions").select(SESSION_COLUMNS).gte("id", range[0]).lte("id", range[1]).limit(2);
    if (error) fail(`Lecture de la session refusée : ${error.message}`);
    if (data?.length !== 1) fail(`Session ${sessionArg} introuvable ou ambiguë dans ${env}.`);
    calls = data as unknown as Call[];
  }
  if (!calls.length) fail(`Aucun appel d'au moins ${minTurns} répliques dans ${env}.`);
  for (const call of calls) if (call.environment_id !== evalSession.environment) fail(`La session ${call.id} appartient à ${call.environment_id}.`);

  const [{ getGameplaySettings }, pipeline, { loadCharacterPrompt }, { EVAL_COST_FEATURE_KEYS, sumUsageCost }, { callLLMWithUsage }] = await Promise.all([
    import("@/services/settingsService"),
    import("@/services/evalJudgePipeline"),
    import("@/services/characterPromptService"),
    import("@/services/evalJudgeHeadless"),
    import("@/services/openRouterLLM"),
  ]);
  const summaryEvery = getGameplaySettings().RAG_SUMMARY_EVERY_N_TURNS ?? 4;
  const sheets = new Map<string, string>();
  const sheetFor = async (character: "max" | "emma") => {
    if (!sheets.has(character)) {
      const { characterContext } = await pipeline.resolveEvalCharacterContext(character === "max" ? "Max" : "Emma");
      const sheet = await loadCharacterPrompt(characterContext.characterId);
      if (!sheet) fail(`Fiche ${character} introuvable dans ${env}.`);
      sheets.set(character, sheetTextForJudge(sheet as unknown as Record<string, unknown>));
    }
    return sheets.get(character)!;
  };
  const register = (character: string) => facts.questions.filter((question) => question.character === character);
  const registerChars = (character: string) => register(character).reduce((sum, fact) => sum + JSON.stringify(fact).length, 0);

  // Measure every call first (free), then plan the judge.
  const reports: CampaignReport[] = [];
  for (const call of calls) {
    const { data: summaries } = await supabase.from("session_summaries").select("character_key, summary, last_turn, updated_at").eq("session_id", call.id);
    const turns = buildReplayTurns(call, { summaries: (summaries ?? []) as RecordedSummary[], summaryEvery });
    const ids = [...new Set(turns.flatMap((turn) => turn.souvenirIds ?? []))];
    const { data: chunks, error: chunkError } = ids.length
      ? await supabase.from("embeddings").select("id, content, source_table, source_id, character_id").in("id", ids)
      : { data: [], error: null };
    if (chunkError) fail(`Lecture des souvenirs refusée : ${chunkError.message}`);
    const byId = new Map((chunks ?? []).map((chunk) => [chunk.id, chunk]));
    const { count: traces, error: traceError } = await supabase.from("conversation_turn_traces").select("id", { count: "exact", head: true }).eq("session_id", call.id);

    const measured: CampaignTurn[] = turns.map((turn) => {
      const souvenirs: BenchSouvenir[] | null = turn.souvenirIds
        ? turn.souvenirIds.filter((id) => byId.has(id)).map((id) => {
          const chunk = byId.get(id)!;
          return { id, content: chunk.content, source_table: chunk.source_table, source_id: chunk.source_id, character_id: chunk.character_id, label: chunk.content.match(SOUVENIR_CODE)?.[0] ?? chunk.content.slice(0, 30).replace(/\s+/g, " ") };
        })
        : null;
      const notes = [...turn.notes];
      const lost = (turn.souvenirIds ?? []).filter((id) => !byId.has(id)).length;
      if (lost) notes.push({ key: "souvenirs_text", status: "missing", detail: `${lost} souvenir(s) introuvable(s) dans l'index actuel (réindexé ?)` });
      if (!call.character_speech_runtime?.[turn.character]) notes.push({ key: "speech_runtime", status: "missing", detail: "instantané de parole absent" });
      const reply = turn.original.heard || turn.original.generated;
      const scenario = { userMessage: turn.userMessage, souvenirs, expect: { note: "" }, history: turn.history, character: turn.character };
      return {
        turn: turn.turn, character: turn.character, question: turn.userMessage, reply, status: turn.original.status,
        measure: measureBenchReply(reply, scenario, previousHeardReplies(turn)),
        souvenirOrder: souvenirChronology(reply, souvenirs), verdict: null, judgeError: null, notes,
      };
    });
    reports.push({
      version: CAMPAIGN_REPORT_VERSION, date: new Date().toISOString().slice(0, 10), session: call.id, env: evalSession.environment,
      startedAt: call.started_at, locale: call.locale ?? null, codeSha: codeSha(), dryRun: !confirm, judgeModel: null,
      register: { file: registerFile, version: facts.version, facts: facts.questions.length },
      estimateUsd: 0, costUsd: null, turnTraces: traceError ? null : traces ?? 0, turns: measured,
    });
    log(`✓ ${call.id.slice(0, 8)} · ${call.started_at.slice(0, 16)} · ${measured.length} réplique(s) mesurée(s)`);
  }

  // Judge plan: groups of replies of one character, whole sheet + register each time.
  const groups = reports.flatMap((report) => (["max", "emma"] as const).flatMap((character) => {
    const own = report.turns.filter((turn) => turn.character === character && turn.reply.trim());
    const out: Array<{ report: CampaignReport; character: "max" | "emma"; turns: CampaignTurn[] }> = [];
    for (let start = 0; start < own.length; start += JUDGE_GROUP_SIZE) out.push({ report, character, turns: own.slice(start, start + JUDGE_GROUP_SIZE) });
    return out;
  }));
  const groupUsd = async (group: typeof groups[number]) => {
    const inputChars = (await sheetFor(group.character)).length + registerChars(group.character) + 3_000
      + group.turns.reduce((sum, turn) => sum + turn.question.length + turn.reply.length + 80, 0);
    return (inputChars / CHARS_PER_TOKEN) * JUDGE_INPUT_USD_PER_M / 1e6 + 300 * group.turns.length * JUDGE_OUTPUT_USD_PER_M / 1e6;
  };
  let estimate = 0;
  for (const group of groups) estimate += await groupUsd(group);
  estimate = Number((estimate * 1.15).toFixed(4));
  for (const report of reports) report.estimateUsd = Number((estimate * report.turns.length / Math.max(1, reports.reduce((sum, item) => sum + item.turns.length, 0))).toFixed(4));
  log(`• juge des faits : ${groups.length} appel(s) pour ${groups.reduce((sum, group) => sum + group.turns.length, 0)} répliques · coût annoncé ≈ ${estimate.toFixed(3)} $${cap !== null ? ` · plafond ${cap.toFixed(2)} $` : " · non lancé (ajouter --confirm-cost --max-cost-usd X)"}`);
  if (confirm && estimate > cap!) fail(`Estimation ${estimate.toFixed(3)} $ au-dessus du plafond ${cap!.toFixed(2)} $.`, 2);

  const startedAt = new Date().toISOString();
  if (confirm) {
    let judgeUsd = 0;
    const judgeModel = pipeline.EVAL_DEFAULT_JUDGE_MODEL;
    for (const group of groups) {
      if (judgeUsd + await groupUsd(group) > cap!) { log(`✖ Plafond atteint (${judgeUsd.toFixed(3)} $ estimés) : juge arrêté.`); break; }
      group.report.judgeModel = judgeModel;
      const labelled = group.turns.map((turn) => ({ label: `T${turn.turn}`, turn }));
      const prompt = buildFactsJudgePrompt({
        characterName: group.character === "max" ? "Max" : "Emma", sheetText: await sheetFor(group.character), register: register(group.character),
        replies: labelled.map(({ label, turn }) => ({ label, text: turn.reply, question: turn.question })),
      });
      let groupError: string | null = "non jugé";
      for (let attempt = 1; attempt <= 3 && groupError; attempt += 1) {
        try {
          const answer = await callLLMWithUsage([{ role: "system", content: prompt }], {
            model: judgeModel, temperature: 0, max_tokens: JUDGE_MAX_TOKENS, feature_key: pipeline.EVAL_FEATURE_KEY, timeoutMs: 180_000,
          });
          judgeUsd += ((answer.usage?.prompt_tokens ?? 0) * JUDGE_INPUT_USD_PER_M + (answer.usage?.completion_tokens ?? 0) * JUDGE_OUTPUT_USD_PER_M) / 1e6;
          const verdicts = parseFactsJudge(answer.content, labelled.map(({ label }) => label));
          if (verdicts) {
            for (const { label, turn } of labelled) turn.verdict = verdicts.find((verdict) => verdict.id === label) ?? null;
            groupError = null;
          } else {
            groupError = `réponse illisible (fin : ${answer.finishReason ?? "?"})`;
            log(`    ⚠ juge illisible, essai ${attempt}`);
          }
        } catch (caught) {
          groupError = caught instanceof Error ? caught.message : String(caught);
          log(`    ⚠ juge : ${groupError}`);
          await new Promise((resolve) => setTimeout(resolve, /429|rate/i.test(groupError ?? "") ? 20_000 : 3_000));
        }
      }
      if (groupError) for (const turn of group.turns) turn.judgeError = groupError;
      log(`  ${group.report.session.slice(0, 8)} · ${group.character} · tours ${group.turns.map((turn) => turn.turn).join(", ")} · ${groupError ? `✖ ${groupError}` : `${group.turns.filter((turn) => turn.verdict?.contradictions.length).length} réplique(s) contredite(s)`}`);
    }
    // Real cost of the whole command, read back from llm_usage (judge rows are written a little later).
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
    const total = actual ? actual.usd : judgeUsd;
    const judged = reports.reduce((sum, report) => sum + report.turns.filter((turn) => turn.verdict || turn.judgeError).length, 0) || 1;
    for (const report of reports) report.costUsd = Number((total * report.turns.filter((turn) => turn.verdict || turn.judgeError).length / judged).toFixed(4));
    log(`✓ Coût réel (llm_usage) : ${total.toFixed(3)} $ pour ${estimate.toFixed(3)} $ annoncés.`);
  }
  await evalSession.close();

  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (const report of reports) {
    const base = path.join(outDir, `campaign-${report.session.slice(0, 8)}-${stamp}${report.dryRun ? "-mesures" : ""}`);
    writeFileSync(`${base}.json`, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    writeFileSync(`${base}.md`, formatCampaignReport(report), "utf8");
    const top = rankDefects(report.turns, report.locale).slice(0, 3).map((defect) => `${defect.label} ×${defect.count}`).join(" · ");
    log(`✓ ${path.relative(process.cwd(), base)}.md${top ? ` — ${top}` : ""}`);
  }
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

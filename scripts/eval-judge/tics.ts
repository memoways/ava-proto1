/**
 * Bible des réponses — outil de mesure des tics, lot 1 (28 November).
 *
 *   npm run eval:tics -- --envs sandbox-ulrich,sandbox-romed,sandbox-benoit --since 2026-11-19 --until 2026-11-28T23:59
 *   npm run eval:tics -- --mode controle [--sheet-compression full] [--repeats 2]          (dry-run by default)
 *   npm run eval:tics -- --mode controle --confirm-cost --max-cost-usd 0.40
 *   npm run eval:tics -- … --baseline output/eval-judge/tics-….json
 *
 * Mode « appels »: reads `sessions` (read-only, sandboxes only), heard text, and
 * counts the tics of every reply with `src/services/replyTics.ts`; openings apart.
 * The same calls give the variety measures (`src/services/conversationVariety.ts`:
 * repetition inside and across calls, closeness of the two voices, « IA » formulas),
 * written to docs/eval/variete_<date>_appels.md; scripted lines of the app are left out.
 * Each call gets the sheet level it most likely played (saved setting, else the
 * default of that time), flagged uncertain when the setting history is unknown.
 *
 * Mode « contrôle »: replays the 30 control questions of the matière
 * (`ticsControlQuestions.json`, session and turn) as isolated turns with the real
 * heard history of their call, through the live chain (`processPRD4Turn`, real
 * RAG, proxy-llm), Game Master off, at the requested sheet level, N passes.
 * Dry-run unless `--confirm-cost` and a `--max-cost-usd` cap are given.
 *
 * Raw output goes to output/eval-judge/ (ignored by git); a Markdown summary goes
 * to docs/eval/tics_<date>_<mode>.md (versioned history of measures). Nothing is
 * written in the database by this script (proxy-llm logs its own `llm_usage` rows).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import { scriptedLineTexts } from "./scriptedLines";
import {
  aggregateTics,
  compareTicsSummaries,
  extractCallLines,
  formatTicsReport,
  measureCallLines,
  normalizeTicText,
  REPLY_TICS_VERSION,
  attributeSheetLevel,
  type CallLine,
  type MeasuredLine,
  type SheetSettingRow,
  type TicsSummary,
} from "@/services/replyTics";
import { formatLengthReport } from "@/services/replyLength";
import { formatVarietyReport, measureVariety, type ConversationVariety, type VarietyCall } from "@/services/conversationVariety";
import type { WrittenCharacter } from "@/services/characterSettings";
import type { ConversationMessage, RuntimeCharacter } from "@/types";

const USAGE = `npm run eval:tics -- [options]
  --mode appels|controle     défaut appels
  --envs a,b,c|all           sandboxes (défaut sandbox-ulrich ; all = toutes ; prod refusé)
  --locale fr|all            langue des appels (défaut fr : les règles sont écrites pour le français)
  --since DATE --until DATE  période des appels (started_at, UTC ; défaut depuis 2026-11-19)
  --character all|max|emma   personnages comptés (défaut all)
  --from-raw FICHIER         recompte une sortie brute déjà enregistrée, sans base
  --questions FICHIER        questions de contrôle (défaut scripts/eval-judge/ticsControlQuestions.json)
  --play-env SANDBOX         environnement où rejouer le contrôle (défaut sandbox-ulrich)
  --sheet-compression L      niveau de fiche du contrôle : current|guidelines|full (défaut full)
  --repeats N                passages par question (défaut 2)
  --dry-run                  contrôle : reconstruit et annonce le coût, aucun appel (défaut)
  --confirm-cost             contrôle : appels réels (avec --max-cost-usd)
  --max-cost-usd X           plafond obligatoire des appels réels
  --baseline FICHIER         compare avec une mesure brute précédente
  --out DOSSIER              sorties brutes (défaut output/eval-judge)
  --report FICHIER|none      résumé Markdown (défaut docs/eval/tics_<date>_<mode>.md)
  --variety-report FICHIER|none  mode appels : mesures de variété (défaut docs/eval/variete_<date>_appels.md)
  --label TEXTE              libellé de la mesure dans le résumé`;

const SHEET_LEVEL_LABELS: Record<string, string> = { current: "Actuel", guidelines: "Consignes entières", full: "Fiche entière" };
/** Cost of one reply by sheet level (bench of 28 November, proxy-llm, gpt-5.6-luna). */
const COST_PER_REPLY_USD: Record<string, number> = { current: 0.0013, guidelines: 0.0027, full: 0.0042 };

interface RawMeasure {
  mode: "appels" | "controle";
  version: string;
  capturedAt: string;
  label: string | null;
  params: Record<string, unknown>;
  costUsd: number | null;
  sheetLevels: string[];
  summary: TicsSummary;
  lines: MeasuredLine[];
  variety?: ConversationVariety;
}

interface ControlQuestion { id: number; character: WrittenCharacter; env: string; session: string; turn: number; question: string }

interface SessionRow {
  id: string;
  environment_id: string;
  started_at: string;
  conversation_log: unknown;
  has_seen_film?: string | null;
  locale?: string | null;
}

const isoDay = () => new Date().toISOString().slice(0, 10);

function writeJson(file: string, value: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

/** Re-measures saved lines with the current rules (same calls, same order). */
function remeasure(lines: MeasuredLine[]): MeasuredLine[] {
  const calls = new Map<string, MeasuredLine[]>();
  for (const line of lines) {
    const key = `${line.env}/${line.session}/${(line as MeasuredLine & { pass?: number }).pass ?? 0}`;
    calls.set(key, [...(calls.get(key) ?? []), line]);
  }
  return [...calls.values()].flatMap((own) => {
    const sheet = new Map(own.map((line) => [line.character, { level: line.sheetLevel ?? null, certain: line.sheetLevelCertain ?? false }]));
    const extra = own.map((line) => ({ pass: (line as MeasuredLine & { pass?: number }).pass, controlId: (line as MeasuredLine & { controlId?: number }).controlId }));
    return measureCallLines(own.map((line): CallLine => ({
      character: line.character, turn: line.turn, kind: line.kind, question: line.question, text: line.text, timestamp: line.timestamp,
    })), { env: own[0].env, session: own[0].session, sheetLevelFor: (character) => sheet.get(character) ?? { level: null, certain: false } })
      .map((line, index) => ({ ...line, ...Object.fromEntries(Object.entries(extra[index]).filter(([, value]) => value !== undefined)) }));
  });
}

// ------------------------------------------------------------------ calls

async function readCalls(envs: string[], since: string, until: string | null, locale: string): Promise<{ rows: SessionRow[]; settings: Map<string, SheetSettingRow[]> }> {
  const rows: SessionRow[] = [];
  const settings = new Map<string, SheetSettingRow[]>();
  for (const env of envs) {
    if (env === "prod") fail("Production refusée.");
    const session = await openEvalSession(env);
    let query = session.supabase.from("sessions")
      .select("id, environment_id, started_at, conversation_log, has_seen_film, locale")
      .eq("environment_id", env).gte("started_at", since).order("started_at");
    if (until) query = query.lte("started_at", until);
    const { data, error } = await query;
    if (error) fail(`${env} : lecture des sessions refusée (${error.message})`);
    rows.push(...((data ?? []) as SessionRow[]).filter((row) => locale === "all" || (row.locale ?? "fr") === locale));
    const { data: setting } = await session.supabase.from("admin_settings")
      .select("environment_id, value, updated_at").eq("key", "ava_character_sheet_compression").in("environment_id", [env, "prod"]);
    settings.set(env, (setting ?? []) as SheetSettingRow[]);
    log(`✓ ${env} : ${data?.length ?? 0} sessions lues`);
    await session.close();
  }
  return { rows, settings };
}

function measureRows(rows: SessionRow[], settings: Map<string, SheetSettingRow[]>, character: string): { lines: MeasuredLine[]; uncertain: string[] } {
  const uncertain: string[] = [];
  const lines = rows.flatMap((row) => {
    const startedAt = Date.parse(row.started_at);
    const reasons = new Map<RuntimeCharacter, ReturnType<typeof attributeSheetLevel>>();
    const measured = measureCallLines(extractCallLines((Array.isArray(row.conversation_log) ? row.conversation_log : []) as ConversationMessage[]), {
      env: row.environment_id, session: row.id,
      sheetLevelFor: (who) => {
        if (!reasons.has(who)) reasons.set(who, attributeSheetLevel(settings.get(row.environment_id) ?? [], row.environment_id, who, startedAt));
        const found = reasons.get(who)!;
        return { level: found.level, certain: found.certain };
      },
    });
    for (const [who, found] of reasons) {
      if (!found.certain && measured.some((line) => line.kind === "reply" && line.character === who)) uncertain.push(`\`${row.id.slice(0, 8)}\` (${who === "max" ? "Max" : "Emma"}, ${row.started_at.slice(0, 16)}) : ${found.reason}`);
    }
    return measured;
  });
  return { lines: character === "all" ? lines : lines.filter((line) => line.character === character), uncertain };
}

/** Calls of the variety measures: the model's words only, so scripted lines of the app are left out. */
async function varietyCalls(lines: MeasuredLine[], rows: SessionRow[]): Promise<{ calls: VarietyCall[]; scripted: number }> {
  const scriptedTexts = await scriptedLineTexts();
  const startedAt = new Map(rows.map((row) => [row.id, Date.parse(row.started_at)]));
  const calls = new Map<string, VarietyCall>();
  let scripted = 0;
  for (const line of lines) {
    if (line.kind === "reply" && scriptedTexts.has(normalizeTicText(line.text))) { scripted += 1; continue; }
    const call = calls.get(line.session) ?? { env: line.env, session: line.session, startedAt: startedAt.get(line.session) ?? line.timestamp, lines: [] };
    call.lines.push(line);
    calls.set(line.session, call);
  }
  return { calls: [...calls.values()], scripted };
}

function sheetLevelSummary(lines: MeasuredLine[]): string[] {
  const counts = new Map<string, { replies: number; uncertain: number }>();
  for (const line of lines.filter((item) => item.kind === "reply")) {
    const key = `${line.character === "max" ? "Max" : "Emma"} ${SHEET_LEVEL_LABELS[line.sheetLevel ?? ""] ?? "inconnu"}`;
    const entry = counts.get(key) ?? { replies: 0, uncertain: 0 };
    entry.replies += 1;
    if (!line.sheetLevelCertain) entry.uncertain += 1;
    counts.set(key, entry);
  }
  return [...counts.entries()].map(([key, value]) => `${key} : ${value.replies} répliques${value.uncertain ? ` (dont ${value.uncertain} incertaines)` : ""}`);
}

// ---------------------------------------------------------------- control

async function runControl(args: Map<string, string>): Promise<{ lines: MeasuredLine[]; costUsd: number | null; notes: string[]; params: Record<string, unknown>; sheetLevels: string[]; dryRun: boolean }> {
  const questionsFile = path.resolve(process.cwd(), args.get("questions") ?? "scripts/eval-judge/ticsControlQuestions.json");
  const questions = (JSON.parse(readFileSync(questionsFile, "utf8")) as { questions: ControlQuestion[] }).questions;
  const character = args.get("character") ?? "all";
  const chosen = questions.filter((item) => character === "all" || item.character === character);
  const repeats = Number(args.get("repeats") ?? 2);
  const playEnv = args.get("play-env") ?? "sandbox-ulrich";
  const { normalizeSheetCompressionLevel } = await import("@/agents/sheetCompression");
  const levelArg = args.get("sheet-compression") ?? "full";
  const level = normalizeSheetCompressionLevel(levelArg);
  if (level !== levelArg) fail(`--sheet-compression inconnu : ${levelArg}`);
  if (!Number.isInteger(repeats) || repeats < 1) fail("--repeats invalide");
  if (playEnv === "prod" || chosen.some((item) => item.env === "prod")) fail("Production refusée.");
  const confirm = args.has("confirm-cost");
  const dryRun = !confirm || args.has("dry-run");
  const capArg = args.get("max-cost-usd");
  const cap = capArg === undefined ? null : Number(capArg.replace(",", "."));
  if (confirm && (cap === null || !Number.isFinite(cap) || cap <= 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");

  // 1. Rebuild every question from its call (heard text, real history up to the question).
  const byEnv = new Map<string, ControlQuestion[]>();
  for (const item of chosen) byEnv.set(item.env, [...(byEnv.get(item.env) ?? []), item]);
  type Rebuilt = ControlQuestion & { history: ConversationMessage[]; userMessage: string; hasSeenFilm: string | null; timeElapsedSeconds: number; heardQuestion: string };
  const rebuilt: Rebuilt[] = [];
  const problems: string[] = [];
  for (const [env, own] of byEnv) {
    const session = await openEvalSession(env);
    const { data, error } = await session.supabase.from("sessions").select("id, environment_id, started_at, conversation_log, has_seen_film").in("id", own.map((item) => item.session));
    if (error) fail(`${env} : lecture des sessions refusée (${error.message})`);
    const { projectDeliveredConversation } = await import("@/services/responseDelivery");
    for (const item of own) {
      const row = (data ?? []).find((candidate) => candidate.id === item.session) as SessionRow | undefined;
      if (!row) { problems.push(`#${item.id} : session ${item.session} introuvable dans ${env}`); continue; }
      const heard = projectDeliveredConversation((Array.isArray(row.conversation_log) ? row.conversation_log : []) as ConversationMessage[]);
      let turn = 0;
      const index = heard.findIndex((message) => message.role === "user" && ++turn === item.turn);
      if (index < 0) { problems.push(`#${item.id} : tour ${item.turn} absent de ${item.session.slice(0, 8)}`); continue; }
      const userMessage = heard[index].content.trim();
      const comparable = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (!comparable(userMessage).includes(comparable(item.question).slice(0, 40))) problems.push(`#${item.id} : le tour ${item.turn} ne contient plus la question attendue`);
      const firstAt = heard[0]?.timestamp ?? heard[index].timestamp;
      rebuilt.push({
        ...item, history: heard.slice(0, index), userMessage, heardQuestion: userMessage,
        hasSeenFilm: row.has_seen_film ?? null, timeElapsedSeconds: Math.max(0, Math.round((heard[index].timestamp - firstAt) / 1000)),
      });
    }
    await session.close();
  }
  for (const problem of problems) log(`  ✖ ${problem}`);
  if (problems.length) fail(`${problems.length} question(s) de contrôle non reconstruites.`);
  const perReply = COST_PER_REPLY_USD[level];
  const calls = rebuilt.length * repeats;
  const estimate = Number((calls * perReply * 1.15).toFixed(4));
  log(`• ${rebuilt.length} questions reconstruites (Max ${rebuilt.filter((item) => item.character === "max").length}, Emma ${rebuilt.filter((item) => item.character === "emma").length}) × ${repeats} passages = ${calls} répliques · niveau ${SHEET_LEVEL_LABELS[level]} · rejeu sur ${playEnv}`);
  log(`• Coût annoncé ≈ ${estimate.toFixed(2)} $ (${perReply} $ par réplique + 15 % de marge pour le RAG et les reprises ; Game Master coupé)${cap !== null ? ` · plafond ${cap.toFixed(2)} $` : ""}`);
  const params = { questionsFile: path.relative(process.cwd(), questionsFile), playEnv, sheetCompression: level, repeats, questions: rebuilt.length, estimateUsd: estimate };
  const notes = [
    "Tour isolé : historique réel entendu de l'appel jusqu'à la question, sans mémoire structurée (pas de fuite des tours suivants), Game Master coupé (pas de guidage du tour précédent), RAG réel.",
    `Questions jouées sur ${playEnv} avec la fiche et les réglages actuels de cet environnement, quel que soit l'environnement d'origine de l'appel.`,
  ];
  if (dryRun) {
    log(confirm ? "✓ --dry-run : aucun appel parti." : "✓ Dry-run (défaut) : aucun appel parti. Appels réels : --confirm-cost --max-cost-usd X");
    return { lines: [], costUsd: null, notes, params: { ...params, dryRun: true, rebuilt: rebuilt.map(({ history, ...rest }) => ({ ...rest, historyMessages: history.length })) }, sheetLevels: [SHEET_LEVEL_LABELS[level]], dryRun: true };
  }
  if (estimate > cap!) fail(`Estimation ${estimate.toFixed(2)} $ au-dessus du plafond ${cap!.toFixed(2)} $.`, 2);

  // 2. Play.
  const session = await openEvalSession(playEnv);
  const [pipeline, runner, { processPRD4Turn }, { EVAL_COST_FEATURE_KEYS, sumUsageCost }] = await Promise.all([
    import("@/services/evalJudgePipeline"),
    import("@/services/evalJudgeRunner"),
    import("@/services/prd4Orchestrator"),
    import("@/services/evalJudgeHeadless"),
  ]);
  const live = pipeline.snapshotLiveSettings();
  const config = { ...runner.buildCompareConfigs(live, { variant: "optimized_v3", snapshotJson: "" }, { variant: "optimized_v3", snapshotJson: "" }).configs[0], gmMode: "off" as const, sheetCompression: level };
  const startedAt = new Date().toISOString();
  const readActual = async () => {
    const { data, error } = await session.supabase.from("llm_usage").select("cost_usd,status")
      .gte("created_at", startedAt).in("feature_key", [...EVAL_COST_FEATURE_KEYS]).is("session_id", null);
    if (error) throw new Error(error.message);
    return sumUsageCost(data ?? []);
  };
  let stop = false;
  process.on("SIGINT", () => { if (stop) process.exit(130); stop = true; log("\n⏸ Arrêt demandé : fin de la réplique en cours."); });
  const lines: MeasuredLine[] = [];
  let spentEstimate = 0;
  for (let pass = 1; pass <= repeats && !stop; pass += 1) {
    for (const item of rebuilt) {
      if (stop) break;
      if (spentEstimate + perReply > cap!) { stop = true; log(`✖ Plafond estimé atteint (${spentEstimate.toFixed(3)} $) : arrêt.`); break; }
      const { characterKey, characterContext } = await pipeline.resolveEvalCharacterContext(item.character === "max" ? "Max" : "Emma");
      let reply = "";
      let error: string | null = null;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const turn = await processPRD4Turn({
            sessionId: null, conversationHistory: item.history, userMessage: item.userMessage, userRole: null,
            hasSeenFilm: item.hasSeenFilm, timeElapsedSeconds: item.timeElapsedSeconds, characterContext, turnIndex: item.turn,
            sheetCompression: level,
            evaluationOverrides: { ...pipeline.buildEvalTurnOverrides(config, characterKey), gmMode: "off", conversationMemory: null },
          });
          turn.postTurnPromise.catch(() => {}); turn.labelPromise.catch(() => {});
          if (turn.characterError && /429|rate/i.test(turn.characterError) && attempt < 3) { log("  ⏳ 429 : attente 20 s"); await new Promise((resolve) => setTimeout(resolve, 20_000)); continue; }
          reply = turn.maxResponse;
          error = turn.characterError ?? null;
          break;
        } catch (caught) {
          error = caught instanceof Error ? caught.message : String(caught);
          if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 5_000));
        }
      }
      spentEstimate += perReply;
      const previousReplies = extractCallLines(item.history).filter((line) => line.kind === "reply").map((line) => line.text);
      // Repetition looks at the real earlier replies of the call.
      const measured = measureCallLines([
        ...previousReplies.map((text, index): CallLine => ({ character: item.character, turn: index + 1, kind: "reply", question: "", text, timestamp: 0 })),
        { character: item.character, turn: item.turn, kind: "reply", question: item.userMessage, text: reply, timestamp: Date.now() },
      ], { env: item.env, session: item.session, sheetLevelFor: () => ({ level, certain: true }) }).at(-1)!;
      const line = { ...measured, pass, controlId: item.id, ...(error ? { error } : {}) } as MeasuredLine;
      lines.push(line);
      log(`  p${pass} #${String(item.id).padStart(2)} ${item.character} · ${line.tics.join(", ") || "aucun tic"}${error ? ` · ✖ ${error}` : ""}`);
    }
  }
  let actual = await readActual().catch(() => null);
  for (let waited = 0; actual && actual.pendingCalls > 0 && waited < 150_000; waited += 10_000) {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    actual = await readActual().catch(() => actual);
  }
  await session.close();
  if (stop) notes.push("Mesure incomplète (arrêt ou plafond).");
  return { lines, costUsd: actual?.usd ?? spentEstimate, notes, params, sheetLevels: [SHEET_LEVEL_LABELS[level]], dryRun: false };
}

// ------------------------------------------------------------------- main

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (args.has("help")) { log(USAGE); return; }
  let mode = (args.get("mode") ?? "appels") as RawMeasure["mode"];
  if (mode !== "appels" && mode !== "controle") fail(`--mode inconnu : ${mode}\n\n${USAGE}`);
  const outDir = path.resolve(process.cwd(), args.get("out") ?? "output/eval-judge");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  let lines: MeasuredLine[];
  let corpus: string[];
  let notes: string[] = [];
  let params: Record<string, unknown>;
  let costUsd: number | null = null;
  let sheetLevels: string[];
  let dryRun = false;
  let callRows: SessionRow[] = [];

  const fromRaw = args.get("from-raw");
  if (fromRaw) {
    const raw = JSON.parse(readFileSync(path.resolve(process.cwd(), fromRaw), "utf8")) as RawMeasure;
    lines = remeasure(raw.lines);
    mode = raw.mode; // a recount keeps the mode of the measure it reads
    params = { ...raw.params, fromRaw, remeasuredFrom: raw.version };
    costUsd = raw.costUsd;
    sheetLevels = raw.sheetLevels;
    corpus = [`Recompte de \`${fromRaw}\` (règles ${raw.version} → ${REPLY_TICS_VERSION}).`];
  } else if (mode === "appels") {
    const { ENVIRONMENTS } = await import("@/services/environmentContext");
    const envsArg = args.get("envs") ?? "sandbox-ulrich";
    const envs: string[] = envsArg === "all"
      ? ENVIRONMENTS.filter((env) => env.type === "sandbox").map((env) => env.id)
      : envsArg.split(",").map((value) => value.trim()).filter(Boolean);
    const locale = args.get("locale") ?? "fr";
    const since = args.get("since") ?? "2026-11-19";
    const until = args.get("until") ?? null;
    const character = args.get("character") ?? "all";
    if (!["all", "max", "emma"].includes(character)) fail(`--character inconnu : ${character}`);
    const { rows, settings } = await readCalls(envs, since, until, locale);
    callRows = rows;
    const measured = measureRows(rows, settings, character);
    lines = measured.lines;
    params = { envs, since, until, locale, character, sessions: rows.length };
    corpus = [
      `Appels : ${envs.map((env) => `\`${env}\``).join(", ")}, du ${since} au ${until ?? "dernier appel"} (started_at, UTC) ; ${rows.length} sessions${locale === "all" ? "" : ` en « ${locale} »`} lues. Production non lue.`,
      "Texte réellement entendu (la partie coupée d'une réplique interrompue est retirée) ; une ouverture (ligne sans question avant, ou début d'appel) est comptée à part.",
    ];
    sheetLevels = sheetLevelSummary(lines);
    notes.push(...measured.uncertain.map((item) => `Niveau de fiche incertain : ${item}.`));
  } else {
    const control = await runControl(args);
    dryRun = control.dryRun;
    lines = control.lines;
    params = control.params;
    costUsd = control.costUsd;
    sheetLevels = control.sheetLevels;
    notes = control.notes;
    corpus = [`Contrôle : ${params.questions} questions de \`${params.questionsFile}\` × ${params.repeats} passages, rejouées sur \`${params.playEnv}\`.`];
    if (dryRun) {
      const file = path.join(outDir, `tics-${stamp}-controle-dry-run.json`);
      writeJson(file, { mode, version: REPLY_TICS_VERSION, capturedAt: new Date().toISOString(), params });
      log(`✓ ${path.relative(process.cwd(), file)}`);
      return;
    }
  }

  const summary = aggregateTics(lines);
  const label = args.get("label") ?? null;
  let comparison: Parameters<typeof formatTicsReport>[0]["comparison"] = null;
  const baselineArg = args.get("baseline");
  if (baselineArg) {
    const baseline = JSON.parse(readFileSync(path.resolve(process.cwd(), baselineArg), "utf8")) as RawMeasure;
    let before = baseline.summary;
    if (baseline.version !== REPLY_TICS_VERSION) {
      before = aggregateTics(remeasure(baseline.lines));
      notes.push(`Référence \`${baselineArg}\` recomptée avec les règles ${REPLY_TICS_VERSION} (elle avait ${baseline.version}).`);
    }
    const compared = compareTicsSummaries(before, summary);
    comparison = { label: `\`${baselineArg}\`${baseline.label ? ` (${baseline.label})` : ""}`, ...compared };
  }

  let variety: ConversationVariety | undefined;
  let scripted = 0;
  if (mode === "appels") {
    const built = await varietyCalls(lines, callRows);
    variety = measureVariety(built.calls);
    scripted = built.scripted;
  }
  const raw: RawMeasure = { mode, version: REPLY_TICS_VERSION, capturedAt: new Date().toISOString(), label, params, costUsd, sheetLevels, summary, lines, ...(variety ? { variety } : {}) };
  const rawFile = path.join(outDir, `tics-${stamp}-${mode}.json`);
  writeJson(rawFile, raw);
  log(`✓ Sortie brute : ${path.relative(process.cwd(), rawFile)}`);

  const report = `${formatTicsReport({
    title: `Tics des répliques — ${mode === "appels" ? "appels réels" : "questions de contrôle"}${label ? ` (${label})` : ""}`,
    date: isoDay(), mode, corpus: [...corpus, `Sortie brute : \`${path.relative(process.cwd(), rawFile)}\` (non versionnée).`],
    sheetLevels, costUsd, summary, comparison, notes,
    examples: mode === "controle" ? lines : undefined,
  })}\n${formatLengthReport(lines)}`;
  process.stdout.write(report);
  const reportArg = args.get("report");
  if (reportArg !== "none") {
    let target = path.resolve(process.cwd(), reportArg ?? `docs/eval/tics_${isoDay().replace(/-/g, "")}_${mode}.md`);
    for (let index = 2; !reportArg && existsSync(target); index += 1) target = target.replace(/(?:_\d+)?\.md$/, `_${index}.md`);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, report, "utf8");
    log(`✓ Résumé : ${path.relative(process.cwd(), target)}`);
  }
  const varietyArg = args.get("variety-report");
  if (variety && varietyArg !== "none") {
    const varietyReport = formatVarietyReport({
      title: `Variété des conversations — appels réels${label ? ` (${label})` : ""}`, date: isoDay(), variety,
      corpus: [...corpus, `Répliques fixes de l'application retirées : ${scripted}. Sortie brute : \`${path.relative(process.cwd(), rawFile)}\` (non versionnée).`],
    });
    process.stdout.write(`\n${varietyReport}`);
    const target = path.resolve(process.cwd(), varietyArg ?? `docs/eval/variete_${isoDay().replace(/-/g, "")}_appels.md`);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, varietyReport, "utf8");
    log(`✓ Variété : ${path.relative(process.cwd(), target)}`);
  }
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));

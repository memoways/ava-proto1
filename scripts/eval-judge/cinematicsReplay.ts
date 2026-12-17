/**
 * Cinematics plan, lot 5: replays the overlay cinematic selection of past turns, without any character call, and
 * measures it against the testers' feedback. Selection, guards and settings are read as they are; nothing is written
 * in the database (admin_settings writes are refused, production is refused).
 *
 * Two layers per turn: « pipeline » (guards with the cinematics played before this turn, then the
 * selector) and « selector » (same selector on every video of the character not played yet, rules lifted).
 * Not replayed: time left in the reply, extract priority, a cinematic still on screen.
 *
 * Cinematics-souvenirs lot 3: `--rules souvenirs` turns `MEMORY_LINK` on in memory: the souvenirs sent on each turn are read
 * from the conversation log (`pipeline.prompt.souvenirRefs`), the souvenir level picks without any call, the
 * chronological guard filters the selector's candidates and its answer. « souvenirCovered » counts the turns whose
 * souvenir has a cinematic for the character, and how many show it.
 *
 * Cinematics-souvenirs lot 5: `--rules recit` turns `RECOUNT_SPACING` on in memory (shorter spacing while the day told
 * continues the day told at the last cinematic).
 * Lot 7: `--rules regex,strong,ambiance,rotation,ratings` turns the switches on in memory (nothing is saved);
 * `--labels <brouillon.json>` lays the draft labels over the videos read (nothing is written); `--path unseen`
 * replays the sessions as if the film had not been seen; `--spacing N` replaces the cinematic spacing.
 * Variety counts leave the replayed session out, so its own ratings never help it.
 *
 * Usage:
 *   npm run eval:cinematics -- --build            (rebuild the corpus from cinematic_feedback and the journal)
 *   npm run eval:cinematics -- --dry-run          (cost estimate, no model call)
 *   npm run eval:cinematics -- [--runs 2] [--pause 1500] [--max-cost 0.3] [--out report.json] [--env sandbox-ulrich]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { codeSha, fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const corpusFile = args.get("corpus") ?? "docs/eval/cinematiques_corpus.json";
const annotationsFile = args.get("annotations") ?? "docs/eval/cinematiques_annotations.json";
const runs = Math.max(1, Number(args.get("runs") ?? 2));
const pauseMs = Math.max(0, Number(args.get("pause") ?? 1500));
const maxCostUsd = Number(args.get("max-cost") ?? 0.3);
const outFile = args.get("out");
const environment = args.get("env") ?? "sandbox-ulrich";
const ruleNames = (args.get("rules") ?? "").split(",").map((name) => name.trim()).filter(Boolean);
const RULES: Record<string, string> = { ambiance: "AMBIANCE_LINK", souvenirs: "MEMORY_LINK", recit: "RECOUNT_SPACING" };
const unknownRules = ruleNames.filter((name) => !RULES[name]);
if (unknownRules.length) fail(`Réglages inconnus : ${unknownRules.join(", ")} (${Object.keys(RULES).join(", ")})`);
const switches = Object.fromEntries(ruleNames.map((name) => [RULES[name], true]));
const labelsFile = args.get("labels");
const pathOverride = args.get("path") as "seen" | "unseen" | undefined;
/** Generous: quality is measured here, the call's own deadline (5 s at most) is reported apart. */
const BENCH_TIMEOUT_MS = 15_000;

const session = await openEvalSession(environment);
const [bench, overlay, director, eligibility, selectionRules, feedbackBoard, settings, llm, { getVideoTriggersCached }, { characterDisplayName }, { experiencePathFromFilmAnswer }, memoryLink] = await Promise.all([
  import("@/services/cinematicsBench"),
  import("@/services/overlayVideoSelector"),
  import("@/services/experienceDirector"),
  import("@/services/videoEligibility"),
  import("@/services/cinematicSelectionRules"),
  import("@/services/cinematicFeedbackBoard"),
  import("@/services/settingsService"),
  import("@/services/openRouterLLM"),
  import("@/services/videoTriggerService"),
  import("@/services/characterConversation"),
  import("@/services/experienceFrame"),
  import("@/services/cinematicMemoryLink"),
]);
const recountSpacing = await import("@/services/cinematicRecountSpacing");
type Corpus = import("@/services/cinematicsBench").BenchCorpus;
type Case = import("@/services/cinematicsBench").BenchCase;
type Row = import("@/services/cinematicsBench").BenchRow;
type Log = import("@/services/cinematicsBench").LogEntry[];
type Video = import("@/services/videoTriggerService").VideoTriggerRow;

/** Untyped read access: these tables are queried by the bench only. */
type Result = PromiseLike<{ data: unknown; error: { message: string } | null }>;
interface Query extends Result { in: (column: string, values: readonly string[]) => Query; order: (column: string) => Query }
const db = session.supabase as unknown as { from: (table: string) => { select: (columns: string) => Query } };
async function read<T>(query: Result, label: string): Promise<T[]> {
  const { data, error } = await query;
  if (error) fail(`${label} : ${error.message}`);
  return (data ?? []) as T[];
}

async function loadLogs(ids: readonly string[]): Promise<Map<string, { environment: string; log: Log }>> {
  const found = await read<{ id: string; environment_id: string; conversation_log: Log | null }>(
    db.from("sessions").select("id, environment_id, conversation_log").in("id", [...ids]), "sessions");
  return new Map(found.map((row) => [row.id, { environment: row.environment_id, log: row.conversation_log ?? [] }]));
}

async function buildCorpus(): Promise<Corpus> {
  const all = await read<import("@/services/cinematicFeedbackBoard").FeedbackRecord>(
    db.from("cinematic_feedback").select(feedbackBoard.FEEDBACK_COLUMNS).order("created_at"), "cinematic_feedback");
  // This bench replays the cinematics only: a rated film extract is neither expected nor to avoid here.
  const rows = feedbackBoard.splitExtractRows(all, await getVideoTriggersCached()).cinematics;
  const ids = [...new Set(rows.map((row) => row.session_id))];
  const logs = await loadLogs(ids);
  const events = await read<{ session_id: string; turn_index: number; turn_id: string | null; event_type: string; character_key: string | null; payload: Record<string, unknown> }>(
    db.from("experience_events").select("session_id, turn_index, turn_id, event_type, character_key, payload")
      .in("session_id", ids).in("event_type", ["cinematic_recommended", "cinematic_blocked"]).order("turn_index"), "experience_events");
  const cancelled = new Set(events.filter((event) => event.payload.blockedReason === "transition_cancelled").map((event) => event.turn_id));
  const annotations = JSON.parse(readFileSync(annotationsFile, "utf8"));
  const corpus = bench.buildCinematicsCorpus({
    rows,
    annotations,
    builtAt: new Date().toISOString(),
    sessions: ids.flatMap((id) => {
      const found = logs.get(id);
      if (!found) { log(`ℹ session ${id.slice(0, 8)} introuvable`); return []; }
      const own = events.filter((event) => event.session_id === id);
      return [{
        id,
        environment: found.environment,
        character: own.some((event) => event.character_key === "emma") ? "emma" as const : "max" as const,
        turns: found.log.filter((entry) => entry.role === "user").length,
        plays: own.filter((event) => event.event_type === "cinematic_recommended" && !cancelled.has(event.turn_id) && typeof event.payload.videoId === "string")
          .map((event) => ({ turn: event.turn_index, videoId: event.payload.videoId as string })),
      }];
    }),
  });
  writeFileSync(corpusFile, `${JSON.stringify(corpus, null, 1)}\n`);
  return corpus;
}

const corpus: Corpus = args.get("build") ? await buildCorpus() : JSON.parse(readFileSync(corpusFile, "utf8"));
log(`Corpus : ${corpus.cases.length} tours, ${corpus.sessions.length} sessions, ${corpus.feedback.rows} lignes de retour`);

const stored = (await getVideoTriggersCached()) as Video[];
if (!stored.length) fail("Aucune vidéo lisible.");
const drafts = new Map<string, { themes: string[]; emotions: string[]; stakes: string[] }>(labelsFile
  ? (JSON.parse(readFileSync(labelsFile, "utf8")).entries as Array<{ video: { id: string }; draft: { labels?: { themes: string[]; emotions: string[]; stakes: string[] } } }>)
    .flatMap((entry) => entry.draft.labels ? [[entry.video.id, entry.draft.labels] as const] : [])
  : []);
const videos = stored.map((video) => {
  const labels = drafts.get(video.id);
  return labels ? { ...video, themes: [...new Set([...(video.themes ?? []), ...labels.themes])], emotions: labels.emotions, stakes: labels.stakes } : video;
});
const own = settings.getVideoTriggerSettings();
const triggers = { ...own, ...(args.get("spacing") ? { MIN_TURNS_BETWEEN: Number(args.get("spacing")) } : {}) };
const model = settings.getLLMSettings().LLM_MODEL_GM;
const logs = await loadLogs(corpus.sessions.map((item) => item.id));
const filmAnswers = new Map((await read<{ id: string; has_seen_film: string | null }>(
  db.from("sessions").select("id, has_seen_film").in("id", corpus.sessions.map((item) => item.id)), "sessions"))
  .map((row) => [row.id, experiencePathFromFilmAnswer(row.has_seen_film)]));
const title = (id: string) => videos.find((video) => video.id === id)?.title ?? id.slice(0, 8);

interface Prepared {
  item: Case;
  input: import("@/services/overlayVideoSelector").OverlaySelectionInput;
  layers: Record<"pipeline" | "selector", { blocked: string | null; candidates: Video[]; memory: import("@/services/cinematicMemoryLink").MemoryCinematicPlan<Video> | null }>;
  stages: Array<{ videoId: string; stage: string; detail: string | null }>;
}

const prepared: Prepared[] = [];
const coverable = new Map<string, string[]>();
let unreadable = 0;
let recountTurns = 0;
for (const item of corpus.cases) {
  const history = logs.get(item.sessionId)?.log ?? [];
  const exchange = bench.locateExchange(history, item.turn, item.replyExcerpt);
  if (!exchange) { unreadable += 1; continue; }
  const plays = corpus.sessions.find((entry) => entry.id === item.sessionId)!.plays.filter((play) => play.turn < item.turn);
  const played = plays.map((play) => play.videoId);
  const lastVideoTurn = plays.length ? Math.max(...plays.map((play) => play.turn)) : null;
  // Lot 5 (`--rules recit`): the day told at the last cinematic and now, for the shorter spacing while the story continues.
  const dayAt = (refs: readonly string[] | undefined) => memoryLink.toldDay(memoryLink.ownMemoryRefs(refs, item.character));
  const previousDay = lastVideoTurn != null ? dayAt(bench.locateExchange(history, lastVideoTurn)?.souvenirRefs) : null;
  const spacing = recountSpacing.effectiveCinematicSpacing({ ...triggers, RECOUNT_SPACING: switches.RECOUNT_SPACING === true },
    { previous: previousDay, current: dayAt(exchange.souvenirRefs) });
  if (spacing.recount) recountTurns += 1;
  const playable = videos.filter((video) => Boolean(video.video_url));
  const eligible = eligibility.selectEligibleVideos(playable, { currentCharacter: item.character, playedVideoIds: played });
  const guard = (video: Video) => director.validateDirectorDecision(
    { labels: { themes: [], topics: [], intentions: [] }, nextTurnGuidance: null, memoryDelta: null, action: { type: "cinematic", videoId: video.id, reason: "bench", confidence: 1 } },
    {
      configPublished: true, resultIsCurrent: true, cinematicsEnabled: true,
      currentCharacter: item.character, userTurn: item.turn, playedVideoIds: played,
      availableVideoIds: playable.map((entry) => entry.id), eligibleVideoIds: eligible.map((entry) => entry.id),
      lastVideoTurn,
      minimumVideoTurn: triggers.ENABLED ? triggers.MIN_TURNS_BEFORE_FIRST : Number.MAX_SAFE_INTEGER,
      minimumTurnsBetweenVideos: spacing.minBetween, maximumVideosPerSession: triggers.MAX_PER_SESSION,
    });
  const plan = selectionRules.planCinematicTurn({ switches, userText: exchange.userText, replyText: exchange.replyText,
    path: pathOverride ?? filmAnswers.get(item.sessionId) ?? null });
  const allowed = playable.filter((video) => guard(video).accepted);
  const sentRefs = memoryLink.ownMemoryRefs(exchange.souvenirRefs, item.character);
  coverable.set(item.id, eligible.filter((video) => (video.memory_refs ?? []).some((ref) => sentRefs.includes(ref))).map((video) => video.id));
  const memoryPlan = (candidates: Video[]) => plan.memoryLink ? memoryLink.planMemoryCinematics(candidates, { character: item.character, sentRefs,
    replyText: exchange.replyText, characterName: characterDisplayName(item.character) }) : null;
  const pipelineMemory = memoryPlan(allowed);
  const selectorMemory = memoryPlan(eligible);
  const offered = (candidates: Video[], memory: ReturnType<typeof memoryPlan>) => memory ? memoryLink.memorySelectorCandidates(memory, plan.ambiance) : candidates;
  const input = {
    replyText: exchange.replyText,
    userMessage: exchange.userText,
    characterName: characterDisplayName(item.character),
    candidates: eligible,
    ambiance: plan.ambiance,
    recentExchanges: overlay.recentOverlayExchanges(exchange.history, { userMessage: exchange.userText, replyText: exchange.replyText }),
  };
  const stages = [...item.expected, ...(item.missed?.expectedVideoIds ?? [])].map((videoId) => {
    const video = playable.find((entry) => entry.id === videoId);
    const forCharacter = Boolean(video && eligibility.videoAvailableForCharacter(video, item.character));
    const reason = video ? guard(video).blockedReason : "cinematic_unavailable";
    const stage = bench.targetStage({
      forCharacter, alreadyPlayed: played.includes(videoId), guardReason: reason,
      inPrompt: overlay.orderOverlayCandidates(allowed, exchange.replyText).some((entry) => entry.id === videoId),
    });
    return { videoId, stage, detail: stage === "guard" ? reason : null };
  });
  prepared.push({
    item, input, stages, 
    layers: {
      pipeline: {
        // The reason is read on a video the character could still show: the others only say « ineligible ».
        blocked: allowed.length ? null : `no_allowed_video:${eligible[0] ? guard(eligible[0]).blockedReason : "ineligible"}`,
        candidates: offered(allowed, pipelineMemory),
        memory: pipelineMemory,
      },
      selector: { blocked: input.candidates.length ? null : "no_candidates", candidates: offered(input.candidates, selectorMemory), memory: selectorMemory },
    },
  });
}
if (unreadable) log(`ℹ ${unreadable} tours sans réplique lisible, écartés`);
if (switches.RECOUNT_SPACING) log(`Écart pendant un récit : ${recountTurns} tours suivent le jour de la dernière cinématique`);

// ── Cost, announced before any call ────────────────────────────────────────

const callKey = (entry: Prepared, candidates: readonly Video[]) =>
  `${entry.item.id}|${overlay.orderOverlayCandidates([...candidates], entry.input.replyText).map((video) => video.id).join(",")}`;
const promptChars = new Map<string, number>();
for (const entry of prepared) {
  for (const layer of ["pipeline", "selector"] as const) {
    const { blocked, candidates, memory } = entry.layers[layer];
    if (blocked || memory?.souvenir || !candidates.length) continue;
    promptChars.set(callKey(entry, candidates), overlay.buildOverlaySelectorMessages({ ...entry.input, candidates }).reduce((sum, message) => sum + message.content.length, 0));
  }
}
const price = feedbackBoard.STRUCTURING_PRICE;
const estimate = bench.estimateBenchCostUsd([...promptChars.values()], runs, price, overlay.OVERLAY_SELECTOR_MAX_TOKENS);
log(`${videos.length} vidéos, modèle ${model}, ${promptChars.size} appels × ${runs} passages, coût estimé ≤ ${estimate.toFixed(3)} $`);
if (args.get("dry-run")) { await session.close(); process.exit(0); }
if (estimate > maxCostUsd) fail(`Coût estimé au-delà de ${maxCostUsd} $ (--max-cost).`);

// ── Replay ─────────────────────────────────────────────────────────────────

const rows: Row[] = [];
let inputTokens = 0;
let outputTokens = 0;
let calls = 0;
for (let run = 0; run < runs; run += 1) {
  const answers = new Map<string, import("@/services/overlayVideoSelector").OverlaySelection>();
  for (const entry of prepared) {
    for (const layer of ["pipeline", "selector"] as const) {
      const { blocked, candidates, memory } = entry.layers[layer];
      if (blocked) { rows.push({ caseId: entry.item.id, layer, run, status: blocked, picked: null, latencyMs: null }); continue; }
      if (memory?.souvenir) { rows.push({ caseId: entry.item.id, layer, run, status: "selected", picked: memory.souvenir.video.id, latencyMs: 0, link: "souvenir" }); continue; }
      if (!candidates.length) { rows.push({ caseId: entry.item.id, layer, run, status: "no_candidates", picked: null, latencyMs: null }); continue; }
      const key = callKey(entry, candidates);
      let selection = answers.get(key);
      for (let attempt = 0; !selection || (selection.status === "error" && attempt < 3); attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, selection ? 20_000 : pauseMs));
        calls += 1;
        selection = await overlay.selectOverlayVideo({ ...entry.input, candidates, timeoutMs: BENCH_TIMEOUT_MS }, async (messages, options) => {
          const out = await llm.callLLMWithUsage(messages, {
            model, temperature: 0, max_tokens: overlay.OVERLAY_SELECTOR_MAX_TOKENS, reasoning: false, disableReasoning: true,
            timeoutMs: options.timeoutMs, signal: options.signal, feature_key: "eval_cinematic_selection",
          });
          inputTokens += out.usage?.prompt_tokens ?? 0;
          outputTokens += out.usage?.completion_tokens ?? 0;
          if (args.get("trace") && /"ambiance"/.test(out.content)) log(`ambiance → ${out.content.replace(/\s+/g, " ")}`);
          return out.content;
        });
      }
      answers.set(key, selection);
      const level = memory && selection.status === "selected" ? memoryLink.memoryLevelOfSelection(memory, selection) : null;
      if (level && "reason" in level) {
        rows.push({ caseId: entry.item.id, layer, run, status: "memory_link_refused", picked: null, latencyMs: selection.latencyMs, detail: level.reason });
        continue;
      }
      if (level) { rows.push({ caseId: entry.item.id, layer, run, status: "selected", picked: selection.status === "selected" ? selection.videoId : null, latencyMs: selection.latencyMs, link: level.level }); continue; }
      rows.push({ caseId: entry.item.id, layer, run, status: selection.status, picked: selection.status === "selected" ? selection.videoId : null, latencyMs: selection.latencyMs,
        ...("detail" in selection && selection.detail ? { detail: selection.detail } : {}),
        ...(selection.status === "selected" && selection.link ? { link: selection.link } : {}) });
    }
  }
  log(`✓ passage ${run + 1}/${runs}`);
}

const costUsd = (inputTokens * price.input + outputTokens * price.output) / 1e6;
const summary = {
  date: new Date().toISOString(), code: codeSha(), environment, model, runs, corpus: corpus.feedback,
  turns: prepared.length, unreadable, recountTurns, calls, inputTokens, outputTokens, costUsd,
  rules: ruleNames, labels: labelsFile ?? null, path: pathOverride ?? "session",
  settings: { enabled: triggers.ENABLED, minTurnsBeforeFirst: triggers.MIN_TURNS_BEFORE_FIRST, minTurnsBetween: triggers.MIN_TURNS_BETWEEN, maxPerSession: triggers.MAX_PER_SESSION },
  pipeline: bench.cinematicsMeasures(corpus, rows, "pipeline", coverable),
  selector: bench.cinematicsMeasures(corpus, rows, "selector", coverable),
  souvenirTurns: [...coverable.values()].filter((ids) => ids.length).length,
};
// Labelled turns only: where each wanted video stops, and what was picked instead. No text is written.
const labelled = prepared.filter((entry) => entry.item.expected.length || entry.item.avoid.length || entry.item.missed).map((entry) => ({
  case: entry.item.id,
  kind: entry.item.expected.length ? "expected" : entry.item.avoid.length ? "avoid" : `missed_${entry.item.missed!.missed}`,
  wanted: entry.stages.map((stage) => ({ video: title(stage.videoId), stage: stage.stage, detail: stage.detail })),
  avoid: entry.item.avoid.map(title),
  pipeline: rows.filter((row) => row.caseId === entry.item.id && row.layer === "pipeline").map((row) => row.picked ? title(row.picked) : row.status),
  selector: rows.filter((row) => row.caseId === entry.item.id && row.layer === "selector").map((row) => row.picked ? title(row.picked) : row.status),
}));
const named = (variety: typeof summary.selector.variety) => ({ ...variety, top3: variety.top3.map(([id, count]) => [title(id), count]) });
const report = { summary: { ...summary, pipeline: { ...summary.pipeline, variety: named(summary.pipeline.variety) }, selector: { ...summary.selector, variety: named(summary.selector.variety) } }, labelled, rows };
process.stdout.write(`${JSON.stringify(report.summary, null, 1)}\n${JSON.stringify(labelled, null, 1)}\n`);
if (outFile) writeFileSync(outFile, `${JSON.stringify(report, null, 1)}\n`);
log(`✓ ${rows.length} rejeux, ${calls} appels, ${costUsd.toFixed(3)} $`);
if (session.blockedSettingsWrites.length) log(`ℹ ${session.blockedSettingsWrites.length} écriture(s) admin_settings refusée(s)`);
await session.close();

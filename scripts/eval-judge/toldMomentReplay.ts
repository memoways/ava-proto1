/**
 * « L'image suit le moment raconté »: replays the rated cinematics (and one whole call) before and after `TOLD_MOMENT`.
 *
 *  - before: the overlay rules in force (souvenir sent + shared word, then the selector), as set in the environment;
 *  - lot1: the moment told, its extract (« pas vu »), its cinematic, else an unanchored cinematic chosen by the same selector;
 *  - after: the shipped rule (`src/services/toldMoment.ts`, lot 2): the unanchored cinematic only when nothing is told, and a quote
 *    shortened in the middle accepted. Same model answers as lot1, so the difference is the rule alone.
 * Each replay starts from the videos already played before the turn. Good videos lost (rated 4-5, no longer chosen) are counted
 * on both sides: the selector alone does not always pick again what it picked in the call. Read-only, paid model calls.
 *
 *   npx vite-node --config scripts/eval-judge/vite.config.ts scripts/eval-judge/toldMomentReplay.ts -- --out report.json [--since 2026-12-12] [--full 91d34773] [--texts player|sheets|admin] [--only note|appel] [--turns 2,6] [--repeat 5] [--skip-before] [--proposals docs/propositions_textes_videos.md] [--dry-run]
 *
 * --proposals: each turn is asked three times with the rule in force: today's sheets, the sheets completed by the sentences of the
 * table (first column: start of the video id, fourth: sentence), then today's sheets again. The last one is the control: what the
 * model alone changes from one run to the next. Nothing is written in the sheets. Implies --skip-before, and no lot1.
 * --texts: what describes a moment. `player` (shipped): video sheets + souvenirs sent this turn; `sheets`: video sheets only;
 * `admin`: souvenir texts of the RAG index, which a player's browser cannot read (reference only).
 * Not replayed: spacing, time left in the reply, a video still on screen. The report holds conversation excerpts: keep it out of the repository.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { ToldMoment } from "@/services/toldMoment";
import { fail, log, openEvalSession, readArgs, uuidRange } from "./session";

const args = readArgs(process.argv.slice(2));
const out = args.get("out") ?? fail("--out est requis.");
const since = args.get("since") ?? "2026-12-12";
const fullPrefix = args.get("full");
const texts = (args.get("texts") ?? "player") as "player" | "sheets" | "admin";
const only = args.get("only");
const turns = args.get("turns")?.split(",").map(Number);
const proposalsPath = args.get("proposals");
const skipBefore = args.has("skip-before") || Boolean(proposalsPath);
const repeat = Number(args.get("repeat") ?? 1);
const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [{ getVideoTriggersCached }, settings, { callLLMWithUsage }, { loadMemoryTexts }, eligibility, told, link, overlay, rules, extracts, bench, { experiencePathFromFilmAnswer }, { characterDisplayName }] = await Promise.all([
  import("@/services/videoTriggerService"), import("@/services/settingsService"), import("@/services/openRouterLLM"),
  import("@/services/memoryTexts"), import("@/services/videoEligibility"), import("@/services/toldMoment"), import("@/services/cinematicMemoryLink"),
  import("@/services/overlayVideoSelector"), import("@/services/cinematicSelectionRules"), import("@/services/extractSelection"),
  import("@/services/cinematicsBench"), import("@/services/experienceFrame"), import("@/services/characterConversation"),
]);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = session.supabase as any;
async function read<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) fail(error.message);
  return (data ?? []) as T[];
}
// The model quota is shared with live calls: a replay during a call would cut the character's replies.
async function refuseDuringCall() {
  const live = await read(db.from("voice_turn_events").select("id").gte("created_at", new Date(Date.now() - 5 * 60_000).toISOString()).limit(1));
  if (live.length) fail("Un appel a eu lieu il y a moins de 5 minutes : rejeu arrêté.");
}
await refuseDuringCall();

const videos = await getVideoTriggersCached();
const proposals = new Map(proposalsPath ? readFileSync(proposalsPath, "utf8").split("\n").flatMap((line): Array<[string, string]> => {
  const cells = line.split("|").map((cell) => cell.trim());
  const id = /^`([0-9a-f]{8})`$/.exec(cells[1] ?? "")?.[1];
  return id && cells[4] ? [[id, cells[4]]] : [];
}) : []);
const proposedVideos = videos.map((video) => { const sentence = proposals.get(video.id.slice(0, 8)); return sentence ? { ...video, context: sentence } : video; });
if (proposalsPath) {
  const filled = videos.filter((video) => proposals.has(video.id.slice(0, 8)));
  if (filled.length !== proposals.size || filled.some((video) => video.context?.trim() || video.description?.trim())) fail("--proposals : une phrase vise une vidéo absente ou déjà décrite.");
}
const memoryTexts = await loadMemoryTexts();
if (memoryTexts.status !== "ready") fail(`Souvenirs illisibles : ${memoryTexts.status}`);
const souvenirText = (ref: string) => (memoryTexts.byRef.get(ref) ?? []).map((part) => `${part.title} — ${part.body}`).join(" ");
const model = settings.getLLMSettings().LLM_MODEL_GM;
const triggers = settings.getVideoTriggerSettings();

type Rating = { session_id: string; video_id: string; turn_index: number; score: number | null };
const last = new Map<string, Rating>();
for (const row of await read<Rating>(db.from("cinematic_feedback").select("session_id,video_id,turn_index,score,created_at").eq("kind", "rating").gte("created_at", since).order("created_at")))
  if (row.score != null) last.set(`${row.session_id}|${row.video_id}`, row);
let full: string | null = null;
if (fullPrefix) {
  const range = uuidRange(fullPrefix) ?? fail("--full : identifiant de session invalide.");
  full = (await read<{ id: string }>(db.from("sessions").select("id").gte("id", range[0]).lte("id", range[1])))[0]?.id ?? fail("Session introuvable.");
}
type Entry = { role: string; content: string; delivery?: { turnIndex?: number; character?: string }; pipeline?: { prompt?: { souvenirRefs?: string[] } } };
const ids = [...new Set([...[...last.values()].map((row) => row.session_id), ...(full ? [full] : [])])];
const sessions = new Map((await read<{ id: string; active_character: string; has_seen_film: string | null; conversation_log: Entry[] }>(
  db.from("sessions").select("id,active_character,has_seen_film,conversation_log").in("id", ids))).map((row) => [row.id, row]));
const events = await read<{ session_id: string; turn_index: number; turn_id: string | null; event_type: string; payload: Record<string, unknown> }>(
  db.from("experience_events").select("session_id,turn_index,turn_id,event_type,payload").in("session_id", ids).in("event_type", ["cinematic_recommended", "cinematic_blocked"]).order("turn_index"));
const cancelled = new Set(events.filter((event) => event.payload.blockedReason === "transition_cancelled").map((event) => event.turn_id));
const playsOf = (id: string) => events.filter((event) => event.session_id === id && event.event_type === "cinematic_recommended" && !cancelled.has(event.turn_id) && typeof event.payload.videoId === "string")
  .map((event) => ({ turn: event.turn_index, videoId: event.payload.videoId as string }));

function turnOf(id: string, index: number) {
  const row = sessions.get(id);
  const entries = row?.conversation_log ?? [];
  const at = entries.findIndex((entry) => entry.role !== "user" && entry.delivery?.turnIndex === index);
  if (!row || at < 0) return null;
  const character = entries[at].delivery?.character ?? row.active_character;
  return { user: entries.slice(0, at).reverse().find((entry) => entry.role === "user")?.content ?? "", reply: entries[at].content ?? "", character,
    sentRefs: link.ownMemoryRefs(entries[at].pipeline?.prompt?.souvenirRefs, character), history: entries.slice(0, at + 1), path: experiencePathFromFilmAnswer(row.has_seen_film) };
}
type Turn = NonNullable<ReturnType<typeof turnOf>>;
const usage = { calls: 0, input: 0, output: 0 };
/** Exact last answer of the model, kept in the report: a refused quote can only be explained by what was really answered. */
let lastRaw = "";
const ask = (max_tokens: number, feature_key: string) => async (messages: Array<{ role: "system" | "user" | "assistant"; content: string }>, options: { signal?: AbortSignal; timeoutMs: number }) => {
  const answer = await callLLMWithUsage(messages, { model, temperature: 0, max_tokens, reasoning: false, disableReasoning: true, timeoutMs: options.timeoutMs, signal: options.signal, feature_key });
  usage.calls += 1; usage.input += answer.usage?.prompt_tokens ?? 0; usage.output += answer.usage?.completion_tokens ?? 0;
  lastRaw = answer.content;
  return answer.content;
};
/** Generous: quality is measured here; the latency of each answer is reported. */
const TIMEOUT_MS = 15_000;
/**
 * The shared bench limit (30 calls a minute) waits inside the call, so inside its timeout: the first replay of 17 Dec counted that
 * wait as a slow model. Calls leave at least this far apart, before the clock starts. One replay at a time.
 */
const PACE_MS = 2_200;
let lastCallAt = 0;
async function pace() {
  const wait = lastCallAt + PACE_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastCallAt = Date.now();
}
const title = (id: string | null | undefined) => videos.find((video) => video.id === id)?.title ?? null;
const withoutRefs = (list: typeof videos) => list.filter((video) => Boolean(video.video_url));

async function select(turn: Turn, candidates: typeof videos, ambiance: boolean) {
  if (candidates.length) await pace();
  return overlay.selectOverlayVideo({ replyText: turn.reply, userMessage: turn.user, characterName: characterDisplayName(turn.character), candidates, ambiance,
    recentExchanges: overlay.recentOverlayExchanges(turn.history, { userMessage: turn.user, replyText: turn.reply }), timeoutMs: TIMEOUT_MS }, ask(overlay.OVERLAY_SELECTOR_MAX_TOKENS, "eval_cinematic_selection"));
}
async function before(turn: Turn, allowed: typeof videos) {
  const plan = rules.planCinematicTurn({ switches: { ...triggers, TOLD_MOMENT: false } as never, userText: turn.user, replyText: turn.reply, path: turn.path });
  if (!plan.memoryLink) { const choice = await select(turn, allowed, plan.ambiance); return { videoId: choice.status === "selected" ? choice.videoId : null, level: "selector", ms: choice.latencyMs }; }
  const memory = link.planMemoryCinematics(allowed, { character: turn.character, sentRefs: turn.sentRefs, replyText: turn.reply, characterName: characterDisplayName(turn.character) });
  if (memory.souvenir) return { videoId: memory.souvenir.video.id, level: "souvenir", ms: 0 };
  const choice = await select(turn, link.memorySelectorCandidates(memory, plan.ambiance), plan.ambiance);
  if (choice.status !== "selected") return { videoId: null, level: choice.status, ms: choice.latencyMs };
  const level = link.memoryLevelOfSelection(memory, choice);
  return "level" in level ? { videoId: choice.videoId, level: level.level, ms: choice.latencyMs } : { videoId: null, level: level.reason, ms: choice.latencyMs };
}
function momentsOf(turn: Turn, catalog: typeof videos) {
  const sent = turn.sentRefs.map((ref) => ({ ref, text: souvenirText(ref) })).filter((memory) => memory.text);
  if (texts === "sheets") return told.storyMoments(catalog, turn.character);
  if (texts === "player") return told.storyMoments(catalog, turn.character, sent);
  return told.storyMoments(catalog, turn.character).map((moment) => ({ ...moment, text: moment.refs.map((ref) => souvenirText(ref).slice(0, 480)).join(" / ") }));
}
/** Lot 1 accepted a quote only in one go: what it would have read in the same answer. */
function asLot1(moment: ToldMoment, raw: string, reply: string): ToldMoment {
  if (moment.status !== "told") return moment;
  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  let cue = "";
  try { cue = String(JSON.parse(raw.match(/\{[\s\S]*\}/)![0]).replyCue ?? ""); } catch { /* counted as refused */ }
  return cue && plain(reply).includes(plain(cue)) ? moment : { status: "weak_link", latencyMs: moment.latencyMs };
}
async function after(turn: Turn, allowed: typeof videos, shown: string[], catalog = videos) {
  await pace();
  lastRaw = "";
  const moment = await told.identifyToldMoment({ replyText: turn.reply, userMessage: turn.user, characterName: characterDisplayName(turn.character), moments: momentsOf(turn, catalog), timeoutMs: TIMEOUT_MS }, ask(told.TOLD_MOMENT_MAX_TOKENS, "eval_told_moment"));
  const raw = lastRaw;
  const previous = asLot1(moment, raw, turn.reply);
  const base = { told: moment.status, refs: told.toldRefs(moment), cue: moment.status === "told" ? moment.replyCue : null, confidence: moment.status === "told" ? moment.confidence : null, detail: "detail" in moment ? moment.detail ?? null : null, ms: moment.latencyMs, raw };
  const usable = turn.path === "unseen" && !extracts.extractQuestionBlock(turn.user)
    ? catalog.filter((video) => extracts.extractUsability(video, { character: turn.character, shownVideoIds: shown, requireVerifiedTranscript: true }) === "usable") : [];
  const pick = (answer: ToldMoment) => {
    const extract = told.toldExtract(answer, usable);
    const cinematic = extract ? null : told.toldCinematic(answer, allowed);
    return extract ? { videoId: extract.video.id as string | null, level: "extract" } : cinematic ? { videoId: cinematic.video.id as string | null, level: "moment" } : null;
  };
  const now = pick(moment);
  const lot1 = pick(previous);
  if (proposalsPath && (now || !told.generalImageAllowed(moment))) return { ...base, ...(now ?? { videoId: null, level: moment.status === "told" ? "told_no_image" : "told_unknown" }), lot1: { videoId: null, level: "skipped", told: previous.status } };
  if (now && lot1) return { ...base, ...now, lot1: { ...lot1, told: previous.status } };
  const plan = rules.planCinematicTurn({ switches: { MEMORY_LINK: true }, userText: turn.user, replyText: turn.reply, path: turn.path });
  const choice = await select(turn, told.toldAmbianceCandidates(allowed, turn.character, plan.ambiance), plan.ambiance);
  const video = choice.status === "selected" ? videos.find((entry) => entry.id === choice.videoId) : null;
  const level = video && choice.status === "selected" ? told.toldAmbianceLevel(video, turn.character, choice.link) : null;
  const general = { videoId: level?.ok ? video!.id : null, level: level ? ("level" in level ? level.level : level.reason) : choice.status };
  return { ...base, ...(now ?? (told.generalImageAllowed(moment) ? general : { videoId: null, level: moment.status === "told" ? "told_no_image" : "told_unknown" })),
    lot1: { ...(lot1 ?? general), told: previous.status }, selectorMs: choice.latencyMs };
}

interface Job { kind: "note" | "appel"; id: string; index: number; score: number | null; shown: string | null }
const jobs: Job[] = [
  ...[...last.values()].filter((row) => title(row.video_id)).map((row): Job => ({ kind: "note", id: row.session_id, index: row.turn_index, score: row.score, shown: row.video_id })),
  ...(full ? sessions.get(full)!.conversation_log.flatMap((entry): Job[] => entry.role !== "user" && entry.delivery?.turnIndex ? [{ kind: "appel", id: full!, index: entry.delivery.turnIndex, score: null, shown: null }] : []) : []),
].filter((job) => (!only || job.kind === only) && (!turns || turns.includes(job.index))).flatMap((job) => Array.from({ length: repeat }, () => job));
log(`${jobs.length} répliques · modèle ${model} · textes ${texts}`);
if (args.has("dry-run")) { await session.close(); process.exit(0); }

type After = Awaited<ReturnType<typeof after>>;
type Row = Job & { before: Awaited<ReturnType<typeof before>> | null; after: After; proposed: After | null; control: After | null } & Record<string, unknown>;
const rows: Row[] = [];
let missing = 0;
for (const job of jobs) {
  if (rows.length % 20 === 19) await refuseDuringCall();
  const turn = turnOf(job.id, job.index);
  if (!turn) { missing += 1; continue; }
  const shown = playsOf(job.id).filter((play) => play.turn < job.index && play.videoId !== job.shown).map((play) => play.videoId);
  const allowedIn = (catalog: typeof videos) => eligibility.selectEligibleVideos(withoutRefs(catalog), { currentCharacter: turn.character as "max" | "emma", playedVideoIds: shown }).filter((video) => eligibility.videoNature(video) !== "extract");
  const allowed = allowedIn(videos);
  const was = skipBefore ? null : await before(turn, allowed);
  const is = await after(turn, allowed, shown);
  const proposed = proposalsPath ? await after(turn, allowedIn(proposedVideos), shown, proposedVideos) : null;
  const control = proposalsPath ? await after(turn, allowed, shown) : null;
  rows.push({ ...job, path: turn.path, user: turn.user, reply: turn.reply, sentRefs: turn.sentRefs, shownTitle: title(job.shown), before: was, beforeTitle: title(was?.videoId), after: is, afterTitle: title(is.videoId), proposed, proposedTitle: title(proposed?.videoId), control, controlTitle: title(control?.videoId) });
  writeFileSync(out, JSON.stringify(rows, null, 1));
}

const natureOf = (id: string | null) => { const video = videos.find((entry) => entry.id === id); return video ? eligibility.videoNature(video) : null; };
const rated = rows.filter((row) => row.kind === "note" && natureOf(row.shown) !== "extract");
/** Rated film extracts, never mixed with the cinematics. */
const ratedExtracts = rows.filter((row) => row.kind === "note" && natureOf(row.shown) === "extract");
const side = (pick: (row: Row) => { videoId: string | null; level: string } | null, group: Row[]) => {
  const count = { same: 0, other: 0, none: 0 };
  const levels: Record<string, number> = {};
  for (const row of group) { const choice = pick(row); if (!choice) continue; count[choice.videoId === row.shown ? "same" : choice.videoId ? "other" : "none"] += 1; if (choice.videoId) levels[choice.level] = (levels[choice.level] ?? 0) + 1; }
  return { ...count, levels };
};
const groups: Array<[string, (score: number) => boolean]> = [["0-1", (s) => s <= 1], ["2-3", (s) => s === 2 || s === 3], ["4-5", (s) => s >= 4]];
const ms = (values: number[]) => ({ median: bench.percentile(values, 0.5), p90: bench.percentile(values, 0.9) });
const summary = { texts, rated: rated.length, missing, ...usage,
  byScore: Object.fromEntries(groups.map(([name, test]) => { const group = rated.filter((row) => test(row.score!)); return [name, { turns: group.length, before: side((row) => row.before, group), lot1: side((row) => row.after.lot1, group), after: side((row) => row.after, group), ...(proposalsPath ? { proposed: side((row) => row.proposed, group), control: side((row) => row.control, group) } : {}) }]; })),
  extracts: { turns: ratedExtracts.length, after: side((row) => row.after, ratedExtracts), proposed: side((row) => row.proposed, ratedExtracts), control: side((row) => row.control, ratedExtracts) },
  ...(proposalsPath ? { changed: Object.fromEntries((["proposed", "control"] as const).map((name) => [name, {
    video: rows.filter((row) => row[name]!.videoId !== row.after.videoId).length, moment: rows.filter((row) => row[name]!.refs.join() !== row.after.refs.join()).length,
    statuses: rows.reduce<Record<string, number>>((all, row) => { all[row[name]!.told] = (all[row[name]!.told] ?? 0) + 1; return all; }, {}),
    ms: ms(rows.map((row) => row[name]!.ms)) }])) } : {}),
  statuses: rows.reduce<Record<string, number>>((all, row) => { all[row.after.told] = (all[row.after.told] ?? 0) + 1; return all; }, {}),
  toldMs: ms(rows.map((row) => row.after.ms)), beforeMs: ms(rows.flatMap((row) => row.before && row.before.ms ? [row.before.ms] : [])),
  call: rows.filter((row) => row.kind === "appel").map((row) => ({ turn: row.index, before: row.beforeTitle, lot1: title(row.after.lot1.videoId), told: row.after.refs, status: row.after.told, after: row.afterTitle, level: row.after.level, ...(proposalsPath ? { proposed: row.proposedTitle, proposedTold: row.proposed!.refs, control: row.controlTitle } : {}) })) };
process.stdout.write(`${JSON.stringify(summary, null, 1)}\n`);
await session.close();

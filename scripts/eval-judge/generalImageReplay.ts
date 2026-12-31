/**
 * The two exceptions to « no general image over a story » (31 Dec 2026), replayed on recorded calls. Read-only, paid model
 * calls (the cinematic selector, only on turns a rule newly opens).
 *
 * The moment told is read from the turn journal, never asked again: only the rule changes. Each call is walked in order, so a
 * cinematic added by a rule counts for the spacing, the per-call maximum, « extracts first » and is never shown again. Two
 * settings: fallback off, then on. Not replayed: time left in the reply, a video still on screen, the shorter spacing during
 * a story (`RECOUNT_SPACING`), another environment's rhythm settings. The report holds conversation excerpts: keep it out of the repository.
 *
 *   npx vite-node --config scripts/eval-judge/vite.config.ts scripts/eval-judge/generalImageReplay.ts -- --out dir [--since 2026-12-18] [--env sandbox-ulrich] [--dry-run]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const out = args.get("out") ?? fail("--out (dossier) est requis.");
const since = args.get("since") ?? "2026-12-18";
const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [{ getVideoTriggersCached }, settings, { callLLMWithUsage }, eligibility, told, link, overlay, rules, balance, playback, { experiencePathFromFilmAnswer }, { characterDisplayName }] = await Promise.all([
  import("@/services/videoTriggerService"), import("@/services/settingsService"), import("@/services/openRouterLLM"),
  import("@/services/videoEligibility"), import("@/services/toldMoment"), import("@/services/cinematicMemoryLink"),
  import("@/services/overlayVideoSelector"), import("@/services/cinematicSelectionRules"), import("@/services/unseenCinematicBalance"),
  import("@/services/videoPlayback"), import("@/services/experienceFrame"), import("@/services/characterConversation"),
]);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = session.supabase as any;
async function readAll<T>(query: () => { range(from: number, to: number): PromiseLike<{ data: unknown; error: { message: string } | null }> }): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1_000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) fail(error.message);
    rows.push(...((data ?? []) as T[]));
    if (((data ?? []) as T[]).length < 1_000) return rows;
  }
}
// The model quota is shared with live calls: a replay during a call would cut the character's replies.
async function refuseDuringCall() {
  const live = await readAll(() => db.from("voice_turn_events").select("id").gte("created_at", new Date(Date.now() - 5 * 60_000).toISOString()).order("id"));
  if (live.length) fail("Un appel a eu lieu il y a moins de 5 minutes : rejeu arrêté.");
}
await refuseDuringCall();

const videos = await getVideoTriggersCached();
const triggers = settings.getVideoTriggerSettings();
const model = settings.getLLMSettings().LLM_MODEL_GM;
type Payload = { blockedReason?: string; videoId?: string; source?: string; toldMoment?: { status?: string; refs?: string[] } };
type Event = { session_id: string; turn_index: number; turn_id: string | null; event_type: string; event_key: string; payload: Payload };
const events = await readAll<Event>(() => db.from("experience_events").select("session_id,turn_index,turn_id,event_type,event_key,payload")
  .gte("created_at", since).in("event_type", ["cinematic_recommended", "cinematic_blocked"]).order("created_at").order("id"));
const bySession = new Map<string, Event[]>();
for (const event of events) bySession.set(event.session_id, [...(bySession.get(event.session_id) ?? []), event]);
const concerned = [...bySession].filter(([, list]) => list.some((event) => event.payload.blockedReason === "overlay_told_moment_no_image" && event.payload.toldMoment?.status === "told"));
type Entry = { role: string; content: string; delivery?: { turnIndex?: number; character?: string } };
type Row = { id: string; active_character: string; has_seen_film: string | null; conversation_log: Entry[] };
const sessions = new Map<string, Row>();
for (let from = 0; from < concerned.length; from += 50) {
  const ids = concerned.slice(from, from + 50).map(([id]) => id);
  for (const row of await readAll<Row>(() => db.from("sessions").select("id,active_character,has_seen_film,conversation_log").in("id", ids).order("id"))) sessions.set(row.id, row);
}
const ratings = new Map<string, number[]>();
for (const row of await readAll<{ video_id: string; score: number | null }>(() => db.from("cinematic_feedback").select("video_id,score").eq("kind", "rating").order("created_at"))) {
  if (row.score != null) ratings.set(row.video_id, [...(ratings.get(row.video_id) ?? []), row.score]);
}

const cancelled = new Set(events.filter((event) => event.payload.blockedReason === "transition_cancelled").map((event) => event.turn_id));
const videoOf = (id: string | null | undefined) => videos.find((video) => video.id === id);
const isExtract = (id: string) => { const video = videoOf(id); return Boolean(video) && eligibility.videoNature(video!) === "extract"; };

const PACE_MS = 2_200;
let lastCallAt = 0;
let calls = 0;
const picks = new Map<string, { videoId: string | null; why: string }>();
async function pick(key: string, turn: { user: string; reply: string; character: string; history: Entry[] }, played: string[]) {
  const cacheKey = `${key}|${[...played].sort().join(",")}`;
  const cached = picks.get(cacheKey);
  if (cached) return cached;
  const allowed = eligibility.selectEligibleVideos(videos.filter((video) => Boolean(video.video_url)), { currentCharacter: turn.character as "max" | "emma", playedVideoIds: played })
    .filter((video) => eligibility.videoNature(video) !== "extract");
  const plan = rules.planCinematicTurn({ switches: { TOLD_MOMENT: true, PRESENTATION: "overlay" }, userText: turn.user, replyText: turn.reply, path: null });
  const candidates = told.toldAmbianceCandidates(allowed, turn.character, plan.ambiance);
  let result: { videoId: string | null; why: string } = { videoId: null, why: "no_candidates" };
  if (candidates.length) {
    if (calls % 20 === 19) await refuseDuringCall();
    const wait = lastCallAt + PACE_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCallAt = Date.now();
    calls += 1;
    const choice = await overlay.selectOverlayVideo({ replyText: turn.reply, userMessage: turn.user, characterName: characterDisplayName(turn.character as "max"), candidates, ambiance: plan.ambiance,
      recentExchanges: overlay.recentOverlayExchanges(turn.history as never, { userMessage: turn.user, replyText: turn.reply }), timeoutMs: 15_000 },
      async (messages, options) => (await callLLMWithUsage(messages, { model, temperature: 0, max_tokens: overlay.OVERLAY_SELECTOR_MAX_TOKENS, reasoning: false, disableReasoning: true,
        timeoutMs: options.timeoutMs, signal: options.signal, feature_key: "eval_cinematic_selection" })).content);
    if (choice.status !== "selected") result = { videoId: null, why: choice.status };
    else {
      const video = videoOf(choice.videoId)!;
      const level = told.toldAmbianceLevel(video, turn.character, choice.link);
      result = "reason" in level ? { videoId: null, why: level.reason } : { videoId: video.id, why: level.level };
    }
  }
  picks.set(cacheKey, result);
  return result;
}

type Line = { session: string; turn: number; character: string; user: string; reply: string; refs: string[]; over: string; videoId: string | null; why: string };
const totals: Record<string, { refusedTurns: number; opened: Record<string, number>; images: number; removedLater: number; cinematics: { before: number; after: number } }> = {};
const lines: Record<string, Line[]> = {};
for (const fallback of [false, true]) {
  const name = fallback ? "repli_allume" : "repli_eteint";
  const total = totals[name] = { refusedTurns: 0, opened: {}, images: 0, removedLater: 0, cinematics: { before: 0, after: 0 } };
  lines[name] = [];
  for (const [id, list] of concerned) {
    const row = sessions.get(id);
    if (!row) continue;
    const path_ = experiencePathFromFilmAnswer(row.has_seen_film);
    const turns = [...new Set(list.map((event) => event.turn_index))].sort((a, b) => a - b);
    const played: string[] = [];
    let lastCinematic: number | null = null;
    let lastExtract: number | null = null;
    let added = 0;
    let shownCinematics = 0;
    const atMaximum = () => triggers.MAX_PER_SESSION > 0 && shownCinematics >= triggers.MAX_PER_SESSION;
    const heldByExtracts = (turnIndex: number) => balance.unseenBalanceBlock(triggers, { path: path_, extractsEnabled: true, userTurn: turnIndex,
      ...balance.shownByNature(videos, played), lastCinematicTurn: lastCinematic, lastExtractTurn: lastExtract });
    for (const turnIndex of turns) {
      const here = list.filter((event) => event.turn_index === turnIndex);
      const recorded = here.filter((event) => event.event_type === "cinematic_recommended" && !cancelled.has(event.turn_id) && event.payload.videoId);
      const extract = recorded.find((event) => isExtract(event.payload.videoId!));
      const cinematic = recorded.find((event) => !isExtract(event.payload.videoId!));
      const refused = here.find((event) => event.payload.blockedReason === "overlay_told_moment_no_image" && event.payload.toldMoment?.status === "told");
      if (cinematic) {
        total.cinematics.before += 1;
        const videoId = cinematic.payload.videoId!;
        // A cinematic added earlier by a rule may now be too close to this one, or be this very video.
        if (played.includes(videoId) || (lastCinematic != null && turnIndex - lastCinematic < triggers.MIN_TURNS_BETWEEN)
          || (added > 0 && (atMaximum() || heldByExtracts(turnIndex)))) total.removedLater += 1;
        else { played.push(videoId); lastCinematic = turnIndex; shownCinematics += 1; total.cinematics.after += 1; }
      }
      if (refused) {
        total.refusedTurns += 1;
        const refs = refused.payload.toldMoment!.refs ?? [];
        const over = told.generalImageReason({ status: "told", moments: [{ refs, text: "", illustrated: false }], confidence: 1, replyCue: "", latencyMs: 0 },
          { enabled: fallback, turnIndex, lastCinematicTurn: lastCinematic });
        const at = row.conversation_log.findIndex((entry) => entry.role !== "user" && entry.delivery?.turnIndex === turnIndex);
        const tooSoon = lastCinematic != null && turnIndex - lastCinematic < triggers.MIN_TURNS_BETWEEN;
        const held = atMaximum() || heldByExtracts(turnIndex);
        if (over && at >= 0) {
          total.opened[over] = (total.opened[over] ?? 0) + 1;
          const entry = row.conversation_log[at];
          const turn = { user: row.conversation_log.slice(0, at).reverse().find((item) => item.role === "user")?.content ?? "", reply: entry.content ?? "",
            character: entry.delivery?.character ?? row.active_character, history: row.conversation_log.slice(0, at + 1) };
          const choice = extract ? { videoId: null, why: "extrait_prioritaire" } : tooSoon || held ? { videoId: null, why: "rythme" }
            : args.has("dry-run") ? { videoId: null, why: "dry_run" } : await pick(`${id}:${turnIndex}`, turn, played);
          if (choice.videoId) { played.push(choice.videoId); lastCinematic = turnIndex; added += 1; shownCinematics += 1; total.images += 1; total.cinematics.after += 1; }
          lines[name].push({ session: id.slice(0, 8), turn: turnIndex, character: turn.character, user: turn.user, reply: turn.reply, refs, over, ...choice });
        }
      }
      if (extract) { played.push(extract.payload.videoId!); lastExtract = turnIndex; }
    }
  }
}

mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, "general-image.json"), JSON.stringify({ since, calls: concerned.length, totals, lines }, null, 1));
const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const cell = (line: Line) => {
  const video = videoOf(line.videoId);
  if (!video) return `<td>aucune image<br><small>${escape(line.why)}</small></td>`;
  const scores = ratings.get(video.id) ?? [];
  const poster = playback.resolveGumletThumbnailUrl(video.video_url);
  return `<td>${poster ? `<img src="${poster}" width="220" alt=""><br>` : ""}${escape(video.title ?? "")}<br><small>${scores.length ? `notée ${(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)} en moyenne (${scores.length})` : "jamais notée"}</small></td>`;
};
writeFileSync(path.join(out, "images.html"), `<!doctype html><meta charset="utf-8"><title>Images avant et après</title><style>body{font:14px system-ui;margin:24px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:8px;vertical-align:top}</style>
<h1>Tours nouvellement ouverts à une image générale</h1><p>Avant : aucune image sur ces tours. Après : colonne de droite. Appels enregistrés depuis le ${since}.</p>
${Object.entries(lines).map(([name, list]) => `<h2>${name.replace("_", " ")}</h2><table><tr><th>Appel, tour</th><th>Réplique</th><th>Règle</th><th>Avant</th><th>Après</th></tr>${list.filter((line) => line.videoId).map((line) =>
  `<tr><td>${line.session} · ${line.turn}<br>${escape(line.character)}</td><td style="max-width:420px">${escape(line.reply)}<br><small>${escape(line.refs.join(", "))}</small></td><td>${line.over}</td><td>aucune image</td>${cell(line)}</tr>`).join("")}</table>`).join("")}`);
const summary = Object.fromEntries(Object.entries(lines).map(([name, list]) => [name, { ...totals[name],
  without: list.filter((line) => !line.videoId).reduce<Record<string, number>>((all, line) => { all[line.why] = (all[line.why] ?? 0) + 1; return all; }, {}),
  rated: (() => { const scores = list.flatMap((line) => line.videoId && ratings.has(line.videoId) ? [ratings.get(line.videoId)!.reduce((a, b) => a + b, 0) / ratings.get(line.videoId)!.length] : []);
    return { images: scores.length, mean: scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : null }; })() }]));
log(`Appels au modèle : ${calls}`);
process.stdout.write(`${JSON.stringify({ since, calls: concerned.length, model, spacing: triggers.MIN_TURNS_BETWEEN, unseenBalance: triggers.UNSEEN_BALANCE, maxPerSession: triggers.MAX_PER_SESSION, recountSpacing: triggers.RECOUNT_SPACING, summary }, null, 1)}\n`);
await session.close();

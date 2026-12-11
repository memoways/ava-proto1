/**
 * Cinematics lot 7: how many turns held by the past-recount rule (journal `overlay_past_recount`) each switch would
 * release. Deterministic, no model call, nothing written. Counts only.
 *
 *   npm run eval:cinematic-recount -- [--days 30] [--env sandbox-ulrich]
 */
import { fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const days = Math.max(1, Number(args.get("days") ?? 30));
const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [bench, rules, { experiencePathFromFilmAnswer }] = await Promise.all([
  import("@/services/cinematicsBench"),
  import("@/services/cinematicSelectionRules"),
  import("@/services/experienceFrame"),
]);
type Result = PromiseLike<{ data: unknown; error: { message: string } | null }>;
interface Query extends Result {
  eq: (column: string, value: string) => Query; gte: (column: string, value: string) => Query;
  in: (column: string, values: readonly string[]) => Query; order: (column: string) => Query; limit: (count: number) => Query;
}
const db = session.supabase as unknown as { from: (table: string) => { select: (columns: string) => Query } };
async function read<T>(query: Result): Promise<T[]> {
  const { data, error } = await query;
  if (error) fail(error.message);
  return (data ?? []) as T[];
}

const since = new Date(Date.now() - days * 86_400_000).toISOString();
const events = await read<{ session_id: string; turn_index: number; payload: { blockedReason?: string } }>(
  db.from("experience_events").select("session_id, turn_index, payload").eq("event_type", "cinematic_blocked").gte("created_at", since)
    .order("created_at").limit(5_000));
const held = events.filter((event) => event.payload.blockedReason === "overlay_past_recount");
const ids = [...new Set(held.map((event) => event.session_id))];
type Row = { id: string; has_seen_film: string | null; locale: string | null; conversation_log: import("@/services/cinematicsBench").LogEntry[] | null };
const rows: Row[] = [];
for (let index = 0; index < ids.length; index += 50) {
  rows.push(...await read<Row>(db.from("sessions").select("id, has_seen_film, locale, conversation_log").in("id", ids.slice(index, index + 50))));
}
const sessions = new Map(rows.map((row) => [row.id, row]));
const counts = { journaled: held.length, replayed: 0, heldNow: 0, releasedByRegexFix: 0, releasedByStrongLink: 0, releasedByBoth: 0, skippedOtherLanguage: 0 };
for (const event of held) {
  const row = sessions.get(event.session_id);
  if (row?.locale && row.locale !== "fr") { counts.skippedOtherLanguage += 1; continue; }
  const exchange = row && bench.locateExchange(row.conversation_log ?? [], event.turn_index);
  if (!exchange) continue;
  counts.replayed += 1;
  const plan = (switches: import("@/services/cinematicSelectionRules").CinematicSelectionSwitches) => rules.planCinematicTurn({
    switches, userText: exchange.userText, replyText: exchange.replyText, path: experiencePathFromFilmAnswer(row!.has_seen_film),
  });
  if (!plan({}).held) continue;
  counts.heldNow += 1;
  if (!plan({ RECOUNT_REGEX_FIX: true }).held) counts.releasedByRegexFix += 1;
  if (!plan({ RECOUNT_ALLOWS_STRONG_LINK: true }).held) counts.releasedByStrongLink += 1;
  if (!plan({ RECOUNT_REGEX_FIX: true, RECOUNT_ALLOWS_STRONG_LINK: true }).held) counts.releasedByBoth += 1;
}
process.stdout.write(`${JSON.stringify({ days, sessions: ids.length, ...counts }, null, 1)}\n`);
log("✓ aucun appel au modèle");
await session.close();

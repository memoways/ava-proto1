/**
 * Variety statistics (cinematics lot 7). A player cannot read the journal nor the testers' ratings (RLS), so the
 * backoffice computes counts per video and stores them as a setting, read by the call. Counts only: no text,
 * no session id.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  buildCinematicStats, EMPTY_CINEMATIC_STATS, type CinematicStats, type StatsPlay,
} from "@/services/cinematicSelectionRules";
import { FEEDBACK_COLUMNS, showingRatings, type FeedbackRecord } from "@/services/cinematicFeedbackBoard";
import { loadEnvironmentSetting, saveEnvironmentSetting } from "@/services/environmentContext";

export const CINEMATIC_STATS_KEY = "ava_cinematic_stats";
/** Latest showings read: far more than the recent sessions kept. */
const PLAYS_READ = 1_000;

type Result = PromiseLike<{ data: unknown; error: { message: string } | null }>;
interface Query extends Result {
  eq: (column: string, value: string) => Query;
  order: (column: string, options?: { ascending: boolean }) => Query;
  limit: (count: number) => Query;
}

export function loadCinematicStats(): Promise<CinematicStats> {
  return loadEnvironmentSetting(CINEMATIC_STATS_KEY, EMPTY_CINEMATIC_STATS, (_defaults, value) => value ?? EMPTY_CINEMATIC_STATS);
}

async function read<T>(query: Result): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

/** Admin only: recomputes the counts from the journal and the ratings, and stores them for this environment. */
export async function refreshCinematicStats(now = new Date()): Promise<CinematicStats> {
  const db = supabase as unknown as { from: (table: string) => { select: (columns: string) => Query } };
  const events = await read<{ session_id: string; character_key: string | null; created_at: string; payload: { videoId?: unknown } | null }>(
    db.from("experience_events").select("session_id, character_key, created_at, payload")
      .eq("event_type", "cinematic_recommended").order("created_at", { ascending: false }).limit(PLAYS_READ));
  const plays: StatsPlay[] = events.flatMap((event) => typeof event.payload?.videoId === "string"
    ? [{ sessionId: event.session_id, videoId: event.payload.videoId, character: event.character_key ?? "max", at: event.created_at }]
    : []);
  const feedback = await read<FeedbackRecord>(db.from("cinematic_feedback").select(FEEDBACK_COLUMNS).order("created_at"));
  const stats = buildCinematicStats({ plays, ratings: [...showingRatings(feedback).values()], builtAt: now.toISOString() });
  await saveEnvironmentSetting(CINEMATIC_STATS_KEY, stats);
  return stats;
}

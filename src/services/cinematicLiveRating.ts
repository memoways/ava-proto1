/**
 * Live rating of a cinematic in « Mode test cinématiques » (cinematics plan, lot 2).
 *
 * A tester taps one of six scores while a cinematic or a film extract is on screen (extracts: told moment, lot 3), or back in
 * the conversation when there was no time (lot 4: the videos not rated yet stay offered, the last one first). Each tap is one row appended to
 * `cinematic_feedback`; the latest row for a showing wins when the admin reads them back. Nothing here
 * reaches the character, the Game Master or `conversation_log`: the rating only leaves through `writer`.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  cinematicInterruptRunning,
  type CinematicTransitionState,
} from "@/services/cinematicTransition";

export const CINEMATIC_RATING_SCORES = [0, 1, 2, 3, 4, 5] as const;
export type CinematicRatingScore = (typeof CINEMATIC_RATING_SCORES)[number];

/** Same scale live and after the call (plan, « Échelle de note proposée »). */
export const CINEMATIC_RATING_LABELS: Record<CinematicRatingScore, string> = {
  0: "contresens",
  1: "gratuite",
  2: "faible",
  3: "acceptable",
  4: "juste",
  5: "renforce vraiment le moment",
};

export const FEEDBACK_EXCERPT_MAX = 300;

export function isCinematicRatingScore(value: unknown): value is CinematicRatingScore {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 5;
}

/** The video a tester can rate right now; null when nothing may be rated. */
export interface LiveRatingTarget {
  /** One showing of one video: the key under which the latest score wins. */
  showingKey: string;
  videoId: string;
  /** Extracts and cinematics are rated the same way but never averaged together. */
  nature: "cinematic" | "extract";
  presentation: "overlay" | "interrupt";
  turnIndex: number | null;
  turnId: string | null;
}

/**
 * Pure: a cinematic or a film extract that is on screen and still playing. Overlay: `overlay_showing`
 * only (not while waiting, not while fading out). Interrupt: the video is playing. Test mode off: never.
 */
export function liveRatingTarget(input: {
  testMode: boolean;
  sessionId: string | null;
  cinematic: CinematicTransitionState<{ id: string; nature?: string | null }>;
  meta: { turnIndex: number | null; turnId: string | null } | null;
}): LiveRatingTarget | null {
  if (!input.testMode || !input.sessionId) return null;
  const state = input.cinematic;
  if (state.phase === "idle") return null;
  let presentation: LiveRatingTarget["presentation"];
  if (state.phase === "overlay_showing") presentation = "overlay";
  else if (state.phase === "playing" && cinematicInterruptRunning(state)) presentation = "interrupt";
  else return null;
  const turnIndex = input.meta?.turnIndex ?? null;
  const turnId = input.meta?.turnId ?? null;
  return {
    showingKey: `${input.sessionId}:${turnIndex ?? "na"}:${state.video.id}`,
    videoId: state.video.id,
    nature: state.video.nature === "extract" ? "extract" : "cinematic",
    presentation,
    turnIndex,
    turnId,
  };
}

/** One row of `cinematic_feedback` as the client writes it. */
export interface CinematicFeedbackInsert {
  session_id: string;
  turn_index: number | null;
  turn_id: string | null;
  video_id: string | null;
  source: "live" | "admin";
  kind: "rating" | "comment" | "missed";
  score: number | null;
  video_position_ms: number | null;
  reply_excerpt: string | null;
  user_excerpt: string | null;
  comment_text: string | null;
  structured: Record<string, unknown> | null;
}

function clip(text: string | null | undefined): string | null {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return clean.length <= FEEDBACK_EXCERPT_MAX ? clean : `${clean.slice(0, FEEDBACK_EXCERPT_MAX - 1).trimEnd()}…`;
}

/** Last player sentence and last character reply, for the context of the rating (copied, never sent back). */
export function feedbackExcerpts(log: readonly { role: string; content: string }[]): { reply: string | null; user: string | null } {
  let reply: string | null = null;
  let user: string | null = null;
  for (let index = log.length - 1; index >= 0 && (reply == null || user == null); index -= 1) {
    const entry = log[index];
    if (entry.role === "user") user ??= clip(entry.content);
    else reply ??= clip(entry.content);
  }
  return { reply, user };
}

/** The exchange of one turn (a rating given later must not carry the sentences said since); the last one when the turn is unknown. */
export function turnExcerpts(log: readonly { role: string; content: string }[], turnIndex: number | null): { reply: string | null; user: string | null } {
  let turn = 0;
  const start = turnIndex == null ? -1 : log.findIndex((entry) => entry.role === "user" && ++turn === turnIndex);
  if (start < 0) return feedbackExcerpts(log);
  const next = log.findIndex((entry, index) => index > start && entry.role === "user");
  return feedbackExcerpts(log.slice(start, next < 0 ? undefined : next));
}

export function buildLiveRating(input: {
  sessionId: string;
  target: LiveRatingTarget;
  score: CinematicRatingScore;
  positionMs: number | null;
  log: readonly { role: string; content: string }[];
  /** Given once the video had left the screen. */
  late?: boolean;
}): CinematicFeedbackInsert {
  const excerpts = input.late ? turnExcerpts(input.log, input.target.turnIndex) : feedbackExcerpts(input.log);
  return {
    session_id: input.sessionId,
    turn_index: input.target.turnIndex,
    turn_id: input.target.turnId,
    video_id: input.target.videoId,
    source: "live",
    kind: "rating",
    score: input.score,
    video_position_ms: input.positionMs == null || !Number.isFinite(input.positionMs) ? null : Math.max(0, Math.round(input.positionMs)),
    reply_excerpt: excerpts.reply,
    user_excerpt: excerpts.user,
    comment_text: null,
    structured: { presentation: input.target.presentation, ...(input.target.nature === "extract" ? { nature: "extract" } : {}),
      ...(input.late ? { late: true } : {}) },
  };
}

export type FeedbackWriter = (row: CinematicFeedbackInsert) => Promise<void>;

/** Append-only write; a failure is logged and never stops the call. */
export const supabaseFeedbackWriter: FeedbackWriter = async (row) => {
  const { error } = await supabase.from("cinematic_feedback" as never).insert(row as never);
  if (error) console.warn("[cinematic_feedback] write failed:", error.message);
};

/** A video already shown that the tester has not rated. */
export interface PendingRating { target: LiveRatingTarget; title: string }

/**
 * Remembers the score shown for each showing (the highlighted pastille) and writes each tap.
 * `rate` ignores a tap that lands after the showing ended: it was meant for the video on screen. A video that left the
 * screen without a score stays in `pending` until it is rated (`rateLate`) or set aside (`dismiss`).
 */
export function createLiveRatingRecorder(writer: FeedbackWriter = supabaseFeedbackWriter) {
  const scores = new Map<string, CinematicRatingScore>();
  const showings = new Map<string, PendingRating>();
  const dismissed = new Set<string>();
  return {
    noteShowing(target: LiveRatingTarget, title: string): void {
      if (!showings.has(target.showingKey)) showings.set(target.showingKey, { target, title });
    },
    /** Videos of this call without a score, the last shown first. */
    pending(sessionId: string | null): PendingRating[] {
      if (!sessionId) return [];
      return [...showings].filter(([key]) => key.startsWith(`${sessionId}:`) && !scores.has(key) && !dismissed.has(key)).map(([, showing]) => showing).reverse();
    },
    dismiss(showingKey: string): void {
      dismissed.add(showingKey);
    },
    rateLate(input: { sessionId: string; target: LiveRatingTarget; score: CinematicRatingScore; log: readonly { role: string; content: string }[] }): CinematicFeedbackInsert | null {
      if (!showings.has(input.target.showingKey) || !isCinematicRatingScore(input.score)) return null;
      scores.set(input.target.showingKey, input.score);
      const row = buildLiveRating({ ...input, positionMs: null, late: true });
      void writer(row).catch(() => {});
      return row;
    },
    scoreFor(showingKey: string | null | undefined): CinematicRatingScore | null {
      return showingKey ? scores.get(showingKey) ?? null : null;
    },
    rate(input: Parameters<typeof buildLiveRating>[0] & { current: LiveRatingTarget | null }): CinematicFeedbackInsert | null {
      if (!input.current || input.current.showingKey !== input.target.showingKey) return null;
      if (!isCinematicRatingScore(input.score)) return null;
      scores.set(input.target.showingKey, input.score);
      const row = buildLiveRating(input);
      void writer(row).catch(() => {});
      return row;
    },
  };
}

/** A feedback row as the admin reads it back. */
export interface CinematicFeedbackRow {
  id: string;
  session_id: string;
  turn_index: number | null;
  video_id: string | null;
  source: string;
  kind: string;
  score: number | null;
  video_position_ms: number | null;
  /** Lot 3: dictated comments (`kind` comment or missed). */
  comment_text?: string | null;
  structured?: Record<string, unknown> | null;
  created_at: string;
}

export interface LatestRating {
  score: CinematicRatingScore;
  positionMs: number | null;
  ratedAt: string;
  /** How many taps were given for this showing (the last one wins). */
  taps: number;
}

/** Latest live rating per session and video (a cinematic plays once per session): the last tap wins. */
export function latestLiveRatings(rows: readonly CinematicFeedbackRow[]): Map<string, LatestRating> {
  const latest = new Map<string, LatestRating>();
  const ordered = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  for (const row of ordered) {
    if (row.source !== "live" || row.kind !== "rating" || !row.video_id || !isCinematicRatingScore(row.score)) continue;
    const key = `${row.session_id}:${row.video_id}`;
    const taps = (latest.get(key)?.taps ?? 0) + 1;
    latest.set(key, { score: row.score, positionMs: row.video_position_ms, ratedAt: row.created_at, taps });
  }
  return latest;
}

/** « Note en direct : 4/5 · juste · à 3,2 s » */
export function liveRatingLine(rating: LatestRating | null | undefined): string | null {
  if (!rating) return null;
  const parts = [`Note en direct : ${rating.score}/5`, CINEMATIC_RATING_LABELS[rating.score]];
  if (rating.positionMs != null) parts.push(`à ${(rating.positionMs / 1000).toFixed(1).replace(".", ",")} s`);
  if (rating.taps > 1) parts.push(`${rating.taps} touchers, le dernier compte`);
  return parts.join(" · ");
}

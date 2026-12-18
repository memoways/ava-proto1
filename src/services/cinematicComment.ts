/**
 * Voice comment in « Mode test cinématiques » (cinematics plan, lot 3, as revised by Ulrich on 10 Dec 2026).
 *
 * At any character turn, with or without a cinematic, the tester taps « Commentaire ». The character is NOT
 * stopped: only the conversation microphone is cut. Once the character has finished its reply, a separate
 * dictation (STT facade, `useDictation`) opens; the text shows as it is spoken and stays editable. Saving writes
 * one `cinematic_feedback` row, closes the dictation and gives the conversation microphone back.
 *
 * Nothing here reaches the character, the Game Master or `conversation_log`: the comment leaves through `writer`.
 */
import { createVoiceTurnId } from "@/services/voiceTelemetry";
import {
  feedbackExcerpts,
  supabaseFeedbackWriter,
  type CinematicFeedbackInsert,
  type FeedbackWriter,
} from "@/services/cinematicLiveRating";

/** What the comment is about; editable until it is saved. */
export type CommentChoice = "this_cinematic" | "missed_here" | "off_topic";

export const COMMENT_CHOICE_LABELS: Record<CommentChoice, string> = {
  this_cinematic: "Cette cinématique",
  missed_here: "Il en manquait une ici",
  off_topic: "Hors sujet ici",
};

/**
 * - `waiting_reply`: conversation microphone cut, the character finishes its reply;
 * - `dictating`: the comment microphone is open;
 * - `saving`: the last words are flushed and the row written.
 */
export type CommentPhase = "idle" | "waiting_reply" | "dictating" | "saving";

/** Context frozen when the button is pressed: the turn the comment is about. */
export interface CommentContext {
  sessionId: string;
  turnIndex: number | null;
  turnId: string | null;
  /** A cinematic on screen (or the one shown during this turn); null on a turn without video. */
  videoId: string | null;
  /** The video is a film extract (told moment, lot 4: extracts are commented like cinematics). */
  extract?: boolean;
  videoPositionMs: number | null;
  replyExcerpt: string | null;
  userExcerpt: string | null;
}

/**
 * Pure: what happens to the conversation microphone. A video or another screen blocks it and abandons the turn
 * (existing rule); an open comment only blocks it, so the reply being spoken ends normally and is never replayed.
 */
export function conversationMicHold(input: { videoPlaying: boolean; inConversation: boolean; commentOpen: boolean }): {
  blocked: boolean;
  abandonTurn: boolean;
} {
  const media = input.videoPlaying || !input.inConversation;
  return { blocked: media || input.commentOpen, abandonTurn: media };
}

/** How long the reply must stay over before the dictation opens (a reply may pause between two segments). */
export const COMMENT_REPLY_SETTLE_MS = 500;

/**
 * Pure: a player sentence is being finalized, or the character is thinking or speaking, so the dictation waits.
 * Audio state only: a processing lock left behind must not keep the comment closed.
 */
export function replyBusy(audioState: string): boolean {
  return audioState === "user_finalizing" || audioState === "max_thinking" || audioState === "max_speaking";
}

/** Pure: the default choice, a cinematic shown in this turn or « il en manquait une ». */
export function defaultCommentChoice(context: Pick<CommentContext, "videoId">): CommentChoice {
  return context.videoId ? "this_cinematic" : "missed_here";
}

/** The cinematic of the current turn, kept so a comment after its end still points at it. */
export interface TurnCinematic {
  turnIndex: number | null;
  videoId: string;
  extract?: boolean;
  positionMs: number | null;
}

/**
 * Pure: the context of a comment. The turn is the last player sentence and the reply to it (a reply being
 * spoken counts as the same turn). A cinematic on screen wins; otherwise the cinematic shown in this turn.
 */
export function commentContext(input: {
  sessionId: string;
  log: readonly { role: string; content: string }[];
  onScreen: { videoId: string; extract?: boolean; positionMs: number | null; turnIndex: number | null; turnId: string | null } | null;
  turnCinematic: TurnCinematic | null;
}): CommentContext {
  const userTurns = input.log.filter((entry) => entry.role === "user").length;
  const turnIndex = input.onScreen?.turnIndex ?? (userTurns > 0 ? userTurns : null);
  const turnId = input.onScreen?.turnId ?? (turnIndex != null ? createVoiceTurnId(input.sessionId, turnIndex) : null);
  const sameTurn = input.turnCinematic && input.turnCinematic.turnIndex === turnIndex ? input.turnCinematic : null;
  const video = input.onScreen ?? sameTurn;
  const excerpts = feedbackExcerpts(input.log);
  return {
    sessionId: input.sessionId,
    turnIndex,
    turnId,
    videoId: video?.videoId ?? null,
    ...(video?.extract ? { extract: true } : {}),
    videoPositionMs: video?.positionMs == null || !Number.isFinite(video.positionMs) ? null : Math.max(0, Math.round(video.positionMs)),
    replyExcerpt: excerpts.reply,
    userExcerpt: excerpts.user,
  };
}

/** Pure: one `cinematic_feedback` row; null when there is nothing to save. */
export function buildCommentRow(input: { context: CommentContext; choice: CommentChoice; text: string; interruptedBy?: "hangup" | "leave" }): CinematicFeedbackInsert | null {
  const text = input.text.replace(/\s+/g, " ").trim();
  if (!text) return null;
  const missed = input.choice === "missed_here";
  // « Cette cinématique » on a turn without video is a comment on the turn.
  const videoId = missed ? null : input.context.videoId;
  return {
    session_id: input.context.sessionId,
    turn_index: input.context.turnIndex,
    turn_id: input.context.turnId,
    video_id: videoId,
    source: "live",
    kind: missed ? "missed" : "comment",
    score: null,
    video_position_ms: videoId ? input.context.videoPositionMs : null,
    reply_excerpt: input.context.replyExcerpt,
    user_excerpt: input.context.userExcerpt,
    comment_text: text,
    structured: {
      kind: input.choice,
      ...(input.choice === "this_cinematic" && !videoId ? { no_video: true } : {}),
      ...(videoId && input.context.extract ? { nature: "extract" } : {}),
      ...(input.interruptedBy ? { interrupted_by: input.interruptedBy } : {}),
    },
  };
}

/** Append-only write; a failure is logged and never stops the call. */
export async function saveComment(row: CinematicFeedbackInsert | null, writer: FeedbackWriter = supabaseFeedbackWriter): Promise<boolean> {
  if (!row) return false;
  try {
    await writer(row);
    return true;
  } catch {
    return false;
  }
}

/** A comment row as the admin reads it back. */
export interface CinematicCommentRow {
  id: string;
  session_id: string;
  turn_index: number | null;
  video_id: string | null;
  source: string;
  kind: string;
  comment_text?: string | null;
  structured?: Record<string, unknown> | null;
  created_at: string;
}

/** « Il en manquait une ici : … » */
export function liveCommentLine(row: CinematicCommentRow): string | null {
  const text = String(row.comment_text ?? "").trim();
  if (row.kind !== "comment" && row.kind !== "missed") return null;
  // « Il en fallait une ici » given after the call may carry no description.
  if (!text) return row.kind === "missed" && row.source === "admin" ? "Il en fallait une ici" : null;
  const kind = row.structured?.kind;
  const label = row.kind === "missed"
    ? COMMENT_CHOICE_LABELS.missed_here
    : kind === "off_topic"
      ? COMMENT_CHOICE_LABELS.off_topic
      : row.video_id ? (row.structured?.nature === "extract" ? "Commentaire sur l'extrait" : "Commentaire sur la cinématique") : "Commentaire sur le tour";
  return `${label} : « ${text} »`;
}

/**
 * Pure: attaches each live comment (or, with `source: "admin"`, each after-the-call comment) to a turn of the admin journal. A comment on a video goes to the turn that
 * played it; otherwise to the first turn with the same index. What matches no shown turn stays on the session.
 */
export function attachLiveComments<T extends { sessionId: string; turnIndex: number | null; outcome: string; videoId: string | null }>(
  turns: readonly T[],
  rows: readonly CinematicCommentRow[],
  options: { source?: "live" | "admin" } = {},
): { byTurn: Map<T, string[]>; unmatched: Map<string, string[]> } {
  const source = options.source ?? "live";
  const byTurn = new Map<T, string[]>();
  const unmatched = new Map<string, string[]>();
  const ordered = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  for (const row of ordered) {
    if (row.source !== source) continue;
    // A validated structure (lot 4) is a version of another comment, not a comment of its own.
    if (typeof row.structured?.source_id === "string") continue;
    const raw = liveCommentLine(row);
    const line = raw && source === "admin" ? `Après coup · ${raw}` : raw;
    if (!line) continue;
    const target = (row.video_id
      ? turns.find((turn) => turn.sessionId === row.session_id && turn.outcome === "played" && turn.videoId === row.video_id)
      : undefined)
      ?? (row.turn_index != null ? turns.find((turn) => turn.sessionId === row.session_id && turn.turnIndex === row.turn_index) : undefined);
    if (target) byTurn.set(target, [...(byTurn.get(target) ?? []), line]);
    else unmatched.set(row.session_id, [...(unmatched.get(row.session_id) ?? []), row.turn_index != null ? `Tour ${row.turn_index} · ${line}` : line]);
  }
  return { byTurn, unmatched };
}

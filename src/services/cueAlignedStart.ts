/**
 * Lot 11: start an overlay extract when the character says the sentence it illustrates (the reply cue),
 * not at the first word of the reply. Pure estimate from the text, no audio measurement: the voice speed is
 * the one the overlay already uses (`OVERLAY_SPEECH_CHARS_PER_SECOND`). A cue that cannot be found, or a delay
 * too short to matter, means « start now » (the behaviour before this lot).
 */
import { cueWords, wordIn, wordIndex } from "@/services/overlayVideoSelector";
import { OVERLAY_SPEECH_CHARS_PER_SECOND } from "@/services/cinematicTransition";

/** The hidden player needs about this long to load and reveal: the decision is dispatched this much before the sentence. */
export const CUE_START_LEAD_MS = 1_500;
/** Below this wait, aligning is not worth a timer. */
export const CUE_START_MIN_DELAY_MS = 800;
/** Never wait longer than this for the cue (an estimate drifts over a long reply). */
export const CUE_START_MAX_DELAY_MS = 20_000;

/** Pieces of the reply with their start offset, in characters (sentences end with . ! ? … or a line break). */
function sentenceSpans(text: string): { start: number; text: string }[] {
  const spans: { start: number; text: string }[] = [];
  const pattern = /[^.!?…\n]+[.!?…\n]*/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const lead = match[0].length - match[0].trimStart().length;
    if (match[0].trim()) spans.push({ start: match.index + lead, text: match[0] });
  }
  return spans;
}

/**
 * Estimated time, from the first audible word, at which the sentence holding the cue starts.
 * The sentence is the one sharing most concrete words with the cue (first one on a tie); none shared → null.
 */
export function cueStartOffsetMs(replyText: string, replyCue: string, extraNames: readonly string[] = []): number | null {
  const words = cueWords(replyCue, extraNames).content;
  if (!words.length) return null;
  let best: { start: number; score: number } | null = null;
  for (const span of sentenceSpans(replyText)) {
    const index = wordIndex(span.text);
    const score = words.filter((word) => wordIn(word, index.words, index.stems)).length;
    if (score > 0 && (!best || score > best.score)) best = { start: span.start, score };
  }
  if (!best || best.score * 2 < words.length) return null;
  return Math.round((best.start / OVERLAY_SPEECH_CHARS_PER_SECOND) * 1000);
}

/**
 * How long to wait before dispatching the overlay decision so that the video shows as the cue sentence begins.
 * `speechStartedAt` null (not audible yet) counts as « nothing elapsed ». 0 = start now.
 */
export function cueStartDelayMs(input: {
  replyText: string; replyCue: string; extraNames?: readonly string[]; speechStartedAt: number | null; now: number;
}): number {
  const offset = cueStartOffsetMs(input.replyText, input.replyCue, input.extraNames);
  if (offset == null) return 0;
  const elapsed = input.speechStartedAt == null ? 0 : Math.max(0, input.now - input.speechStartedAt);
  const delay = offset - elapsed - CUE_START_LEAD_MS;
  return delay < CUE_START_MIN_DELAY_MS ? 0 : Math.min(CUE_START_MAX_DELAY_MS, Math.round(delay));
}

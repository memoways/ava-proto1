/**
 * Lot 11: start an overlay extract when the character says the sentence it illustrates (the reply cue),
 * not at the first word of the reply. Pure estimate from the text, no audio measurement: the voice speed is
 * the one the overlay already uses (`OVERLAY_SPEECH_CHARS_PER_SECOND`).
 *
 * Lot 14 (Ulrich's listening call, 7 December 2026): a scene shown before the character tells it spoils the
 * account; late is better than early. The video now aims at the END of the cue sentence (it shows once the
 * sentence is said), never before the voice is audible, and a cue that cannot be found waits for the end of
 * the first sentence instead of starting at once.
 */
import { cueWords, wordIn, wordIndex } from "@/services/overlayVideoSelector";
import {
  CINEMATIC_OVERLAY_REVEAL_MS,
  OVERLAY_MIN_REMAINING_SPEECH_MS,
  OVERLAY_SPEECH_CHARS_PER_SECOND,
} from "@/services/cinematicTransition";

/** The hidden player needs about this long to load and reveal: the decision is dispatched this much before the target. */
export const CUE_START_LEAD_MS = 1_500;
/**
 * Never wait longer than this for the cue (an estimate drifts over a long reply). Raised from 20 s in lot 16:
 * a sentence ending around 33 s had its video shown around 21 s (call of 7 December 2026).
 */
export const CUE_START_MAX_DELAY_MS = 45_000;
/** While the voice is not audible yet, check again this often. */
export const CUE_SPEECH_POLL_MS = 200;
/** Stop waiting for the voice after this long (the late checks then decide). */
export const CUE_SPEECH_WAIT_MAX_MS = 10_000;
/** No cue found: wait for the end of the first sentence that brings the reply past this many characters (« Oui… » is not one). */
export const CUE_FALLBACK_MIN_CHARS = 25;
/** Slack kept before the latest start, so a timer firing a little late still finds enough of the reply. */
export const CUE_LATEST_SAFETY_MS = 300;

type Span = { start: number; end: number; text: string };

/** Pieces of the reply with their start and end offsets, in characters (sentences end with . ! ? … or a line break). */
function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  const pattern = /[^.!?…\n]+[.!?…\n]*/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const lead = match[0].length - match[0].trimStart().length;
    const trail = match[0].length - match[0].trimEnd().length;
    if (match[0].trim()) spans.push({ start: match.index + lead, end: match.index + match[0].length - trail, text: match[0] });
  }
  return spans;
}

/** The sentence sharing most concrete words with the cue (first one on a tie); none, or too few shared → null. */
function cueSpan(replyText: string, replyCue: string, extraNames: readonly string[]): Span | null {
  const words = cueWords(replyCue, extraNames).content;
  if (!words.length) return null;
  let best: { span: Span; score: number } | null = null;
  for (const span of sentenceSpans(replyText)) {
    const index = wordIndex(span.text);
    const score = words.filter((word) => wordIn(word, index.words, index.stems)).length;
    if (score > 0 && (!best || score > best.score)) best = { span, score };
  }
  if (!best || best.score * 2 < words.length) return null;
  return best.span;
}

const charsToMs = (chars: number) => Math.round((chars / OVERLAY_SPEECH_CHARS_PER_SECOND) * 1000);

/** Estimated time, from the first audible word, at which the sentence holding the cue starts (null: not found). */
export function cueStartOffsetMs(replyText: string, replyCue: string, extraNames: readonly string[] = []): number | null {
  const span = cueSpan(replyText, replyCue, extraNames);
  return span ? charsToMs(span.start) : null;
}

/**
 * Lot 14: estimated time, from the first audible word, at which the video should be visible.
 * End of the cue sentence; no cue found → end of the first real sentence (`CUE_FALLBACK_MIN_CHARS`). Pulled earlier only so that enough of the
 * reply remains to show the overlay, and never before the cue sentence starts. Empty reply → null.
 */
export function cueShowOffsetMs(replyText: string, replyCue: string, extraNames: readonly string[] = []): number | null {
  const spans = sentenceSpans(replyText);
  if (!spans.length) return null;
  const span = cueSpan(replyText, replyCue, extraNames)
    ?? spans.find((candidate) => candidate.end - spans[0].start >= CUE_FALLBACK_MIN_CHARS) ?? spans[spans.length - 1];
  const totalMs = charsToMs(replyText.trim().length);
  // Latest visible time that still leaves the overlay its minimum on screen (same rule as `overlayHasTimeToShow`).
  const latestMs = totalMs - OVERLAY_MIN_REMAINING_SPEECH_MS - CINEMATIC_OVERLAY_REVEAL_MS + CUE_START_LEAD_MS - CUE_LATEST_SAFETY_MS;
  return Math.max(charsToMs(span.start), Math.min(charsToMs(span.end), latestMs));
}

/**
 * How long to wait before dispatching the overlay decision so that the video shows at `cueShowOffsetMs`.
 * `speechStartedAt` null (not audible yet) counts as « nothing elapsed ». 0 = dispatch now.
 */
export function cueStartDelayMs(input: {
  replyText: string; replyCue: string; extraNames?: readonly string[]; speechStartedAt: number | null; now: number;
}): number {
  const target = cueShowOffsetMs(input.replyText, input.replyCue, input.extraNames);
  if (target == null) return 0;
  const elapsed = input.speechStartedAt == null ? 0 : Math.max(0, input.now - input.speechStartedAt);
  const delay = target - elapsed - CUE_START_LEAD_MS;
  return delay <= 0 ? 0 : Math.min(CUE_START_MAX_DELAY_MS, Math.round(delay));
}

/** True when the decision can be dispatched right away: the voice is audible and the target is already reached. */
export function cueStartsNow(delayMs: number, speechStartedAt: number | null): boolean {
  return speechStartedAt != null && delayMs <= 0;
}

/**
 * Waits for the voice to be audible (polling, bounded), then for the cue delay computed from the real speech
 * start, then calls `fire` with the total wait. If no voice becomes audible, it calls `onVoiceTimeout` instead.
 */
export function scheduleCueStart(input: {
  delayMs: (speechStartedAt: number, now: number) => number;
  speechStartedAt: () => number | null;
  now: () => number;
  fire: (waitedMs: number) => void;
  /** The voice never became audible: release the caller's reservation without showing the video. */
  onVoiceTimeout?: (waitedMs: number) => void;
  setTimer?: (callback: () => void, ms: number) => unknown;
}): void {
  const setTimer = input.setTimer ?? ((callback: () => void, ms: number) => window.setTimeout(callback, ms));
  const begin = input.now();
  const fire = () => input.fire(Math.round(input.now() - begin));
  const step = () => {
    const started = input.speechStartedAt();
    if (started == null) {
      if (input.now() - begin < CUE_SPEECH_WAIT_MAX_MS) { setTimer(step, CUE_SPEECH_POLL_MS); return; }
      input.onVoiceTimeout?.(Math.round(input.now() - begin));
      return;
    }
    const wait = input.delayMs(started, input.now());
    if (wait <= 0) { fire(); return; }
    setTimer(fire, wait);
  };
  step();
}

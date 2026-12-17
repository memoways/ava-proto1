/**
 * Souvenir search started during the end-of-speech silence (latency audit of 10 December 2026, candidate A1).
 * The turn reuses it only when its own search would be exactly the same; otherwise it searches as before.
 * It decides nothing: the end of a turn stays in `handsFreeVoice.ts`.
 */
import { recognizedWordsChanged } from "@/services/handsFreeVoice";
import { searchSouvenirs, type FusedRAGQueryDetailed, type SouvenirSearch } from "@/services/ragQueryFusion";
import type { SouvenirPrefetchReason } from "@/services/voiceTurnTelemetryV2";

/** Recognised text must have stayed unchanged this long before the early search starts. */
export const SOUVENIR_PREFETCH_STABLE_MS = 300;
/** The voice must also have been quiet this long: a search on half a sentence would spend the allowance. */
export const SOUVENIR_PREFETCH_SILENCE_MS = 200;
/**
 * Quiet time before Deepgram is asked to settle the phrase (480 ms here is about 600 ms after the voice ends).
 * Settling splits the recognition: asked at 200 ms, it fell in the small pause before a last short word, which
 * was then heard alone and often came back empty (`docs/constat_fins_de_phrases_coupees.md`). Do not shorten it.
 */
export const PHRASE_ASK_SILENCE_MS = 480;
const SILENCE_POLL_MS = 50;
/**
 * Early searches thrown away per spoken block before the turn; bounds the paid calls (two each with fusion).
 * One was not enough: a player who paused then went on never got a second early search (latency lot 6,
 * `docs/audit_latence_2026-12-10.md`). Two pauses leave one for the finished sentence.
 */
export const SOUVENIR_PREFETCH_MAX_DISCARDED = 3;

export type SouvenirPrefetchStatus = "used" | "redone" | "absent";

export interface SouvenirPrefetchTake {
  result: FusedRAGQueryDetailed;
  /** `used`: the early search served the turn. `redone`: one existed but could not serve. `absent`: none. */
  status: SouvenirPrefetchStatus;
  /** How long before the turn asked the early search had started; 0 unless `used`. */
  leadMs: number;
  /** Absent when `used`. */
  reason?: SouvenirPrefetchReason;
}

/** Everything that shapes the result; the abort signal does not. */
export function souvenirSearchKey(search: SouvenirSearch, scope: string | null): string {
  const { signal: _signal, ...options } = search.options;
  return JSON.stringify([scope, search.question, search.recentContext, search.matchCount,
    search.matchThreshold ?? null, search.fusion, options]);
}

/** What differs between the early search and the turn's one; the first difference that matters. */
function mismatchReason(early: SouvenirSearch, turn: SouvenirSearch): SouvenirPrefetchReason {
  if (early.question !== turn.question) {
    return recognizedWordsChanged(early.question, turn.question) ? "mismatch_words" : "mismatch_punctuation";
  }
  if (early.recentContext !== turn.recentContext) return "mismatch_context";
  if (early.matchCount !== turn.matchCount) return "mismatch_count";
  return "mismatch_other";
}

/**
 * One request per voice stop: `ask` once the voice has been quiet long enough, again only after more voice.
 * Fed by the speech detector; it ends no turn.
 */
export function createVoiceStopTrigger(ask: () => void) {
  let lastVoicedAt: number | null = null;
  return {
    signal(voiced: boolean, at: number) {
      if (voiced) { lastVoicedAt = at; return; }
      if (lastVoicedAt === null || at - lastVoicedAt < PHRASE_ASK_SILENCE_MS) return;
      lastVoicedAt = null;
      ask();
    },
  };
}

/**
 * Calls `start` once `delayMs` has passed and the voice has been quiet long enough.
 * `waiting` says what still holds it. Returns the cancel function.
 */
export function startAfterSilence(delayMs: number, quietForMs: () => number, start: () => void,
  waiting: (reason: "not_stable" | "voice_active") => void): () => void {
  waiting("not_stable");
  const attempt = () => {
    if (quietForMs() >= SOUVENIR_PREFETCH_SILENCE_MS) return start();
    waiting("voice_active");
    timer = setTimeout(attempt, SILENCE_POLL_MS);
  };
  let timer = setTimeout(attempt, delayMs);
  return () => clearTimeout(timer);
}

const failed = (result: FusedRAGQueryDetailed) => Boolean(result.error || result.rerankError
  || result.fusion?.questionError || result.fusion?.contextError);

export function createSouvenirPrefetcher(
  run: (search: SouvenirSearch) => Promise<FusedRAGQueryDetailed> = searchSouvenirs,
  now: () => number = () => performance.now(),
) {
  let entry: { key: string; search: SouvenirSearch; controller: AbortController; startedAt: number;
    promise: Promise<FusedRAGQueryDetailed | null> } | null = null;
  let discarded = 0;
  let thrownBecause: SouvenirPrefetchReason | null = null;
  let heldBy: SouvenirPrefetchReason | null = null;
  const discard = (reason: SouvenirPrefetchReason) => {
    if (!entry) return;
    thrownBecause = reason;
    entry.controller.abort(`souvenir-prefetch-${reason}`);
    entry = null;
    discarded += 1;
  };
  return {
    get pending() { return entry !== null; },
    /** Starts the early search; false when the same one already runs or the block spent its allowance. */
    start(search: SouvenirSearch, scope: string | null): boolean {
      const key = souvenirSearchKey(search, scope);
      if (entry?.key === key) return false;
      discard("replaced");
      if (discarded >= SOUVENIR_PREFETCH_MAX_DISCARDED) return false;
      const controller = new AbortController();
      const promise = run({ ...search, options: { ...search.options, signal: controller.signal } })
        .then((result) => (failed(result) ? null : result), () => null);
      entry = { key, search, controller, startedAt: now(), promise };
      return true;
    },
    /** The player went on with other words, the microphone closed or the session changed. */
    cancel(reason: SouvenirPrefetchReason = "cancelled") { discard(reason); },
    /** What keeps the early search from starting, kept for the turn's measure. */
    note(reason: SouvenirPrefetchReason) { heldBy = reason; },
    /** The spoken block is over without a turn: the next one gets its full allowance. */
    reset() { discard("cancelled"); discarded = 0; thrownBecause = null; heldBy = null; },
    /** The turn's search: the early one when identical and successful, the ordinary one otherwise. */
    async take(search: SouvenirSearch, scope: string | null): Promise<SouvenirPrefetchTake> {
      const current = entry;
      const existed = current !== null || discarded > 0;
      let reason: SouvenirPrefetchReason = thrownBecause ?? heldBy ?? "no_text";
      entry = null;
      discarded = 0;
      thrownBecause = null;
      heldBy = null;
      if (current && current.key === souvenirSearchKey(search, scope)) {
        const leadMs = Math.max(0, Math.round(now() - current.startedAt));
        const signal = search.options.signal;
        const abort = () => current.controller.abort(signal?.reason);
        if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
        const early = await current.promise.finally(() => signal?.removeEventListener("abort", abort));
        if (signal?.aborted) throw signal.reason ?? new Error("aborted");
        if (early) return { result: early, status: "used", leadMs };
        reason = "failed";
      } else if (current) {
        reason = current.key === souvenirSearchKey(search, scope) ? "mismatch_other" : mismatchReason(current.search, search);
        current.controller.abort("souvenir-prefetch-mismatch");
      }
      return { result: await run(search), status: existed ? "redone" : "absent", leadMs: 0, reason };
    },
  };
}

export type SouvenirPrefetcher = ReturnType<typeof createSouvenirPrefetcher>;

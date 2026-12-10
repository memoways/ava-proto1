/**
 * Souvenir search started during the end-of-speech silence (latency audit of 10 December 2026, candidate A1).
 * The turn reuses it only when its own search would be exactly the same; otherwise it searches as before.
 * It decides nothing: the end of a turn stays in `handsFreeVoice.ts`.
 */
import { searchSouvenirs, type FusedRAGQueryDetailed, type SouvenirSearch } from "@/services/ragQueryFusion";

/** Recognised text must have stayed unchanged this long before the early search starts. */
export const SOUVENIR_PREFETCH_STABLE_MS = 300;
/** Early searches thrown away per spoken block before the turn; bounds the paid calls (two each with fusion). */
export const SOUVENIR_PREFETCH_MAX_DISCARDED = 1;

export type SouvenirPrefetchStatus = "used" | "redone" | "absent";

export interface SouvenirPrefetchTake {
  result: FusedRAGQueryDetailed;
  /** `used`: the early search served the turn. `redone`: one existed but could not serve. `absent`: none. */
  status: SouvenirPrefetchStatus;
  /** How long before the turn asked the early search had started; 0 unless `used`. */
  leadMs: number;
}

/** Everything that shapes the result; the abort signal does not. */
export function souvenirSearchKey(search: SouvenirSearch, scope: string | null): string {
  const { signal: _signal, ...options } = search.options;
  return JSON.stringify([scope, search.question, search.recentContext, search.matchCount,
    search.matchThreshold ?? null, search.fusion, options]);
}

const failed = (result: FusedRAGQueryDetailed) => Boolean(result.error || result.rerankError
  || result.fusion?.questionError || result.fusion?.contextError);

export function createSouvenirPrefetcher(
  run: (search: SouvenirSearch) => Promise<FusedRAGQueryDetailed> = searchSouvenirs,
  now: () => number = () => performance.now(),
) {
  let entry: { key: string; controller: AbortController; startedAt: number;
    promise: Promise<FusedRAGQueryDetailed | null> } | null = null;
  let discarded = 0;
  const discard = (reason: string) => {
    if (!entry) return;
    entry.controller.abort(reason);
    entry = null;
    discarded += 1;
  };
  return {
    get pending() { return entry !== null; },
    /** Starts the early search; false when the same one already runs or the block spent its allowance. */
    start(search: SouvenirSearch, scope: string | null): boolean {
      const key = souvenirSearchKey(search, scope);
      if (entry?.key === key) return false;
      discard("souvenir-prefetch-replaced");
      if (discarded >= SOUVENIR_PREFETCH_MAX_DISCARDED) return false;
      const controller = new AbortController();
      const promise = run({ ...search, options: { ...search.options, signal: controller.signal } })
        .then((result) => (failed(result) ? null : result), () => null);
      entry = { key, controller, startedAt: now(), promise };
      return true;
    },
    /** The player went on with other words, the microphone closed or the session changed. */
    cancel(reason = "souvenir-prefetch-cancelled") { discard(reason); },
    /** The spoken block is over without a turn: the next one gets its full allowance. */
    reset() { discard("souvenir-prefetch-reset"); discarded = 0; },
    /** The turn's search: the early one when identical and successful, the ordinary one otherwise. */
    async take(search: SouvenirSearch, scope: string | null): Promise<SouvenirPrefetchTake> {
      const current = entry;
      const existed = current !== null || discarded > 0;
      entry = null;
      discarded = 0;
      if (current && current.key === souvenirSearchKey(search, scope)) {
        const leadMs = Math.max(0, Math.round(now() - current.startedAt));
        const signal = search.options.signal;
        const abort = () => current.controller.abort(signal?.reason);
        if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
        const early = await current.promise.finally(() => signal?.removeEventListener("abort", abort));
        if (signal?.aborted) throw signal.reason ?? new Error("aborted");
        if (early) return { result: early, status: "used", leadMs };
      } else current?.controller.abort("souvenir-prefetch-mismatch");
      return { result: await run(search), status: existed ? "redone" : "absent", leadMs: 0 };
    },
  };
}

export type SouvenirPrefetcher = ReturnType<typeof createSouvenirPrefetcher>;

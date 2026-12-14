/**
 * Latency audit lot 3 (A4): timing helpers for `query-rag`. No remote import,
 * so the browser test suite can load it.
 *
 * Voyage requests had no time limit at all. The browser gives up on a search
 * after its own budget: 3.5 s in a turn (`RAG_DEGRADED_MODE_DEADLINE_MS`), 5 s by
 * default in `ragService` (admin tools, benches). The deadlines below sit under
 * the largest of these budgets, so they only stop work whose answer no caller
 * would still read: every search kept today returns the same memories.
 */

/** The active profile changes only on a reindex; a warm worker re-reads it after 2 minutes. */
export const RAG_PROFILE_CACHE_MS = 2 * 60_000;
/** From request start: an embedding still running here leaves no time for the search. */
export const RAG_EMBEDDING_DEADLINE_MS = 4_400;
/** From request start: a rerank still running here falls back to the vector order. */
export const RAG_RERANK_DEADLINE_MS = 4_800;

export function createTtlCache<T>(ttlMs: number, now: () => number = () => performance.now()) {
  let entry: { value: T; expiresAt: number } | null = null;
  return {
    /** The loader says whether its value may be kept; failures are never cached. */
    async get(load: () => Promise<{ value: T; cacheable: boolean }>): Promise<T> {
      if (entry && entry.expiresAt > now()) return entry.value;
      const { value, cacheable } = await load();
      entry = cacheable ? { value, expiresAt: now() + ttlMs } : null;
      return value;
    },
    clear() { entry = null; },
  };
}

/** A signal that aborts with the parent, or after `remainingMs` (at least 1 ms). */
export function deadlineSignal(parent: AbortSignal | null | undefined, remainingMs: number) {
  const controller = new AbortController();
  const forward = () => controller.abort(parent?.reason);
  if (parent?.aborted) forward();
  else parent?.addEventListener("abort", forward, { once: true });
  const timer = setTimeout(
    () => controller.abort(new DOMException("deadline reached", "TimeoutError")),
    Math.max(1, Math.round(remainingMs)),
  );
  return {
    signal: controller.signal,
    clear() { clearTimeout(timer); parent?.removeEventListener("abort", forward); },
  };
}

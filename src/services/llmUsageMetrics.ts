/** Latency lot 3: pure helpers shared by the LLM client and the usage tracker. */

/** OpenRouter usage, with the cache detail it returns when `usage.include` is set. */
export interface OpenRouterUsageLike {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number | null } | null;
  /** Dollars charged for the call, returned by OpenRouter when `usage.include` is set (proxy-llm always sets it). */
  cost?: number | null;
}

/** Cached prompt tokens reported by OpenRouter; null when the provider says nothing. */
export function readCachedTokens(usage: OpenRouterUsageLike | null | undefined): number | null {
  const cached = usage?.prompt_tokens_details?.cached_tokens;
  return typeof cached === "number" && Number.isFinite(cached) && cached >= 0 ? Math.round(cached) : null;
}

/**
 * Dollars OpenRouter charged for the call, read from the response itself; null when absent.
 * Audit lot A3a: this replaces the deferred cost requests, which a player can no longer write back.
 */
export function readUsageCost(usage: OpenRouterUsageLike | null | undefined): number | null {
  const cost = usage?.cost;
  return typeof cost === "number" && Number.isFinite(cost) && cost >= 0 ? cost : null;
}

/**
 * Model comparison, lot 2 — plays the character with another model, in memory only.
 *
 * The live chain builds its request as usual; only the character's own request to `proxy-llm`
 * is rewritten on its way out (model, reasoning effort, provider preference). Temperature,
 * `top_p` and penalties are removed: every model plays with the proxy's defaults, and the
 * live temperature (1.4, ignored by Luna) never reaches a model that would obey it.
 * No setting is read or written here.
 */
import type { BenchCandidate } from "@/services/llmLatencyBench";

export interface OverrideTally { calls: number; rewritten: number; costUsd: number; /** Upstream stop reasons of the character's replies (« length »: cut by the token limit). */ finishReasons: Record<string, number>; reasoningTokens: number }

/** Shorter system prompts belong to other calls of the turn, never to the character. */
const MIN_CHARACTER_SYSTEM_CHARS = 10_000;
const SAMPLING = ["temperature", "top_p", "frequency_penalty", "presence_penalty"];

type CharacterBody = Record<string, unknown> & { model?: string; messages?: Array<{ role: string; content: string }> };

/** The rewritten body, or null when the request is not the character's. */
export function rewriteCharacterBody(body: CharacterBody, liveModel: string, candidate: BenchCandidate): CharacterBody | null {
  const system = body.messages?.[0];
  if (body.model !== liveModel || system?.role !== "system" || system.content.length < MIN_CHARACTER_SYSTEM_CHARS) return null;
  const { provider: _provider, reasoning_effort: _effort, disable_reasoning: _disabled, ...rest } = body;
  return {
    ...Object.fromEntries(Object.entries(rest).filter(([key]) => !SAMPLING.includes(key))),
    model: candidate.model, reasoning: false,
    ...(candidate.disableReasoning ? { disable_reasoning: true } : {}),
    ...(candidate.reasoningEffort ? { reasoning_effort: candidate.reasoningEffort } : {}),
    ...(candidate.provider ? { provider: candidate.provider } : {}),
  };
}

export function overrideCharacterModel(candidate: BenchCandidate, liveModel: string): OverrideTally {
  const tally: OverrideTally = { calls: 0, rewritten: 0, costUsd: 0, finishReasons: {}, reasoningTokens: 0 };
  const baseFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.endsWith("/functions/v1/proxy-llm") || typeof init?.body !== "string") return baseFetch(input, init);
    const rewritten = rewriteCharacterBody(JSON.parse(init.body) as CharacterBody, liveModel, candidate);
    const response = await baseFetch(input, rewritten ? { ...init, body: JSON.stringify(rewritten) } : init);
    tally.calls += 1;
    if (rewritten) tally.rewritten += 1;
    // Batch answers only: the bench never streams.
    const data = response.ok ? await response.clone().json().catch(() => null) as { usage?: { cost?: unknown; completion_tokens_details?: { reasoning_tokens?: unknown } }; choices?: Array<{ finish_reason?: unknown }> } | null : null;
    if (typeof data?.usage?.cost === "number") tally.costUsd += data.usage.cost;
    if (rewritten) {
      const reason = response.ok ? String(data?.choices?.[0]?.finish_reason ?? "?") : `HTTP ${response.status}`;
      tally.finishReasons[reason] = (tally.finishReasons[reason] ?? 0) + 1;
      const reasoning = data?.usage?.completion_tokens_details?.reasoning_tokens;
      if (typeof reasoning === "number") tally.reasoningTokens += reasoning;
    }
    return response;
  }) as typeof fetch;
  return tally;
}

/**
 * Optional wait before each `proxy-llm` request. The app sets none: only the
 * headless benches do, so that they leave quota to the live calls of the same
 * account (`scripts/eval-judge/rateGate.ts`). Awaited before the request's own
 * timeout and latency clock. The orchestrator's limit on a character turn does
 * include it: benches book their slots before the turn (`bookCharacterTurn`).
 */
export type ProxyLlmGate = (signal?: AbortSignal) => Promise<void>;

let gate: ProxyLlmGate | null = null;

export function setProxyLlmGate(next: ProxyLlmGate | null): void {
  gate = next;
}

export async function waitForProxyLlmGate(signal?: AbortSignal): Promise<void> {
  if (gate) await gate(signal);
}

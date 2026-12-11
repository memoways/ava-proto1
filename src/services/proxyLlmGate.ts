/**
 * Optional wait before each `proxy-llm` request. The app sets none: only the
 * headless benches do, so that they leave quota to the live calls of the same
 * account (`scripts/eval-judge/rateGate.ts`). Awaited before any timeout or
 * latency clock starts, so the wait is never counted as model time.
 */
export type ProxyLlmGate = (signal?: AbortSignal) => Promise<void>;

let gate: ProxyLlmGate | null = null;

export function setProxyLlmGate(next: ProxyLlmGate | null): void {
  gate = next;
}

export async function waitForProxyLlmGate(signal?: AbortSignal): Promise<void> {
  if (gate) await gate(signal);
}

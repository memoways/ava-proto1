/** Audit lot A3c (I11): bounds on what a caller can make us pay for. */
export const TTS_MAX_CHARS = 5_000;
export const RAG_QUERY_MAX_CHARS = 8_000;
export const RAG_MAX_MATCH_COUNT = 30;
export const RAG_MAX_RETRIEVE_K = 100;

/** A whole number between `min` and `max`; `fallback` for anything else. */
export function boundedInteger(value: unknown, fallback: number, min: number, max: number): number {
  const number = typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : fallback;
  return Math.min(max, Math.max(min, number));
}

/** ElevenLabs voice ids go into the request URL: letters, digits, `_` and `-` only. */
export function isSafeVoiceId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

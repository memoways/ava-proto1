/**
 * Audit lot A3b (I5): the game guard is on unless it is explicitly turned off.
 *
 * Only the exact value "false" (case and surrounding spaces ignored) disables it.
 * A missing, empty, misspelled or unknown value keeps the guard on, so a lost
 * secret can no longer open STT, LLM, TTS and RAG to anonymous callers.
 */
export function isGameGuardDisabled(value: string | undefined | null): boolean {
  return typeof value === "string" && value.trim().toLowerCase() === "false";
}

/** Log line written each time a request is served without the guard. */
export function unguardedRequestWarning(bucket: string): string {
  return `[game-guard] GAME_SECURITY_ENFORCED=false: ${bucket} request served WITHOUT authentication or quota`;
}

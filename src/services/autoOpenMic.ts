/**
 * Micro ouvert d'office (C1 des tests de décembre, lot 1, `docs/plan_micro_ouvert_d_office.md`).
 *
 * In hands-free mode the call microphone opens by itself once per call, after the character's greeting has
 * been saved and said. A player who cuts the microphone keeps it cut until the end of that call; a new call
 * (new call id) opens it again. This module only decides; the opening itself always goes through the single
 * existing door (`handleToggleHandsFree` in `IndexPRD4.tsx`), and turn decisions stay in `handsFreeVoice.ts`.
 */

/** What opened the microphone, carried by the telemetry (JSON only, no column). */
export type MicOpenTrigger = "auto" | "player" | "rearm";

export interface AutoOpenMicInput {
  /** The environment's hands-free setting. */
  handsFree: boolean;
  /** Conversation screen shown and call not ended. */
  inCall: boolean;
  /** Id of the current call; null before its greeting is saved. */
  callId: string | null;
  /** First call: greeting not saved yet (`openingPending`). */
  openingPending: boolean;
  /** Call whose greeting has been said (played, failed or cut); null while it is still being said. */
  greetingDoneCallId: string | null;
  /** A video or a voice comment holds the microphone (`conversationMicHold`), or a cinematic holds input. */
  held: boolean;
  /** Microphone already listening or being opened. */
  listeningOrStarting: boolean;
  memory: AutoOpenMicMemory;
}

/** Per-call memory: the automatic attempt already made, the player's own cut. */
export interface AutoOpenMicMemory {
  attemptedCallId: string | null;
  mutedCallId: string | null;
}

export const EMPTY_AUTO_OPEN_MEMORY: AutoOpenMicMemory = { attemptedCallId: null, mutedCallId: null };

/** Pure: should the microphone open by itself now? */
export function shouldAutoOpenMic(input: AutoOpenMicInput): boolean {
  const { callId, memory } = input;
  if (!input.handsFree || !input.inCall || !callId) return false;
  if (input.openingPending || input.greetingDoneCallId !== callId) return false;
  if (input.held || input.listeningOrStarting) return false;
  return memory.attemptedCallId !== callId && memory.mutedCallId !== callId;
}

/** Pure: the microphone was opened (by the app or the player) in this call; no further automatic attempt. */
export function noteMicOpened(memory: AutoOpenMicMemory, callId: string | null): AutoOpenMicMemory {
  return callId ? { ...memory, attemptedCallId: callId } : memory;
}

/** Pure: the player cut the microphone in this call; it stays cut until the next call. */
export function noteMicCutByPlayer(memory: AutoOpenMicMemory, callId: string | null): AutoOpenMicMemory {
  return callId ? { ...memory, mutedCallId: callId } : memory;
}

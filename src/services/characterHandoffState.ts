import { isCharacterKey } from './characterRegistry';
import type { RuntimeCharacter } from '@/types';

/**
 * `sessions.pending_handoff` is now only the concurrency guard of the session writes (`writeHandoffSnapshot`
 * compares the stored value with the one it read). The character-to-character passage it used to carry (offers,
 * open requests, prepared state) was removed with the call buttons; old rows that still hold one parse as an
 * inert state and stay readable. Columns are kept: no migration.
 */
export interface HandoffContext {
  sessionId: string;
  sourceCharacter: RuntimeCharacter;
  orchestrationVersionId: string;
  turnId: string;
  turnIndex: number;
}
export interface HandoffState extends HandoffContext {
  schemaVersion: 2;
  revision: string;
  sourceCallId?: string;
  /** Always 'none' for rows written now. Old rows may carry another value; it is ignored. */
  state: string;
}

export function parseHandoffState(raw: unknown): HandoffState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as HandoffState;
  if (s.schemaVersion !== 2 || typeof s.state !== 'string' || typeof s.revision !== 'string' || !s.revision
    || typeof s.sessionId !== 'string' || !isCharacterKey(s.sourceCharacter)
    || typeof s.orchestrationVersionId !== 'string' || typeof s.turnId !== 'string'
    || !Number.isSafeInteger(s.turnIndex) || s.turnIndex < 1) return null;
  if (s.sourceCallId !== undefined && (typeof s.sourceCallId !== 'string' || !s.sourceCallId || s.sourceCallId.length > 200)) return null;
  return s;
}

/** A fresh neutral state for this turn: new revision, same call. */
export function advanceHandoffTurn(raw: unknown, context: HandoffContext): HandoffState {
  const previous = parseHandoffState(raw);
  const same = previous?.sessionId === context.sessionId && previous.sourceCharacter === context.sourceCharacter
    && previous.orchestrationVersionId === context.orchestrationVersionId ? previous : null;
  return { ...context, schemaVersion: 2, revision: crypto.randomUUID(), sourceCallId: same?.sourceCallId, state: 'none' };
}

export function revokeHandoff(state: HandoffState): HandoffState {
  return { ...state, revision: crypto.randomUUID(), state: 'none' };
}

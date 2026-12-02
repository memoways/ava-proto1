import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { inferSpokenWith } from './characterConversation';

export const HANDOFF_DEPENDENCY_TIMEOUT_MS = 3_000;

/** Current call only. A receipt + preceding user turn is one exchange, irrespective of STT fragments. */
export function completedCallExchanges(history: ConversationMessage[], character: RuntimeCharacter): number {
  let count = 0;
  let pendingUser = false;
  const seen = new Set<string>();
  history.forEach((message, index) => {
    if (message.callStart || message.callTransfer || inferSpokenWith(history, index) !== character) {
      count = 0; pendingUser = false; seen.clear();
    }
    if (inferSpokenWith(history, index) !== character) return;
    if (message.role === 'user') { pendingUser = true; return; }
    const r = message.delivery;
    if (!pendingUser || message.callStart || message.callTransfer || !r || seen.has(r.turnId)) return;
    pendingUser = false;
    seen.add(r.turnId);
    if (r.character === character && r.status === 'completed' && r.generated.trim()
      && r.delivered === r.generated && !r.uncertain && !r.privateContinuation) count++;
  });
  return count;
}

/**
 * Two lifetimes. The request lease belongs to a turn in a call: the next turn supersedes it. The GM post-turn
 * belongs to the call: it completes and is recorded while later turns run, and stops only with that call
 * (`endCall`), or when another session, call or character binds. Generic over the registry.
 * (The character-to-character passage it once guarded is gone; the lease name is historical.)
 */
export class HandoffCoordinator<Character extends string = RuntimeCharacter> {
  private generation = 0;
  private owner: string | null = null;
  private lifetime = new AbortController();
  private callScope: string | null = null;
  private callLifetime = new AbortController();
  bind(session: string, call: string, source: Character, version: string, request: string) {
    const scope = JSON.stringify([session, call, source]);
    if (this.callScope !== scope) { if (this.callScope !== null) this.endCall(); this.callScope = scope; }
    const owner = JSON.stringify([session, call, source, version, request]);
    if (this.owner !== owner) { this.invalidate(); this.owner = owner; }
    const generation = this.generation;
    return { current: () => this.generation === generation && this.owner === owner && !this.lifetime.signal.aborted,
      signal: this.lifetime.signal, postTurnSignal: this.callLifetime.signal };
  }
  /** Drops the request lease only. */
  invalidate() { this.lifetime.abort('lease-invalidated'); this.lifetime = new AbortController(); this.generation++; this.owner = null; }
  /** Call end, character change, restart: drops the lease and the pending GM post-turns. */
  endCall() { this.invalidate(); this.callLifetime.abort('call-ended'); this.callLifetime = new AbortController(); this.callScope = null; }

}

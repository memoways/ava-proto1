import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { hasSpokenWithCharacter } from './characterConversation';
import { completedCallExchanges } from './handoffCoordinator';
import { AVA_CHARACTER_REGISTRY } from './characterRegistry';

/** Characters the game knows how to call; the published experience and the profile then decide. */
export const CALLABLE_CHARACTERS: readonly RuntimeCharacter[] = AVA_CHARACTER_REGISTRY.entries
  .filter(entry => entry.availability === 'active').map(entry => entry.key as RuntimeCharacter);

export interface ShortcutReadiness { enabled: boolean; ready: boolean }

/**
 * Call shortcut: after `threshold` complete exchanges in the current call, one button per character who is
 * active in the published experience, enabled and ready, never called in this session, and not on the line.
 * Before the threshold, or when everybody has been called, nothing is offered: the player goes back through the grid.
 */
export function callShortcutTargets(input: {
  current: RuntimeCharacter;
  history: ConversationMessage[];
  threshold: number;
  activeCharacters: readonly string[] | null | undefined;
  readiness: Partial<Record<RuntimeCharacter, ShortcutReadiness | null>>;
}): RuntimeCharacter[] {
  if (completedCallExchanges(input.history, input.current) < input.threshold) return [];
  const active = input.activeCharacters ?? [];
  return CALLABLE_CHARACTERS.filter(character => {
    if (character === input.current || !active.includes(character)) return false;
    const readiness = input.readiness[character];
    if (!readiness?.enabled || !readiness.ready) return false;
    return !hasSpokenWithCharacter(input.history, character);
  });
}

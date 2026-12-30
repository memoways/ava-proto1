/**
 * Who may be called (docs/plan_ava_leo_jouables.md §4). The code is the same everywhere, so Ava and Léo also need the
 * data of the environment: a profile switched on and complete, and their name in the version of the Game Master.
 * Max and Emma keep their own rule: a failed read never greys them.
 */
import type { RuntimeCharacter } from "@/types/conversationMemory";
import { AVA_CHARACTER_REGISTRY, registeredCharacter } from "@/services/characterRegistry";

export function needsExperienceProof(character: RuntimeCharacter): boolean {
  return character !== "max" && character !== "emma";
}

export function openInExperience(
  character: RuntimeCharacter,
  profile: { enabled: boolean; ready: boolean } | null | undefined,
  activeCharacters: readonly string[] | null | undefined,
): boolean {
  if (!needsExperienceProof(character)) return true;
  return registeredCharacter(AVA_CHARACTER_REGISTRY, character)?.availability === "active"
    && profile?.enabled === true && profile.ready === true
    && Boolean(activeCharacters?.includes(character));
}

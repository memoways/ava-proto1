import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { EffectiveVoice } from "@/services/effectiveVoice";

/** A character in a list: « Inactif » while the game does not offer it, whatever is prepared for it. */
export function CharacterName({ id }: { id: string }) {
  return closedInGame(id)
    ? <>{displayNameForCharacter(id)} <span className="adm2-tag">Inactif</span></>
    : <>{displayNameForCharacter(id)}</>;
}

/**
 * Next to « Inactif »: what is prepared is never announced as something a player hears, nor the fallback voice of a
 * service as something prepared.
 */
export const plannedVoice = (id: string, voices: readonly Pick<EffectiveVoice, "voiceSource">[], summary: string) => {
  if (!closedInGame(id)) return summary;
  return voices.every(({ voiceSource }) => voiceSource === "engine_default") ? "Aucune voix choisie." : `Prévu : ${summary}`;
};

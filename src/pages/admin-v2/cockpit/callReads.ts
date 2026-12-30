/** What the table « Ce que le joueur aura » needs beyond the device settings. Read only, asked to the database. */
import { fetchPublishedActiveCharacters, getCharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";
import { hashStationCode, readStationCode, type ConcurrencyLimits } from "@/services/conversationSeats";
import { loadStreamingAvatarSettingsFromDB } from "@/services/streamingAvatar/settings";
import { needsExperienceProof } from "@/services/characterOpening";
import type { RuntimeCharacter } from "@/types/conversationMemory";
import { checkName } from "../characters/RuntimeText";
import { checkSettingsReadable, type CharacterState } from "./cockpitReads";

/** The answers the game itself asks before a call: who is ready, who the published Game Master offers. */
export async function loadCallSettings() {
  await checkSettingsReadable();
  const [avatar, listed, answers] = await Promise.all([
    loadStreamingAvatarSettingsFromDB(),
    fetchPublishedActiveCharacters(),
    Promise.all(AVA_CHARACTER_REGISTRY.entries.map(async ({ key }) => [key, (await getCharacterRuntimeReadiness(key as RuntimeCharacter))?.ready === true] as const)),
  ]);
  if (!listed) throw new Error("version publiée du Game Master non lue");
  return { avatar, listed: listed as readonly string[], ready: Object.fromEntries(answers) as Record<string, boolean> };
}

/**
 * Why the player cannot call this character, `null` when they can. Same rule as the game: a ready profile for
 * everyone; Ava and Léo also their name in the published Game Master.
 */
export function notCallable({ key, active, missing }: CharacterState, ready: boolean, listed: readonly string[]): string | null {
  const lacks = missing?.length ? ` Il manque : ${missing.map(checkName).join(", ")}.` : "";
  if (!ready) return `${active ? "Son profil est incomplet." : "Son interrupteur « Actif » est éteint."}${lacks}`;
  if (needsExperienceProof(key as RuntimeCharacter) && !listed.includes(key)) return "Absent de la version publiée du Game Master.";
  return null;
}

/** The name of the station this browser is, `null` when it is none. */
export async function stationOfThisBrowser(limits: ConcurrencyLimits): Promise<string | null> {
  const code = readStationCode();
  if (!code) return null;
  const hash = await hashStationCode(code);
  return limits.stations.find((station) => station.codeHash === hash)?.label ?? null;
}

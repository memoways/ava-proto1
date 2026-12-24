import { TTS_PROVIDER_LIST } from "@/services/tts/registry";
import { normalizeStateProfile, serializeStateProfile } from "@/services/characterState";
import { VOICE_CHARACTERS, type VoiceCharacter } from "@/services/deviceServices";
import type { CharacterAutoReadiness, CharacterRuntimeProfile, updateCharacterRuntimeProfile } from "@/services/experienceOrchestration";
import { characterVoice, type CharacterVoiceCatalogue } from "@/services/tts/characterVoices";
import type { TTSProviderId } from "@/services/tts/types";

/** The characters whose voice the game plays today. */
export const isVoiceCharacter = (key: string): key is VoiceCharacter => (VOICE_CHARACTERS as readonly string[]).includes(key);

export const providerLabel = (provider: string | null) => TTS_PROVIDER_LIST.find((entry) => entry.id === provider)?.label ?? provider;

/** One line for the folded « Audio » block: provider and voice in use. */
export function audioSummary(profile: CharacterRuntimeProfile, voiceId: string | null | undefined): string {
  const provider = providerLabel(profile.tts_provider);
  if (!provider) return "Aucun fournisseur TTS";
  const voice = voiceId ? `voix ${voiceId.length > 12 ? `${voiceId.slice(0, 8)}…` : voiceId}` : "sans Voice ID";
  const roughness = profile.rugosite ? ` · rugosité ${profile.rugosite}` : "";
  return `${provider} · ${voice}${roughness}`;
}

export const profileVoice = (voices: CharacterVoiceCatalogue, profile: Pick<CharacterRuntimeProfile, "character_key" | "tts_provider">) =>
  characterVoice(voices, profile.character_key, profile.tts_provider as TTSProviderId | null);

/** The columns written with « Enregistrer le profil »: the screen, the shared voice and the automatic checks. */
export function profilePatch(
  profile: CharacterRuntimeProfile,
  auto: CharacterAutoReadiness | undefined,
  voices: CharacterVoiceCatalogue,
): Parameters<typeof updateCharacterRuntimeProfile>[1] {
  const state = normalizeStateProfile(profile.state_profile);
  return {
    notion_character_id: auto?.characterId ?? profile.notion_character_id,
    opening_line: profile.opening_line,
    portrait_url: profile.portrait_url,
    tts_provider: profile.tts_provider,
    tts_voice_id: profileVoice(voices, profile) ?? profile.tts_voice_id,
    prompt_validated: Boolean(auto?.hasPrompt),
    rag_validated: (auto?.ragChunks ?? 0) > 0,
    qualitative_tests_validated: profile.qualitative_tests_validated,
    knowledge_isolation_validated: profile.knowledge_isolation_validated,
    rugosite: profile.rugosite ?? 0,
    // Lot D: written only when the column exists (after the Lovable migration).
    ...("state_profile" in profile ? { state_profile: state ? serializeStateProfile(state) : null } : {}),
  };
}

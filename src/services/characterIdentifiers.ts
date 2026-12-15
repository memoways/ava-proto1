import { VIDEO_SERVICE_LABELS, videoIdGap, type CharacterServiceIds, type VideoIdService } from "./streamingAvatar/characterIds";
import { characterVoice, type CharacterVoiceCatalogue } from "./tts/characterVoices";
import type { TTSProviderId } from "./tts/types";

/**
 * What a character still lacks to be published, from the central IDs (« Personnages ›
 * Identifiants ») and the service this environment chose for it. One short sentence per gap.
 */
export interface CharacterIdentifierStatus {
  /** Video decision: a service with all its IDs, or « Pas de vidéo » chosen explicitly. */
  video: { ok: boolean; hint: string };
  /** Voice: the chosen provider has a voice ID in the shared catalogue. */
  voice: { ok: boolean; hint: string };
}

export interface CharacterIdentifierInput {
  character: string;
  /** `characterLinks.<key>.provider` of this environment (`none` = « Pas de vidéo »), absent = not chosen. */
  videoProvider: string | null | undefined;
  characterIds: CharacterServiceIds;
  /** `character_runtime_profiles.tts_provider` of this environment. */
  ttsProvider: string | null | undefined;
  /** The shared catalogue as stored (no prefill from a profile). */
  voices: CharacterVoiceCatalogue;
}

export function characterIdentifierStatus(input: CharacterIdentifierInput): CharacterIdentifierStatus {
  const gap = videoIdGap(input.character, input.videoProvider, input.characterIds);
  const video = gap.choice === "none"
    ? { ok: true, hint: "Pas de vidéo (voix seule)" }
    : gap.choice === "unset"
    ? { ok: false, hint: "Choisir un service vidéo ou « Pas de vidéo »" }
    : gap.missing.length === 0
    ? { ok: true, hint: `${VIDEO_SERVICE_LABELS[gap.service as VideoIdService]} : identifiants présents` }
    : { ok: false, hint: `${VIDEO_SERVICE_LABELS[gap.service as VideoIdService]} : manque ${gap.missing.join(", ")}` };
  const provider = (input.ttsProvider || null) as TTSProviderId | null;
  const voiceId = characterVoice(input.voices, input.character, provider);
  const voice = !provider
    ? { ok: false, hint: "Choisir le fournisseur de voix" }
    : voiceId
    ? { ok: true, hint: `${provider} · ${voiceId}` }
    : { ok: false, hint: `Voice ID ${provider} absent de « Identifiants »` };
  return { video, voice };
}

/** The gaps of one character as short phrases (empty when complete). */
export function characterIdentifierGaps(status: CharacterIdentifierStatus): string[] {
  return [status.video, status.voice].filter((check) => !check.ok).map((check) => check.hint);
}

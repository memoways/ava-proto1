import { characterIdentifierStatus, type CharacterIdentifierStatus } from "@/services/characterIdentifiers";
import {
  fetchCharacterAutoReadiness,
  type CharacterAutoReadiness,
  type CharacterRuntimeProfile,
} from "@/services/experienceOrchestration";
import { loadStreamingAvatarSettingsFromDB } from "@/services/streamingAvatar/settings";
import { loadCharacterVoicesFromDB } from "@/services/tts/characterVoices";

/**
 * The checks a character must pass before it can be activated (Réglages personnages shows them,
 * Orchestration blocks the switch while one is missing). `identifiers` comes from
 * `characterIdentifierStatus`: video service with its IDs (or « Pas de vidéo »), voice of the
 * chosen provider in the shared catalogue.
 */
export function readiness(
  profile: CharacterRuntimeProfile,
  auto: CharacterAutoReadiness | undefined,
  identifiers: CharacterIdentifierStatus,
): Array<{ label: string; ok: boolean; hint: string }> {
  const chunks = auto?.ragChunks ?? 0;
  return [
    {
      label: "Fiche Notion",
      ok: Boolean(auto?.characterId),
      hint: auto?.characterId
        ? `Fiche « ${auto.characterName} » synchronisée`
        : "Aucune fiche « En cours » trouvée dans Contenu Notion → Sync Notion",
    },
    {
      label: "Prompt compilé",
      ok: Boolean(auto?.hasPrompt),
      hint: auto?.hasPrompt
        ? "Prompt présent dans Personnages"
        : "Lancer une synchronisation Notion pour générer le prompt du personnage",
    },
    {
      label: "Corpus RAG isolé",
      ok: chunks > 0,
      hint: chunks > 0 ? `${chunks} chunk(s) indexé(s)` : "Aucun chunk indexé pour ce personnage (onglet Embeddings)",
    },
    {
      label: "Portrait",
      ok: Boolean(profile.portrait_url),
      hint: profile.portrait_url ? "Portrait défini" : "Téléverser un portrait ci-dessous",
    },
    {
      label: "Phrase d’ouverture",
      ok: Boolean(profile.opening_line),
      hint: profile.opening_line ? "Phrase définie" : "Saisir la première réplique du personnage",
    },
    {
      label: "Avatar vidéo",
      ok: identifiers.video.ok,
      hint: identifiers.video.hint,
    },
    {
      label: "Voix du fournisseur",
      ok: identifiers.voice.ok,
      hint: identifiers.voice.hint,
    },
    {
      label: "Tests qualitatifs",
      ok: profile.qualitative_tests_validated,
      hint: profile.qualitative_tests_validated
        ? "Conversation de validation effectuée"
        : "Tester le ton, l'ouverture et les réponses avant activation",
    },
    {
      label: "Isolation des connaissances",
      ok: profile.knowledge_isolation_validated,
      hint: profile.knowledge_isolation_validated
        ? "Absence de fuite entre personnages validée"
        : "Vérifier que le personnage ne récupère pas les faits privés d'un autre corpus",
    },
  ];
}

/**
 * What each character still lacks before it can be activated, the label of each missing check
 * (`[]` = complete). `null` for a character means the checks could not be read: the switch stays
 * closed rather than guessing.
 */
export async function loadCharacterPublicationGaps(
  profiles: readonly CharacterRuntimeProfile[],
): Promise<Record<string, string[] | null>> {
  try {
    const [avatar, voices, auto] = await Promise.all([
      loadStreamingAvatarSettingsFromDB(),
      loadCharacterVoicesFromDB(),
      fetchCharacterAutoReadiness(profiles.map((profile) => profile.display_name)).catch(() => ({} as Record<string, CharacterAutoReadiness>)),
    ]);
    return Object.fromEntries(profiles.map((profile) => {
      const identifiers = characterIdentifierStatus({
        character: profile.character_key,
        videoProvider: avatar.characterLinks[profile.character_key]?.provider,
        characterIds: avatar.characterIds,
        ttsProvider: profile.tts_provider,
        voices,
      });
      const blockers = readiness(profile, auto[profile.display_name], identifiers).filter((check) => !check.ok);
      return [profile.character_key, blockers.map((check) => check.label)];
    }));
  } catch {
    return Object.fromEntries(profiles.map((profile) => [profile.character_key, null]));
  }
}

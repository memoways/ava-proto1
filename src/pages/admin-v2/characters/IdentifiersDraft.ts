/** What « Identifiants » adds to the shared hook: every field of the table exists in the draft, and only the typed ones are written. */
import type { CharacterIdentifiers, IdentifierGuards } from "@/components/admin/characters/identifiers/useCharacterIdentifiers";
import { changedFields } from "@/components/adminV2/settingForm";
import { saveAdminSettingChanges, type SettingChange } from "@/services/adminSettingsRow";
import { STREAMING_AVATAR_SETTINGS_KEY } from "@/services/streamingAvatar/settings";
import { VIDEO_ID_FIELDS, VIDEO_ID_SERVICES, idsOf } from "@/services/streamingAvatar/characterIds";
import { CHARACTER_VOICES_KEY, VOICE_CHARACTERS, VOICE_PROVIDERS, type CharacterVoiceCatalogue } from "@/services/tts/characterVoices";
import { checkSettingsReadable } from "../cockpit/cockpitReads";

/** One entry per field, empty when there is none: a new character's first ID is then one change, not a whole block. */
export function allFields({ characterIds, voices }: CharacterIdentifiers, read = (text: string) => text): CharacterIdentifiers {
  const full: CharacterIdentifiers = { characterIds: { ...characterIds }, voices: { ...voices } };
  for (const { key } of VOICE_CHARACTERS) {
    full.characterIds[key] = Object.fromEntries(VIDEO_ID_SERVICES.map((service) => [
      service, Object.fromEntries(VIDEO_ID_FIELDS[service].map((field) => [field, read(idsOf(characterIds, key, service)[field] ?? "")])),
    ]));
    full.voices[key] = Object.fromEntries(VOICE_PROVIDERS.map((provider) => [provider, read(voices[key]?.[provider] ?? "")]));
  }
  return full;
}

const trimmed = (value: Partial<CharacterIdentifiers>) => allFields({ characterIds: {}, voices: {}, ...value }, (text) => text.trim());
const typed = (part: keyof CharacterIdentifiers, saved: CharacterIdentifiers[typeof part], next: CharacterIdentifiers[typeof part]): SettingChange[] =>
  changedFields(trimmed({ [part]: saved })[part], trimmed({ [part]: next })[part]);

export const IDENTIFIER_GUARDS: Omit<IdentifierGuards, "confirm"> = {
  check: checkSettingsReadable,
  same: (a, b) => ({
    characterIds: typed("characterIds", b.characterIds, a.characterIds).length === 0,
    voices: typed("voices", b.voices, a.voices).length === 0,
  }),
  saveVoices: async (next, saved) => (await saveAdminSettingChanges<CharacterVoiceCatalogue>(CHARACTER_VOICES_KEY, typed("voices", saved, next))).value,
  saveIds: async (next, saved) => {
    const changes = typed("characterIds", saved, next).map((change) => ({ ...change, path: ["characterIds", ...change.path] }));
    return (await saveAdminSettingChanges<Pick<CharacterIdentifiers, "characterIds">>(STREAMING_AVATAR_SETTINGS_KEY, changes)).value.characterIds;
  },
};

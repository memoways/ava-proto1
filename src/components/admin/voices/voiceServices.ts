import { useCallback, useEffect, useState } from "react";
import type { ServiceSource } from "./useServiceDraft";
import { AVA_CHARACTER_KEYS, displayNameForCharacter } from "@/services/characterRegistry";
import { writeEnvironmentStorage } from "@/services/environmentContext";
import { listCharacterRuntimeProfiles } from "@/services/experienceOrchestration";
import { getTTSSettings, loadTTSSettingsFromDB, resetTTSSettings, saveTTSSettingsToDB, type TTSSettings } from "@/services/settingsService";
import {
  getCartesiaSettings, getFishSettings, getGradiumSettings, getInworldSettings,
  loadCartesiaSettingsFromDB, loadFishSettingsFromDB, loadGradiumSettingsFromDB, loadInworldSettingsFromDB,
  resetCartesiaSettings, resetFishSettings, resetInworldSettings,
  saveCartesiaSettingsToDB, saveFishSettingsToDB, saveGradiumSettingsToDB, saveInworldSettingsToDB,
  type CartesiaSettings, type FishSettings, type GradiumSettings, type InworldSettings,
} from "@/services/tts/providerSettings";

const keepIn = (key: string) => (value: object) => writeEnvironmentStorage(key, JSON.stringify(value));

export const ELEVENLABS_VOICE: ServiceSource<TTSSettings> = {
  key: "ava_tts_settings", label: "Voix ElevenLabs", savedToast: "ElevenLabs enregistré ✓", resetToast: "ElevenLabs réinitialisé",
  read: getTTSSettings, load: () => loadTTSSettingsFromDB(), save: (value) => saveTTSSettingsToDB(value), keep: keepIn("ava_tts_settings"), reset: resetTTSSettings,
};
export const INWORLD_VOICE: ServiceSource<InworldSettings> = {
  key: "ava_tts_settings_inworld", label: "Voix Inworld", savedToast: "Inworld enregistré ✓", resetToast: "Inworld réinitialisé",
  read: getInworldSettings, load: () => loadInworldSettingsFromDB(), save: (value) => saveInworldSettingsToDB(value), keep: keepIn("ava_tts_settings_inworld"), reset: resetInworldSettings,
};
export const FISH_VOICE: ServiceSource<FishSettings> = {
  key: "ava_tts_settings_fish", label: "Voix Fish Audio", savedToast: "Fish Audio enregistré ✓", resetToast: "Fish Audio réinitialisé",
  read: getFishSettings, load: () => loadFishSettingsFromDB(), save: (value) => saveFishSettingsToDB(value), keep: keepIn("ava_tts_settings_fish"), reset: resetFishSettings,
};
/** No reset of the row here: « Valeurs par défaut » of Gradium only changes the draft of one character. */
export const GRADIUM_VOICE: ServiceSource<GradiumSettings> = {
  key: "ava_tts_settings_gradium", label: "Voix Gradium", savedToast: "Gradium enregistré ✓",
  read: getGradiumSettings, load: () => loadGradiumSettingsFromDB(), save: (value) => saveGradiumSettingsToDB(value), keep: keepIn("ava_tts_settings_gradium"),
};
export const CARTESIA_VOICE: ServiceSource<CartesiaSettings> = {
  key: "ava_tts_settings_cartesia", label: "Voix Cartesia", savedToast: "Cartesia enregistré ✓", resetToast: "Cartesia réinitialisé",
  read: getCartesiaSettings, load: () => loadCartesiaSettingsFromDB(), save: (value) => saveCartesiaSettingsToDB(value), keep: keepIn("ava_tts_settings_cartesia"), reset: resetCartesiaSettings,
};

export type GradiumCharacterOption = {
  character_key: string;
  display_name: string;
  tts_voice_id: string | null;
  tts_provider: string | null;
};

const nameless = (keys: readonly string[]): GradiumCharacterOption[] =>
  keys.map((key) => ({ character_key: key, display_name: displayNameForCharacter(key), tts_voice_id: null, tts_provider: null }));

/** Characters of the current screen. */
const GRADIUM_CHARACTER_ORDER = ["max", "emma"];

/** Characters whose Gradium voice is tuned, with the service and the voice of their profile. */
export function useGradiumCharacters({ keys = GRADIUM_CHARACTER_ORDER }: { keys?: readonly string[] } = {}) {
  const [characters, setCharacters] = useState<GradiumCharacterOption[]>(() => nameless(keys));
  /** The names stay when the profiles cannot be read: only a page that shows it says so. */
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const reload = useCallback(() => listCharacterRuntimeProfiles()
    .then((profiles) => {
      const options = profiles
        .filter((profile) => keys.includes(profile.character_key))
        .sort((a, b) => keys.indexOf(a.character_key) - keys.indexOf(b.character_key))
        .map((profile) => ({
          character_key: profile.character_key,
          display_name: profile.display_name,
          tts_voice_id: profile.tts_voice_id,
          tts_provider: profile.tts_provider,
        }));
      if (options.length > 0) setCharacters(options);
      setError(null);
      setReady(true);
    })
    .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause))), [keys]);
  useEffect(() => { void reload(); }, [reload]);
  return { characters, error, ready, reload };
}

export const EVERY_CHARACTER = AVA_CHARACTER_KEYS;

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { normalizeCallFarewellPhrases } from "@/services/callFarewell";
import type { HandsFreeVoiceSettings } from "@/services/handsFreeVoice";
import {
  getGameplaySettings,
  normalizeCallShortcutExchanges,
  saveGameplaySettings,
  saveGameplaySettingsToDB,
  type GameplaySettings,
} from "@/services/settingsService";
import { normalizeSpeechPace } from "@/services/speechPace";

interface Options {
  saveChanged?: SaveDraft<GameplaySettings>;
  /** Name in the bar of unsaved changes. */
  label?: string;
}

/** Draft of the call settings, shared by the two admins. The screen reads the settings and hands them over with `receive`. */
export function useCallSettings({ saveChanged, label = "Orchestration : déroulement et voix" }: Options = {}) {
  const [gameplay, setGameplay] = useState<GameplaySettings>(getGameplaySettings());
  const [savedGameplay, setSavedGameplay] = useState(gameplay);
  const [saving, setSaving] = useState(false);

  const receive = useCallback((next: GameplaySettings) => {
    setGameplay(next);
    setSavedGameplay(next);
  }, []);

  const globalChanged = gameplay.TIMEOUT_SECONDS !== savedGameplay.TIMEOUT_SECONDS
    || gameplay.SHOW_QUESTIONNAIRE !== savedGameplay.SHOW_QUESTIONNAIRE
    || gameplay.SHOW_WHO_IS_WHO !== savedGameplay.SHOW_WHO_IS_WHO
    || gameplay.QUESTIONNAIRE_MODE !== savedGameplay.QUESTIONNAIRE_MODE
    || gameplay.VOICE_INCREMENTAL_OUTPUT !== savedGameplay.VOICE_INCREMENTAL_OUTPUT
    || gameplay.VOICE_STREAMED_LLM !== savedGameplay.VOICE_STREAMED_LLM
    || gameplay.CALL_SHORTCUT_AFTER_EXCHANGES !== savedGameplay.CALL_SHORTCUT_AFTER_EXCHANGES
    || JSON.stringify(gameplay.CALL_FAREWELL_PHRASES) !== JSON.stringify(savedGameplay.CALL_FAREWELL_PHRASES)
    || JSON.stringify(gameplay.SPEECH_PACE) !== JSON.stringify(savedGameplay.SPEECH_PACE)
    || JSON.stringify(gameplay.VOICE_HANDS_FREE) !== JSON.stringify(savedGameplay.VOICE_HANDS_FREE);

  const saveGlobalSettings = async () => {
    setSaving(true);
    try {
      const fields = {
        TIMEOUT_SECONDS: gameplay.TIMEOUT_SECONDS,
        SHOW_QUESTIONNAIRE: gameplay.SHOW_QUESTIONNAIRE,
        SHOW_WHO_IS_WHO: gameplay.SHOW_WHO_IS_WHO,
        QUESTIONNAIRE_MODE: gameplay.QUESTIONNAIRE_MODE,
        VOICE_HANDS_FREE: gameplay.VOICE_HANDS_FREE,
        VOICE_INCREMENTAL_OUTPUT: gameplay.VOICE_INCREMENTAL_OUTPUT,
        VOICE_STREAMED_LLM: gameplay.VOICE_STREAMED_LLM,
        CALL_SHORTCUT_AFTER_EXCHANGES: normalizeCallShortcutExchanges(gameplay.CALL_SHORTCUT_AFTER_EXCHANGES),
        CALL_FAREWELL_PHRASES: normalizeCallFarewellPhrases(gameplay.CALL_FAREWELL_PHRASES),
        SPEECH_PACE: normalizeSpeechPace(gameplay.SPEECH_PACE),
      };
      if (saveChanged) {
        const next = { ...savedGameplay, ...fields };
        // An emptied list becomes the default one: when it already was, there is nothing left to save.
        const unchanged = JSON.stringify(next) === JSON.stringify(savedGameplay);
        receive(unchanged ? savedGameplay : await saveChanged(next, savedGameplay));
        if (unchanged) toast.info("Rien à enregistrer : ces valeurs sont déjà en place");
        else toast.success("Réglages de l’appel enregistrés");
        return;
      }
      const updated = saveGameplaySettings(fields);
      await saveGameplaySettingsToDB(updated);
      receive(updated);
      toast.success("Réglages globaux enregistrés");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  const setVoice = (patch: Partial<HandsFreeVoiceSettings>) =>
    setGameplay((current) => ({ ...current, VOICE_HANDS_FREE: { ...current.VOICE_HANDS_FREE, ...patch } }));

  useUnsavedChanges({
    dirty: globalChanged, label, saving, save: saveGlobalSettings,
    // The current save writes the local cache before the database: restore it when the draft is dropped.
    discard: saveChanged ? undefined : () => saveGameplaySettings(savedGameplay),
  });

  return { gameplay, setGameplay, savedGameplay, receive, voice: gameplay.VOICE_HANDS_FREE, setVoice, globalChanged, saving, setSaving, saveGlobalSettings };
}

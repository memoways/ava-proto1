import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import {
  getSTTProviderRuntimeStatuses, getSTTSettings, loadSTTSettingsFromDB, resetSTTRuntimeConfigCache, resetSTTSettings, saveSTTSettingsLocal, saveSTTSettingsToDB,
  type STTProviderId, type STTSettings,
} from "@/services/stt";
import {
  DEFAULT_STT_DICTIONARY_TERMS, getDictionaryTerms, loadDictionaryFromDB, resetSTTDictionaryCache, saveDictionaryToDB, STT_DICTIONARY_KEY, termsToText, textToTerms,
  type STTDictionary,
} from "@/services/stt/dictionary";
import {
  getAllSTTProviderSettings, getSTTProviderSettings, resetSTTProviderSettingsCache, saveSTTProviderSettings, type STTProviderSettingsMap,
} from "@/services/stt/providerSettings";
import { resetSTTSettingsCache, STT_STORAGE_KEY } from "@/services/stt/settings";
import type { STTProviderRuntimeStatus } from "@/services/stt/types";
import type { ServiceSource } from "./useServiceDraft";

export const LISTENING_SERVICE: ServiceSource<STTSettings> = {
  key: STT_STORAGE_KEY, label: "Provider de transcription (STT)", savedToast: "Provider STT enregistré", resetToast: "Configuration STT réinitialisée sur Deepgram",
  read: getSTTSettings, load: () => loadSTTSettingsFromDB(), save: (value) => saveSTTSettingsToDB(value), keep: (value) => { saveSTTSettingsLocal(value); }, reset: resetSTTSettings,
};

/** API settings of one service, as each card of the current screen edits them. */
export const listeningProvider = <K extends STTProviderId>(id: K): ServiceSource<STTProviderSettingsMap[K]> => ({
  key: "ava_stt_provider_settings", label: `Réglages API ${id}`, savedToast: `Réglages ${id} enregistrés`,
  read: () => getSTTProviderSettings(id),
  save: async (value) => (await saveSTTProviderSettings(id, value))[id],
});

/*
 * New admin. The readers of the listening services answer from a copy kept in memory: it is dropped first.
 * Their saves go through `saveChanged`, never through `save`.
 */
const onlyChanged = async () => { throw new Error("Enregistrement complet non prévu ici."); };
export const LISTENING_SERVICE_NOW: ServiceSource<STTSettings> = {
  ...LISTENING_SERVICE, label: "Service d’écoute", savedToast: "Service d’écoute enregistré", resetToast: "Choix du service effacé",
  read: () => { resetSTTSettingsCache(); return getSTTSettings(); },
};
export const DICTIONARY_NOW: ServiceSource<STTDictionary> = {
  key: STT_DICTIONARY_KEY, label: "Dictionnaire", savedToast: "Dictionnaire enregistré",
  read: () => { resetSTTDictionaryCache(); return { terms: getDictionaryTerms() }; }, save: onlyChanged,
};
/** The four services share one object: one draft, saved field by field. */
export const LISTENING_PROVIDERS_NOW: ServiceSource<STTProviderSettingsMap> = {
  key: "ava_stt_provider_settings", label: "Réglages des services d’écoute", savedToast: "Réglages des services d’écoute enregistrés",
  read: () => { resetSTTProviderSettingsCache(); return getAllSTTProviderSettings(); }, save: onlyChanged,
};

/** Dictionary of the current screen: its draft is the text of the field. */
export function useDictionaryText() {
  const [dictText, setDictText] = useState<string>(termsToText(DEFAULT_STT_DICTIONARY_TERMS));
  const [dictSaved, setDictSaved] = useState<string>(termsToText(DEFAULT_STT_DICTIONARY_TERMS));
  const [dictSaving, setDictSaving] = useState(false);
  useEffect(() => {
    loadDictionaryFromDB().then(({ terms }) => {
      const text = termsToText(terms);
      setDictText(text);
      setDictSaved(text);
    });
  }, []);
  const dictTerms = useMemo(() => textToTerms(dictText), [dictText]);
  const dictHasChanges = dictText !== dictSaved;

  async function saveDictionary() {
    setDictSaving(true);
    try {
      const savedDict = await saveDictionaryToDB({ terms: dictTerms });
      const text = termsToText(savedDict.terms);
      setDictText(text);
      setDictSaved(text);
      toast.success(`Dictionnaire enregistré (${savedDict.terms.length} termes)`);
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setDictSaving(false);
    }
  }

  function resetDictionary() {
    const text = termsToText(DEFAULT_STT_DICTIONARY_TERMS);
    setDictText(text);
    toast.info("Dictionnaire réinitialisé — à enregistrer");
  }

  useUnsavedChanges({
    dirty: dictHasChanges, label: "Dictionnaire de transcription", saving: dictSaving, save: saveDictionary,
  });
  return { dictText, setDictText, dictTerms, dictHasChanges, dictSaving, saveDictionary, resetDictionary };
}

/** The service keeps only a real answer of the server there (`runtimeConfig.ts`); a failure answers defaults without a word. */
const hasRuntimeAnswer = () => sessionStorage.getItem("ava.stt.runtimeConfig") !== null;

/** Connections of the four services, asked to the server. */
export function useListeningStatuses() {
  const [statuses, setStatuses] = useState<Record<STTProviderId, STTProviderRuntimeStatus> | null>(null);
  /** False when the server did not answer: the statuses are then the ones supposed by the code. */
  const [checked, setChecked] = useState(false);
  const [checking, setChecking] = useState(false);
  const refreshStatuses = useCallback(() => {
    resetSTTRuntimeConfigCache();
    setChecking(true);
    getSTTProviderRuntimeStatuses()
      .then((next) => { setStatuses(next); setChecked(hasRuntimeAnswer()); })
      .catch((err) => {
        console.warn("[STT Config] status refresh failed:", err);
        toast.error("Impossible de vérifier les statuts STT");
      })
      .finally(() => setChecking(false));
  }, []);
  return { statuses, checked, checking, refreshStatuses };
}

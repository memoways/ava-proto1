import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { deleteEnvironmentSetting, getActiveEnvironment, type EnvironmentId } from "@/services/environmentContext";
import {
  getLastLLMValidationIssues, getLLMSettings, getLLMValidationErrorMessage, isSupportedOpenRouterModel, loadLLMSettingsFromDB, resetLLMSettings,
  saveLLMSettingsLocal, saveLLMSettingsToDB, type LLMModelField, type LLMSettings,
} from "@/services/settingsService";
import { readAsGame, readStoredRows, storedObject } from "./gameReading";

export const LLM_SETTINGS_KEY = "ava_llm_settings";

interface Options {
  /** Reads the settings without rewriting them: today, loading also saves a normalized copy. */
  readOnlyLoad?: boolean;
  saveChanged?: SaveDraft<LLMSettings>;
}

/** Models of the characters and of the Game Master, shared by the two admins. */
export function useLlmSettings({ readOnlyLoad = false, saveChanged }: Options = {}) {
  const [settings, setSettings] = useState<LLMSettings>(getLLMSettings());
  const [savedSettings, setSavedSettings] = useState<LLMSettings>(getLLMSettings());
  const [customModel, setCustomModel] = useState("");
  const [customModelGM, setCustomModelGM] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  /** Said when the saved model no longer exists: the page keeps it on screen, the current admin says it once. */
  const [loadNotice, setLoadNotice] = useState("");
  const ownPage = Boolean(saveChanged);

  useEffect(() => {
    loadLLMSettingsFromDB({ readOnly: readOnlyLoad }).then((s) => {
      const validationIssues = getLastLLMValidationIssues();
      setSettings(s);
      setSavedSettings(s);
      setLoading(false);
      if (validationIssues.length) {
        if (ownPage) setLoadNotice(getLLMValidationErrorMessage(validationIssues));
        else toast.error(getLLMValidationErrorMessage(validationIssues));
      }
    });
  }, [readOnlyLoad, ownPage]);

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(savedSettings);

  function updateLocal(patch: Partial<LLMSettings>) {
    const updated = saveLLMSettingsLocal(patch);
    setSettings(updated);
  }

  /** `false`: the identifier is not in the accepted list, and the choice stays as it was. */
  function applyCustomModel(field: LLMModelField, choose: (modelId: string) => void = (modelId) => updateLocal({ [field]: modelId })): boolean {
    const modelId = (field === "LLM_MODEL" ? customModel : customModelGM).trim();
    if (!isSupportedOpenRouterModel(modelId)) {
      toast.error(`Modèle OpenRouter non supporté : ${modelId}`);
      return false;
    }
    choose(modelId);
    (field === "LLM_MODEL" ? setCustomModel : setCustomModelGM)("");
    return true;
  }

  async function handleSave() {
    setSaving(true);
    try {
      if (saveChanged) {
        const kept = hasChanges ? await saveChanged(settings, savedSettings) : savedSettings;
        setSettings(kept);
        setSavedSettings(kept);
        setLoadNotice("");
      } else {
        await saveLLMSettingsToDB(settings);
        setSavedSettings(settings);
      }
      toast.success("Réglages LLM enregistrés ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChanges({
    dirty: hasChanges,
    label: "Réglages LLM",
    saving,
    save: handleSave,
    // The draft of the new page never touches the copy the game reads in this browser.
    discard: ownPage ? () => setSettings(savedSettings) : () => saveLLMSettingsLocal(savedSettings),
  });

  function handleReset() {
    const defaults = resetLLMSettings();
    setSettings(defaults);
    setSavedSettings(defaults);
    setCustomModel("");
    setCustomModelGM("");
    toast.success("Paramètres LLM réinitialisés");
  }

  const readRows = useCallback(async (requested: EnvironmentId) =>
    readAsGame(LLM_SETTINGS_KEY, storedObject(await readStoredRows([LLM_SETTINGS_KEY], requested), LLM_SETTINGS_KEY, requested), getLLMSettings), []);

  /** What this environment holds now, a colleague's later change included. */
  const readSaved = useCallback(() => readRows(getActiveEnvironment()), [readRows]);

  /** What is read once the row of this environment is gone: a sandbox then follows production. */
  const readDefaults = useCallback(async () =>
    (getActiveEnvironment() === "prod" ? readAsGame(LLM_SETTINGS_KEY, {}, getLLMSettings) : readRows("prod")), [readRows]);

  /** Same as « Réinitialiser » of the current admin, but a refusal is said and what is shown is read back. */
  async function eraseSaved() {
    setSaving(true);
    try {
      const expected = await readDefaults();
      await deleteEnvironmentSetting(LLM_SETTINGS_KEY);
      const next = await readSaved().catch(() => expected);
      setSettings(next);
      setSavedSettings(next);
      setCustomModel("");
      setCustomModelGM("");
      setLoadNotice("");
      toast.success("Paramètres LLM réinitialisés");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  }

  return {
    settings, savedSettings, setSettings, loading, loadNotice, saving, hasChanges, updateLocal, handleSave, handleReset,
    customModel, setCustomModel, customModelGM, setCustomModelGM, applyCustomModel, readSaved, readDefaults, eraseSaved,
  };
}

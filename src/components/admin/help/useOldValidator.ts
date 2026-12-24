import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  getAntiHallucinationValidatorSettings,
  loadAntiHallucinationValidatorSettingsFromDB,
  resetAntiHallucinationValidatorSettings,
  saveAntiHallucinationValidatorSettings,
  saveAntiHallucinationValidatorSettingsToDB,
  type AntiHallucinationValidatorSettings,
} from "@/services/settingsService";
import { deleteEnvironmentSetting } from "@/services/environmentContext";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { Confirm, SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";

export const VALIDATOR_SETTINGS_KEY = "ava_anti_hallucination_validator_settings";

function splitLines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function countLines(value: string) {
  return splitLines(value).length;
}

function mergeUnique(...lists: Array<string[] | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    if (!list) continue;
    for (const item of list) {
      const key = item.trim();
      if (!key) continue;
      const dedupKey = key.toLowerCase();
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      out.push(key);
    }
  }
  return out;
}

type PipelineSnapshot = {
  updatedAt?: string;
  preTurnBrief?: {
    allowed_knowledge?: string[];
    forbidden_topics?: string[];
    blocked_assertions?: string[];
  };
};

function readLastTrace(): PipelineSnapshot | null {
  try {
    const raw = localStorage.getItem("ava_pipeline_last_trace");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Rules of the old validator and what it would receive, shared by the two admins. */
export function useOldValidator({ saveChanged }: { saveChanged?: SaveDraft<AntiHallucinationValidatorSettings> } = {}) {
  const [settings, setSettings] = useState<AntiHallucinationValidatorSettings>(getAntiHallucinationValidatorSettings());
  const [savedSettings, setSavedSettings] = useState<AntiHallucinationValidatorSettings>(getAntiHallucinationValidatorSettings());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadAntiHallucinationValidatorSettingsFromDB().then((loaded) => {
      setSettings(loaded);
      setSavedSettings(loaded);
    }).finally(() => setLoading(false));
  }, []);

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(savedSettings);
  const stats = useMemo(() => ({
    facts: countLines(settings.authorizedFacts),
    rules: countLines(settings.blockedAssertionRules),
  }), [settings]);

  const [trace, setTrace] = useState<PipelineSnapshot | null>(() => readLastTrace());

  function refreshTrace() {
    setTrace(readLastTrace());
  }

  const merged = useMemo(() => {
    const globalFacts = splitLines(settings.authorizedFacts);
    const globalRules = splitLines(settings.blockedAssertionRules);
    const turnAllowed = trace?.preTurnBrief?.allowed_knowledge ?? [];
    const turnForbidden = trace?.preTurnBrief?.forbidden_topics ?? [];
    const turnBlocked = trace?.preTurnBrief?.blocked_assertions ?? [];
    return {
      globalFacts,
      globalRules,
      turnAllowed,
      turnForbidden,
      turnBlocked,
      mergedFacts: mergeUnique(globalFacts, turnAllowed),
      mergedBlocked: mergeUnique(globalRules, turnBlocked),
      mergedForbidden: mergeUnique(turnForbidden),
    };
  }, [settings, trace]);

  function updateField<K extends keyof AntiHallucinationValidatorSettings>(
    key: K,
    value: AntiHallucinationValidatorSettings[K],
  ) {
    const updated = saveAntiHallucinationValidatorSettings({ [key]: value });
    setSettings(updated);
  }

  async function handleSave() {
    setSaving(true);
    try {
      if (saveChanged) {
        const confirmed = await saveChanged(settings, savedSettings);
        setSettings(confirmed);
        setSavedSettings(confirmed);
      } else {
        await saveAntiHallucinationValidatorSettingsToDB(settings);
        setSavedSettings(settings);
      }
      toast.success("Règles du validateur enregistrées ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChanges({
    dirty: hasChanges, label: "Règles du validateur", saving, save: handleSave,
    discard: () => saveAntiHallucinationValidatorSettings(savedSettings),
  });

  /** The current screen shows the code defaults at once, without waiting for the row to be erased. */
  function handleReset() {
    const defaults = resetAntiHallucinationValidatorSettings();
    setSettings(defaults);
    setSavedSettings(defaults);
    toast.success("Règles du validateur réinitialisées");
  }

  /** Asks, waits for the erased row, then shows what applies: a sandbox falls back on production. */
  async function resetAfterQuestion(confirm: Confirm) {
    if (!(await confirm({
      title: "Réinitialiser les règles du validateur ?",
      text: "Les trois réglages enregistrés dans cet environnement seront effacés, et vos changements en cours aussi. Un bac à sable reprend alors les valeurs de la production.",
      action: "Réinitialiser",
    }))) return;
    try {
      await deleteEnvironmentSetting(VALIDATOR_SETTINGS_KEY);
      const loaded = await loadAntiHallucinationValidatorSettingsFromDB();
      setSettings(loaded);
      setSavedSettings(loaded);
      toast.success("Règles du validateur réinitialisées");
    } catch (error) {
      toastSaveError(error);
    }
  }

  return {
    settings, savedSettings, setSettings, loading, saving, hasChanges, stats, trace, refreshTrace, merged,
    updateField, handleSave, handleReset, resetAfterQuestion,
  };
}

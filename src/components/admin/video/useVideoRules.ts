import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { deleteEnvironmentSetting, getActiveEnvironment, resolveSettingRows, type EnvironmentId } from "@/services/environmentContext";
import {
  extractDefaults, loadExtractSettingsFromDB, loadVideoTriggerSettingsFromDB, resetExtractSettings, resetVideoTriggerSettings,
  saveExtractSettingsToDB, saveVideoTriggerSettingsToDB, videoTriggerDefaults, type ExtractSettings, type VideoTriggerSettings,
} from "@/services/settingsService";
import { supabase } from "@/integrations/supabase/client";

export const CINEMATIC_RULES_KEY = "ava_video_trigger_settings";
export const EXTRACT_RULES_KEY = "ava_extract_settings";

/** Number of keys whose value differs between two settings objects. */
export function countChangedKeys<T extends object>(current: T, reference: T, keys?: (keyof T)[]): number {
  const list = keys ?? (Object.keys({ ...reference, ...current }) as (keyof T)[]);
  return list.filter((key) => JSON.stringify(current[key]) !== JSON.stringify(reference[key])).length;
}

interface RulesSource<T> {
  key: string;
  defaults: T;
  load: () => Promise<T>;
  save: (value: T) => Promise<void>;
  /** Of the current admin: answers at once, and says nothing when the database refuses. */
  reset: () => T;
  label: string;
  savedToast: string;
}

/** Rules of the Cinématiques or Extraits screen, shared by the two admins. */
function useRules<T extends object>(source: RulesSource<T>, saveChanged?: SaveDraft<T>) {
  const [settings, setSettings] = useState<T>(source.defaults);
  const [saved, setSaved] = useState<T>(source.defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    source.load()
      .then((loaded) => { setSettings(loaded); setSaved(loaded); })
      .finally(() => setLoading(false));
  }, [source]);

  const update = (patch: Partial<T>) => setSettings((s) => ({ ...s, ...patch }));
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);
  const cancel = () => setSettings(saved);

  async function save() {
    setSaving(true);
    try {
      if (saveChanged) {
        const kept = dirty ? await saveChanged(settings, saved) : saved;
        setSaved(kept);
        // What was typed during the save stays a draft, laid on what the database now holds.
        setSettings((current) => (Object.keys(current) as (keyof T)[]).reduce(
          (next, name) => (current[name] === settings[name] ? next : { ...next, [name]: current[name] }), kept));
      } else {
        await source.save(settings);
        setSaved(settings);
      }
      toast.success(source.savedToast);
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  // The current screens draw their own bar; the pages of the new admin use the shared one.
  useUnsavedChanges({ dirty, label: source.label, saving, save, ownBar: !saveChanged, ...(saveChanged ? { discard: cancel } : {}) });

  function restoreDefaults() {
    const defaults = source.reset();
    setSettings(defaults);
    setSaved(defaults);
    toast.success("Réglages réinitialisés");
  }

  /** The database only: a refusal is thrown, never replaced by the copy of this browser. */
  const readRows = useCallback(async (requested: EnvironmentId): Promise<T> => {
    const { data, error } = await supabase.from("admin_settings" as never).select("environment_id,value").eq("key", source.key)
      .in("environment_id", requested === "prod" ? ["prod"] : [requested, "prod"]);
    if (error || !Array.isArray(data)) throw new Error(error?.message ?? "lecture incomplète");
    return resolveSettingRows(data as Array<{ environment_id: EnvironmentId; value: T }>, requested, source.defaults);
  }, [source]);

  /** What this environment holds now, a colleague's later change included. */
  const readSaved = useCallback(() => readRows(getActiveEnvironment()), [readRows]);

  /** What is read once the row of this environment is gone: a sandbox then follows production. */
  const readDefaults = useCallback(async (): Promise<T> => (getActiveEnvironment() === "prod" ? source.defaults : readRows("prod")), [readRows, source]);

  /** Same as « Valeurs par défaut » of the current admin, but a refusal is said and what is shown is read back. */
  async function eraseSaved() {
    setSaving(true);
    try {
      const next = await readDefaults();
      await deleteEnvironmentSetting(source.key);
      setSettings(next);
      setSaved(next);
      toast.success("Réglages réinitialisés");
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  const modified = (keys: (keyof T)[]) => countChangedKeys({ ...source.defaults, ...settings }, source.defaults, keys);

  return { settings, saved, setSettings, update, loading, saving, dirty, save, cancel, restoreDefaults, readSaved, readDefaults, eraseSaved, modified };
}

const CINEMATIC_RULES: RulesSource<VideoTriggerSettings> = {
  key: CINEMATIC_RULES_KEY,
  defaults: videoTriggerDefaults,
  load: () => loadVideoTriggerSettingsFromDB(),
  save: (value) => saveVideoTriggerSettingsToDB(value),
  reset: () => resetVideoTriggerSettings(),
  label: "Règles de déclenchement des cinématiques",
  savedToast: "Réglages enregistrés ✓",
};

const EXTRACT_RULES: RulesSource<ExtractSettings> = {
  key: EXTRACT_RULES_KEY,
  defaults: extractDefaults,
  load: () => loadExtractSettingsFromDB(),
  save: (value) => saveExtractSettingsToDB(value),
  reset: () => resetExtractSettings(),
  label: "Règles des extraits",
  savedToast: "Réglages des extraits enregistrés ✓",
};

interface Options<T> { saveChanged?: SaveDraft<T> }
export const useCinematicRules = ({ saveChanged }: Options<VideoTriggerSettings> = {}) => useRules(CINEMATIC_RULES, saveChanged);
export const useExtractRules = ({ saveChanged }: Options<ExtractSettings> = {}) => useRules(EXTRACT_RULES, saveChanged);

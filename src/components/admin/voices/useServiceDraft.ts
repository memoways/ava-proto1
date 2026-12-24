import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import {
  deleteEnvironmentSetting, getActiveEnvironment, readEnvironmentStorage, removeEnvironmentStorage, resolveSettingRows, writeEnvironmentStorage,
  type EnvironmentId,
} from "@/services/environmentContext";

export interface ServiceSource<T> {
  key: string;
  /** Name in the bar of unsaved changes. */
  label: string;
  savedToast: string;
  /** Settings of this browser's copy, completed with the defaults of the code. */
  read: () => T;
  /** First reading of the current screens. */
  load?: () => Promise<T>;
  /** Save of the current screens; answers the value kept, when it is not the one given. */
  save: (value: T) => Promise<T | void>;
  /** Current screens only: the draft is also written in this browser. */
  keep?: (value: T) => void;
  /** Current screens only: answers at once, and says nothing when the database refuses. */
  reset?: () => T;
  resetToast?: string;
}

type Row = { environment_id: EnvironmentId; value: unknown };

/** Rows of the database: a refusal is thrown, never replaced by the copy of this browser. */
async function readRows(key: string, environment: EnvironmentId): Promise<Row[]> {
  const { data, error } = await supabase.from("admin_settings" as never).select("environment_id,value").eq("key", key)
    .in("environment_id", environment === "prod" ? ["prod"] : [environment, "prod"]);
  if (error || !Array.isArray(data)) throw new Error(error?.message ?? "lecture incomplète");
  return data as Row[];
}

function putCopy(key: string, rows: Row[], environment: EnvironmentId): void {
  // Without a row the defaults of the code apply: an old copy must not pass for the database.
  if (rows.length === 0) removeEnvironmentStorage(key, environment);
  else writeEnvironmentStorage(key, JSON.stringify(resolveSettingRows<unknown>(rows, environment, {})), environment);
}

interface Options<T> {
  /** New admin: the page reads with `reload`, and nothing is written in this browser while typing. */
  saveChanged?: SaveDraft<T>;
}

/** Draft of one settings object of « Voix » or « Écoute », shared by the two admins. */
export function useServiceDraft<T extends object>(source: ServiceSource<T>, { saveChanged }: Options<T> = {}) {
  const shared = Boolean(saveChanged);
  const [settings, setSettings] = useState<T>(source.read);
  const [saved, setSaved] = useState<T>(source.read);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);

  const receive = useCallback((next: T) => { setSettings(next); setSaved(next); }, []);

  useEffect(() => {
    if (!shared) void source.load?.().then(receive);
  }, [receive, shared, source]);

  const readSaved = useCallback(async (): Promise<T> => {
    const environment = getActiveEnvironment();
    const rows = await readRows(source.key, environment);
    putCopy(source.key, rows, environment);
    return source.read();
  }, [source]);

  /** Rows that apply once the one of this environment is gone: a sandbox then follows production. */
  const readOthers = useCallback(async (environment: EnvironmentId) => (
    environment === "prod" ? [] : (await readRows(source.key, environment)).filter((row) => row.environment_id === "prod")
  ), [source]);

  const readDefaults = useCallback(async (): Promise<T> => {
    const environment = getActiveEnvironment();
    const rows = await readOthers(environment);
    // The defaults of the code are private to the services: their reader completes these rows, then finds its own copy back.
    const copy = readEnvironmentStorage(source.key, environment);
    putCopy(source.key, rows, environment);
    const defaults = source.read();
    if (copy === null) removeEnvironmentStorage(source.key, environment);
    else writeEnvironmentStorage(source.key, copy, environment);
    source.read();
    return defaults;
  }, [readOthers, source]);

  const reload = useCallback(async () => {
    setReading(true);
    try {
      receive(await readSaved());
      setReady(true);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setReading(false);
    }
  }, [readSaved, receive]);

  function put(next: T) {
    if (!shared) source.keep?.(next);
    setSettings(next);
  }
  const update = (patch: Partial<T>) => put({ ...settings, ...patch });

  async function save() {
    setSaving(true);
    try {
      if (saveChanged) receive(dirty ? await saveChanged(settings, saved) : saved);
      else setSaved((await source.save(settings)) || settings);
      toast.success(source.savedToast);
    } catch (cause) {
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    if (!source.reset) return;
    receive(source.reset());
    toast.success(source.resetToast);
  }

  /** Same as `reset`, but a refusal is said, and what is shown is what now applies. */
  async function eraseSaved(): Promise<false | void> {
    setSaving(true);
    try {
      const environment = getActiveEnvironment();
      const rows = await readOthers(environment);
      await deleteEnvironmentSetting(source.key);
      putCopy(source.key, rows, environment);
      receive(source.read());
      toast.success(source.resetToast);
    } catch (cause) {
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChanges({
    dirty, label: source.label, saving, save,
    ...(!shared && source.keep ? { discard: () => source.keep?.(saved) } : {}),
  });

  return { settings, saved, setSettings, put, update, dirty, saving, save, reset, ready, reading, error, reload, readSaved, readDefaults, eraseSaved };
}

export type ServiceDraft<T extends object> = ReturnType<typeof useServiceDraft<T>>;

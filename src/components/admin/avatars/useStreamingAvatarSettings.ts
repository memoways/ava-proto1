import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { getAvatarProviderStatus } from "@/services/streamingAvatar/api";
import {
  getStreamingAvatarSettings,
  loadStreamingAvatarSettingsFromDB,
  saveStreamingAvatarSettingsToDB,
  type StreamingAvatarProviderId,
  type StreamingAvatarSettings,
} from "@/services/streamingAvatar";

/** The base no longer holds what the draft started from: the page goes on from `fresh`, with `draft` still typed. */
export class AvatarSaveStopped extends Error {
  constructor(message: string, readonly fresh: StreamingAvatarSettings, readonly draft: StreamingAvatarSettings) {
    super(message);
  }
}

/** What the new admin adds: failed reads are said, colleagues' changes are kept, shared fields are asked about. */
export interface AvatarSettingsGuards {
  /** Throws unless both rows were read (production holds the shared identifiers). */
  load: () => Promise<StreamingAvatarSettings>;
  /** Before saving, on values reread now. `false`: the person said no. */
  confirm: (next: StreamingAvatarSettings, saved: StreamingAvatarSettings) => Promise<boolean>;
  saveChanged: SaveDraft<StreamingAvatarSettings>;
}

/** « Streaming Avatar Config », shared by the two admins: one object, one draft for the five services. */
export function useStreamingAvatarSettings(guards?: AvatarSettingsGuards) {
  const [settings, setSettings] = useState<StreamingAvatarSettings>(
    getStreamingAvatarSettings,
  );
  const [saved, setSaved] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Record<StreamingAvatarProviderId, boolean> | null>(null);
  const [statusRead, setStatusRead] = useState(false);
  const mounted = useRef(true);

  const load = () => {
    setLoading(true);
    setError(null);
    void (guards?.load ?? loadStreamingAvatarSettingsFromDB)()
      .then((value) => {
        setSettings(value);
        setSaved(value);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)))
      .finally(() => setLoading(false));
  };
  const loadStatus = () => {
    setStatusRead(false);
    void getAvatarProviderStatus().then(setStatus).catch(() => setStatus(null)).finally(() => setStatusRead(true));
  };

  useEffect(() => {
    mounted.current = true;
    load();
    loadStatus();
    return () => { mounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on opening
  }, []);

  const dirty = useMemo(
    () => JSON.stringify(settings) !== JSON.stringify(saved),
    [saved, settings],
  );

  const update = (patch: Partial<StreamingAvatarSettings>) =>
    setSettings((current) => ({ ...current, ...patch }));

  const save = async () => {
    setSaving(true);
    try {
      if (guards) {
        // The page was left while the question was open: nobody can answer it any more.
        if (!await guards.confirm(settings, saved) || !mounted.current) return false;
        const confirmed = await guards.saveChanged(settings, saved);
        setSettings(confirmed);
        setSaved(confirmed);
      } else {
        await saveStreamingAvatarSettingsToDB(settings);
        setSaved(settings);
      }
      toast.success("Configuration Streaming Avatar enregistrée");
    } catch (error) {
      if (error instanceof AvatarSaveStopped) {
        setSaved(error.fresh);
        setSettings(error.draft);
        toast.error(error.message, { duration: 12_000 });
        return false;
      }
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty: dirty && !error, label: "Configuration Streaming Avatar", saving, save });

  return { settings, saved, setSettings, update, dirty, loading, saving, save, error, reload: load, status, statusRead, reloadStatus: loadStatus };
}

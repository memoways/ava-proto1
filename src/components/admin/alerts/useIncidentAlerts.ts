import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import {
  INCIDENT_BOUNDS, clampIncidentNumber, incidentDefaults, loadIncidentReport, saveIncidentSettings, sendTestAlert,
  type IncidentNumberKey, type IncidentReport, type IncidentSettings,
} from "@/services/incidentAlerts";

const REFRESH_MS = 30_000;
const KEYS = Object.keys(incidentDefaults) as Array<keyof IncidentSettings>;

/** Outages, thresholds and test message of the Telegram alerts, shared by the two admins. */
export function useIncidentAlerts({ saveChanged }: { saveChanged?: SaveDraft<IncidentSettings> } = {}) {
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const [report, setReport] = useState<IncidentReport | null>(null);
  const [draft, setDraft] = useState<IncidentSettings>(incidentDefaults);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const environmentRef = useRef(environmentId);
  environmentRef.current = environmentId;
  const editedRef = useRef(false);
  const settingsRef = useRef<IncidentSettings | null>(null);
  settingsRef.current = report?.settings ?? null;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  /** A reading asked before a save, or before a later reading, says nothing any more. */
  const turnRef = useRef(0);
  const keepTyped = saveChanged !== undefined;

  const refresh = useCallback(async () => {
    const turn = ++turnRef.current;
    const current = () => turn === turnRef.current && environmentRef.current === environmentId;
    try {
      const next = await loadIncidentReport(environmentId);
      if (!current()) return;
      const before = settingsRef.current;
      setError(null);
      // Only the fields typed here stay, with the value they were typed over: what someone else changed
      // meanwhile is taken, and a change of the same field is seen when saving.
      if (editedRef.current && keepTyped && before) {
        const typed = draftRef.current;
        const pick = (from: IncidentSettings) => Object.fromEntries(KEYS.filter((key) => typed[key] !== before[key]).map((key) => [key, from[key]]));
        setReport({ ...next, settings: { ...next.settings, ...pick(before) } });
        setDraft({ ...next.settings, ...pick(typed) });
        return;
      }
      setReport(next);
      if (!editedRef.current) setDraft(next.settings);
    } catch (cause) {
      if (current()) setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [environmentId, keepTyped]);

  useEffect(() => {
    editedRef.current = false;
    setReport(null);
    setDraft(incidentDefaults);
    void refresh();
    const id = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  const dirty = report !== null && KEYS.some((key) => draft[key] !== report.settings[key]);
  editedRef.current = dirty;

  const save = async () => {
    setSaving(true);
    try {
      if (saveChanged && report) {
        const settings = await saveChanged(draft, report.settings);
        turnRef.current += 1;
        setReport({ ...report, settings });
        setDraft(settings);
        editedRef.current = false;
        void refresh();
      } else {
        const wanted = { ...draft };
        for (const key of Object.keys(INCIDENT_BOUNDS) as IncidentNumberKey[]) wanted[key] = clampIncidentNumber(key, draft[key]);
        const next = await saveIncidentSettings(environmentId, wanted);
        turnRef.current += 1;
        setReport(next);
        setDraft(next.settings);
      }
      toast.success(`Alertes Telegram enregistrées (${environmentLabel})`);
    } catch (cause) {
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };
  useUnsavedChanges({ dirty, label: "Alertes Telegram", saving, save });

  const test = async () => {
    setTesting(true);
    try {
      await sendTestAlert();
      toast.success("Message d'essai envoyé. Regardez Telegram.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setTesting(false);
    }
  };

  return { environmentLabel, report, draft, setDraft, error, saving, testing, dirty, refresh, save, test };
}

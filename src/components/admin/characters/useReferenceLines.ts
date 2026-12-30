import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import {
  loadReferenceLinesSettings, loadReferenceLinesStatus, referenceLinesDefaults, saveReferenceLinesSettings, syncReferenceLines,
  type ReferenceLinesSettings, type ReferenceLinesStatus, type ReferenceSyncReport,
} from "@/services/characterReferenceLines";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";

const lines = (count: number) => `${count} réplique${count > 1 ? "s" : ""}`;
/** « 12 répliques pour Max, 8 répliques pour Emma, … » : the four characters, a zero included. */
const perCharacter = (counts: ReferenceLinesStatus | ReferenceSyncReport["lines"]) =>
  AVA_CHARACTER_REGISTRY.entries.map(({ key, displayName }) => `${lines(counts[key])} pour ${displayName}`).join(", ");
const day = (iso: string) => new Date(iso).toLocaleString("fr-CH", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** What is in place in this environment, in words. */
export function referenceStatusText(status: ReferenceLinesStatus): string {
  if (!status.syncedAt) return "Aucune réplique ici : même allumé, le personnage parle comme aujourd’hui.";
  return `En place ici : ${perCharacter(status)}, synchronisées le ${day(status.syncedAt)}.`;
}

/** What the last synchronisation left out, in words; empty when it took everything. */
export function referenceReportTexts(report: ReferenceSyncReport): string[] {
  return [
    ...report.held.map(({ character, question }) => `Retenue, à corriger dans Notion : ${character}, « ${question} ». Elle servira après correction et nouvelle synchronisation.`),
    ...(report.unticked ? [`${report.unticked} non cochée${report.unticked > 1 ? "s" : ""}.`] : []),
    ...(report.empty ? [`${report.empty} cochée${report.empty > 1 ? "s" : ""} sans réplique.`] : []),
    ...(report.removed ? [`${report.removed} retirée${report.removed > 1 ? "s" : ""} de cet environnement.`] : []),
  ];
}

/** Draft of the switch and synchronisation of the reference lines, shared by the two admins. The screen calls `load`. */
export function useReferenceLines({ saveChanged }: { saveChanged?: SaveDraft<ReferenceLinesSettings> } = {}) {
  const [settings, setSettings] = useState(referenceLinesDefaults);
  const [saved, setSaved] = useState(referenceLinesDefaults);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<ReferenceLinesStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [report, setReport] = useState<ReferenceSyncReport | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      setStatus(await loadReferenceLinesStatus());
      setStatusError(null);
    } catch (error) {
      setStatusError(error instanceof Error ? error.message : String(error));
    }
  }, []);

  const load = useCallback(async () => {
    const [value] = await Promise.all([loadReferenceLinesSettings(), loadStatus()]);
    setSettings(value);
    setSaved(value);
  }, [loadStatus]);

  async function save() {
    setSaving(true);
    try {
      const confirmed = saveChanged ? await saveChanged(settings, saved) : (await saveReferenceLinesSettings(settings), settings);
      setSettings(confirmed);
      setSaved(confirmed);
      toast.success("Répliques de référence : réglage enregistré");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  }

  /** False when nothing was changed. */
  async function sync(): Promise<boolean> {
    setSyncing(true);
    setReport(null);
    try {
      const result = await syncReferenceLines();
      setReport(result);
      toast.success(`Synchronisé : ${perCharacter(result.lines)}`);
      await loadStatus();
      return true;
    } catch (error) {
      toast.error(`Répliques non synchronisées : ${error instanceof Error ? error.message : String(error)}`);
      return false;
    } finally {
      setSyncing(false);
    }
  }

  const dirty = settings.enabled !== saved.enabled;
  useUnsavedChanges({ dirty, label: "Répliques de référence", saving, save });

  return { settings, setSettings, saved, dirty, load, saving, save, status, statusError, syncing, report, sync };
}

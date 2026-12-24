import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { loadSeatOccupancy, type SeatOccupancy } from "@/services/conversationSeats";
import {
  festivalCsv,
  festivalDefaults,
  festivalSettingsProblem,
  loadFestivalReport,
  saveFestivalSettings,
  type FestivalReport,
  type FestivalSettings,
} from "@/services/festivalBudget";
import { SavedNotReread } from "@/services/savedNotReread";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { Confirm, SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import type { NumberKey } from "./festivalText";

const REFRESH_MS = 30_000;

/** What the new admin adds; without it the current admin is unchanged. */
interface Options {
  saveChanged?: SaveDraft<FestivalSettings>;
  /** Asks before the switch that applies to everyone at once. */
  confirm?: Confirm;
}

/** Reads, edits and saves the budget of the festival: one logic for the current admin and the new one. */
export function useFestivalBudget({ saveChanged, confirm }: Options = {}) {
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const [report, setReport] = useState<FestivalReport | null>(null);
  const [seats, setSeats] = useState<SeatOccupancy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<FestivalSettings>(festivalDefaults);
  /** New admin only: the settings the draft started from. The 30 s reading moves them only while nothing is being edited. */
  const [baseline, setBaseline] = useState<FestivalSettings>(festivalDefaults);
  const [saving, setSaving] = useState(false);
  /** New admin only: the switch was sent, and what the base now holds is not read yet. */
  const [switchUnread, setSwitchUnread] = useState(false);
  const environmentRef = useRef(environmentId);
  environmentRef.current = environmentId;
  const editedRef = useRef(false);
  const settingsRef = useRef<FestivalSettings | null>(null);
  settingsRef.current = report?.settings ?? null;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  /** New admin only: a reading asked before a save says nothing any more. */
  const savesRef = useRef(0);
  const guarded = Boolean(saveChanged);

  const refresh = useCallback(async () => {
    const saves = savesRef.current;
    try {
      const [next, occupancy] = await Promise.all([loadFestivalReport(environmentId), guarded ? null : loadSeatOccupancy(environmentId)]);
      if (environmentRef.current !== environmentId || (guarded && saves !== savesRef.current)) return;
      setSwitchUnread(false);
      setReport(next);
      setSeats(occupancy);
      setError(null);
      // Also when the base holds what is typed here: a save that could not be read back was indeed made.
      if (!editedRef.current || (guarded && same(draftRef.current, next.settings))) { setDraft(next.settings); setBaseline(next.settings); }
    } catch (cause) {
      if (environmentRef.current === environmentId) setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [environmentId, guarded]);

  useEffect(() => {
    editedRef.current = false;
    setSwitchUnread(false);
    setReport(null);
    setSeats(null);
    setDraft(festivalDefaults);
    setBaseline(festivalDefaults);
    void refresh();
    const id = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  const saved = guarded ? baseline : report?.settings ?? festivalDefaults;
  const dirty = report !== null && !same(draft, saved);
  editedRef.current = dirty;
  const problem = festivalSettingsProblem(draft);

  const readAgain = () => { savesRef.current += 1; void refresh(); };

  const save = async () => {
    if (problem) return toastSaveError(new Error(problem));
    setSaving(true);
    try {
      if (saveChanged) {
        const settings = await saveChanged(draft, baseline);
        setBaseline(settings);
        setDraft(settings);
        setReport((current) => current && { ...current, settings });
        editedRef.current = false;
        readAgain();
      } else {
        const next = await saveFestivalSettings(environmentId, draft);
        setReport(next);
        setDraft(next.settings);
      }
      toast.success(`Budget enregistré (${environmentLabel})`);
    } catch (cause) {
      if (guarded && cause instanceof SavedNotReread) readAgain();
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };
  useUnsavedChanges({ dirty, label: "Budget du festival", saving, save, ...(guarded ? { blocked: problem } : {}) });

  /**
   * Applied at once, on the saved settings: other fields being edited stay unsaved. The budget is read again
   * just before, since someone else may have changed it; in an emergency a failed read does not stop the switch.
   */
  const switchVoiceEverywhere = async (voiceEverywhere: boolean) => {
    if (!report) return;
    if (confirm && !(await confirm(voiceEverywhere
      ? { title: "Passer tous les nouveaux appels en voix ?", text: `${environmentLabel} : plus aucune vidéo ne démarre, stations comprises, tant que l’interrupteur est allumé. Les conversations en cours continuent.`, action: "Passer en voix" }
      : { title: "Permettre de nouveau la vidéo ?", text: `${environmentLabel} : les prochains appels reprennent la vidéo, dans la limite des places et du budget. La vidéo coûte plus que la voix.`, action: "Permettre la vidéo" }))) return;
    setSaving(true);
    try {
      const { settings } = await loadFestivalReport(environmentId).catch(() => report);
      const next = await saveFestivalSettings(environmentId, { ...settings, voiceEverywhere });
      savesRef.current += 1;
      setReport(next);
      setSwitchUnread(false);
      // What someone else changed meanwhile is taken; only the fields being edited here stay as typed.
      const before = guarded ? baseline : settingsRef.current ?? report.settings;
      const typedIn = (current: FestivalSettings) => (Object.keys(festivalDefaults) as Array<keyof FestivalSettings>).filter((key) => key !== "voiceEverywhere" && current[key] !== before[key]);
      const keep = (current: FestivalSettings, from: FestivalSettings) => ({ ...next.settings, ...Object.fromEntries(typedIn(current).map((key) => [key, from[key]])) });
      setDraft((current) => keep(current, current));
      // A field being edited keeps its first value, so that a colleague's change of it is still noticed at the save.
      setBaseline(keep(draft, baseline));
      toast.success(voiceEverywhere ? `Voix partout : actif (${environmentLabel})` : `Vidéo de nouveau permise (${environmentLabel})`);
    } catch (cause) {
      if (guarded && cause instanceof SavedNotReread) { setSwitchUnread(true); readAgain(); }
      toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };

  const download = () => {
    if (!report) return;
    const url = URL.createObjectURL(new Blob(["﻿", festivalCsv(report)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `ava-festival-${environmentId}-${report.from}-${report.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const setNumber = (key: NumberKey, text: string) => {
    const empty = key === "envelopeUsd" || key === "videoMinutesPerDay" ? null : festivalDefaults[key];
    const value = Number(text);
    setDraft((current) => ({ ...current, [key]: text === "" || !Number.isFinite(value) ? empty : Math.max(0, value) }));
  };

  return { environmentLabel, report, seats, error, draft, saved, setDraft, setNumber, saving, dirty, problem, refresh, save, switchUnread, switchVoiceEverywhere, download };
}

const same = (one: FestivalSettings, other: FestivalSettings) => JSON.stringify(sorted(one)) === JSON.stringify(sorted(other));

function sorted(settings: FestivalSettings) {
  return (Object.keys(festivalDefaults) as Array<keyof FestivalSettings>).map((key) => settings[key]);
}

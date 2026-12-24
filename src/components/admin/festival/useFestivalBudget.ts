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
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import type { NumberKey } from "./festivalText";

const REFRESH_MS = 30_000;

/** Reads, edits and saves the budget of the festival: one logic for the current admin and the new one. */
export function useFestivalBudget() {
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const [report, setReport] = useState<FestivalReport | null>(null);
  const [seats, setSeats] = useState<SeatOccupancy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<FestivalSettings>(festivalDefaults);
  const [saving, setSaving] = useState(false);
  const environmentRef = useRef(environmentId);
  environmentRef.current = environmentId;
  const editedRef = useRef(false);
  const settingsRef = useRef<FestivalSettings | null>(null);
  settingsRef.current = report?.settings ?? null;

  const refresh = useCallback(async () => {
    try {
      const [next, occupancy] = await Promise.all([loadFestivalReport(environmentId), loadSeatOccupancy(environmentId)]);
      if (environmentRef.current !== environmentId) return;
      setReport(next);
      setSeats(occupancy);
      setError(null);
      if (!editedRef.current) setDraft(next.settings);
    } catch (cause) {
      if (environmentRef.current === environmentId) setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [environmentId]);

  useEffect(() => {
    editedRef.current = false;
    setReport(null);
    setSeats(null);
    setDraft(festivalDefaults);
    void refresh();
    const id = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  const dirty = report !== null && JSON.stringify(sorted(draft)) !== JSON.stringify(sorted(report.settings));
  editedRef.current = dirty;
  const problem = festivalSettingsProblem(draft);

  const save = async () => {
    if (problem) return toastSaveError(new Error(problem));
    setSaving(true);
    try {
      const next = await saveFestivalSettings(environmentId, draft);
      setReport(next);
      setDraft(next.settings);
      toast.success(`Budget enregistré (${environmentLabel})`);
    } catch (cause) {
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };
  useUnsavedChanges({ dirty, label: "Budget du festival", saving, save });

  /**
   * Applied at once, on the saved settings: other fields being edited stay unsaved. The budget is read again
   * just before, since someone else may have changed it; in an emergency a failed read does not stop the switch.
   */
  const switchVoiceEverywhere = async (voiceEverywhere: boolean) => {
    if (!report) return;
    setSaving(true);
    try {
      const { settings } = await loadFestivalReport(environmentId).catch(() => report);
      const next = await saveFestivalSettings(environmentId, { ...settings, voiceEverywhere });
      setReport(next);
      // What someone else changed meanwhile is taken; only the fields being edited here stay as typed.
      const before = settingsRef.current ?? report.settings;
      setDraft((current) => {
        const typed = (Object.keys(festivalDefaults) as Array<keyof FestivalSettings>).filter((key) => key !== "voiceEverywhere" && current[key] !== before[key]);
        return { ...next.settings, ...Object.fromEntries(typed.map((key) => [key, current[key]])) };
      });
      toast.success(voiceEverywhere ? `Voix partout : actif (${environmentLabel})` : `Vidéo de nouveau permise (${environmentLabel})`);
    } catch (cause) {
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

  return { environmentLabel, report, seats, error, draft, setDraft, setNumber, saving, dirty, problem, refresh, save, switchVoiceEverywhere, download };
}

function sorted(settings: FestivalSettings) {
  return (Object.keys(festivalDefaults) as Array<keyof FestivalSettings>).map((key) => settings[key]);
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import {
  concurrencyLimitsDefaults,
  generateStationCode,
  hashStationCode,
  loadConcurrencyLimits,
  loadSeatOccupancy,
  normalizeConcurrencyLimits,
  saveConcurrencyLimits,
  stationLink,
  type ConcurrencyLimits,
  type SeatOccupancy,
} from "@/services/conversationSeats";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import type { SeatNumberKey } from "./seatsText";

/** What the new admin adds; without it the current admin is unchanged. */
interface Options {
  /** Reads the settings, or fails: `loadConcurrencyLimits` answers from this browser when the base does not. */
  load?: () => Promise<ConcurrencyLimits>;
  saveChanged?: SaveDraft<ConcurrencyLimits>;
}

/** Reads, edits and saves the simultaneous seats and the stations: one logic for the current admin and the new one. */
export function useConcurrencyLimits({ load, saveChanged }: Options = {}) {
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const [value, setValue] = useState<ConcurrencyLimits>(concurrencyLimitsDefaults);
  const [saved, setSaved] = useState<ConcurrencyLimits>(concurrencyLimitsDefaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [links, setLinks] = useState<Record<string, string>>({});
  /** The code each shown link carries: a link whose code was undone must not be handed out. */
  const [linkCodes, setLinkCodes] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [readings, setReadings] = useState(0);
  const environmentRef = useRef(environmentId);
  environmentRef.current = environmentId;
  const [occupancy, setOccupancy] = useState<SeatOccupancy | null>(null);
  const [occupancyError, setOccupancyError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLinks({});
    (load ?? loadConcurrencyLimits)()
      .then((loaded) => { if (alive) { setValue(loaded); setSaved(loaded); setLoadError(null); } })
      .catch((error) => {
        if (!load) toastSaveError(error);
        else if (alive) setLoadError(error instanceof Error ? error.message : String(error));
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [environmentId, load, readings]);

  const strict = Boolean(load);
  const refreshOccupancy = useCallback(() => {
    // The new admin ignores the answer of an environment that is no longer the one shown.
    const current = () => !strict || environmentRef.current === environmentId;
    loadSeatOccupancy(environmentId)
      .then((result) => { if (current()) { setOccupancy(result); setOccupancyError(null); } })
      .catch((error: unknown) => { if (current()) setOccupancyError(error instanceof Error ? error.message : String(error)); });
  }, [environmentId, strict]);

  useEffect(() => {
    if (strict) { setOccupancy(null); setOccupancyError(null); }
    refreshOccupancy();
    const id = window.setInterval(refreshOccupancy, 10_000);
    return () => window.clearInterval(id);
  }, [refreshOccupancy, strict]);

  const dirty = useMemo(() => JSON.stringify(saveChanged ? value : normalizeConcurrencyLimits(value)) !== JSON.stringify(saved), [value, saved, saveChanged]);

  const save = async () => {
    setSaving(true);
    try {
      const confirmed = await (saveChanged ? saveChanged(value, saved) : saveConcurrencyLimits(value));
      setValue(confirmed);
      setSaved(confirmed);
      toast.success(`Places simultanées enregistrées (${environmentLabel})`);
      refreshOccupancy();
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };
  useUnsavedChanges({ dirty: dirty && !loading, label: "Places simultanées et stations", saving, save });

  const newCode = async (stationId: string) => {
    const code = generateStationCode();
    const codeHash = await hashStationCode(code);
    setLinks((current) => ({ ...current, [stationId]: stationLink(window.location.origin, code) }));
    setLinkCodes((current) => ({ ...current, [stationId]: codeHash }));
    return codeHash;
  };

  const addStation = async () => {
    const used = new Set(value.stations.map((station) => station.id));
    let n = value.stations.length + 1;
    while (used.has(`s${n}`)) n += 1;
    const id = `s${n}`;
    const codeHash = await newCode(id);
    setValue((current) => ({ ...current, stations: [...current.stations, { id, label: `Station ${n}`, codeHash }] }));
  };

  const renewStation = async (id: string) => {
    const codeHash = await newCode(id);
    setValue((current) => ({ ...current, stations: current.stations.map((station) => station.id === id ? { ...station, codeHash } : station) }));
  };

  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => toast.success("Lien copié"), () => toast.error("Copie impossible"));
  };

  const stationLabel = (id: string | null) => value.stations.find((station) => station.id === id)?.label ?? id ?? "";
  const live = occupancy?.seats.filter((seat) => !seat.stale) ?? [];
  const liveVideo = live.filter((seat) => seat.kind === "video").length;
  const liveVoice = live.length - liveVideo;

  const setNumber = (key: SeatNumberKey, text: string) => setValue((current) => ({ ...current, [key]: Number(text) }));
  const setStationLabel = (id: string, label: string) => setValue((current) => ({ ...current, stations: current.stations.map((station) =>
    station.id === id ? { ...station, label } : station) }));
  const removeStation = (id: string) => setValue((current) => ({ ...current, stations: current.stations.filter((station) => station.id !== id) }));

  return {
    environmentLabel, value, saved, setValue, setNumber, setStationLabel, removeStation, loading, saving, dirty, save, links, linkCodes, loadError, reload: () => setReadings((count) => count + 1), addStation, renewStation, copy,
    occupancy, occupancyError, refreshOccupancy, stationLabel, live, liveVideo, liveVoice,
  };
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { importGumletVideos, listMissingGumletVideos, type GumletImportResult, type GumletListResult } from "@/services/gumletImportService";
import type { GumletVideo, ImportDefaults } from "../../../../supabase/functions/_shared/gumletImport";

/** Radix Select refuses an empty value: this stands for "leave the Notion field empty". */
export const UNSET = "unset";
export const ALL_FOLDERS = "all";
export const NO_FOLDER = "none";

export function formatDuration(seconds: number | null): string {
  if (!seconds) return "durée inconnue";
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "date inconnue";

/** Only a fully processed Gumlet video can be played, so only it can be imported. */
export const isReady = (video: GumletVideo) => video.status === "ready";

/** Videos of Gumlet missing from Notion and their import, shared by the two admins. */
export function useGumletImport() {
  const [list, setList] = useState<GumletListResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState(ALL_FOLDERS);
  const [nature, setNature] = useState(UNSET);
  const [dialogue, setDialogue] = useState(UNSET);
  const [characters, setCharacters] = useState<NonNullable<ImportDefaults["characters"]>>([]);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<GumletImportResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const next = await listMissingGumletVideos();
      setList(next);
      const available = new Set(next.videos.map((video) => video.asset_id));
      setSelected((current) => new Set([...current].filter((id) => available.has(id))));
    } catch (error) {
      setLoadError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const folders = useMemo(
    () => [...new Set((list?.videos ?? []).map((video) => video.folder).filter(Boolean))].sort(),
    [list],
  );
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (list?.videos ?? []).filter((video) =>
      (folder === ALL_FOLDERS || (folder === NO_FOLDER ? !video.folder : video.folder === folder))
      && (!query || [video.title, video.description, ...video.tags].join(" ").toLowerCase().includes(query)));
  }, [list, search, folder]);
  const selectable = visible.filter(isReady);
  const allVisibleSelected = selectable.length > 0 && selectable.every((video) => selected.has(video.asset_id));

  const toggle = (ids: string[], checked: boolean) => setSelected((current) => {
    const next = new Set(current);
    ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
    return next;
  });

  async function runImport() {
    setImporting(true);
    setReport(null);
    try {
      const result = await importGumletVideos([...selected], {
        ...(nature === UNSET ? {} : { nature: nature as ImportDefaults["nature"] }),
        ...(dialogue === UNSET ? {} : { dialogue: dialogue as ImportDefaults["dialogue"] }),
        ...(characters.length ? { characters } : {}),
      });
      setReport(result);
      setSelected(new Set(result.failed.map((failure) => failure.asset_id)));
      if (result.failed.length) toast.error(`${result.failed.length} vidéo(s) non importée(s)`);
      else toast.success(`${result.created.length} fiche(s) créée(s) dans Notion`);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setImporting(false);
    }
  }

  const titleOf = (assetId: string) =>
    list?.videos.find((video) => video.asset_id === assetId)?.title ?? assetId;

  return {
    list, loading, loadError, load, selected, toggle, search, setSearch, folder, setFolder, folders, visible, selectable, allVisibleSelected,
    nature, setNature, dialogue, setDialogue, characters, setCharacters, importing, runImport, report, titleOf,
  };
}

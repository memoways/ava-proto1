import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { browserConfirm, type Confirm } from "@/components/admin/unsaved/draftOptions";
import { loadMemoryTexts, MEMORY_TEXTS_LOADING, type MemoryTexts } from "@/services/memoryTexts";
import {
  CATALOGUE_FILTERS, EXTRACT_ONLY_FILTERS, matchesCatalogueQuery, PLAY_FILTERS, type CatalogueFilter,
} from "@/services/videoCatalogueFilter";
import { loadPlayCounts, type PlayCount } from "@/services/videoDecisionLog";
import { describeVideoWithAi, listVideoTriggers, transcribeVideoWithAi, type VideoTriggerRow } from "@/services/videoTriggerService";
import { selectVideosToDescribe } from "../../../../supabase/functions/_shared/videoDescription";
import { selectExtractsToTranscribe } from "../../../../supabase/functions/_shared/videoTranscription";

/** « all »: every video, only in the new admin. */
export type CatalogueScope = "cinematics" | "extracts" | "all";

interface Options {
  scope: CatalogueScope;
  confirm?: Confirm;
  /** The questions before a bulk AI run say that it is paid and what it replaces. */
  fullWarnings?: boolean;
}

const replaced = (count: number, one: string, many: string) =>
  count === 0 ? "" : count === 1 ? ` 1 ${one} sera remplacée.` : ` ${count} ${many} seront remplacées.`;

/** The video catalogue: reading, search, plays, AI description and transcription. Shared by the two admins and by the lists of the same videos. */
export function useVideoCatalogue({ scope, confirm = browserConfirm, fullWarnings = false }: Options) {
  const isExtracts = scope === "extracts";
  const [triggers, setTriggers] = useState<VideoTriggerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [playCounts, setPlayCounts] = useState<PlayCount[]>([]);
  const [playsUnreadable, setPlaysUnreadable] = useState(false);
  const [playsLoaded, setPlaysLoaded] = useState(false);
  const playsReading = useRef(0);
  const [sortByPlays, setSortByPlays] = useState(true);
  const [describingId, setDescribingId] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [reanalyze, setReanalyze] = useState(false);
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [transcribeProgress, setTranscribeProgress] = useState<{ done: number; total: number } | null>(null);
  const [retranscribe, setRetranscribe] = useState(false);
  const [transcribeErrors, setTranscribeErrors] = useState<Record<string, string>>({});
  const [memoryTexts, setMemoryTexts] = useState<MemoryTexts>(MEMORY_TEXTS_LOADING);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CatalogueFilter>("all");
  const [character, setCharacter] = useState("");

  const fetchTriggers = useCallback(async () => {
    setLoading(true);
    // Souvenir texts are read beside the catalogue (list, « Refresh », sync) and never hold it back.
    if (scope !== "cinematics") void loadMemoryTexts().then(setMemoryTexts);
    try {
      const rows = await listVideoTriggers();
      setTriggers(rows);
      setLoadError(null);
    } catch (err) {
      setLoadError((err as Error).message);
      toast.error("Erreur chargement triggers : " + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => { fetchTriggers(); }, [fetchTriggers]);
  /** Only the last reading counts. */
  const readPlays = useCallback(async () => {
    const reading = ++playsReading.current;
    const result = await loadPlayCounts().catch(() => null);
    if (reading !== playsReading.current) return;
    const unreadable = !result || result.zeroRows || Boolean(result.error);
    if (result) setPlayCounts(result.counts);
    setPlaysUnreadable(unreadable);
    setPlaysLoaded(true);
    return unreadable;
  }, []);
  useEffect(() => {
    void readPlays();
    return () => { playsReading.current += 1; };
  }, [readPlays]);

  /** Videos and plays: the new admin. The current one only reads the videos again. */
  const refresh = useCallback(async () => {
    const [, unreadable] = await Promise.all([fetchTriggers(), readPlays()]);
    // Without plays, « Jamais jouées » would keep every video.
    if (unreadable) setFilter((current) => (PLAY_FILTERS.includes(current) ? "all" : current));
  }, [fetchTriggers, readPlays]);

  /** Shows at once what was just written, before the next reading. */
  const patchRow = (id: string, patch: Partial<VideoTriggerRow>) =>
    setTriggers((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  async function describeOne(t: VideoTriggerRow): Promise<boolean> {
    if (!t.notion_id) return false;
    setDescribingId(t.id);
    try {
      const result = await describeVideoWithAi(t.notion_id);
      patchRow(t.id, { ai_description: result.ai_description });
      toast.success(`Description IA écrite : ${t.title}`);
      return true;
    } catch (err) {
      toast.error(`Analyse impossible (${t.title}) : ${(err as Error).message}`);
      return false;
    } finally {
      setDescribingId(null);
    }
  }

  // Film extracts and AI cinematics are managed in separate sections of the back-office.
  const visibleTriggers = scope === "all" ? triggers : triggers.filter((t) => (t.nature === "extract") === isExtracts);
  const playById = new Map(playCounts.map((count) => [count.videoId, count]));
  const shownTriggers = sortByPlays
    ? [...visibleTriggers].sort((a, b) => (playById.get(b.id)?.plays ?? 0) - (playById.get(a.id)?.plays ?? 0))
    : visibleTriggers;
  /** The search, and the videos being edited, which stay on screen whatever it says. */
  const listTriggers = (isEdited: (t: VideoTriggerRow) => boolean) => shownTriggers.filter((t) => isEdited(t)
    || matchesCatalogueQuery(t, { search, filter, character }, playById.get(t.id)?.plays ?? 0));
  const filterOptions = (Object.keys(CATALOGUE_FILTERS) as CatalogueFilter[])
    .filter((key) => (isExtracts || !EXTRACT_ONLY_FILTERS.includes(key)) && (!playsUnreadable || !PLAY_FILTERS.includes(key)));
  const characterOptions = [...new Set(visibleTriggers.flatMap((t) => t.characters ?? []))].filter((key) => key !== "all").sort();
  const toDescribe = selectVideosToDescribe(visibleTriggers, { reanalyze });

  async function describeMissing() {
    if (toDescribe.length === 0) return;
    if (!(await confirm({
      title: `Analyser ${toDescribe.length} vidéo(s) ?`,
      text: fullWarnings
        ? `Chaque vidéo envoyée à l’IA est payante. Seule « Description IA » sera écrite dans Notion.${replaced(toDescribe.filter((video) => video.ai_description?.trim()).length, "Description IA existante", "Descriptions IA existantes")}`
        : "Seule « Description IA » sera écrite dans Notion.",
      action: "Analyser",
    }))) return;
    setBulkProgress({ done: 0, total: toDescribe.length });
    let written = 0;
    for (const [index, video] of toDescribe.entries()) {
      if (await describeOne(video)) written += 1;
      setBulkProgress({ done: index + 1, total: toDescribe.length });
    }
    setBulkProgress(null);
    toast.success(`${written}/${toDescribe.length} Description(s) IA écrite(s)`);
  }

  async function transcribeOne(t: VideoTriggerRow, options: { reanalyze?: boolean; confirmOverwriteVerified?: boolean } = {}): Promise<boolean> {
    if (!t.notion_id) return false;
    setTranscribingId(t.id);
    setTranscribeErrors((errors) => { const { [t.id]: _drop, ...rest } = errors; return rest; });
    try {
      const result = await transcribeVideoWithAi(t.notion_id, options);
      if (!result.written || !result.transcription) {
        setTranscribeErrors((errors) => ({ ...errors, [t.id]: "Aucune parole détectée : rien n'a été écrit." }));
        toast.message(`Aucune parole détectée : ${t.title}`);
        return false;
      }
      patchRow(t.id, { transcription: result.transcription, ...(result.verified_cleared ? { transcription_verified: false } : {}) });
      toast.success(`Transcription écrite (à vérifier) : ${t.title}`);
      return true;
    } catch (err) {
      const message = (err as Error).message;
      setTranscribeErrors((errors) => ({ ...errors, [t.id]: message }));
      toast.error(`Transcription impossible (${t.title}) : ${message}`);
      return false;
    } finally {
      setTranscribingId(null);
    }
  }

  async function transcribeSingle(t: VideoTriggerRow) {
    const hasText = !!t.transcription?.trim();
    if (!hasText) {
      if (!(await confirm({
        title: `Transcrire « ${t.title} » ?`,
        text: "1 vidéo envoyée à l'IA. Seule « Transcription » sera écrite dans Notion (non vérifiée).",
        action: "Transcrire",
      }))) return;
      await transcribeOne(t);
      return;
    }
    const verified = t.transcription_verified === true;
    if (!(await confirm(verified
      ? { title: `« ${t.title} » a une transcription VÉRIFIÉE.`, text: "La retranscrire l'écrase et décoche « Transcription vérifiée » (à re-relire). Continuer ?", action: "Retranscrire" }
      : { title: `Retranscrire « ${t.title} » ?`, text: "La transcription actuelle (non vérifiée) sera remplacée.", action: "Retranscrire" }))) return;
    await transcribeOne(t, { reanalyze: true, confirmOverwriteVerified: verified });
  }

  const toTranscribe = isExtracts ? selectExtractsToTranscribe(visibleTriggers, { retranscribe }) : [];

  async function transcribeMissing() {
    if (toTranscribe.length === 0) return;
    if (!(await confirm({
      title: `Transcrire ${toTranscribe.length} extrait(s) parlé(s) ?`,
      text: fullWarnings
        ? `Chaque vidéo envoyée à l’IA est payante. Seule « Transcription » sera écrite dans Notion, non vérifiée.${replaced(toTranscribe.filter((video) => video.transcription?.trim()).length, "transcription existante non vérifiée", "transcriptions existantes non vérifiées")}`
        : `${toTranscribe.length} vidéo(s) envoyée(s) à l'IA (coût proportionnel). Seule « Transcription » sera écrite dans Notion, non vérifiée${retranscribe ? " ; les transcriptions existantes non vérifiées seront remplacées (jamais les vérifiées)" : ""}.`,
      action: "Transcrire",
    }))) return;
    setTranscribeProgress({ done: 0, total: toTranscribe.length });
    let written = 0;
    for (const [index, video] of toTranscribe.entries()) {
      if (await transcribeOne(video, { reanalyze: !!video.transcription?.trim() })) written += 1;
      setTranscribeProgress({ done: index + 1, total: toTranscribe.length });
    }
    setTranscribeProgress(null);
    toast.success(`${written}/${toTranscribe.length} transcription(s) écrite(s)`);
  }

  const busy = describingId !== null || bulkProgress !== null || transcribingId !== null || transcribeProgress !== null;
  const aiProgress = bulkProgress
    ? `Analyse ${bulkProgress.done}/${bulkProgress.total}…`
    : transcribeProgress
      ? `Transcription ${transcribeProgress.done}/${transcribeProgress.total}…`
      : null;

  return {
    scope, isExtracts, triggers, visibleTriggers, loading, loadError, fetchTriggers, refresh, patchRow,
    playById, playsUnreadable, playsLoaded, sortByPlays, setSortByPlays,
    search, setSearch, filter, setFilter, filterOptions, character, setCharacter, characterOptions, listTriggers,
    describingId, describeOne, describeMissing, toDescribe, reanalyze, setReanalyze, bulkProgress,
    transcribingId, transcribeSingle, transcribeMissing, toTranscribe, retranscribe, setRetranscribe, transcribeProgress, transcribeErrors,
    memoryTexts, busy, aiProgress,
  };
}

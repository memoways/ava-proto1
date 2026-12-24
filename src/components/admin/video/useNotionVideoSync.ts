import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AVA_NOTION_DATABASES } from "@/services/ragService";
import { supabase } from "@/integrations/supabase/client";
import { getActiveEnvironment } from "@/services/environmentContext";
import { getCachedSession } from "@/services/gameAuth";
import { appendVideoSyncRun, diffTitles, loadVideoSyncHistory, VIDEO_SYNC_HISTORY_KEY, type VideoSyncRunSummary } from "@/services/videoSyncHistory";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

interface SyncReport {
  videos_synced?: number;
  videos_skipped?: number;
  per_video?: Array<{ title: string; has_url?: boolean }>;
  video_sync_errors?: Array<{ title: string; error: string }>;
  latency_ms?: number;
}

/** Imports the Notion base « Vidéos AVA »: a video that is not « En ligne » leaves the application. */
export async function syncVideosFromNotion(): Promise<SyncReport> {
  const session = await getCachedSession();
  const token = session?.access_token;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/sync-notion`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ databases: { videos: AVA_NOTION_DATABASES.videos } }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function runOf(data: SyncReport, previous?: VideoSyncRunSummary): VideoSyncRunSummary {
  const titles = (data.per_video ?? []).map((v) => v.title);
  return {
    at: new Date().toISOString(),
    synced: data.videos_synced ?? 0,
    skipped: data.videos_skipped ?? 0,
    titles,
    ...diffTitles(titles, previous),
    missingMedia: (data.per_video ?? []).filter((v) => !v.has_url).length,
    errors: (data.video_sync_errors ?? []).map((e) => `${e.title} : ${e.error}`),
    latencyMs: data.latency_ms ?? 0,
  };
}
const syncedToast = (run: VideoSyncRunSummary) => `Sync Notion : ${run.synced} vidéo(s) « En ligne », ${run.skipped} ignorée(s)`;

/** The synchronisation button and its last runs: the current admin. */
export function useNotionVideoSync(onSynced: () => Promise<void> | void) {
  const [history, setHistory] = useState<VideoSyncRunSummary[]>([]);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    loadVideoSyncHistory().then(setHistory).catch(() => setHistory([]));
  }, []);

  async function runSync() {
    setSyncing(true);
    try {
      const data = await syncVideosFromNotion();
      const run = runOf(data, history[0]);
      setHistory(await appendVideoSyncRun(run, history));
      toast.success(syncedToast(run));
      await onSynced();
    } catch (err) {
      toast.error("Erreur sync Notion : " + (err as Error).message);
    } finally {
      setSyncing(false);
    }
  }

  return { history, last: history[0] as VideoSyncRunSummary | undefined, syncing, runSync };
}

/** The runs launched from this environment only; a refused reading is thrown, never an empty list. */
async function readOwnHistory(): Promise<VideoSyncRunSummary[]> {
  const { data, error } = await supabase.from("admin_settings" as never).select("environment_id,value").eq("key", VIDEO_SYNC_HISTORY_KEY).in("environment_id", [getActiveEnvironment()]);
  if (error || !Array.isArray(data)) throw new Error(error?.message ?? "lecture incomplète");
  const runs = (data as Array<{ value: { runs?: VideoSyncRunSummary[] } | null }>)[0]?.value?.runs;
  return Array.isArray(runs) ? runs.slice(0, 3) : [];
}

/**
 * Same button for the new admin. The import and its history are two things: a history that cannot be read or written
 * never turns a successful import into an error, and an unread history is never written over.
 */
export function useNotionVideoSyncStrict(onSynced: () => Promise<void> | void) {
  /** `null`: not read yet. */
  const [history, setHistory] = useState<VideoSyncRunSummary[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readOwnHistory()
      .then((runs) => { if (!cancelled) setHistory(runs); })
      .catch((err: Error) => { if (!cancelled) setHistoryError(err.message); });
    return () => { cancelled = true; };
  }, []);

  async function keep(data: SyncReport) {
    let previous: VideoSyncRunSummary[];
    try {
      // Read again: this environment may have been synchronised from another browser.
      previous = await readOwnHistory();
    } catch (err) {
      setHistoryError((err as Error).message);
      toast.warning(`Vidéos synchronisées, mais historique non lu (${(err as Error).message}) : ce sync n’y est pas ajouté.`);
      return;
    }
    setHistoryError(null);
    try {
      setHistory(await appendVideoSyncRun(runOf(data, previous[0]), previous));
    } catch (err) {
      setHistory(previous);
      toast.warning(`Vidéos synchronisées, mais ce sync n’a pas pu être ajouté à l’historique : ${(err as Error).message}`);
    }
  }

  async function runSync() {
    setSyncing(true);
    try {
      const data = await syncVideosFromNotion();
      toast.success(syncedToast(runOf(data)));
      await Promise.all([keep(data), onSynced()]);
    } catch (err) {
      toast.error("Erreur sync Notion : " + (err as Error).message);
    } finally {
      setSyncing(false);
    }
  }

  return { history, historyError, last: history?.[0], syncing, runSync };
}

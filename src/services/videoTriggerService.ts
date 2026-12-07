/**
 * Video Trigger service — read from Supabase (synced from Notion "🎬 Vidéos AVA"),
 * write back to Notion via update-notion-video edge function.
 */
import { supabase } from "@/integrations/supabase/client";
import { getCachedSession } from "@/services/gameAuth";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

export interface VideoTriggerRow {
  id: string;
  notion_id: string | null;
  title: string;
  type: string;
  themes: string[];
  video_url: string | null;
  context: string | null;
  description: string | null;
  priority: number | null;
  transition_style: string | null;
  post_video_context: string | null;
  updated_at: string | null;
  /** Selection metadata (lot 1): absent until the additive migration is applied. */
  nature?: "extract" | "transformed" | null;
  characters?: string[] | null;
  ai_description?: string | null;
  /** Extracts lot 1: absent until the transcription migration is applied. */
  transcription?: string | null;
  dialogue?: "spoken" | "silent" | null;
  transcription_verified?: boolean | null;
  /** Video vocabulary lot 2: absent until the additive migration is applied. */
  emotions?: string[] | null;
  stakes?: string[] | null;
  /** Who is visible. Distinct from `characters`, which is who may speak. */
  on_screen?: string[] | null;
  /** Memories shown, « character:identifier ». Absent until the additive migration is applied. */
  memory_refs?: string[] | null;
  /** « Après la réplique »: the extract waits for the end of the reply. Absent until the additive migration is applied. */
  after_reply?: boolean | null;
}

// "*" keeps the read working before and after the additive metadata migration:
// naming the new columns would fail (and empty the video list) until it lands.
const SELECT = "*";

export async function listVideoTriggers(): Promise<VideoTriggerRow[]> {
  const { data, error } = await supabase
    .from("video_triggers")
    .select(SELECT)
    .order("priority", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as VideoTriggerRow[];
}

/** Lightweight cache used by the Game Master decision (avoids hammering the DB each turn). */
let cache: { rows: VideoTriggerRow[]; ts: number } | null = null;
const CACHE_TTL_MS = 30_000;

export async function getVideoTriggersCached(): Promise<VideoTriggerRow[]> {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) return cache.rows;
  const rows = await listVideoTriggers().catch((err) => {
    console.warn("[videoTriggerService] fetch failed:", err);
    return [] as VideoTriggerRow[];
  });
  cache = { rows, ts: Date.now() };
  return rows;
}

export function invalidateVideoTriggerCache() {
  cache = null;
}

export interface UpdateVideoTriggerPatch {
  title?: string;
  context?: string;
  description?: string;
  priority?: number;
  themes?: string[];
  type?: string;
  transition_style?: string;
  video_url?: string | null;
}

export async function updateVideoTriggerOnNotion(
  notionId: string,
  patch: UpdateVideoTriggerPatch,
): Promise<void> {
  const cachedAuthSession = await getCachedSession();
  const token = cachedAuthSession?.access_token;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/update-notion-video`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ notion_id: notionId, ...patch }),
  });
  const text = await res.text();
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { /* ignore */ }
  if (!res.ok) {
    const errMsg = (parsed as { error?: string } | null)?.error || text || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  invalidateVideoTriggerCache();
}

export interface DescribeVideoResult {
  notion_id: string;
  ai_description: string;
  model: string;
  video_bytes: number;
  latency_ms: number;
  usage: { prompt_tokens?: number; completion_tokens?: number; cost?: number } | null;
}

/** Admin only: AI analysis of one video, written to Notion "Description IA" alone. */
export async function describeVideoWithAi(notionId: string): Promise<DescribeVideoResult> {
  const cachedAuthSession = await getCachedSession();
  const token = cachedAuthSession?.access_token;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/describe-video`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ notion_id: notionId }),
  });
  const text = await res.text();
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { /* ignore */ }
  if (!res.ok) {
    const errMsg = (parsed as { error?: string } | null)?.error || text || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  invalidateVideoTriggerCache();
  return parsed as DescribeVideoResult;
}

export interface TranscribeVideoResult {
  ok: true;
  written: boolean;
  notion_id: string;
  transcription?: string;
  /** "no_speech_detected": nothing was written. */
  reason?: string;
  verified_cleared?: boolean;
  audio_bytes: number;
  latency_ms?: number;
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number } | null;
}

/**
 * Admin only: AI transcription of one SPOKEN film extract, written to Notion
 * "Transcription" alone (unverified). `reanalyze` replaces an existing text; a verified one
 * also needs `confirmOverwriteVerified` (the "vérifiée" case is then unticked).
 */
export async function transcribeVideoWithAi(
  notionId: string,
  options: { reanalyze?: boolean; confirmOverwriteVerified?: boolean } = {},
): Promise<TranscribeVideoResult> {
  const cachedAuthSession = await getCachedSession();
  const token = cachedAuthSession?.access_token;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/transcribe-video`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      notion_id: notionId,
      reanalyze: options.reanalyze === true,
      confirm_overwrite_verified: options.confirmOverwriteVerified === true,
    }),
  });
  const text = await res.text();
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { /* ignore */ }
  if (!res.ok) {
    const errMsg = (parsed as { error?: string } | null)?.error || text || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  invalidateVideoTriggerCache();
  return parsed as TranscribeVideoResult;
}

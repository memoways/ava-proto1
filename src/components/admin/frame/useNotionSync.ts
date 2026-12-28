import { useState } from "react";
import { toast } from "sonner";
import { useSheetCheck } from "@/components/admin/characters/sheets/useSheetCheck";
import { getCachedSession } from "@/services/gameAuth";
import { AVA_NOTION_DATABASES } from "@/services/ragService";
import { clearSystemPromptCache } from "@/agents/maxAgent";
import { getActiveEnvironment } from "@/services/environmentContext";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface SyncMappingWarning {
  character?: string;
  field: string;
  expected_notion_property: string;
  accepted_aliases: string[];
  reason: "property_missing" | "property_empty";
  message: string;
}

interface SyncCharacterReport {
  id: string;
  name: string;
  mapping_warnings?: SyncMappingWarning[];
  page_chars: number;
  chunks_created: number;
  prompt_fields_filled: number;
  summary_chars: number;
}

export interface SyncReport {
  error?: string;
  synced_at?: string;
  mode?: string;
  wiped_all?: boolean;
  in_place_profile_refresh?: boolean;
  rag_profile?: string;
  characters_synced?: number;
  total_embeddings_in_db?: number;
  latency_ms?: number;
  per_character?: SyncCharacterReport[];
  sync_errors?: string[];
  mapping_warnings?: SyncMappingWarning[];
  /** Every synchronisation also reads the video sheets; shown by the new admin only. */
  videos_synced?: number;
  video_sync_errors?: Array<{ title: string; error: string }>;
}

type SyncMode = "full" | "rag_only" | "fields_only";

/** Messages of the current admin; the new one may give its own. */
const WORDS = {
  start: (mode: SyncMode, wipeAll: boolean): string => wipeAll
    ? "Rafraîchissement sécurisé du profil RAG actif…"
    : mode === "rag_only" ? "Sync RAG (pages Notion)…"
    : mode === "fields_only" ? "Sync champs personnages…"
    : "Sync complète (RAG + champs)…",
  errors: (mode: SyncMode, count: number) => `Sync partiel (${mode}) : ${count} erreur(s) — détails dans le rapport ci-dessous`,
  warnings: (mode: SyncMode, count: number) => `Sync OK (${mode}) avec ${count} champ(s) Notion non mappé(s) — voir le rapport`,
  done: (mode: SyncMode, characters?: number, memories?: number) => `Sync OK (${mode}) : ${characters} personnage(s), ${memories} embeddings total`,
  failed: (message: string) => `Erreur sync : ${message}`,
};
export type NotionSyncWords = typeof WORDS;

/** Kept by the frame, so that a running synchronisation and its report survive a change of tab. */
export function useNotionSync(onSynced: () => void, words: NotionSyncWords = WORDS) {
  const [syncing, setSyncing] = useState(false);
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);
  const sheetCheck = useSheetCheck();

  async function triggerSync(opts: { wipeAll?: boolean; mode?: SyncMode } = {}) {
    setSyncing(true);
    setSyncReport(null);
    sheetCheck.reset();
    const mode = opts.mode || "rag_only";
    try {
      toast.info(words.start(mode, Boolean(opts.wipeAll)));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 180000);
      const cachedAuthSession = await getCachedSession();
      const token = cachedAuthSession?.access_token;
      const res = await fetch(`${SUPABASE_URL}/functions/v1/sync-notion`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          databases: {
            characters: AVA_NOTION_DATABASES.characters,
            videos: AVA_NOTION_DATABASES.videos,
          },
          wipe_all: !!opts.wipeAll,
          mode,
          environment_id: getActiveEnvironment(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json() as Omit<SyncReport, "synced_at" | "mode">;
      setSyncReport({ ...data, synced_at: new Date().toISOString(), mode });
      clearSystemPromptCache();
      const errorCount = data.sync_errors?.length || 0;
      const warningCount = data.mapping_warnings?.length || 0;
      if (errorCount > 0) {
        toast.error(words.errors(mode, errorCount));
      } else if (warningCount > 0) {
        toast.warning(words.warnings(mode, warningCount));
      } else {
        toast.success(words.done(mode, data.characters_synced, data.total_embeddings_in_db));
      }
      onSynced();
    } catch (err: unknown) {
      const msg = err instanceof DOMException && err.name === "AbortError"
        ? "Timeout (>180s)"
        : err instanceof Error ? err.message : String(err);
      setSyncReport({ error: msg });
      toast.error(words.failed(msg));
    }
    setSyncing(false);
    // Whatever the answer: a synchronisation that failed or ran too long may have written some sheets.
    clearSystemPromptCache();
    await sheetCheck.run();
  }

  return { syncing, syncReport, triggerSync, sheetCheck };
}

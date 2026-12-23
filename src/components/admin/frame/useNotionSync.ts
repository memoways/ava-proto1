import { useState } from "react";
import { toast } from "sonner";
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
}

/** Kept by the frame, so that a running synchronisation and its report survive a change of tab. */
export function useNotionSync(onSynced: () => void) {
  const [syncing, setSyncing] = useState(false);
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);

  async function triggerSync(opts: { wipeAll?: boolean; mode?: "full" | "rag_only" | "fields_only" } = {}) {
    setSyncing(true);
    setSyncReport(null);
    const mode = opts.mode || "rag_only";
    try {
      const label = opts.wipeAll
        ? "Rafraîchissement sécurisé du profil RAG actif…"
        : mode === "rag_only" ? "Sync RAG (pages Notion)…"
        : mode === "fields_only" ? "Sync champs personnages…"
        : "Sync complète (RAG + champs)…";
      toast.info(label);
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
        toast.error(`Sync partiel (${mode}) : ${errorCount} erreur(s) — détails dans le rapport ci-dessous`);
      } else if (warningCount > 0) {
        toast.warning(`Sync OK (${mode}) avec ${warningCount} champ(s) Notion non mappé(s) — voir le rapport`);
      } else {
        toast.success(`Sync OK (${mode}) : ${data.characters_synced} personnage(s), ${data.total_embeddings_in_db} embeddings total`);
      }
      onSynced();
    } catch (err: unknown) {
      const msg = err instanceof DOMException && err.name === "AbortError"
        ? "Timeout (>180s)"
        : err instanceof Error ? err.message : String(err);
      setSyncReport({ error: msg });
      toast.error(`Erreur sync : ${msg}`);
    }
    setSyncing(false);
  }

  return { syncing, syncReport, triggerSync };
}

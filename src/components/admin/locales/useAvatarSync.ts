import { useCallback, useEffect, useState } from "react";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { supabase } from "@/integrations/supabase/client";
import { LOCALE_ADMIN_NAMES, UNKNOWN_LOCALE, summarizeAvatarSyncByLocale, type AvatarSyncLocaleSummary, type AvatarSyncRow } from "@/services/locale";

export const SYNC_ROW_LIMIT = 1_000;

export function signedMs(ms: number | null): string {
  return ms == null ? "—" : `${ms > 0 ? "+" : ""}${ms} ms`;
}

export function syncLocaleName(locale: AvatarSyncLocaleSummary["locale"]): string {
  return locale === UNKNOWN_LOCALE ? "Sans langue (parties anciennes)" : `${LOCALE_ADMIN_NAMES[locale]} (${locale})`;
}

/** Anam lip sync per session language, from the last measured lines. Read only, shared by the two admins. */
export function useAvatarSync() {
  const { environmentId } = useAdminEnvironment();
  const [summary, setSummary] = useState<AvatarSyncLocaleSummary[]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    setState("loading");
    const { data, error } = await supabase.from("voice_turn_events" as never)
      .select("metadata_json")
      .eq("environment_id", environmentId)
      .eq("event_name", "avatar_av_sync")
      .order("created_at", { ascending: false })
      .limit(SYNC_ROW_LIMIT);
    if (error) { setState("error"); return; }
    const rows = ((data ?? []) as unknown as Array<{ metadata_json?: AvatarSyncRow | null }>)
      .map((row) => row.metadata_json)
      .filter((row): row is AvatarSyncRow => Boolean(row));
    setRowCount(rows.length);
    setSummary(summarizeAvatarSyncByLocale(rows));
    setState("ready");
  }, [environmentId]);

  useEffect(() => { void load(); }, [load]);

  return { summary, rowCount, state, load };
}

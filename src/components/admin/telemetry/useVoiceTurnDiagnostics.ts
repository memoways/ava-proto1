import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { readVoiceTurnPage, type VoiceTurnFilters } from "@/lib/mcp/voiceTurnQuery";
import { getActiveEnvironment } from "@/services/environmentContext";

type Page = Awaited<ReturnType<typeof readVoiceTurnPage>>;
export type VoiceTurnFilterValues = Partial<VoiceTurnFilters>;

/** One page of the V2 voice timeline, shared by the two admins. */
export function useVoiceTurnDiagnostics({ from, to }: { from: string; to: string }) {
  const [page, setPage] = useState<Page | null>(null);
  const [filters, setFilters] = useState<VoiceTurnFilterValues>({});
  /** Filters of the page shown. */
  const [applied, setApplied] = useState<VoiceTurnFilterValues>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const turnRef = useRef(0);
  const load = useCallback(async (offset = 0, requested: VoiceTurnFilterValues = filters) => {
    const turn = ++turnRef.current;
    setLoading(true); setError(null);
    try {
      const next = await readVoiceTurnPage(supabase, { ...requested, from, to, environment: getActiveEnvironment(), offset, limit: 100 });
      if (turn !== turnRef.current) return;
      setPage(next); setApplied(requested);
    } catch {
      if (turn !== turnRef.current) return;
      setPage(null); setError("Mesures V2 indisponibles. Vérifiez les droits admin et la publication Lovable.");
    } finally { if (turn === turnRef.current) setLoading(false); }
  }, [filters, from, to]);
  // Refresh on period changes only. Typing a filter does not launch a request.
  useEffect(() => { void load(); }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  return { page, filters, setFilters, applied, error, loading, load };
}

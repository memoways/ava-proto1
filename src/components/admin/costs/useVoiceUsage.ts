import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { isMinimum, NOTHING_READ, percentile, rangeStart, type UsageReading } from "@/components/admin/costs/usageFigures";
import type { MeasuredPlans, PlanUsageBatch } from "@/components/admin/costs/useServicePlans";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { readAllPages } from "@/services/readAllPages";
import { emptyPlan, periodCostReading, requestedDays, serviceById } from "@/services/servicePlans";
import { TTS_PROVIDER_LIST } from "@/services/tts/registry";
import type { TTSProviderId } from "@/services/tts/types";

export interface AudioRow {
  id: string;
  created_at: string;
  direction: string;
  t_tts_first_byte_ms: number | null;
  t_tts_total_ms: number | null;
  tts_text_len: number | null;
  metadata_json: {
    provider?: string;
    model?: string;
    status_code?: number;
    error_type?: string;
    error_message?: string;
  } | null;
}

/** Characters spoken since `fromIso`, sandboxes always included: the plan is the one of the account. */
async function loadPlanUsage(fromIso: string): Promise<PlanUsageBatch> {
  const { rows: list, capped } = await readAllPages(async (from, to) => {
    const { data, error } = await supabase
      .from("audio_latencies" as never)
      .select("created_at, tts_text_len, metadata_json")
      .eq("direction", "out")
      .gte("created_at", fromIso)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (error) throw new Error(error.message);
    return (data as unknown as { created_at: string; tts_text_len: number | null; metadata_json: Json | null }[]) ?? [];
  });
  return {
    capped,
    events: list.flatMap((row) => {
      const meta = row.metadata_json;
      if (!meta || typeof meta !== "object" || Array.isArray(meta)) return [];
      const record = meta as { provider?: unknown; error_type?: unknown; model?: unknown };
      if (typeof record.provider !== "string") return [];
      if (typeof record.error_type === "string" && record.error_type !== "ok") return [];
      const model = typeof record.model === "string" ? record.model : null;
      return [{ serviceId: record.provider, at: row.created_at, amount: row.tts_text_len ?? 0, model }];
    }),
  };
}

const failed = (row: AudioRow) => (row.metadata_json?.error_type ?? "ok") !== "ok";

/** Consumption of the voice services, shared by the two admins. */
export function useVoiceUsage() {
  const [rows, setRows] = useState<AudioRow[]>([]);
  /** The periods count back from the last reading: a page left open overnight starts a new day when refreshed. */
  const [readAt, setReadAt] = useState(() => new Date());
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState("7d");
  const [includeSandbox, setIncludeSandbox] = useState(true);
  const [serviceId, setServiceId] = useState("all");
  const [plans, setPlans] = useState<MeasuredPlans | null>(null);
  const [now] = useState(() => new Date());
  const [reading, setReading] = useState<UsageReading>(NOTHING_READ);
  const turn = useRef(0);

  const loadData = useCallback(async () => {
    const mine = ++turn.current;
    // The sandbox choice changed meanwhile: another reading is on its way.
    const stale = () => mine !== turn.current;
    setLoading(true);
    try {
      const { rows: loaded, capped } = await readAllPages<AudioRow>(async (from, to) => {
        let query = supabase
          .from("audio_latencies" as never)
          .select("*")
          .eq("direction", "out")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, to);
        if (!includeSandbox) query = query.neq("context_type", "sandbox");
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        return (data as unknown as AudioRow[]) ?? [];
      });
      if (stale()) return;
      setRows(loaded);
      setReadAt(new Date());
      setReading({ sandboxes: includeSandbox, error: null, cutAt: capped ? loaded[loaded.length - 1].created_at : null });
    } catch (cause) {
      if (stale()) return;
      const message = cause instanceof Error ? cause.message : String(cause);
      toast.error("Erreur chargement consommation voix: " + message);
      setReading((before) => ({ ...before, error: message }));
    }
    setLoading(false);
  }, [includeSandbox]);

  useEffect(() => { void loadData(); }, [loadData]);

  const periodStart = useMemo(() => rangeStart(period, readAt), [period, readAt]);

  const filtered = useMemo(
    () => rows.filter((r) => new Date(r.created_at) >= periodStart && (serviceId === "all" || r.metadata_json?.provider === serviceId)),
    [rows, periodStart, serviceId]
  );

  const providerStats = useMemo(() => {
    return TTS_PROVIDER_LIST.map((p) => {
      const provRows = filtered.filter((r) => r.metadata_json?.provider === p.id);
      const success = provRows.filter((r) => !failed(r));
      const errors = provRows.filter(failed);
      const codeCounts: Record<string, number> = {};
      provRows.forEach((r) => {
        const code = String(r.metadata_json?.status_code ?? 0);
        codeCounts[code] = (codeCounts[code] || 0) + 1;
      });
      const errorTypeCounts: Record<string, number> = {};
      errors.forEach((r) => {
        const t = r.metadata_json?.error_type ?? "unknown";
        errorTypeCounts[t] = (errorTypeCounts[t] || 0) + 1;
      });
      const firstByteVals = provRows.map((r) => r.t_tts_first_byte_ms).filter((v): v is number => v != null);
      const totalVals = provRows.map((r) => r.t_tts_total_ms).filter((v): v is number => v != null);
      const charsTotal = provRows.reduce((sum, r) => sum + (r.tts_text_len || 0), 0);
      const charsSuccess = success.reduce((sum, r) => sum + (r.tts_text_len || 0), 0);
      const service = serviceById(p.id);
      const visible = serviceId === "all" || serviceId === p.id;
      const cost = service && plans && visible
        ? periodCostReading(
          service,
          plans.plans[p.id] ?? emptyPlan(),
          plans.events,
          success.map((r) => ({ amount: r.tts_text_len ?? 0, model: r.metadata_json?.model })),
          now,
          requestedDays(period),
          plans.capped,
        )
        : null;
      const lastError = errors[0];
      return {
        id: p.id as TTSProviderId,
        label: p.label,
        total: provRows.length,
        success: success.length,
        errors: errors.length,
        successRate: provRows.length ? (success.length / provRows.length) * 100 : null,
        codeCounts,
        errorTypeCounts,
        fbP50: percentile(firstByteVals, 50),
        fbP95: percentile(firstByteVals, 95),
        totalP50: percentile(totalVals, 50),
        totalP95: percentile(totalVals, 95),
        charsTotal,
        charsSuccess,
        service,
        reading: cost,
        lastError: lastError
          ? {
              when: lastError.created_at,
              message: lastError.metadata_json?.error_message || lastError.metadata_json?.error_type || "—",
              code: lastError.metadata_json?.status_code,
            }
          : null,
      };
    });
  }, [filtered, plans, now, period, serviceId]);

  const stoppedStats = providerStats.filter((provider) => serviceId === "all" && provider.reading?.kind === "stopped");
  const stoppedIds = new Set<string>(stoppedStats.map((provider) => provider.id));
  const shownStats = providerStats.filter((provider) => !stoppedIds.has(provider.id));
  const counted = filtered.filter((row) => !stoppedIds.has(row.metadata_json?.provider ?? ""));
  const totalReqs = counted.length;
  const totalErrors = counted.filter(failed).length;
  const globalErrorRate = totalReqs ? (totalErrors / totalReqs) * 100 : 0;
  const totalChars = shownStats.reduce((sum, provider) => sum + provider.charsTotal, 0);

  const recentErrors = counted
    .filter(failed)
    .slice(0, 50);

  return {
    loading, period, setPeriod, includeSandbox, setIncludeSandbox, serviceId, setServiceId, setPlans, plans, loadData, loadPlanUsage,
    shownStats, stoppedStats, totalReqs, totalErrors, globalErrorRate, totalChars, recentErrors,
    reading, minimum: isMinimum(reading, periodStart),
  };
}

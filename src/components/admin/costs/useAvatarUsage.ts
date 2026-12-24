import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { isCut, isMinimum, NOTHING_READ, percentile, rangeStart, type UsageReading } from "@/components/admin/costs/usageFigures";
import type { MeasuredPlans, PlanUsageBatch } from "@/components/admin/costs/useServicePlans";
import { supabase } from "@/integrations/supabase/client";
import { emptyPlan, periodCostReading, requestedDays, serviceById } from "@/services/servicePlans";
import { listStreamingAvatarProviders } from "@/services/streamingAvatar/registry";

const PROVIDER_LABELS: Record<string, string> = {
  heygen: "HeyGen LiveAvatar",
  tavus: "Tavus",
  anam: "Anam",
  lemonslice: "LemonSlice",
  nuance: "Nuance Labs",
};

export const avatarServiceLabel = (id: string) => PROVIDER_LABELS[id] ?? id;

export interface AvatarSessionRow {
  id: string;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  output_mode: string | null;
  streaming_avatar_provider: string | null;
  streaming_avatar_session_id: string | null;
  streaming_avatar_connect_ms: number | null;
  streaming_avatar_first_frame_ms: number | null;
  streaming_avatar_first_speech_ms: number | null;
  streaming_avatar_fallback_reason: string | null;
  context_type: string;
}

const ROWS_READ = 1000;

export function sessionSeconds(row: Pick<AvatarSessionRow, "started_at" | "ended_at" | "duration_seconds">): number {
  if (row.duration_seconds && row.duration_seconds > 0) return row.duration_seconds;
  if (row.started_at && row.ended_at) {
    const delta = (new Date(row.ended_at).getTime() - new Date(row.started_at).getTime()) / 1000;
    return delta > 0 ? delta : 0;
  }
  return 0;
}

/** Minutes of video since `fromIso`, sandboxes always included: the plan is the one of the account. */
async function loadPlanUsage(fromIso: string): Promise<PlanUsageBatch> {
  const { data, error } = await supabase
    .from("sessions")
    .select("started_at, ended_at, duration_seconds, streaming_avatar_provider")
    .gte("started_at", fromIso)
    .not("streaming_avatar_provider", "is", null)
    .limit(5000);
  if (error) throw new Error(error.message);
  const list = data ?? [];
  return {
    capped: list.length >= 5000,
    read: list.length,
    events: list.flatMap((row) => {
      if (!row.streaming_avatar_provider || !row.started_at) return [];
      return [{ serviceId: row.streaming_avatar_provider, at: row.started_at, amount: sessionSeconds(row) / 60 }];
    }),
  };
}

/** Consumption of the video services, shared by the two admins. */
export function useAvatarUsage() {
  const [rows, setRows] = useState<AvatarSessionRow[]>([]);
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
    setLoading(true);
    let query = supabase
      .from("sessions")
      .select(
        "id, started_at, ended_at, duration_seconds, output_mode, streaming_avatar_provider, streaming_avatar_session_id, streaming_avatar_connect_ms, streaming_avatar_first_frame_ms, streaming_avatar_first_speech_ms, streaming_avatar_fallback_reason, context_type"
      )
      .order("started_at", { ascending: false })
      .limit(ROWS_READ);
    if (!includeSandbox) query = query.neq("context_type", "sandbox");
    const { data, error } = await query;
    // The sandbox choice changed meanwhile: another reading is on its way.
    if (mine !== turn.current) return;
    if (error) {
      toast.error("Erreur chargement consommation avatar: " + error.message);
      setReading((before) => ({ ...before, error: error.message }));
    } else {
      const list = (data as unknown as AvatarSessionRow[]) || [];
      setRows(list);
      setReadAt(new Date());
      setReading({ sandboxes: includeSandbox, error: null, cutAt: isCut(list.length, ROWS_READ) ? list[list.length - 1].started_at : null });
    }
    setLoading(false);
  }, [includeSandbox]);

  useEffect(() => { void loadData(); }, [loadData]);

  const periodStart = useMemo(() => rangeStart(period, readAt), [period, readAt]);

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        const ts = r.started_at;
        if (!ts || new Date(ts) < periodStart) return false;
        if (serviceId !== "all" && r.streaming_avatar_provider !== serviceId) return false;
        return (
          Boolean(r.streaming_avatar_provider) ||
          r.output_mode === "streaming_avatar" ||
          Boolean(r.streaming_avatar_fallback_reason)
        );
      }),
    [rows, periodStart, serviceId]
  );

  // Services of the registry, and those really present in the rows.
  const providerIds = useMemo(() => {
    const ids = new Set<string>(listStreamingAvatarProviders() as string[]);
    filtered.forEach((r) => { if (r.streaming_avatar_provider) ids.add(r.streaming_avatar_provider); });
    return [...ids];
  }, [filtered]);

  const providerStats = useMemo(() => {
    return providerIds.map((id) => {
      const provRows = filtered.filter((r) => r.streaming_avatar_provider === id);
      const connected = provRows.filter((r) => r.streaming_avatar_first_frame_ms != null);
      const fallbacks = provRows.filter((r) => Boolean(r.streaming_avatar_fallback_reason));
      const fallbackReasons: Record<string, number> = {};
      fallbacks.forEach((r) => {
        const reason = r.streaming_avatar_fallback_reason || "unknown";
        fallbackReasons[reason] = (fallbackReasons[reason] || 0) + 1;
      });
      const connectVals = provRows.map((r) => r.streaming_avatar_connect_ms).filter((v): v is number => v != null);
      const frameVals = provRows.map((r) => r.streaming_avatar_first_frame_ms).filter((v): v is number => v != null);
      const speechVals = provRows.map((r) => r.streaming_avatar_first_speech_ms).filter((v): v is number => v != null);
      const seconds = provRows.reduce((sum, r) => sum + sessionSeconds(r), 0);
      const service = serviceById(id);
      const visible = serviceId === "all" || serviceId === id;
      const cost = service && plans && visible
        ? periodCostReading(service, plans.plans[id] ?? emptyPlan(), plans.events, seconds / 60, now, requestedDays(period), plans.capped)
        : null;
      const lastFallback = fallbacks[0];
      return {
        id,
        label: avatarServiceLabel(id),
        total: provRows.length,
        connected: connected.length,
        fallbacks: fallbacks.length,
        successRate: provRows.length ? (connected.length / provRows.length) * 100 : null,
        fallbackReasons,
        connectP50: percentile(connectVals, 50),
        connectP95: percentile(connectVals, 95),
        frameP50: percentile(frameVals, 50),
        frameP95: percentile(frameVals, 95),
        speechP50: percentile(speechVals, 50),
        speechP95: percentile(speechVals, 95),
        seconds,
        service,
        reading: cost,
        lastFallback: lastFallback
          ? { when: lastFallback.started_at, reason: lastFallback.streaming_avatar_fallback_reason }
          : null,
      };
    });
  }, [filtered, providerIds, plans, now, period, serviceId]);

  const stoppedStats = providerStats.filter((provider) => serviceId === "all" && provider.reading?.kind === "stopped");
  const stoppedIds = new Set<string>(stoppedStats.map((provider) => provider.id));
  const shownStats = providerStats.filter((provider) => !stoppedIds.has(provider.id));
  const counted = filtered.filter((row) => !stoppedIds.has(row.streaming_avatar_provider ?? ""));
  const totalSessions = counted.length;
  const totalFallbacks = counted.filter((row) => Boolean(row.streaming_avatar_fallback_reason)).length;
  const fallbackRate = totalSessions ? (totalFallbacks / totalSessions) * 100 : 0;
  const totalSeconds = shownStats.reduce((sum, provider) => sum + provider.seconds, 0);
  const activeProviders = shownStats.filter((provider) => provider.total > 0).length;
  const recentSessions = counted.slice(0, 50);

  return {
    loading, period, setPeriod, includeSandbox, setIncludeSandbox, serviceId, setServiceId, setPlans, plans, loadData, loadPlanUsage,
    shownStats, stoppedStats, totalSessions, totalFallbacks, fallbackRate, totalSeconds, activeProviders, recentSessions,
    reading, minimum: isMinimum(reading, periodStart),
  };
}

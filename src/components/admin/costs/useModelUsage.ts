import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { isCut, isMinimum, NOTHING_READ, rangeStart, type UsageReading } from "@/components/admin/costs/usageFigures";
import type { PlanUsageBatch } from "@/components/admin/costs/useServicePlans";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { retryCostForRow } from "@/services/llmUsageTracker";

export interface UsageRow {
  id: string;
  created_at: string;
  session_id: string | null;
  feature_key: string;
  request_type: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  generation_id: string | null;
  cost_usd: number;
  status: string;
  metadata_json: Json | null;
  error_message: string | null;
}

export interface CostErrorRow {
  id: string;
  occurred_at: string;
  session_id: string | null;
  generation_id: string | null;
  error_type: string;
  status_code: number | null;
  error_message: string | null;
  source: string;
  metadata_json: Json | null;
}

const ROWS_READ = 1000;
const ERRORS_READ = 500;
const SESSIONS_READ = 5000;

const costOf = (row: UsageRow) => Number(row.cost_usd) || 0;
const sumCost = (rows: UsageRow[]) => rows.reduce((s, r) => s + costOf(r), 0);

/** OpenRouter spending since `fromIso`, sandboxes always included: the balance is the one of the account. */
async function loadPlanUsage(fromIso: string): Promise<PlanUsageBatch> {
  const { data, error } = await supabase
    .from("llm_usage")
    .select("created_at, cost_usd")
    .gte("created_at", fromIso)
    .limit(5000);
  if (error) throw new Error(error.message);
  const list = data ?? [];
  return {
    capped: list.length >= 5000,
    read: list.length,
    events: list.map((row) => ({ serviceId: "openrouter", at: row.created_at, amount: Number(row.cost_usd) || 0 })),
  };
}

/** Consumption of the models, shared by the two admins. `confirm`: asked before the costs are fetched again. */
export function useModelUsage({ confirm }: { confirm?: Confirm } = {}) {
  const [rows, setRows] = useState<UsageRow[]>([]);
  /** The periods count back from the last reading: a page left open overnight starts a new day when refreshed. */
  const [readAt, setReadAt] = useState(() => new Date());
  const [costErrors, setCostErrors] = useState<CostErrorRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterModel, setFilterModel] = useState("all");
  const [filterFeature, setFilterFeature] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPeriod, setFilterPeriod] = useState("30d");
  const [includeSandbox, setIncludeSandbox] = useState(true);
  const [serviceId, setServiceId] = useState("all");
  const [reading, setReading] = useState<UsageReading>(NOTHING_READ);
  const [journal, setJournal] = useState<UsageReading>(NOTHING_READ);
  /** Without this list, the sandboxes stay in the figures; when it is cut, real calls are missing from them. */
  const [sessionList, setSessionList] = useState<{ error: string | null; cut: boolean }>({ error: null, cut: false });
  const turn = useRef(0);

  const loadData = useCallback(async () => {
    const mine = ++turn.current;
    setLoading(true);
    const [{ data, error }, { data: errorData, error: costErrorLoadError }, sessionResult] = await Promise.all([
      supabase
        .from("llm_usage")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(ROWS_READ),
      supabase
        .from("openrouter_cost_error_logs")
        .select("*")
        .order("occurred_at", { ascending: false })
        .limit(ERRORS_READ),
      includeSandbox
        ? Promise.resolve({ data: null, error: null })
        : supabase.from("sessions").select("id").neq("context_type", "sandbox").limit(SESSIONS_READ),
    ]);
    // The sandbox choice changed meanwhile: another reading is on its way.
    if (mine !== turn.current) return;
    const allowedSessionIds = sessionResult.data
      ? new Set(sessionResult.data.map((session) => session.id))
      : null;
    const allowed = (row: { session_id: string | null }) => !allowedSessionIds || !row.session_id || allowedSessionIds.has(row.session_id);
    setSessionList({ error: sessionResult.error?.message ?? null, cut: isCut(sessionResult.data?.length ?? 0, SESSIONS_READ) });
    if (error) {
      toast.error("Erreur chargement consommation: " + error.message);
      setReading((before) => ({ ...before, error: error.message }));
    } else {
      const list = (data as UsageRow[]) || [];
      setRows(list.filter(allowed));
      setReadAt(new Date());
      setReading({ sandboxes: includeSandbox, error: null, cutAt: isCut(list.length, ROWS_READ) ? list[list.length - 1].created_at : null });
    }
    if (costErrorLoadError) {
      toast.error("Erreur chargement journal coûts: " + costErrorLoadError.message);
      setJournal((before) => ({ ...before, error: costErrorLoadError.message }));
    } else {
      const list = (errorData as CostErrorRow[]) || [];
      setCostErrors(list.filter(allowed));
      setJournal({ sandboxes: includeSandbox, error: null, cutAt: isCut(list.length, ERRORS_READ) ? list[list.length - 1].occurred_at : null });
    }
    setLoading(false);
  }, [includeSandbox]);

  useEffect(() => { void loadData(); }, [loadData]);

  const failedCosts = rows.filter((r) => r.status === "cost_fetch_failed" && r.generation_id);

  async function retryAllFailedCosts() {
    const failed = failedCosts;
    if (failed.length === 0) { toast.info("Aucune entrée à recalculer"); return; }
    if (confirm && !(await confirm({
      title: failed.length > 1 ? `Redemander ${failed.length} coûts à OpenRouter ?` : "Redemander 1 coût à OpenRouter ?",
      text: "Toutes les dates lues par cette page, quels que soient les filtres. Les montants retrouvés sont enregistrés à la place des coûts manquants.",
      action: "Redemander",
    }))) return;
    setLoading(true);
    let ok = 0;
    for (const r of failed) {
      const success = await retryCostForRow({
        status: r.status,
        id: r.id,
        session_id: r.session_id,
        generation_id: r.generation_id,
        prompt_tokens: r.prompt_tokens,
        completion_tokens: r.completion_tokens,
        total_tokens: r.total_tokens,
      });
      if (success) ok++;
    }
    toast.success(`${ok}/${failed.length} coûts récupérés`);
    await loadData();
    setLoading(false);
  }

  const periodStart = useMemo(() => rangeStart(filterPeriod, readAt), [filterPeriod, readAt]);

  const filtered = useMemo(() => {
    return rows.filter(r => {
      if (new Date(r.created_at) < periodStart) return false;
      if (filterModel !== "all" && r.model !== filterModel) return false;
      if (filterFeature !== "all" && r.feature_key !== filterFeature) return false;
      if (filterStatus !== "all" && r.status !== filterStatus) return false;
      return true;
    });
  }, [rows, periodStart, filterModel, filterFeature, filterStatus]);

  const uniqueModels = [...new Set(rows.map(r => r.model))];
  const uniqueFeatures = [...new Set(rows.map(r => r.feature_key))];
  const uniqueStatuses = [...new Set(rows.map(r => r.status))];
  const todayStart = useMemo(() => {
    const start = new Date(readAt);
    start.setHours(0, 0, 0, 0);
    return start;
  }, [readAt]);
  const errorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    costErrors.forEach((row) => {
      counts[row.error_type] = (counts[row.error_type] || 0) + 1;
    });
    return counts;
  }, [costErrors]);
  const errorsToday = useMemo(
    () => costErrors.filter((row) => new Date(row.occurred_at) >= todayStart).length,
    [costErrors, todayStart],
  );
  const uniqueErrorTypes = Object.entries(errorCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => ({ type, count }));

  const monthStart = rangeStart("30d");
  const totalCost = sumCost(filtered);
  const costToday = sumCost(rows.filter(r => new Date(r.created_at) >= todayStart));
  const cost30d = sumCost(rows.filter(r => new Date(r.created_at) >= monthStart));
  const totalRequests = filtered.length;
  const totalTokensSum = filtered.reduce((s, r) => s + (r.total_tokens || 0), 0);

  const costPerDay = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach(r => {
      const day = r.created_at.slice(0, 10);
      map[day] = (map[day] || 0) + costOf(r);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b)).map(([day, cost]) => ({ day, cost }));
  }, [filtered]);

  const costPerModel = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach(r => {
      const shortModel = r.model.split("/").pop() || r.model;
      map[shortModel] = (map[shortModel] || 0) + costOf(r);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const costPerFeature = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach(r => {
      map[r.feature_key] = (map[r.feature_key] || 0) + costOf(r);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  return {
    loading, filterModel, setFilterModel, filterFeature, setFilterFeature, filterStatus, setFilterStatus, filterPeriod, setFilterPeriod,
    includeSandbox, setIncludeSandbox, serviceId, setServiceId, loadData, loadPlanUsage, retryAllFailedCosts, failedCosts,
    filtered, costErrors, uniqueModels, uniqueFeatures, uniqueStatuses, errorCounts, errorsToday, uniqueErrorTypes,
    totalCost, costToday, cost30d, totalRequests, totalTokensSum, costPerDay, costPerModel, costPerFeature,
    reading, journal, sessionList,
    /** Which figures may miss rows, the list being cut. */
    minimum: { period: isMinimum(reading, periodStart), today: isMinimum(reading, todayStart), month: isMinimum(reading, monthStart), errorsToday: isMinimum(journal, todayStart) },
  };
}

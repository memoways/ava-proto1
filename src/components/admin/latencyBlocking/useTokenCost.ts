import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface UsageRow {
  session_id: string | null;
  feature_key: string;
  request_type: string;
  model: string;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_tokens: number | null;
  cost_usd: number | null;
  status: string;
}

export interface TokenGroup {
  key: string;
  feature: string;
  model: string;
  calls: number;
  prompt: number;
  completion: number;
  total: number;
  cost: number;
}

export function fmtInt(value: number): string {
  return value.toLocaleString("fr-CH");
}

export function fmtUsd(value: number): string {
  if (!value) return "—";
  return `$${value < 0.01 ? value.toFixed(5) : value.toFixed(4)}`;
}

/** Tokens and cost of some sessions, grouped by function and model, for the current admin and the new one, which also asks how many rows exist. */
export function useTokenCost(sessionIds: string[], { counted = false }: { counted?: boolean } = {}) {
  const [rows, setRows] = useState<UsageRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Sessions the rows belong to, and rows the server did not send. */
  const [answer, setAnswer] = useState<{ idsKey: string; missing: number } | null>(null);
  const lastRead = useRef(0);
  const idsKey = sessionIds.join(",");

  const load = useCallback(async () => {
    const read = ++lastRead.current;
    if (!sessionIds.length) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: loadError, count } = await supabase
      .from("llm_usage")
      .select("session_id, feature_key, request_type, model, prompt_tokens, completion_tokens, total_tokens, cost_usd, status", counted ? { count: "exact" } : undefined)
      .in("session_id", sessionIds)
      .limit(5000);
    if (read !== lastRead.current) return;
    if (loadError) setError(loadError.message);
    const received = ((data as unknown) as UsageRow[]) || [];
    setRows(received);
    setAnswer({ idsKey, missing: Math.max(0, (count ?? received.length) - received.length) });
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, counted]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo<TokenGroup[]>(() => {
    const map = new Map<string, TokenGroup>();
    for (const row of rows) {
      const feature = row.feature_key || row.request_type || "inconnu";
      const key = `${feature}::${row.model}`;
      const current = map.get(key) || {
        key,
        feature,
        model: row.model,
        calls: 0,
        prompt: 0,
        completion: 0,
        total: 0,
        cost: 0,
      };
      current.calls += 1;
      current.prompt += row.prompt_tokens || 0;
      current.completion += row.completion_tokens || 0;
      current.total += row.total_tokens || (row.prompt_tokens || 0) + (row.completion_tokens || 0);
      current.cost += row.cost_usd || 0;
      map.set(key, current);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [rows]);

  const totals = useMemo(
    () =>
      groups.reduce(
        (acc, g) => ({
          calls: acc.calls + g.calls,
          prompt: acc.prompt + g.prompt,
          completion: acc.completion + g.completion,
          total: acc.total + g.total,
          cost: acc.cost + g.cost,
        }),
        { calls: 0, prompt: 0, completion: 0, total: 0, cost: 0 },
      ),
    [groups],
  );

  const answered = answer?.idsKey === idsKey ? answer : null;
  /** Calls recorded without a price: the cost does not contain them. */
  const unpriced = useMemo(() => rows.filter((row) => row.cost_usd == null).length, [rows]);
  return { groups, totals, loading, error, load, answered: answered !== null, missing: answered?.missing ?? 0, unpriced };
}

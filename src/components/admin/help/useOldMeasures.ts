import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { ConversationValidationTrace } from "@/types";

interface SessionRow {
  id: string;
  started_at: string | null;
  conversation_log: Json | null;
}

export interface SessionMetric {
  sessionId: string;
  startedAt: string | null;
  totalTurns: number;
  withTrace: number;
  regenerated: number;
  fallbacks: number;
  avgAttempts: number;
}

const LOCAL_TRACE_KEY = "ava_pipeline_last_trace";

function extractTraces(log: Json | null): ConversationValidationTrace[] {
  if (!Array.isArray(log)) return [];
  const traces: ConversationValidationTrace[] = [];
  for (const rawEntry of log) {
    if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) continue;
    const entry = rawEntry as Record<string, Json>;
    if (entry.role && entry.role !== "max") continue;
    if (entry.validation && typeof entry.validation === "object") {
      traces.push(entry.validation as unknown as ConversationValidationTrace);
    }
  }
  return traces;
}

function buildMetric(row: SessionRow): SessionMetric {
  const traces = extractTraces(row.conversation_log);
  const regenerated = traces.filter((t) => t.regenerated).length;
  const fallbacks = traces.filter((t) => t.finalStatus === "fallback").length;
  const totalAttempts = traces.reduce((sum, t) => sum + (t.attempts || 0), 0);
  return {
    sessionId: row.id,
    startedAt: row.started_at,
    totalTurns: Array.isArray(row.conversation_log) ? row.conversation_log.length : 0,
    withTrace: traces.length,
    regenerated,
    fallbacks,
    avgAttempts: traces.length ? Number((totalAttempts / traces.length).toFixed(2)) : 0,
  };
}

/** What the old validator did in the last 50 sessions, shared by the two admins. */
export function useOldMeasures() {
  const [metrics, setMetrics] = useState<SessionMetric[]>([]);
  const [lastTrace, setLastTrace] = useState<ConversationValidationTrace | null>(null);
  const [loading, setLoading] = useState(false);
  /** Reason of a failed read; the current screen does not show it. */
  const [error, setError] = useState<string | null>(null);
  const [includeSandbox, setIncludeSandbox] = useState(false);
  /** Filter of the figures held here: null before the first answer. */
  const [measured, setMeasured] = useState<boolean | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    let query = supabase
      .from("sessions")
      .select("id, started_at, conversation_log")
      .order("started_at", { ascending: false })
      .limit(50);
    if (!includeSandbox) query = query.neq("context_type", "sandbox");
    const { data, error: failure } = await query;
    // The answer of a former filter must not replace the current one.
    if (id !== request.current) return;
    setMeasured(includeSandbox);
    setError(failure ? failure.message : null);
    setMetrics((data || []).map((row) => buildMetric(row as SessionRow)));
    try {
      const raw = localStorage.getItem(LOCAL_TRACE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setLastTrace(parsed?.validation || null);
      }
    } catch {
      setLastTrace(null);
    }
    setLoading(false);
  }, [includeSandbox]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = metrics.reduce(
    (acc, m) => ({
      turns: acc.turns + m.totalTurns,
      withTrace: acc.withTrace + m.withTrace,
      regen: acc.regen + m.regenerated,
      fallback: acc.fallback + m.fallbacks,
    }),
    { turns: 0, withTrace: 0, regen: 0, fallback: 0 }
  );
  const regenRate = totals.withTrace ? Math.round((totals.regen / totals.withTrace) * 100) : 0;
  const fallbackRate = totals.withTrace ? Math.round((totals.fallback / totals.withTrace) * 100) : 0;

  return { metrics, lastTrace, loading, error, current: measured === includeSandbox, includeSandbox, setIncludeSandbox, load, totals, regenRate, fallbackRate };
}

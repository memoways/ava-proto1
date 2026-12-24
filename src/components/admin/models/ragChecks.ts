import { supabase } from "@/integrations/supabase/client";
import { getRagMetricsPeriodStart, type RagMetricsPeriod } from "@/services/ragIndexService";

/**
 * `loadRagIndexDashboardData` turns a refused reading into « no measure » or « not installed ». These two readings
 * say which one it is, and how many turns there really are: the measures are made on the last ones only.
 */
export async function countMeasuredTurns(period: RagMetricsPeriod): Promise<{ period: RagMetricsPeriod; count: number }> {
  const start = getRagMetricsPeriodStart(period);
  let query = supabase.from("voice_turn_events" as never).select("id", { count: "exact", head: true }).not("t_rag_total_ms", "is", null);
  if (start) query = query.gte("created_at", start);
  const { count, error } = await query;
  if (error || count === null) throw new Error(error?.message ?? "lecture incomplète");
  return { period, count };
}

export async function checkIndexState(): Promise<{ declared: boolean }> {
  const { data, error } = await supabase.from("rag_index_state" as never).select("active_profile").eq("id", true).maybeSingle();
  if (error) throw new Error(error.message);
  return { declared: data !== null };
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { supabase } from "@/integrations/supabase/client";
import { ALL_ALERT_LOCALES, filterRowsByLocale, p95, sessionLocaleMap, summarizeAlertsByLocale, type AlertLocaleFilter } from "@/services/alertsByLocale";
import { QUESTIONNAIRE_SCORE_ERROR_PREFIX } from "@/services/conversationalScoreInferenceClient";
import { summarizeLlmFailures, type LlmFailureRow } from "@/services/llmFailureSummary";
import { LOCALE_ADMIN_NAMES, UNKNOWN_LOCALE, isLocale } from "@/services/locale/locales";
import { publicGateGaps, publicationGateReports, type PublicGateGap } from "@/services/locale/publicationGate";
import { loadLocaleSettingsFromDB } from "@/services/locale/settings";
import type { TranslatableLocale } from "@/services/locale/translations";
import { loadPublicationGateInputs } from "@/services/publicationGateSources";

interface VoiceErrorRow {
  id: string;
  created_at: string;
  component: string;
  error_type: string;
  provider: string | null;
  session_id: string | null;
  metadata_json: Record<string, unknown> | null;
}

interface TurnEventRow {
  severity: string | null;
  session_id: string | null;
  metadata_json: { had_fallback?: boolean; locale?: unknown } | null;
}

interface LatencyRow {
  t_turn_total_ms: number | null;
  session_id: string | null;
  metadata_json: Record<string, unknown> | null;
}

interface SessionRow {
  id: string;
  locale?: unknown;
}

type LocatedLlmFailureRow = LlmFailureRow & { session_id: string | null };

interface LlmUsageRow {
  total_tokens: number | null;
  model: string;
  session_id: string | null;
}

export type AlertSource = "sessions" | "errors" | "turns" | "latencies" | "usage" | "llmFailures";
/** Most rows read of each journal: as many rows read means there may be more. */
export const ALERT_LIMITS: Record<AlertSource, number> = { sessions: 1000, errors: 50, turns: 500, latencies: 500, usage: 500, llmFailures: 1000 };

export const P95_TARGET_MS = 2_000;
export const LLM_BUDGET_WARNING_TOKENS = 12_000;
export const FALLBACK_ALERT_COUNT = 3;

export function localeLabel(locale: string): string {
  if (locale === UNKNOWN_LOCALE) return "Inconnue";
  return isLocale(locale) ? LOCALE_ADMIN_NAMES[locale] : locale;
}

/** Signals of the last 24 hours in the active environment, shared by the two admins. */
export function useRecentAlerts() {
  const { environmentId } = useAdminEnvironment();
  const [errors, setErrors] = useState<VoiceErrorRow[]>([]);
  const [turns, setTurns] = useState<TurnEventRow[]>([]);
  const [latencies, setLatencies] = useState<LatencyRow[]>([]);
  const [usage, setUsage] = useState<LlmUsageRow[]>([]);
  const [llmFailures, setLlmFailures] = useState<LocatedLlmFailureRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [localeFilter, setLocaleFilter] = useState<AlertLocaleFilter>(ALL_ALERT_LOCALES);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  /** Journals that could not be read, with the reason: their figures are not zeros. */
  const [failed, setFailed] = useState<Partial<Record<AlertSource, string>>>({});
  // Lot M10b: a language « Publique » here whose publication gate would refuse it today.
  const [gateGaps, setGateGaps] = useState<PublicGateGap[] | null>(null);
  /** Public languages whose gate could not be computed; `gateError`: nothing could be. */
  const [gateUnknown, setGateUnknown] = useState<TranslatableLocale[]>([]);
  const [gateError, setGateError] = useState<string | null>(null);
  const turnRef = useRef(0);

  const loadGate = useCallback(async () => {
    try {
      const [settings, inputs] = await Promise.all([loadLocaleSettingsFromDB(), loadPublicationGateInputs()]);
      const reports = publicationGateReports(inputs);
      setGateGaps(publicGateGaps(settings, reports));
      setGateUnknown((Object.keys(reports) as TranslatableLocale[]).filter((locale) => settings[locale] === "public" && reports[locale].unknown));
      setGateError(null);
    } catch (error) {
      console.warn("[alertes] Porte de publication illisible", error);
      setGateGaps(null);
      setGateUnknown([]);
      setGateError(error instanceof Error ? error.message : String(error));
    }
  }, []);

  const load = useCallback(async () => {
    const turn = ++turnRef.current;
    setLoading(true);
    void loadGate();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1_000).toISOString();
    // Session language (lot M1); before its column is readable, sessions read « Inconnue ».
    const readSessions = (columns: string) => supabase
      .from("sessions")
      .select(columns)
      .eq("environment_id", environmentId)
      .gte("started_at", since);
    const withLocale = await readSessions("id,locale");
    const sessionResult = withLocale.error ? await readSessions("id") : withLocale;
    const sessionRows = sessionResult.data as unknown as SessionRow[] | null;
    const sessionIds = (sessionRows ?? []).map((row) => row.id);
    const [errorResult, turnResult, latencyResult, usageResult, failureResult] = await Promise.all([
      supabase.from("voice_error_events" as never)
        .select("id,created_at,component,error_type,provider,session_id,metadata_json")
        .eq("environment_id", environmentId).gte("created_at", since)
        .order("created_at", { ascending: false }).limit(ALERT_LIMITS.errors),
      supabase.from("voice_turn_events" as never)
        .select("severity,session_id,metadata_json")
        .eq("environment_id", environmentId).gte("created_at", since).limit(ALERT_LIMITS.turns),
      supabase.from("turn_latencies" as never)
        .select("t_turn_total_ms,session_id,metadata_json")
        .eq("environment_id", environmentId).gte("created_at", since).limit(ALERT_LIMITS.latencies),
      sessionIds.length > 0
        ? supabase.from("llm_usage").select("total_tokens,model,session_id").in("session_id", sessionIds).gte("created_at", since).limit(ALERT_LIMITS.usage)
        : Promise.resolve({ data: [] as LlmUsageRow[], error: null }),
      sessionIds.length > 0
        ? supabase.from("llm_usage").select("feature_key,model,error_message,session_id").eq("status", "error").in("session_id", sessionIds).gte("created_at", since).limit(ALERT_LIMITS.llmFailures)
        : Promise.resolve({ data: [] as LocatedLlmFailureRow[], error: null }),
    ]);
    if (turn !== turnRef.current) return;
    // The model journal is read by session: without the sessions, it is not read at all.
    const results: Array<[AlertSource, { message: string } | null]> = [
      ["sessions", sessionResult.error], ["errors", errorResult.error], ["turns", turnResult.error], ["latencies", latencyResult.error],
      ["usage", usageResult.error ?? sessionResult.error], ["llmFailures", failureResult.error ?? sessionResult.error],
    ];
    setFailed(Object.fromEntries(results.flatMap(([source, error]) => (error ? [[source, error.message]] : []))));
    setErrors((errorResult.data ?? []) as VoiceErrorRow[]);
    setTurns((turnResult.data ?? []) as TurnEventRow[]);
    setLatencies((latencyResult.data ?? []) as LatencyRow[]);
    setUsage((usageResult.data ?? []) as LlmUsageRow[]);
    setLlmFailures((failureResult.data ?? []) as LocatedLlmFailureRow[]);
    setSessions(sessionRows ?? []);
    setLoading(false);
    setLoaded(true);
  }, [environmentId, loadGate]);

  useEffect(() => { setLoaded(false); void load(); }, [load]);

  // Language of the session (lot M10): every card and list below reads the chosen language.
  const sessionLocales = useMemo(() => sessionLocaleMap(sessions), [sessions]);
  const byLocale = useMemo(() => summarizeAlertsByLocale(
    { sessions, voiceErrors: errors, turns, latencies, llmFailures },
    QUESTIONNAIRE_SCORE_ERROR_PREFIX,
  ), [errors, latencies, llmFailures, sessions, turns]);
  const shown = useMemo(() => ({
    errors: filterRowsByLocale(errors, localeFilter, sessionLocales),
    turns: filterRowsByLocale(turns, localeFilter, sessionLocales),
    latencies: filterRowsByLocale(latencies, localeFilter, sessionLocales),
    usage: filterRowsByLocale(usage, localeFilter, sessionLocales),
    llmFailures: filterRowsByLocale(llmFailures, localeFilter, sessionLocales),
  }), [errors, latencies, llmFailures, localeFilter, sessionLocales, turns, usage]);
  const failureSummary = useMemo(() => summarizeLlmFailures(shown.llmFailures), [shown.llmFailures]);
  const metrics = useMemo(() => ({
    p95: p95(shown.latencies.map((row) => row.t_turn_total_ms)),
    scoreFailures: shown.errors.filter((error) => error.error_type.startsWith(QUESTIONNAIRE_SCORE_ERROR_PREFIX)).length,
    fallbacks: shown.turns.filter((turn) => turn.metadata_json?.had_fallback === true).length,
    criticalTurns: shown.turns.filter((turn) => turn.severity === "critical" || turn.severity === "failed").length,
    budgetWarnings: shown.usage.filter((row) => (row.total_tokens ?? 0) >= LLM_BUDGET_WARNING_TOKENS).length,
  }), [shown]);
  const localeChoices = useMemo(() => byLocale.map((line) => line.locale), [byLocale]);
  const read: Record<AlertSource, number> = { sessions: sessions.length, errors: errors.length, turns: turns.length, latencies: latencies.length, usage: usage.length, llmFailures: llmFailures.length };
  const capped = (source: AlertSource) => read[source] >= ALERT_LIMITS[source];

  return {
    localeFilter, setLocaleFilter, localeChoices, loading, loaded, load, failed, capped,
    gateGaps, gateUnknown, gateError, byLocale, shown, failureSummary, metrics,
  };
}

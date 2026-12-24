import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { evaluateCanaryReadiness, INTERNAL_CANARY_THRESHOLDS } from "@/services/releaseReadiness";
import {
  loadInternalLatencyComparison,
  loadPosthogLatencyStats,
  type InternalLatencyComparison,
  type PosthogLatencyStats,
  type PosthogPeriod,
  type PosthogSlowTurn,
  type PosthogTimelinePoint,
} from "@/services/posthogLatencyStats";
import {
  DEFAULT_CHOICES, EMPTY_FILTER_OPTIONS, EMPTY_FILTERS, localPeriodRange, mergeFilterOptions, sharedTelemetry,
  type FilterOptions, type FilterState, type ProviderKey, type TelemetryChoices,
} from "./telemetryChoices";
import { fmtMs, fmtRate } from "./telemetryText";

export type TimelineMetric = "responseReady" | "firstSound" | "endToEnd";

export const LATENCY_STAGES = [
  { key: "responseReady", label: "Texte prêt" },
  { key: "firstSound", label: "Premier son" },
  { key: "endToEnd", label: "End-to-end" },
  { key: "stt", label: "STT" },
  { key: "rag", label: "RAG" },
  { key: "max", label: "Personnage LLM" },
  { key: "tts", label: "TTS fournisseur" },
  { key: "video", label: "Vidéo (voix intégrée)" },
  { key: "gmPost", label: "GM post-tour (hors attente)" },
] as const;

function timelineValue(point: PosthogTimelinePoint, metric: TimelineMetric, percentile: "P50" | "P95") {
  if (metric === "responseReady") return percentile === "P50" ? point.responseReadyP50 : point.responseReadyP95;
  if (metric === "firstSound") return percentile === "P50" ? point.firstSoundP50 : point.firstSoundP95;
  return percentile === "P50" ? point.endToEndP50 : point.endToEndP95;
}

interface Options {
  initialStats?: PosthogLatencyStats;
  initialInternal?: InternalLatencyComparison;
  /** Start from the choices last applied in this tab, and keep them for the other latency page. */
  sharedChoices?: boolean;
}

/** PostHog and internal latency measures of one period, shared by the two admins. */
export function useLatencyTelemetry({ initialStats, initialInternal, sharedChoices = false }: Options = {}) {
  const [start] = useState(() => (sharedChoices ? sharedTelemetry.get() : { choices: DEFAULT_CHOICES, options: EMPTY_FILTER_OPTIONS }));
  const [period, setPeriod] = useState<PosthogPeriod>(start.choices.period);
  const [from, setFrom] = useState(start.choices.from);
  const [to, setTo] = useState(start.choices.to);
  const [filters, setFilters] = useState<FilterState>(start.choices.filters);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>(start.options);
  const [stats, setStats] = useState<PosthogLatencyStats | null>(() => initialStats ?? null);
  const [internal, setInternal] = useState<InternalLatencyComparison | null>(() => initialInternal ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [internalError, setInternalError] = useState<string | null>(null);
  const [costBudget, setCostBudget] = useState("");
  const [timelineMetric, setTimelineMetric] = useState<TimelineMetric>("endToEnd");
  const [providerDimension, setProviderDimension] = useState<ProviderKey>("models");
  const [selectedSlowTurn, setSelectedSlowTurn] = useState<PosthogSlowTurn | null>(null);
  const [includeSandbox, setIncludeSandbox] = useState(start.choices.includeSandbox);
  /** Choices of the last reading asked, and exact period of the internal figures shown. */
  const [asked, setAsked] = useState<TelemetryChoices | null>(null);
  const [internalPeriod, setInternalPeriod] = useState<{ from: string; to: string } | null>(null);
  const turnRef = useRef(0);

  const load = useCallback(async (requestedFilters: FilterState = filters) => {
    const turn = ++turnRef.current;
    const late = () => turn !== turnRef.current;
    const choices: TelemetryChoices = { period, from, to, filters: requestedFilters, includeSandbox };
    setAsked(choices);
    if (sharedChoices) sharedTelemetry.keepChoices(choices);
    setLoading(true);
    setError(null);
    const requestedDimensions = Object.fromEntries(Object.entries(requestedFilters).filter(([, value]) => value.trim()));
    let posthog: PosthogLatencyStats | null = initialStats ?? null;
    if (!posthog) {
      try {
        posthog = await loadPosthogLatencyStats({
          period,
          ...(period === "custom" ? { from: from ? new Date(from).toISOString() : undefined, to: to ? new Date(to).toISOString() : undefined } : {}),
          filters: requestedDimensions,
          include_sandbox: includeSandbox,
        });
      } catch (loadError) {
        if (late()) return;
        setError(loadError instanceof Error ? loadError.message : String(loadError));
      }
    }
    if (late()) return;
    if (posthog) {
      setStats(posthog);
      setFilterOptions((current) => mergeFilterOptions(current, posthog.providers));
      setSelectedSlowTurn(null);
    } else {
      setStats(null);
    }
    const fallbackPeriod = localPeriodRange(period, from, to);
    const internalScope = posthog
      ? { period: posthog.period, turnIds: posthog.turnIds }
      : fallbackPeriod
        ? { period: fallbackPeriod, turnIds: [] }
        : null;
    if (initialInternal) {
      setFilterOptions((current) => mergeFilterOptions(current, initialInternal.providers));
    } else if (internalScope) {
      try {
        const internalResult = await loadInternalLatencyComparison(internalScope, {
          filters: requestedDimensions,
          includeSandbox,
        });
        if (late()) return;
        setInternal(internalResult);
        setInternalError(null);
        setFilterOptions((current) => mergeFilterOptions(current, internalResult.providers));
      } catch (comparisonError) {
        if (late()) return;
        console.warn("[Latency AVA] internal measurements unavailable", comparisonError);
        setInternal(null);
        setInternalError((comparisonError as { message?: string } | null)?.message ?? String(comparisonError));
      }
    } else {
      setInternal(null);
      setInternalError(null);
    }
    setInternalPeriod(internalScope?.period ?? null);
    setLoading(false);
  }, [filters, from, includeSandbox, initialInternal, initialStats, period, sharedChoices, to]);

  const openedRef = useRef(false);
  useEffect(() => {
    if (initialStats) setFilterOptions((current) => mergeFilterOptions(current, initialStats.providers));
    // A preset period reloads at once; a custom range waits for "Appliquer".
    const resumed = sharedChoices && !openedRef.current;
    openedRef.current = true;
    if (period === "custom" && !resumed) return;
    void load();
  }, [includeSandbox, period]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (sharedChoices) sharedTelemetry.keepOptions(filterOptions); }, [filterOptions, sharedChoices]);

  const canary = useMemo(() => (stats || internal) ? evaluateCanaryReadiness({
    sessionCount: internal ? internal.sessionCount : stats?.totals.sessions ?? 0,
    turnCount: internal ? internal.turnCount : stats?.totals.turns ?? 0,
    p95FirstSoundMs: internal ? internal.p95FirstSoundMs : stats?.latency.firstSound.p95 ?? null,
    turnErrorRate: internal ? internal.errorRate : stats?.totals.errorRate ?? null,
    persistenceRate: internal?.persistenceRate ?? null,
    costPerSessionUsd: internal?.costPerSessionUsd ?? null,
  }, {
    ...INTERNAL_CANARY_THRESHOLDS,
    maximumCostPerSessionUsd: costBudget ? Number(costBudget) : null,
  }) : null, [costBudget, internal, stats]);

  const comparison = stats && internal ? [
    { label: "Tours", posthog: String(stats.totals.turns), internal: String(internal.turnCount) },
    { label: "Taux d’erreur", posthog: fmtRate(stats.totals.errorRate), internal: fmtRate(internal.errorRate) },
    { label: "p50 texte prêt", posthog: fmtMs(stats.latency.responseReady.p50), internal: fmtMs(internal.p50ResponseReadyMs) },
    { label: "p95 texte prêt", posthog: fmtMs(stats.latency.responseReady.p95), internal: fmtMs(internal.p95ResponseReadyMs) },
    { label: "p50 premier son", posthog: fmtMs(stats.latency.firstSound.p50), internal: fmtMs(internal.p50FirstSoundMs) },
    { label: "p95 premier son", posthog: fmtMs(stats.latency.firstSound.p95), internal: fmtMs(internal.p95FirstSoundMs) },
  ] : [];

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const latencyChartData = useMemo(() => stats ? LATENCY_STAGES.map((stage) => ({
    label: stage.label,
    p50: stats.latency[stage.key]?.p50 ?? null,
    p95: stats.latency[stage.key]?.p95 ?? null,
    measured: stats.latency[stage.key]?.measured ?? 0,
  })) : [], [stats]);
  const timelineChartData = useMemo(() => (stats?.timeline ?? []).map((point) => ({
    timestamp: new Date(point.timestamp).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }),
    p50: timelineValue(point, timelineMetric, "P50"),
    p95: timelineValue(point, timelineMetric, "P95"),
    turns: point.turns,
  })), [stats, timelineMetric]);
  const providerChartData = stats?.providers[providerDimension] ?? [];
  const blockerChartData = (stats?.blockers ?? []).slice(0, 8);
  const actionChartData = stats ? [
    { label: "Vidéos recommandées", count: stats.actions.cinematics.recommended },
    { label: "Vidéos jouées", count: stats.actions.cinematics.played },
    { label: "Vidéos passées", count: stats.actions.cinematics.skipped },
    { label: "Handoffs proposés", count: stats.actions.handoffs.proposed },
    { label: "Handoffs acceptés", count: stats.actions.handoffs.accepted },
    { label: "Handoffs refusés", count: stats.actions.handoffs.refused },
    { label: "Handoffs exécutés", count: stats.actions.handoffs.executed },
    { label: "Handoffs bloqués", count: stats.actions.handoffs.blocked },
  ] : [];

  const resetFilters = () => {
    const empty = { ...EMPTY_FILTERS };
    setFilters(empty);
    void load(empty);
  };

  const v2Period = useMemo(() => stats?.period ?? localPeriodRange(period, from, to)
    ?? { from: new Date(Date.now() - 86400000).toISOString(), to: new Date().toISOString() }, [stats?.period, period, from, to]);

  /** Chosen here and not read yet. */
  const waiting = asked !== null && (period !== asked.period || includeSandbox !== asked.includeSandbox
    || (period === "custom" && (from !== asked.from || to !== asked.to))
    || (Object.keys(filters) as Array<keyof FilterState>).some((key) => filters[key] !== asked.filters[key]));

  return {
    period, setPeriod, from, setFrom, to, setTo, filters, setFilters, filterOptions, includeSandbox, setIncludeSandbox,
    stats, internal, loading, error, internalError, internalPeriod, asked, waiting, load, resetFilters, activeFilterCount,
    costBudget, setCostBudget, timelineMetric, setTimelineMetric, providerDimension, setProviderDimension,
    selectedSlowTurn, setSelectedSlowTurn, canary, comparison,
    latencyChartData, timelineChartData, providerChartData, blockerChartData, actionChartData, v2Period,
  };
}

export type LatencyTelemetry = ReturnType<typeof useLatencyTelemetry>;

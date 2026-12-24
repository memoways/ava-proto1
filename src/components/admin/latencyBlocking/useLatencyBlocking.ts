import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  buildLatencySegmentsFromPipeline,
  computeSegmentServiceEvolution,
  computeSegmentServiceStats,
  type LatencySegmentKey,
  type LatencyServiceInfo,
} from "@/services/latencySegments";
import { fetchAdminSessionHistory } from "@/services/adminSessionHistory";
import { sessionCharacterOptions } from "@/services/sessionCharacters";
import { aggregateLatencySession, aggregateLatencySessions, type SessionRow } from "@/services/latencyBlockingAnalysis";
import {
  DEFAULT_SELECTED_SESSION_COUNT, sessionLabel,
  type BlockerFilter, type CharacterFilter, type MetricMode, type PeriodPreset, type SegmentEvolutionKey, type SeverityFilter,
} from "./latencyMath";

/** Sessions, filters and choices of « Latence & blocage », for the current admin and the new one. */
export function useLatencyBlocking() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** Scope of the last complete reading: before it, an empty list says nothing. */
  const [readScope, setReadScope] = useState<boolean | null>(null);
  const loadController = useRef<AbortController | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [focusId, setFocusId] = useState<string | null>(null);
  const [showRelative, setShowRelative] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [minSeverity, setMinSeverity] = useState<SeverityFilter>("all");
  const [serviceMetric, setServiceMetric] = useState<MetricMode>("p50");
  const [evolutionServiceFilters, setEvolutionServiceFilters] = useState<Record<SegmentEvolutionKey, string>>({
    stt_ms: "all",
    max_ms: "all",
    tts_ms: "all",
    video_ms: "all",
  });
  const [highlightedEvolutionSessionId, setHighlightedEvolutionSessionId] = useState<string | null>(null);
  // Recent internal conversations are sandbox sessions and carry real measurements.
  const [includeSandbox, setIncludeSandbox] = useState(true);

  function changeSandboxScope(include: boolean) {
    setSessions([]);
    setSelectedIds(new Set());
    setExpandedIds(new Set());
    setFocusId(null);
    setHasInitialized(false);
    setIncludeSandbox(include);
  }

  function handleFocus(id: string) {
    setFocusId(id);
    // Coche la session si pas encore sélectionnée et déplie ses tours dans la comparaison
    setSelectedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setExpandedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Filters
  const [period, setPeriod] = useState<PeriodPreset>("all");
  const [customFrom, setCustomFrom] = useState<string>(""); // yyyy-mm-dd
  const [customTo, setCustomTo] = useState<string>("");
  const [minTurns, setMinTurns] = useState<number>(0);
  const [blockerFilter, setBlockerFilter] = useState<BlockerFilter>("all");
  const [characterFilter, setCharacterFilter] = useState<CharacterFilter>("all");
  const [hasInitialized, setHasInitialized] = useState(false);

  useEffect(() => {
    setHasInitialized(false);
  }, [period, customFrom, customTo, minTurns, blockerFilter, characterFilter]);

  const load = useCallback(async () => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchAdminSessionHistory<SessionRow>({
        columns: "id, name, started_at, ended_at, conversation_log, game_over_reason, context_type, environment_id, duration_seconds, tester_label, test_invitation_id, personnage_appele, active_character, gm_post_turn_log",
        includeSandbox, signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setSessions(data);
        setReadScope(includeSandbox);
      }
    } catch (error) {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Historique indisponible");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [includeSandbox]);

  useEffect(() => {
    void load();
    return () => loadController.current?.abort();
  }, [load]);

  // Sync focus from URL ?session=<id> (deep link from Sessions tab)
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const sid = searchParams.get("session");
    if (!sid) return;
    if (!sessions.some((s) => s.id === sid)) return;
    setFocusId(sid);
    setSelectedIds((prev) => {
      if (prev.has(sid)) return prev;
      const next = new Set(prev);
      next.add(sid);
      return next;
    });
    setExpandedIds((prev) => {
      if (prev.has(sid)) return prev;
      const next = new Set(prev);
      next.add(sid);
      return next;
    });
  }, [searchParams, sessions]);

  const [conversationOpen, setConversationOpen] = useState(false);

  const characterOptions = useMemo(() => sessionCharacterOptions(sessions), [sessions]);

  const aggregates = useMemo(
    () => sessions.map((session) => aggregateLatencySession(session, characterFilter)).filter((a) => a.turnCount > 0),
    [characterFilter, sessions],
  );

  // Apply filters
  const filteredAggregates = useMemo(() => {
    const now = Date.now();
    let fromTs: number | null = null;
    let toTs: number | null = null;
    if (period === "24h") fromTs = now - 24 * 3600 * 1000;
    else if (period === "7d") fromTs = now - 7 * 24 * 3600 * 1000;
    else if (period === "30d") fromTs = now - 30 * 24 * 3600 * 1000;
    else if (period === "custom") {
      if (customFrom) fromTs = new Date(customFrom + "T00:00:00").getTime();
      if (customTo) toTs = new Date(customTo + "T23:59:59").getTime();
    }
    return aggregates.filter((a) => {
      if (a.turnCount < minTurns) return false;
      if (blockerFilter === "with" && a.blockerCount === 0) return false;
      if (blockerFilter === "without" && a.blockerCount > 0) return false;
      const ts = a.session.started_at ? new Date(a.session.started_at).getTime() : null;
      if (fromTs !== null && (ts === null || ts < fromTs)) return false;
      if (toTs !== null && (ts === null || ts > toTs)) return false;
      return true;
    });
  }, [aggregates, period, customFrom, customTo, minTurns, blockerFilter]);

  // Initialize selection: keep charts readable by selecting only the latest sessions.
  useEffect(() => {
    if (!hasInitialized && filteredAggregates.length > 0) {
      const defaultIds = filteredAggregates.slice(0, DEFAULT_SELECTED_SESSION_COUNT).map((a) => a.session.id);
      const requestedSession = searchParams.get("session");
      if (requestedSession && filteredAggregates.some(a => a.session.id === requestedSession) && !defaultIds.includes(requestedSession)) defaultIds.push(requestedSession);
      setSelectedIds(new Set(defaultIds));
      setHighlightedEvolutionSessionId(defaultIds[0] ?? null);
      setHasInitialized(true);
    }
  }, [filteredAggregates, hasInitialized, searchParams]);

  // Drop selected ids that no longer pass the filter so the comparison matches what's visible
  useEffect(() => {
    if (!hasInitialized) return;
    const visibleIds = new Set(filteredAggregates.map((a) => a.session.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (visibleIds.has(id)) next.add(id);
        else changed = true;
      }
      if (changed && highlightedEvolutionSessionId && !visibleIds.has(highlightedEvolutionSessionId)) {
        setHighlightedEvolutionSessionId(next.values().next().value ?? null);
      }
      return changed ? next : prev;
    });
  }, [filteredAggregates, hasInitialized, highlightedEvolutionSessionId]);

  const selectedAggregates = useMemo(
    () => filteredAggregates.filter((a) => selectedIds.has(a.session.id)),
    [filteredAggregates, selectedIds],
  );

  const comparison = useMemo(() => aggregateLatencySessions(selectedAggregates), [selectedAggregates]);
  const selectedLatencySegments = useMemo(() => {
    return selectedAggregates.flatMap((a) =>
      a.turns.flatMap((turn) =>
        buildLatencySegmentsFromPipeline({
          sessionId: turn.sessionId,
          sessionLabel: sessionLabel(a.session),
          sessionStartedAt: a.session.started_at,
          turnIndex: turn.index,
          pipeline: turn,
          services: turn.segmentServices as Partial<Record<LatencySegmentKey, LatencyServiceInfo>> | undefined,

        }),
      ),
    );
  }, [selectedAggregates]);
  const serviceStats = useMemo(() => {
    const segments = selectedLatencySegments;
    return computeSegmentServiceStats(segments).filter((s) =>
      s.segmentKey === "stt_ms" || s.segmentKey === "max_ms" || s.segmentKey === "tts_ms" || s.segmentKey === "video_ms" || s.segmentKey === "rag_ms",
    );
  }, [selectedLatencySegments]);
  const evolutionPoints = useMemo(
    () => computeSegmentServiceEvolution(selectedLatencySegments).filter((p) =>
      p.segmentKey === "stt_ms" || p.segmentKey === "max_ms" || p.segmentKey === "tts_ms" || p.segmentKey === "video_ms",
    ),
    [selectedLatencySegments],
  );
  const focused = aggregates.find((a) => a.session.id === focusId) ?? null;

  function setEvolutionFilter(segment: SegmentEvolutionKey, value: string) {
    setEvolutionServiceFilters((prev) => ({ ...prev, [segment]: value }));
  }

  function toggleId(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (next.has(id)) setHighlightedEvolutionSessionId(id);
      else if (highlightedEvolutionSessionId === id) setHighlightedEvolutionSessionId(next.values().next().value ?? null);
      return next;
    });
  }
  function selectAll() {
    const ids = filteredAggregates.map((a) => a.session.id);
    setSelectedIds(new Set(ids));
    setHighlightedEvolutionSessionId(ids[0] ?? null);
  }
  function selectNone() {
    setSelectedIds(new Set());
    setHighlightedEvolutionSessionId(null);
  }
  function resetFilters() {
    setPeriod("all");
    setCustomFrom("");
    setCustomTo("");
    setMinTurns(0);
    setBlockerFilter("all");
    setCharacterFilter("all");
  }
  const allSelected =
    filteredAggregates.length > 0 && selectedIds.size === filteredAggregates.length;
  const filtersActive =
    period !== "all" || minTurns > 0 || blockerFilter !== "all" || characterFilter !== "all" || !!customFrom || !!customTo;
  const hiddenCount = aggregates.length - filteredAggregates.length;

  return {
    sessions, loading, loadError, loaded: readScope === includeSandbox, hasInitialized, load, selectedIds, focusId, setFocusId, handleFocus, showRelative, setShowRelative, expandedIds, toggleExpanded,
    minSeverity, setMinSeverity, serviceMetric, setServiceMetric, evolutionServiceFilters, setEvolutionFilter, highlightedEvolutionSessionId,
    setHighlightedEvolutionSessionId, includeSandbox, changeSandboxScope, period, setPeriod, customFrom, setCustomFrom, customTo, setCustomTo,
    minTurns, setMinTurns, blockerFilter, setBlockerFilter, characterFilter, setCharacterFilter, setHasInitialized, conversationOpen,
    setConversationOpen, characterOptions, aggregates, filteredAggregates, selectedAggregates, comparison, serviceStats, evolutionPoints, focused,
    toggleId, selectAll, selectNone, resetFilters, allSelected, filtersActive, hiddenCount,
  };
}

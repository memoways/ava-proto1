import {
  getPipelineServiceLatency,
  getPlayerWaitLatencyTotal,
  hasLegacyAmbiguousGamilabSttLatency,
  hasLegacyAmbiguousTtsLatency,
  type LatencySegmentKey,
  type LatencyServiceInfo,
  type SegmentServiceEvolutionPoint,
  type SegmentServiceStats,
} from "@/services/latencySegments";
import { observedWaitStats, STEP_BUDGET_MS, type NumericTimingKey, type SessionAggregate, type SessionRow, type TurnTiming } from "@/services/latencyBlockingAnalysis";
import { autoSessionTitle } from "@/components/admin/sessionTitle";
import type { ConversationPipelineTimings } from "@/types";

/** Numbers of « Latence & blocage », for the current admin and the new one. No reading here. */

export function sessionLabel(s: SessionRow): string {
  return s.name?.trim() || autoSessionTitle({ ...s, environment_id: s.environment_id ?? s.context_type });
}

export const STEP_LABELS: Array<{ key: NumericTimingKey; label: string; color: string }> = [
  { key: "stt_ms", label: "STT", color: "bg-slate-500" },
  { key: "rag_ms", label: "RAG", color: "bg-sky-500" },
  { key: "gm_pre_ms", label: "GM pre-turn", color: "bg-violet-500" },
  { key: "max_ms", label: "Personnage LLM", color: "bg-emerald-500" },
  { key: "validator_ms", label: "Validateur", color: "bg-amber-500" },
  { key: "tts_ms", label: "TTS", color: "bg-rose-500" },
  { key: "video_ms", label: "Vidéo (voix intégrée)", color: "bg-cyan-500" },
  { key: "gm_post_ms", label: "GM post-tour (hors attente)", color: "bg-fuchsia-500" },
];
export const PLAYER_WAIT_STEPS = STEP_LABELS.filter((step) => step.key !== "gm_post_ms");

export function fmtMs(v?: number): string {
  if (v == null || !Number.isFinite(v)) return "—";
  if (v < 1000) return `${Math.round(v)} ms`;
  return `${(v / 1000).toFixed(2)} s`;
}

export function serviceLatency(values: ConversationPipelineTimings, key: NumericTimingKey): number | undefined {
  return getPipelineServiceLatency(values, key as LatencySegmentKey);
}

export function cumulativeServices(values: ConversationPipelineTimings): number {
  return PLAYER_WAIT_STEPS.reduce((sum, step) => sum + (serviceLatency(values, step.key) ?? 0), 0);
}

export function serviceLatencyTotal(values: ConversationPipelineTimings): number {
  return getPlayerWaitLatencyTotal(values);
}

export const STEP_HEX: Record<NumericTimingKey, string> = {
  stt_ms: "#64748b",       // slate-500
  rag_ms: "#0ea5e9",       // sky-500
  gm_pre_ms: "#8b5cf6",    // violet-500
  max_ms: "#10b981",       // emerald-500
  validator_ms: "#f59e0b", // amber-500
  tts_ms: "#f43f5e",       // rose-500
  video_ms: "#06b6d4",
  gm_post_ms: "#d946ef",   // fuchsia-500
  total_ms: "#6366f1",
};

export const WAIT_ORIGIN_LABELS: Record<string, string> = {
  ptt_finalized: "Fin du push-to-talk", transcript_final: "Transcription finalisée", text_submitted: "Envoi de texte",
};
export const TARGET_MS = 2000;
export const TARGET_P95_MS = 4000;

// ============================================================================
// Analyse factuelle des causes de latence par étape
// ----------------------------------------------------------------------------
// Tout est calculé en pur JS sur des données déjà chargées (conversation_log
// déjà persistée en base). Aucune requête réseau supplémentaire — donc zéro
// impact sur la latence vécue par l'utilisateur en jeu. Le calcul est mémoïsé
// dans le composant parent.
// ============================================================================

/** Hypothèses d'optimisation factuelles, par étape. Affichées en tooltip
 *  pour orienter le diagnostic — ce ne sont pas des promesses de gain. */
export const STEP_HYPOTHESES: Record<NumericTimingKey, string[]> = {
  stt_ms: [
    "Comparer Deepgram par navigateur et mime MediaRecorder",
    "Vérifier le délai de silence avant finalisation",
    "Mesurer séparément PTT flush et silence automatique",
  ],
  rag_ms: [
    "Réduire RAG_TOP_K (moins de chunks à vectoriser)",
    "Cache local des embeddings de la dernière question",
    "Filtrer côté SQL avant le match vectoriel",
  ],
  gm_pre_ms: [
    "Basculer sur un modèle GM plus rapide (ex. gemini-2.5-flash-lite)",
    "Réduire la taille du brief JSON demandé au planner",
    "Lancer le pre-turn en parallèle du début du STT final",
  ],
  max_ms: [
    "Activer le streaming du LLM personnage lorsque la première phrase est contrôlée",
    "Modèle plus rapide pour le personnage si sa persona le permet",
    "Raccourcir le system prompt et le contexte injecté",
  ],
  validator_ms: [
    "Modèle validateur plus léger (nano/flash-lite)",
    "Skipper le validateur si le brief n'a aucune assertion bloquée",
    "Validation déclenchée seulement quand triggers/trust changent",
  ],
  tts_ms: [
    "Vérifier le délai texte → premier son audible",
    "Voice ID plus rapide ou modèle TTS turbo",
    "Pré-charger l'intro TTS pendant la phase ringing",
  ],
  video_ms: [
    "Comparer le service vidéo et l'avatar effectivement utilisés",
    "Vérifier la disponibilité du flux et le démarrage de la parole",
    "Le délai vidéo inclut la voix du fournisseur ; le TTS de secours est séparé",
  ],
  gm_post_ms: [
    "Post-turn en background (n'attend pas avant le tour suivant)",
    "Modèle scorer ultra-rapide (réponse JSON très courte)",
    "Skipper le scoring quand trust n'a pas pu bouger",
  ],
  total_ms: [
    "Paralléliser les étapes indépendantes (TTS pendant validateur)",
    "Identifier l'étape bloqueuse récurrente sur la session",
  ],
};

export interface StepBaseline {
  /** Nombre d'observations (tours) pour cette étape sur le dataset visible. */
  n: number;
  mean: number;
  median: number;
  p95: number;
  max: number;
}

export type StepBaselines = Partial<Record<NumericTimingKey, StepBaseline>>;

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function computeBaselines(allTurns: TurnTiming[]): StepBaselines {
  const out: StepBaselines = {};
  const allKeys: NumericTimingKey[] = [...STEP_LABELS.map((s) => s.key), "total_ms"];
  for (const key of allKeys) {
    const xs = allTurns
      .map((t) => key === "total_ms" ? serviceLatencyTotal(t) : serviceLatency(t, key))
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
      .sort((a, b) => a - b);
    if (xs.length === 0) continue;
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    out[key] = {
      n: xs.length,
      mean,
      median: percentile(xs, 0.5),
      p95: percentile(xs, 0.95),
      max: xs[xs.length - 1],
    };
  }
  return out;
}

export interface StepDiagnostic {
  /** "ok" | "élevé" | "critique" — sévérité par rapport au budget cible. */
  severity: "ok" | "high" | "critical";
  severityLabel: string;
  /** Texte court résumant la situation (ex. "1.4× la médiane du dataset"). */
  comparison: string;
  /** Position approximative dans la distribution (ex. "≥ p95"). */
  distribution: string;
  /** Hypothèses d'optimisation pertinentes. */
  hypotheses: string[];
  /** Part dans le total du tour (en %). */
  shareOfTotalPct: number | null;
}

export function analyzeStep(
  key: NumericTimingKey,
  value: number,
  totalForRow: number,
  baseline: StepBaseline | undefined,
): StepDiagnostic {
  const budget = STEP_BUDGET_MS[key];
  let severity: StepDiagnostic["severity"] = "ok";
  if (value > budget * 2) severity = "critical";
  else if (value > budget) severity = "high";

  const severityLabel =
    severity === "critical"
      ? `Critique (> 2× budget cible ${fmtMs(budget)})`
      : severity === "high"
        ? `Élevé (> budget cible ${fmtMs(budget)})`
        : `Dans le budget cible (${fmtMs(budget)})`;

  let comparison = "Pas assez d'historique pour comparer.";
  let distribution = "—";
  if (baseline && baseline.n >= 2) {
    const ratio = baseline.median > 0 ? value / baseline.median : 0;
    if (ratio > 0) {
      comparison = `${ratio.toFixed(2)}× la médiane (${fmtMs(baseline.median)}) sur ${baseline.n} tour(s)`;
    }
    if (value >= baseline.p95) distribution = `≥ p95 (${fmtMs(baseline.p95)}) — parmi les pires 5 %`;
    else if (value >= baseline.mean) distribution = `> moyenne (${fmtMs(baseline.mean)})`;
    else distribution = `≤ moyenne (${fmtMs(baseline.mean)})`;
  }

  const shareOfTotalPct = totalForRow > 0 ? (value / totalForRow) * 100 : null;

  return {
    severity,
    severityLabel,
    comparison,
    distribution,
    hypotheses: STEP_HYPOTHESES[key] ?? [],
    shareOfTotalPct,
  };
}

export interface DispersionStats {
  /** Number of samples (turns) used. */
  n: number;
  min: number;
  max: number;
  stddev: number;
}

export function computeDispersion(samples: number[]): DispersionStats | null {
  const xs = samples.filter((v) => Number.isFinite(v));
  if (xs.length === 0) return null;
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  if (xs.length < 2) return { n: xs.length, min, max, stddev: 0 };
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  // Sample standard deviation (n-1)
  const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (xs.length - 1);
  return { n: xs.length, min, max, stddev: Math.sqrt(variance) };
}

export interface SegmentSelection {
  rowLabel: string;
  rowKind: "session-avg" | "turn" | "global-avg";
  stepKey: NumericTimingKey;
  stepLabel: string;
  stepColor: string;
  value: number;
  total: number;
  diagnostic: StepDiagnostic;
  baseline: StepBaseline | undefined;
  service?: LatencyServiceInfo;
}

export type PeriodPreset = "all" | "24h" | "7d" | "30d" | "custom";
export type BlockerFilter = "all" | "with" | "without";
export type CharacterFilter = string;
export type SeverityFilter = "all" | "high" | "critical";
export type MetricMode = "p50" | "p95";
export type SegmentEvolutionKey = "stt_ms" | "max_ms" | "tts_ms" | "video_ms";

export const EVOLUTION_SEGMENTS: Array<{ key: SegmentEvolutionKey; label: string; color: string }> = [
  { key: "stt_ms", label: "STT", color: STEP_HEX.stt_ms },
  { key: "max_ms", label: "Personnage LLM", color: STEP_HEX.max_ms },
  { key: "tts_ms", label: "TTS", color: STEP_HEX.tts_ms },
  { key: "video_ms", label: "Vidéo (voix intégrée)", color: STEP_HEX.video_ms },
];

export const SERVICE_COLORS = [
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#9333ea",
  "#ea580c",
  "#0891b2",
  "#be123c",
  "#4f46e5",
];
export const DEFAULT_SELECTED_SESSION_COUNT = 8;

export const SEVERITY_RANK: Record<StepDiagnostic["severity"], number> = {
  ok: 0,
  high: 1,
  critical: 2,
};

export function seconds(ms: number): number {
  return Number((ms / 1000).toFixed(2));
}

export function buildEvolutionChartData(points: SegmentServiceEvolutionPoint[], serviceKeys: string[]) {
  const bySession = new Map<string, Record<string, string | number | null>>();
  for (const point of points) {
    const sessionKey = point.sessionId;
    if (!bySession.has(sessionKey)) {
      bySession.set(sessionKey, {
        sessionId: point.sessionId,
        sessionLabel: point.sessionLabel,
        sessionStartedAt: point.sessionStartedAt,
      });
    }
    const row = bySession.get(sessionKey)!;
    row[`${point.serviceKey}__min`] = seconds(point.minMs);
    row[`${point.serviceKey}__median`] = seconds(point.medianMs);
    row[`${point.serviceKey}__max`] = seconds(point.maxMs);
  }
  return [...bySession.values()].sort((a, b) => {
    const at = typeof a.sessionStartedAt === "string" ? new Date(a.sessionStartedAt).getTime() : 0;
    const bt = typeof b.sessionStartedAt === "string" ? new Date(b.sessionStartedAt).getTime() : 0;
    return at - bt || String(a.sessionLabel).localeCompare(String(b.sessionLabel));
  }).map((row, index) => {
    row.sessionNumber = `#${index + 1}`;
    for (const serviceKey of serviceKeys) {
      row[`${serviceKey}__min`] ??= null;
      row[`${serviceKey}__median`] ??= null;
      row[`${serviceKey}__max`] ??= null;
    }
    return row;
  });
}

/** One line per compared session: average of its turns, and how much they vary. */
export interface SessionWaitRow {
  id: string;
  label: string;
  sublabel?: string;
  avg: ConversationPipelineTimings;
  turnCount: number;
  dispersion?: DispersionStats | null;
  turns?: TurnTiming[];
}

export function sessionWaitRows(selectedAggregates: SessionAggregate[]): SessionWaitRow[] {
  return selectedAggregates.map((a) => ({
    id: a.session.id,
    label: sessionLabel(a.session),
    sublabel: `${a.turnCount} tour(s)${
      a.session.started_at
        ? " · " + new Date(a.session.started_at).toLocaleDateString("fr-CH")
        : ""
    }${a.session.name ? " · " + a.session.id.slice(0, 8) : ""}`,
    avg: a.avg,
    turnCount: a.turnCount,
    dispersion: computeDispersion(
      a.turns
        .map(serviceLatencyTotal)
        .filter((v) => v > 0),
    ),
    turns: a.turns,
  }));
}

/** What the compared turns say together: scale of the bars, measured and estimated turns, target. */
export function waitSummary(avg: ConversationPipelineTimings, perSessionRows: SessionWaitRow[]) {
  const avgTotal = cumulativeServices(avg);
  const perSessionMax = perSessionRows.reduce((m, r) => {
    const t = serviceLatencyTotal(r.avg);
    const dispMax = r.dispersion?.max ?? 0;
    const turnsMax = (r.turns ?? []).reduce(
      (mm, tt) => Math.max(mm, serviceLatencyTotal(tt), cumulativeServices(tt)),
      0,
    );
    return Math.max(m, t, cumulativeServices(r.avg), dispMax, turnsMax);
  }, 0);
  const scaleMax = Math.max(perSessionMax, avgTotal, TARGET_MS) * 1.05;
  const allTurns = perSessionRows.flatMap(row => row.turns ?? []);
  const observedTurns = allTurns.filter(turn => turn.latency_origin && turn.latency_origin !== "legacy_service_sum" && turn.first_sound_status === "measured");
  const estimatedCount = allTurns.filter(turn => (!turn.latency_origin || turn.latency_origin === "legacy_service_sum") && serviceLatencyTotal(turn) > 0).length;
  const waitsByOrigin = observedWaitStats(allTurns);
  const onTarget = waitsByOrigin.length === 1 && waitsByOrigin[0].p50 <= TARGET_MS && waitsByOrigin[0].p95 <= TARGET_P95_MS;
  const legacyAmbiguousTtsCount = perSessionRows
    .flatMap((r) => r.turns ?? [])
    .filter(hasLegacyAmbiguousTtsLatency).length;
  const legacyAmbiguousGamilabSttCount = perSessionRows
    .flatMap((r) => r.turns ?? [])
    .filter(hasLegacyAmbiguousGamilabSttLatency).length;
  return {
    avgTotal, scaleMax, allTurns, observedTurns, estimatedCount, waitsByOrigin, onTarget,
    legacyAmbiguousTtsCount, legacyAmbiguousGamilabSttCount,
  };
}

/** For each step: turns where it is measured, and attempts that failed. */
export function stepAvailability(turns: TurnTiming[]) {
  return STEP_LABELS.map(({ key, label }) => ({
    key,
    label,
    count: turns.filter((t) => (serviceLatency(t, key) ?? 0) > 0).length,
    total: turns.length,
    failed: key === "gm_post_ms"
      ? turns.filter((turn) => turn.gmPostStatus === "failed" || turn.gmPostStatus === "invalid").length
      : key === "video_ms" ? turns.filter((turn) => turn.video_status === "failed").length : 0,
    emptyLabel: key === "gm_pre_ms" || key === "validator_ms" ? "non exécuté" : "non mesuré",
  }));
}

/** Position of one duration on its bar, and the bar that contains every mark. */
export function barLayout(values: ConversationPipelineTimings, scaleMax: number, target?: number, dispersion?: DispersionStats | null) {
  const total = serviceLatencyTotal(values);
  const serviceSum = cumulativeServices(values);
  const denom = Math.max(scaleMax, total, serviceSum, dispersion?.max ?? 0, 1);
  const targetPct = target ? Math.min(100, (target / denom) * 100) : null;
  const overTarget = target ? total > target : false;

  const showRange = !!dispersion && dispersion.n >= 2 && dispersion.max > dispersion.min;
  const minPct = showRange ? (dispersion!.min / denom) * 100 : 0;
  const maxPct = showRange ? Math.min(100, (dispersion!.max / denom) * 100) : 0;
  return { total, serviceSum, denom, targetPct, overTarget, showRange, minPct, maxPct };
}

export function sortServiceStats(stats: SegmentServiceStats[], metric: MetricMode) {
  const sorted = [...stats].sort((a, b) => (b[metric] ?? 0) - (a[metric] ?? 0));
  const topOutliers = sorted.flatMap((s) =>
    s.outliers.map((o) => ({
      ...o,
      segmentLabel: s.segmentLabel,
      serviceProvider: s.serviceProvider,
      model: s.model,
    })),
  ).sort((a, b) => b.durationMs - a.durationMs).slice(0, 5);
  return { sorted, topOutliers };
}

export function segmentEvolution(points: SegmentServiceEvolutionPoint[], segmentKey: SegmentEvolutionKey, selectedService: string) {
  const segmentPoints = points.filter((p) => p.segmentKey === segmentKey);
  const serviceOptions = [...new Map(segmentPoints.map((p) => [p.serviceKey, p.serviceLabel])).entries()];
  const visibleServiceKeys = selectedService === "all" ? serviceOptions.map(([key]) => key) : [selectedService].filter(Boolean);
  const visiblePoints = segmentPoints.filter((p) => visibleServiceKeys.includes(p.serviceKey));
  const chartData = buildEvolutionChartData(visiblePoints, visibleServiceKeys);
  const sessionNumberById = new Map(chartData.map((row) => [String(row.sessionId), String(row.sessionNumber)]));
  return { serviceOptions, visibleServiceKeys, visiblePoints, chartData, sessionNumberById };
}

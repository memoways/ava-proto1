import { useMemo, useState } from "react";
import {
  buildServiceTimeline,
  buildStageTimeline,
  compareServices,
  LATENCY_STAGES,
  OTHER_SERVICE,
  pickBucket,
  stageCoverage,
  summarizeStages,
  topServices,
  type LatencyDimensionKey,
  type LatencySample,
  type LatencyStageKey,
} from "@/services/latencyAnalytics";

export const TILE_STAGES: LatencyStageKey[] = ["firstSound", "responseReady", "endToEnd", "stt", "rag", "llm", "tts", "video"];
export const PIPELINE_STAGES = LATENCY_STAGES.filter((stage) => stage.pipeline).map((stage) => stage.key);
const DEFAULT_LINES: LatencyStageKey[] = ["stt", "rag", "llm", "tts", "video"];

export type Percentile = "p50" | "p95";

export function bucketLabel(start: number, bucketMs: number): string {
  const date = new Date(start);
  return bucketMs >= 24 * 3_600_000
    ? date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })
    : date.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Figures and choices of the internal latency charts, shared by the two admins. `series`: colours of the services. */
export function useLatencyDashboard(samples: LatencySample[], period: { from: string; to: string }, series: readonly string[]) {
  const [percentile, setPercentile] = useState<Percentile>("p50");
  const [visibleStages, setVisibleStages] = useState<LatencyStageKey[]>(DEFAULT_LINES);
  const [serviceStage, setServiceStage] = useState<LatencyStageKey>("llm");
  const [dimension, setDimension] = useState<LatencyDimensionKey>("model");
  const [servicePercentile, setServicePercentile] = useState<Percentile>("p50");

  const bucket = useMemo(() => pickBucket(period.from, period.to), [period.from, period.to]);
  const summary = useMemo(() => summarizeStages(samples), [samples]);
  const coverage = useMemo(() => stageCoverage(samples), [samples]);
  const timeline = useMemo(() => buildStageTimeline(samples, period.from, period.to, bucket.ms), [samples, period.from, period.to, bucket.ms]);

  const timelineData = useMemo(() => timeline.map((point) => ({
    label: bucketLabel(point.start, bucket.ms),
    turns: point.turns,
    ...Object.fromEntries(LATENCY_STAGES.map((stage) => [stage.key, point.stages[stage.key][percentile]])),
  })), [timeline, bucket.ms, percentile]);

  const compositionData = useMemo(() => timeline.map((point) => ({
    label: bucketLabel(point.start, bucket.ms),
    turns: point.turns,
    ...Object.fromEntries(PIPELINE_STAGES.map((key) => [key, point.stages[key].mean])),
  })), [timeline, bucket.ms]);

  const services = useMemo(() => compareServices(samples, serviceStage, dimension), [samples, serviceStage, dimension]);
  const kept = useMemo(() => topServices(services), [services]);
  // Colour follows the service name (alphabetical), not its rank by volume.
  const serviceColors = useMemo(() => Object.fromEntries(
    [...kept].sort((left, right) => left.localeCompare(right)).map((key, index) => [key, series[index % series.length]]),
  ) as Record<string, string>, [kept, series]);
  const serviceTimeline = useMemo(() => buildServiceTimeline(samples, serviceStage, dimension, kept, period.from, period.to, bucket.ms)
    .map((point) => ({
      label: bucketLabel(point.start, bucket.ms),
      ...Object.fromEntries(Object.entries(point.values).map(([key, stats]) => [key, stats[servicePercentile]])),
    })), [samples, serviceStage, dimension, kept, period.from, period.to, bucket.ms, servicePercentile]);
  const hasOther = services.length > kept.length;
  const serviceLines = hasOther ? [...kept, OTHER_SERVICE] : kept;

  const chooseServiceStage = (value: LatencyStageKey) => {
    setServiceStage(value);
    const linked = LATENCY_STAGES.find((stage) => stage.key === value)?.service;
    if (linked) setDimension(linked);
  };

  const toggleStage = (key: LatencyStageKey) => setVisibleStages((current) => (
    current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
  ));

  return {
    percentile, setPercentile, visibleStages, toggleStage, serviceStage, chooseServiceStage, dimension, setDimension, servicePercentile, setServicePercentile,
    bucket, summary, coverage, timeline, timelineData, compositionData, services, serviceColors, serviceTimeline, serviceLines,
  };
}

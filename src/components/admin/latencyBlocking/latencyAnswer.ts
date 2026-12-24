import { percentile, type LatencySegmentKey } from "@/services/latencySegments";
import { observedWaitStats, serviceBlocker, STEP_BUDGET_MS, type ComparisonAggregate, type SessionAggregate, type SessionRow } from "@/services/latencyBlockingAnalysis";
import { PLAYER_WAIT_STEPS, serviceLatency, serviceLatencyTotal, type StepBaselines } from "./latencyMath";

/** Turns whose wait is a sum of steps, not a measure: old sessions. */
const ESTIMATED = "legacy_service_sum";

const oldestFirst = (sessions: SessionAggregate[]) => [...sessions]
  .sort((a, b) => (a.session.started_at ?? "").localeCompare(b.session.started_at ?? "") || a.session.id.localeCompare(b.session.id));

export interface BlockingStep {
  key: LatencySegmentKey;
  /** Turns where this step is the furthest above its budget, among `turns`. */
  over: number;
  turns: number;
  /** Latest sessions in a row whose median is above the budget, oldest first; empty when the latest one is within it. */
  run: SessionRow[];
  /** The run goes back to the oldest session compared: it may have started before. */
  wholeRange: boolean;
  /** Latest session above the budget, when the very last one is within it. */
  last: SessionRow | null;
}

/** The step most often above its budget, and since when. */
export function blockingStep(comparison: ComparisonAggregate | null, selected: SessionAggregate[]): BlockingStep | null {
  if (!comparison?.topBlocker) return null;
  const key = comparison.topBlocker as LatencySegmentKey;
  const over = comparison.turns.filter((turn) => serviceBlocker(turn) === key).length;
  const measured = oldestFirst(selected).map(({ session, turns }) => ({
    session, values: turns.map((turn) => serviceLatency(turn, key)).filter((value): value is number => value !== undefined),
  })).filter(({ values }) => values.length > 0);
  const above = measured.map(({ values }) => percentile(values, 0.5) > STEP_BUDGET_MS[key]);
  const start = above.lastIndexOf(false) + 1;
  const last = above.lastIndexOf(true);
  return {
    key, over, turns: comparison.turnCount,
    run: measured.slice(start).map(({ session }) => session),
    wholeRange: start === 0,
    last: start === measured.length && last >= 0 ? measured[last].session : null,
  };
}

export interface WaitPoint { session: SessionRow; origin: string; count: number; p50: number; p95: number }

/** Wait of each session, oldest first. Origins stay apart and estimates have their own. */
export function waitEvolution(selected: SessionAggregate[]): WaitPoint[] {
  return oldestFirst(selected).flatMap(({ session, turns }) => {
    const estimates = turns.filter((turn) => !turn.latency_origin || turn.latency_origin === ESTIMATED).map(serviceLatencyTotal).filter((wait) => wait > 0);
    return [
      ...observedWaitStats(turns),
      ...(estimates.length ? [{ origin: ESTIMATED, count: estimates.length, p50: percentile(estimates, 0.5), p95: percentile(estimates, 0.95) }] : []),
    ].map((stats) => ({ session, ...stats }));
  });
}

/** Median and p95 of each step before the first sound, in the order of a turn. Steps never measured are left out. */
export function stepTimes(baselines: StepBaselines) {
  return PLAYER_WAIT_STEPS.flatMap(({ key }) => {
    const baseline = baselines[key];
    return baseline ? [{ key, ...baseline, budget: STEP_BUDGET_MS[key] }] : [];
  });
}

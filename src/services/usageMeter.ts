/**
 * Streamed minutes of a call (live avatar, transcription), reported to the server for the
 * « Festival » view. Plan: docs/plan_soleure_budget_mesure.md.
 *
 * One meter per stream. It sends the cumulative duration every 15 s and at the end: a lost
 * report is repaired by the next one, a closed tab loses at most 15 s. Never throws, never
 * delays a call.
 */
import { supabase } from "@/integrations/supabase/client";

export type UsageKind = "video" | "transcription";

export const USAGE_REPORT_PERIOD_MS = 15_000;

interface UsageRpc {
  (name: string, args: Record<string, unknown>): PromiseLike<{ error: { message: string } | null }>;
}

const defaultRpc: UsageRpc = (name, args) => supabase.rpc(name as never, args as never) as never;

export interface UsageMeter {
  /** Adds streamed time. */
  add(ms: number): void;
  /** Sends what is not sent yet. */
  report(): void;
  /** Last report. Further calls do nothing. */
  stop(): void;
}

let callSessionId: string | null = null;
const waiting = new Set<() => void>();

/** Session the streams belong to. Meters started before it exists report once it is known. */
export function setUsageSession(sessionId: string | null): void {
  callSessionId = sessionId;
  if (!sessionId) return;
  const pending = [...waiting];
  waiting.clear();
  for (const report of pending) report();
}

export function createUsageMeter(input: {
  kind: UsageKind;
  provider: string;
  model?: string | null;
  /** Session of this stream when already known; else the session of the page. */
  sessionId?: string | null;
  rpc?: UsageRpc;
}): UsageMeter {
  const segmentId = crypto.randomUUID();
  const rpc = input.rpc ?? defaultRpc;
  let sessionId = input.sessionId ?? null;
  let totalMs = 0;
  let sentMs = 0;
  let stopped = false;

  const report = () => {
    if (totalMs <= sentMs) return;
    sessionId ??= callSessionId;
    if (!sessionId) { waiting.add(report); return; }
    const sending = totalMs;
    const before = sentMs;
    sentMs = sending;
    void Promise.resolve(rpc("report_conversation_usage", {
      p_session_id: sessionId,
      p_segment_id: segmentId,
      p_kind: input.kind,
      p_provider: input.provider,
      p_model: input.model ?? null,
      p_seconds: Math.round(sending / 100) / 10,
    })).then(({ error }) => { if (error) throw new Error(error.message); })
      .catch((error: unknown) => {
        // Sent again with the next report; the server keeps the longest duration.
        if (sentMs === sending) sentMs = before;
        console.warn("[usage] report failed", error);
      });
  };
  const timer = setInterval(report, USAGE_REPORT_PERIOD_MS);

  return {
    add(ms) { if (!stopped && Number.isFinite(ms) && ms > 0) totalMs += ms; },
    report,
    stop() {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      report();
    },
  };
}

/** Meter that counts the time between now and `stop()`, for a stream billed while connected. */
export function startConnectionMeter(input: Parameters<typeof createUsageMeter>[0]): { stop(): void } {
  const meter = createUsageMeter(input);
  let last = performance.now();
  const tick = () => {
    const now = performance.now();
    meter.add(now - last);
    last = now;
  };
  const timer = setInterval(() => { tick(); meter.report(); }, USAGE_REPORT_PERIOD_MS);
  return { stop() { clearInterval(timer); tick(); meter.stop(); } };
}

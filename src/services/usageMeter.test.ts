import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

import { createUsageMeter, setUsageSession, startConnectionMeter, USAGE_REPORT_PERIOD_MS } from "./usageMeter";

const reply = (error: { message: string } | null = null) => Promise.resolve({ error });
const seconds = (rpc: ReturnType<typeof vi.fn>) => rpc.mock.calls.map(([, args]) => args.p_seconds);

describe("usage meter", () => {
  beforeEach(() => { vi.useFakeTimers(); setUsageSession(null); });
  afterEach(() => vi.useRealTimers());

  it("reports the cumulative duration of one stream, only when it grew", async () => {
    const rpc = vi.fn((_name: string, _args: Record<string, unknown>) => reply());
    const meter = createUsageMeter({ kind: "transcription", provider: "deepgram", model: "nova-3", sessionId: "s1", rpc });
    meter.add(4_000);
    await vi.advanceTimersByTimeAsync(USAGE_REPORT_PERIOD_MS * 2);
    meter.add(1_500);
    meter.stop();
    meter.stop();
    meter.add(9_000);
    expect(seconds(rpc)).toEqual([4, 5.5]);
    expect(new Set(rpc.mock.calls.map(([, args]) => args.p_segment_id)).size).toBe(1);
    expect(rpc.mock.calls[0]).toEqual(["report_conversation_usage", expect.objectContaining({
      p_session_id: "s1", p_kind: "transcription", p_provider: "deepgram", p_model: "nova-3" })]);
  });

  it("sends a failed report again with the next one", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const rpc = vi.fn().mockImplementationOnce(() => reply({ message: "offline" })).mockImplementation(() => reply());
    const meter = createUsageMeter({ kind: "video", provider: "tavus", sessionId: "s1", rpc });
    meter.add(3_000);
    await vi.advanceTimersByTimeAsync(USAGE_REPORT_PERIOD_MS * 2);
    meter.stop();
    expect(seconds(rpc)).toEqual([3, 3]);
  });

  it("keeps what was dictated before the session exists", () => {
    const rpc = vi.fn((_name: string, _args: Record<string, unknown>) => reply());
    const meter = createUsageMeter({ kind: "transcription", provider: "deepgram", rpc });
    meter.add(6_000);
    meter.stop();
    expect(rpc).not.toHaveBeenCalled();
    setUsageSession("s2");
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_session_id: "s2", p_seconds: 6 });
  });

  it("counts a connection from start to stop", async () => {
    const rpc = vi.fn((_name: string, _args: Record<string, unknown>) => reply());
    const meter = startConnectionMeter({ kind: "video", provider: "tavus", sessionId: "s1", rpc });
    await vi.advanceTimersByTimeAsync(40_000);
    meter.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(seconds(rpc).at(-1)).toBe(40);
  });
});

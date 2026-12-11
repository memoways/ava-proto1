import { beforeEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => [] as Array<{ event: string; sessionId: string | null; turnId: string; turnIndex: number | null; data: Record<string, unknown> }>);
vi.mock("../voiceTelemetry", () => ({
  recordAvatarVideo: (event: string, sessionId: string | null, turnId: string, turnIndex: number | null, data: Record<string, unknown>) =>
    writes.push({ event, sessionId, turnId, turnIndex, data }),
}));

import {
  AvatarVideoRecorder,
  MAX_VIDEO_EVENTS,
  MAX_VIDEO_EVENTS_PER_KIND,
  observeVideoOutput,
  readDailyVideo,
  readPeerVideo,
  sanitizeProviderMessage,
  VideoAccumulator,
  type VideoSample,
} from "./videoDiagnostics";
import type { ResponseOutput } from "./types";

const sample = (at: number, values: Partial<VideoSample> = {}): VideoSample => ({
  at, width: null, height: null, frames: null, framesDropped: null, freezes: null, freezeMs: null, bytes: null,
  bitrateKbps: null, packetsLost: null, packetsReceived: null, lossRatio: null, jitterMs: null, rttMs: null,
  nack: null, pli: null, codec: null, ...values,
});

const rows = (event: string) => writes.filter((row) => row.event === event);

beforeEach(() => { writes.length = 0; });

describe("VideoAccumulator", () => {
  it("computes sizes, rates and counter increases between samples", () => {
    const accumulator = new VideoAccumulator();
    const first = sample(0, { width: 640, height: 360, frames: 0, bytes: 0, framesDropped: 0, freezes: 0, freezeMs: 0, packetsLost: 0, packetsReceived: 0, rttMs: 40, codec: "VP8" });
    const second = sample(1000, { width: 1280, height: 720, frames: 25, bytes: 125_000, framesDropped: 2, freezes: 1, freezeMs: 300, packetsLost: 1, packetsReceived: 99, rttMs: 60 });
    accumulator.add(null, first);
    accumulator.add(first, second);
    expect(accumulator.result()).toMatchObject({
      samples: 2, width_min: 640, width_max: 1280, height_min: 360, height_max: 720, resolution_changes: 1,
      bitrate_kbps_avg: 1000, fps_avg: 25, frames_dropped: 2, freezes: 1, freeze_ms: 300,
      packets_lost: 1, packet_loss_pct: 1, rtt_ms_avg: 50, rtt_ms_max: 60, codec: "VP8",
    });
  });

  it("leaves unknown figures null, never zero", () => {
    const accumulator = new VideoAccumulator();
    const only = sample(0, { width: 720, height: 1280 });
    accumulator.add(null, only);
    expect(accumulator.result()).toMatchObject({
      bitrate_kbps_avg: null, fps_avg: null, freezes: null, freeze_ms: null, packets_lost: null,
      packet_loss_pct: null, rtt_ms_avg: null, jitter_ms_max: null, codec: null,
    });
  });

  it("ignores a counter that restarted with a new connection", () => {
    const accumulator = new VideoAccumulator();
    accumulator.add(sample(0, { frames: 900, bytes: 9_000 }), sample(1000, { frames: 5, bytes: 100 }));
    expect(accumulator.result()).toMatchObject({ fps_avg: null, bitrate_kbps_avg: null });
  });
});

describe("transport readings", () => {
  it("reads the inbound video track and the selected pair, never addresses", async () => {
    const reports = [
      { id: "T", type: "transport", selectedCandidatePairId: "P" },
      { id: "P", type: "candidate-pair", currentRoundTripTime: 0.042 },
      { id: "C", type: "codec", mimeType: "video/H264" },
      { id: "L", type: "local-candidate", address: "10.0.0.1" },
      { id: "V", type: "inbound-rtp", kind: "video", codecId: "C", frameWidth: 1280, frameHeight: 720, framesDecoded: 50, framesDropped: 1, freezeCount: 0, totalFreezesDuration: 0.25, bytesReceived: 1000, packetsLost: 2, packetsReceived: 98, jitter: 0.012, nackCount: 3, pliCount: 1 },
    ];
    const pc = { getStats: async () => new Map(reports.map((r) => [r.id, r])) } as unknown as RTCPeerConnection;
    const read = await readPeerVideo(pc);
    expect(read).toMatchObject({ width: 1280, height: 720, freezeMs: 250, jitterMs: 12, rttMs: 42, codec: "H264", nack: 3, pli: 1 });
    expect(JSON.stringify(read)).not.toContain("10.0.0.1");
  });

  it("converts Daily's rates and stays empty before the first figures", () => {
    expect(readDailyVideo({ stats: {} } as never)).toEqual({});
    expect(readDailyVideo({ stats: { latest: { videoRecvBitsPerSecond: 850_400, videoRecvPacketLoss: 0.02, videoRecvJitter: 0.008, networkRoundTripTime: 0.1 } } } as never))
      .toEqual({ bitrateKbps: 850, lossRatio: 0.02, jitterMs: 8, rttMs: 100 });
  });
});

describe("sanitizeProviderMessage", () => {
  it("removes URLs, addresses, tokens and quoted text, and bounds the length", () => {
    const out = sanitizeProviderMessage(`ICE failed for wss://room.example.com/abc?token=eyJhbGciOiJIUzI1NiJ9 from 192.168.1.12:5000 while saying "je ne sais plus où je suis" ${"x ".repeat(300)}`)!;
    expect(out).not.toMatch(/example\.com|eyJ|192\.168|je ne sais/);
    expect(out.length).toBeLessThanOrEqual(200);
    expect(sanitizeProviderMessage("")).toBeNull();
    expect(sanitizeProviderMessage(undefined)).toBeNull();
  });
});

describe("AvatarVideoRecorder", () => {
  const recorder = () => {
    const value = new AvatarVideoRecorder({ provider: "anam", requested: { video_quality: "high" }, model: () => "cara" });
    value.open("session-1");
    return value;
  };

  it("bounds events per kind and overall, never a disconnection", () => {
    const value = recorder();
    for (let i = 0; i < 100; i++) value.diagnostics({ event: "server_warning", detail: `warning ${i}` });
    for (let i = 0; i < 100; i++) {
      value.diagnostics({ event: "playback", playback: "blocked" });
      value.diagnostics({ event: "playback", playback: "failed" });
      value.diagnostics({ event: "network", networkState: i % 2 ? "bad" : "warning" });
    }
    value.disconnected("webrtc_failure");
    const events = rows("avatar_video_event");
    expect(events.filter((row) => row.data.kind === "server_warning")).toHaveLength(MAX_VIDEO_EVENTS_PER_KIND);
    expect(events).toHaveLength(MAX_VIDEO_EVENTS + 1);
    expect(events.at(-1)?.data).toMatchObject({ kind: "disconnect", reason: "webrtc_failure" });
    value.finish();
    expect(rows("avatar_video_session").at(-1)?.data.events_dropped).toBeGreaterThan(0);
  });

  it("writes one start row, one row per line and one end row", () => {
    const value = recorder();
    value.diagnostics({ event: "warm_up", warmUpMs: 1200, requestedRegion: "auto" });
    value.openLine("turn-1", 1);
    value.closeLine("played", 1);
    value.openLine(undefined, 2);
    value.finish();
    value.finish();
    expect(rows("avatar_video_session").map((row) => row.data.phase)).toEqual(["start", "end"]);
    expect(rows("avatar_video_session")[0].data).toMatchObject({ provider: "anam", model: "cara", requested: { video_quality: "high" }, warm_up: { warm_up_ms: 1200 } });
    expect(rows("avatar_video_line").map((row) => [row.turnId, row.turnIndex, row.data.status])).toEqual([["turn-1", 1, "played"], ["avatar-line-2", 2, "cancelled"]]);
  });

  it("does not record the normal first network state, only a degraded one", () => {
    const value = recorder();
    value.diagnostics({ event: "network", networkState: "good" });
    expect(rows("avatar_video_event")).toHaveLength(0);
    value.diagnostics({ event: "network", networkState: "bad" });
    value.diagnostics({ event: "network", networkState: "bad" });
    value.diagnostics({ event: "network", networkState: "good" });
    expect(rows("avatar_video_event").map((row) => row.data.to)).toEqual(["bad", "good"]);
  });

  it("keeps Daily's zeros before the first measure out of the figures, not the later ones", async () => {
    const readings = [0, 800_000, 0];
    const value = new AvatarVideoRecorder({
      provider: "tavus",
      requested: {},
      source: () => ({
        networkStats: async () => ({ stats: { latest: { videoRecvBitsPerSecond: readings.shift(), videoRecvPacketLoss: 0 } } }) as never,
      }),
    });
    value.open("session-3");
    value.attach({ videoWidth: 640, videoHeight: 360, isConnected: true, paused: false, addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as HTMLVideoElement);
    for (let i = 0; i < 3; i++) await value.sample();
    value.finish();
    expect(rows("avatar_video_session").at(-1)?.data).toMatchObject({ samples: 3, bitrate_kbps_min: 0, bitrate_kbps_avg: 400, bitrate_kbps_max: 800 });
  });

  it("follows a line without changing what the provider returns", async () => {
    const result = { status: "played" };
    const output = {
      mode: "streaming_avatar", provider: "anam", externalSessionId: null,
      prepare: vi.fn(async () => {}), attachMedia: vi.fn(), interrupt: vi.fn(), dispose: vi.fn(async () => {}),
      renderText: vi.fn(async () => result),
    } as unknown as ResponseOutput;
    const value = new AvatarVideoRecorder({ provider: "anam", requested: {} });
    const observed = observeVideoOutput(output, value);
    await observed.prepare({ sessionId: "session-2" });
    await expect(observed.renderText("Bonjour", { turnId: "turn-9", turnIndex: 3 })).resolves.toBe(result);
    await observed.dispose();
    expect(observed.renderTextStream).toBeUndefined();
    expect(rows("avatar_video_line")).toMatchObject([{ sessionId: "session-2", turnId: "turn-9", turnIndex: 3 }]);
    expect(JSON.stringify(writes)).not.toContain("Bonjour");
  });
});

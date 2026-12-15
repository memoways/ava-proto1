import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acquireConversationSeat,
  hashStationCode,
  heartbeatPeriodMs,
  heldSeatSessionId,
  generateStationCode,
  normalizeConcurrencyLimits,
  parseSeatDecision,
  readStationCode,
  releaseConversationSeat,
  seatCallMode,
  stationLink,
} from "./conversationSeats";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

const enforced = (granted: "video" | "voice" | null, reason = "voice") =>
  ({ enforced: true, granted, reason, leaseSeconds: 90, stationId: null, occupancy: null });

describe("seat decision → call mode", () => {
  it("limits off: the call keeps its resolved mode", () => {
    expect(seatCallMode(parseSeatDecision({ enforced: false, granted: "video", reason: "limits_off" }, true), "streaming_avatar"))
      .toEqual({ mode: "streaming_avatar", busy: false });
  });
  it("video granted keeps the resolved mode, a voice-only character stays voice", () => {
    expect(seatCallMode(parseSeatDecision(enforced("video", "station"), true), "streaming_avatar").mode).toBe("streaming_avatar");
    expect(seatCallMode(parseSeatDecision(enforced("video", "station"), false), "tts").mode).toBe("tts");
  });
  it("3rd video: voice granted → voice call", () => {
    expect(seatCallMode(parseSeatDecision(enforced("voice", "video_full"), true), "streaming_avatar"))
      .toEqual({ mode: "tts", busy: false });
  });
  it("11th voice: nothing granted → busy", () => {
    expect(seatCallMode(parseSeatDecision(enforced(null, "voice_full"), false), "tts")).toEqual({ mode: "tts", busy: true });
  });
  it("an unreadable answer never blocks: unenforced, as resolved", () => {
    expect(parseSeatDecision(null, true)).toMatchObject({ enforced: false, granted: "video", reason: "unavailable" });
    expect(parseSeatDecision("oops", false)).toMatchObject({ enforced: false, granted: "voice" });
  });
});

describe("limits normalisation", () => {
  it("defaults to off, 2 video, 10 voice, 90 s", () => {
    expect(normalizeConcurrencyLimits(undefined)).toEqual({
      enabled: false, videoMax: 2, voiceMax: 10, leaseSeconds: 90, stationStartsPer10Min: 30, stations: [],
    });
  });
  it("bounds numbers and drops malformed or duplicate stations", () => {
    const hash = "a".repeat(64);
    const value = normalizeConcurrencyLimits({
      enabled: true, videoMax: -3, voiceMax: "12", leaseSeconds: 5, stationStartsPer10Min: 999,
      stations: [{ id: "s1", label: "", codeHash: hash }, { id: "s1", codeHash: hash }, { id: "s2", codeHash: "nope" }, null],
    });
    expect(value).toEqual({
      enabled: true, videoMax: 0, voiceMax: 12, leaseSeconds: 30, stationStartsPer10Min: 120,
      stations: [{ id: "s1", label: "s1", codeHash: hash }],
    });
  });
});

describe("station code", () => {
  beforeEach(() => localStorage.clear());
  it("is kept from ?station= and forgotten with ?station=off", () => {
    const code = "abcdef0123456789abcdef0123456789";
    expect(readStationCode(`?station=${code}`)).toBe(code);
    expect(readStationCode("")).toBe(code);
    expect(readStationCode("?station=off")).toBeNull();
    expect(readStationCode("")).toBeNull();
  });
  it("ignores short or odd codes, and ?ecran=tablette never makes a station", () => {
    expect(readStationCode("?station=short")).toBeNull();
    expect(readStationCode("?ecran=tablette")).toBeNull();
  });
  it("generates 128-bit codes and hashes them like the server (SHA-256 hex)", async () => {
    const code = generateStationCode();
    expect(code).toMatch(/^[0-9a-f]{32}$/);
    expect(await hashStationCode("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(stationLink("https://ava.example/", code)).toBe(`https://ava.example/?station=${code}`);
  });
});

describe("held seat", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(async () => {
    await releaseConversationSeat("test", { rpc: async () => ({ data: null, error: null }) });
    vi.useRealTimers();
  });

  it("beats while held, releases on hang-up, and stops beating", async () => {
    const calls: string[] = [];
    const rpc = vi.fn(async (name: string, _args: Record<string, unknown>) => {
      calls.push(name);
      if (name === "acquire_conversation_seat") return { data: enforced("voice"), error: null };
      return { data: { active: true }, error: null };
    });
    await acquireConversationSeat("s-1", false, { rpc, stationCode: null });
    expect(heldSeatSessionId()).toBe("s-1");
    await vi.advanceTimersByTimeAsync(heartbeatPeriodMs(90) * 2);
    expect(calls.filter((name) => name === "heartbeat_conversation_seat")).toHaveLength(2);
    await releaseConversationSeat("hangup", { rpc });
    expect(calls.at(-1)).toBe("release_conversation_seat");
    await vi.advanceTimersByTimeAsync(heartbeatPeriodMs(90) * 3);
    expect(calls.filter((name) => name === "heartbeat_conversation_seat")).toHaveLength(2);
  });

  it("a new call releases the previous call's seat first", async () => {
    const rpc = vi.fn(async (name: string, _args: Record<string, unknown>) => ({ data: name === "acquire_conversation_seat" ? enforced("voice") : null, error: null }));
    await acquireConversationSeat("s-1", false, { rpc, stationCode: null });
    await acquireConversationSeat("s-2", false, { rpc, stationCode: null });
    expect(rpc.mock.calls.map(([name, args]) => [name, (args as { p_session_id: string }).p_session_id])).toEqual([
      ["acquire_conversation_seat", "s-1"],
      ["release_conversation_seat", "s-1"],
      ["acquire_conversation_seat", "s-2"],
    ]);
  });

  it("a late release lands before the next call of the same experience asks for its seat", async () => {
    const order: string[] = [];
    let finishRelease!: () => void;
    const rpc = vi.fn(async (name: string) => {
      order.push(name);
      if (name === "release_conversation_seat") {
        await new Promise<void>((resolve) => { finishRelease = resolve; });
        order.push("released");
        return { data: null, error: null };
      }
      return { data: enforced("video"), error: null };
    });
    await acquireConversationSeat("s-1", true, { rpc, stationCode: null });
    const release = releaseConversationSeat("call_end", { rpc });
    const second = acquireConversationSeat("s-1", true, { rpc, stationCode: null });
    await vi.advanceTimersByTimeAsync(0);
    finishRelease();
    await Promise.all([release, second]);
    expect(order).toEqual(["acquire_conversation_seat", "release_conversation_seat", "released", "acquire_conversation_seat"]);
    expect(heldSeatSessionId()).toBe("s-1");
  });

  it("a server error never blocks the call and holds nothing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rpc = vi.fn(async () => ({ data: null, error: { message: "function does not exist" } }));
    expect(await acquireConversationSeat("s-3", true, { rpc, stationCode: null }))
      .toMatchObject({ enforced: false, granted: "video", reason: "unavailable" });
    expect(heldSeatSessionId()).toBeNull();
    warn.mockRestore();
  });

  it("sends the kept station code", async () => {
    const rpc = vi.fn(async (_name: string, _args: Record<string, unknown>) => ({ data: enforced("video", "station"), error: null }));
    await acquireConversationSeat("s-4", true, { rpc, stationCode: "abcdef0123456789abcdef0123456789" });
    expect(rpc).toHaveBeenCalledWith("acquire_conversation_seat", {
      p_session_id: "s-4", p_wants_video: true, p_station_code: "abcdef0123456789abcdef0123456789",
    });
  });
});

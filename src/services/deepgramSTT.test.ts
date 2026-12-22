import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authenticatedFunctionFetch = vi.hoisted(() => vi.fn());

vi.mock("./latencyTelemetry", () => ({ recordAudioLatency: vi.fn() }));
vi.mock("./gameAuth", () => ({ authenticatedFunctionFetch }));
const usage = vi.hoisted(() => ({ create: vi.fn(), add: vi.fn(), stop: vi.fn() }));
vi.mock("./usageMeter", () => ({ createUsageMeter: usage.create.mockReturnValue(usage) }));

import {
  buildDeepgramWebSocketUrl,
  getDeepgramToken,
  getDeepgramWebSocketProtocols,
  DeepgramSTT,
} from "./deepgramSTT";

describe("Deepgram token diagnostics", () => {
  beforeEach(() => authenticatedFunctionFetch.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("reports capture readiness only after a delayed WebSocket opens and recording starts", async () => {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({ key: "temporary-jwt" })));
    const milestones: string[] = [];
    const startRecording = vi.fn(() => milestones.push("recorder_started"));
    const sockets: TestSocket[] = [];
    class TestSocket {
      static OPEN = 1;
      readyState = 0;
      onopen?: () => void;
      constructor() { sockets.push(this); }
      close() { this.readyState = 3; }
    }
    class TestRecorder {
      static isTypeSupported() { return true; }
      state = "recording";
      start = startRecording;
      stop() { this.state = "inactive"; }
    }
    vi.stubGlobal("WebSocket", TestSocket);
    vi.stubGlobal("MediaRecorder", TestRecorder);
    const stopTrack = vi.fn();
    const stt = new DeepgramSTT(vi.fn(), {
      initialStream: { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream,
      onVoiceObservation: (name) => milestones.push(name),
    });
    try {
      await stt.start();
      expect(milestones).toEqual([]);
      expect(startRecording).not.toHaveBeenCalled();
      sockets[0].readyState = TestSocket.OPEN;
      sockets[0].onopen!();
      expect(milestones).toEqual(["recorder_started", "capture_started", "capture_ready"]);
      expect(startRecording).toHaveBeenCalledWith(150);
    } finally { stt.stop(); }
    expect(stopTrack).toHaveBeenCalledOnce();
  });

  it("keeps the recorder paused when paused before the connection opens, so the header is not lost", async () => {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({ key: "temporary-jwt" })));
    let socket: { readyState: number; onopen?: () => void } | undefined;
    const calls: string[] = [];
    const keepSocket = (instance: typeof socket) => { socket = instance; };
    vi.stubGlobal("WebSocket", class { static OPEN = 1; readyState = 0; constructor() { keepSocket(this); } send() {} close() {} });
    vi.stubGlobal("MediaRecorder", class {
      static isTypeSupported() { return true; }
      state = "inactive";
      start() { this.state = "recording"; calls.push("start"); }
      pause() { this.state = "paused"; calls.push("pause"); }
      resume() { this.state = "recording"; calls.push("resume"); }
      stop() { this.state = "inactive"; }
    });
    const stt = new DeepgramSTT(vi.fn(), { initialStream: { getTracks: () => [] } as unknown as MediaStream });
    try {
      await stt.start();
      stt.pause();
      socket!.readyState = 1;
      socket!.onopen!();
      expect(calls).toEqual(["start", "pause"]);
      stt.resume();
      expect(calls).toEqual(["start", "pause", "resume"]);
    } finally { stt.stop(); }
  });

  it("measures the audio sent, never a pause between two chunks", async () => {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({ key: "temporary-jwt" })));
    let socket: { readyState: number; onopen?: () => void } | undefined;
    let recorder: { ondataavailable?: ((event: { data: Blob }) => void) | null } | undefined;
    const keepSocket = (instance: typeof socket) => { socket = instance; };
    const keepRecorder = (instance: object) => { recorder = instance; };
    vi.stubGlobal("WebSocket", class { static OPEN = 1; readyState = 0; constructor() { keepSocket(this); } send() {} close() {} });
    vi.stubGlobal("MediaRecorder", class { static isTypeSupported() { return true; } state = "recording"; constructor() { keepRecorder(this); } start() {} stop() {} });
    const now = vi.spyOn(performance, "now").mockReturnValue(1_000);
    usage.add.mockClear(); usage.stop.mockClear();
    const stt = new DeepgramSTT(vi.fn(), { initialStream: { getTracks: () => [] } as unknown as MediaStream });
    try {
      await stt.start();
      socket!.readyState = 1;
      socket!.onopen!();
      const chunk = (at: number, text = "x") => { now.mockReturnValue(at); recorder!.ondataavailable!({ data: new Blob([text]) }); };
      chunk(1_150);
      chunk(1_300);
      chunk(61_300);
      chunk(61_450, "");
      expect(usage.add.mock.calls.map(([ms]) => ms)).toEqual([150, 150, 500]);
    } finally { stt.stop(); now.mockRestore(); }
    expect(usage.stop).toHaveBeenCalledOnce();
  });

  it("turns an upstream grant permission failure into an actionable message", async () => {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({
      code: "DEEPGRAM_GRANT_PERMISSION",
      error: "Deepgram API key needs Member permission for temporary tokens",
    }), { status: 502, headers: { "Content-Type": "application/json" } }));

    await expect(getDeepgramToken()).rejects.toThrow(/permission Member/i);
  });

  it("authenticates temporary JWTs with the Bearer WebSocket subprotocol", () => {
    expect(getDeepgramWebSocketProtocols("temporary-jwt")).toEqual([
      "bearer",
      "temporary-jwt",
    ]);
  });

  it("uses the shared nova-3 baseline when the proxy omits optional metadata", async () => {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({
      key: "temporary-jwt",
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    await expect(getDeepgramToken()).resolves.toEqual({
      key: "temporary-jwt",
      model: "nova-3",
      language: "multi",
    });
  });

  it("builds the live stream from the effective token configuration", () => {
    const url = new URL(buildDeepgramWebSocketUrl({ model: "nova-3", language: "fr" }));

    expect(url.origin + url.pathname).toBe("wss://api.deepgram.com/v1/listen");
    expect(url.searchParams.get("model")).toBe("nova-3");
    expect(url.searchParams.get("language")).toBe("fr");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
    expect(url.searchParams.get("interim_results")).toBe("true");
    expect(url.searchParams.get("endpointing")).toBe("false");
    expect(url.searchParams.getAll("keyterm")).toEqual([]);
  });

  it("hears every language with the three hints, also when nothing is set", () => {
    for (const language of ["multi", "auto", ""]) {
      const url = new URL(buildDeepgramWebSocketUrl({ model: "nova-3", language }));
      expect(url.searchParams.get("language")).toBe("multi");
      expect(url.searchParams.getAll("language_hint")).toEqual(["fr", "en", "de"]);
    }
  });

  it("keeps an explicit single language and does not add hints", () => {
    const url = new URL(buildDeepgramWebSocketUrl({ model: "nova-3", language: "en-US" }));
    expect(url.searchParams.get("language")).toBe("en-US");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
  });

  it("hints \"D'accord\" while every language is heard, once and within the 100-term limit", () => {
    const keytermsFor = (language: string, keyterms?: string[]) =>
      new URL(buildDeepgramWebSocketUrl({ model: "nova-3", language }, { keyterms })).searchParams.getAll("keyterm");
    expect(keytermsFor("multi")).toEqual(["D'accord"]);
    expect(keytermsFor("multi", ["Louise", "D'accord"])).toEqual(["D'accord", "Louise"]);
    expect(keytermsFor("multi", Array.from({ length: 150 }, (_, i) => `term${i}`))).toHaveLength(100);
    expect(keytermsFor("en-GB", ["Louise"])).toEqual(["Louise"]);
  });

  it("appends each dictionary term as a repeated keyterm query param", () => {
    const url = new URL(
      buildDeepgramWebSocketUrl(
        { model: "nova-3", language: "fr" },
        { keyterms: ["Ava", "Protogyny", "Ulrich Fischer", "  ", ""] },
      ),
    );
    expect(url.searchParams.getAll("keyterm")).toEqual([
      "Ava",
      "Protogyny",
      "Ulrich Fischer",
    ]);
  });

  it("caps keyterms at Deepgram's 100-term limit", () => {
    const terms = Array.from({ length: 150 }, (_, i) => `term${i}`);
    const url = new URL(
      buildDeepgramWebSocketUrl({ model: "nova-3", language: "fr" }, { keyterms: terms }),
    );
    expect(url.searchParams.getAll("keyterm")).toHaveLength(100);
  });
});


describe("Deepgram delayed microphone tail", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it.each([false, true])("waits for the tail response with a post-flush interim=%s", async (postFlushInterim) => {
    vi.useFakeTimers();
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({ key: "temporary" })));
    const sockets: Socket[] = [];
    class Socket {
      static OPEN = 1; readyState = 1;
      onopen?: () => void; onmessage?: (event: MessageEvent) => void;
      sent: unknown[] = [];
      constructor() { sockets.push(this); }
      send(value: unknown) { this.sent.push(value); }
      close() { this.readyState = 3; }
      message(value: unknown) { this.onmessage?.({ data: JSON.stringify(value) } as MessageEvent); }
    }
    class Recorder extends EventTarget {
      static isTypeSupported() { return true; }
      state = "recording"; ondataavailable?: (event: { data: Blob }) => void;
      start() {} stop() { this.state = "inactive"; }
      requestData() { const data = new Blob(["last syllables"]); this.ondataavailable?.({ data }); this.dispatchEvent(new Event("dataavailable")); }
    }
    vi.stubGlobal("WebSocket", Socket); vi.stubGlobal("MediaRecorder", Recorder);
    const text = vi.fn();
    const stt = new DeepgramSTT(text, { initialStream: { getTracks: () => [{ stop() {} }] } as unknown as MediaStream });
    stt.setManualMode(true); await stt.start(); const ws = sockets[0]; ws.onopen?.();
    await vi.advanceTimersByTimeAsync(10);
    ws.message({ type: "Results", is_final: false, channel: { alternatives: [{ transcript: "Je voudrais comprendre" }] } });
    const flush = stt.flush(); await vi.advanceTimersByTimeAsync(100);
    if (postFlushInterim) ws.message({ type: "Results", is_final: false, channel: { alternatives: [{ transcript: "Je voudrais comprendre le" }] } });
    await vi.advanceTimersByTimeAsync(500);
    expect(text.mock.calls.filter(([, final]) => final)).toEqual([]);
    ws.message({ type: "Results", is_final: true, from_finalize: true, channel: { alternatives: [{ transcript: "Je voudrais comprendre le dernier mot" }] } });
    await vi.advanceTimersByTimeAsync(25); await flush;
    expect(text.mock.calls.at(-1)).toEqual(["Je voudrais comprendre le dernier mot", true]);
    expect(ws.sent[0]).toBeInstanceOf(Blob); expect(ws.sent[1]).toBe(JSON.stringify({ type: "Finalize" })); stt.stop();
  });
});

describe("Deepgram phrase on demand (memory search only)", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  const open = async () => {
    vi.useFakeTimers();
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({ key: "temporary" })));
    const sockets: Socket[] = [];
    class Socket {
      static OPEN = 1; readyState = 1;
      onopen?: () => void; onmessage?: (event: MessageEvent) => void;
      sent: unknown[] = [];
      constructor() { sockets.push(this); }
      send(value: unknown) { this.sent.push(value); }
      close() { this.readyState = 3; }
      results(transcript: string, flags: { is_final?: boolean; from_finalize?: boolean } = {}) {
        this.onmessage?.({ data: JSON.stringify({ type: "Results", ...flags, channel: { alternatives: [{ transcript }] } }) } as MessageEvent);
      }
    }
    class Recorder extends EventTarget {
      static isTypeSupported() { return true; }
      state = "recording"; ondataavailable?: (event: { data: Blob }) => void;
      start() {} stop() { this.state = "inactive"; }
      requestData() { this.dispatchEvent(new Event("dataavailable")); }
    }
    vi.stubGlobal("WebSocket", Socket); vi.stubGlobal("MediaRecorder", Recorder);
    const heard: Array<[string, boolean] | [string]> = [];
    const stt = new DeepgramSTT((value, final) => heard.push([value, final]), {
      initialStream: { getTracks: () => [{ stop() {} }] } as unknown as MediaStream,
      onPhraseSoFar: (value) => heard.push([value]),
    });
    stt.setManualMode(true); await stt.start(); sockets[0].onopen?.();
    await vi.advanceTimersByTimeAsync(10);
    const ws = sockets[0];
    const finalizes = () => ws.sent.filter((value) => value === JSON.stringify({ type: "Finalize" })).length;
    return { stt, ws, heard, finalizes };
  };

  it("gives the whole phrase without ending the turn, and keeps the rest of the sentence", async () => {
    const { stt, ws, heard, finalizes } = await open();
    ws.results("Et comment tu");
    stt.requestPhraseSoFar(); stt.requestPhraseSoFar();
    expect(finalizes()).toBe(1);
    ws.results("Et comment tu t'es senti ?", { is_final: true, from_finalize: true });
    expect(heard.slice(1)).toEqual([["Et comment tu t'es senti ?", false], ["Et comment tu t'es senti ?"]]);
    ws.results("à ce moment-là"); // the player goes on
    const flush = stt.flush(); await vi.advanceTimersByTimeAsync(50);
    ws.results("à ce moment-là ?", { is_final: true, from_finalize: true });
    await vi.advanceTimersByTimeAsync(50); await flush;
    expect(heard.at(-1)).toEqual(["Et comment tu t'es senti ? à ce moment-là ?", true]);
    stt.stop();
  });

  it("does not take the search answer for the turn's acknowledgement", async () => {
    const { stt, ws, heard, finalizes } = await open();
    ws.results("Pourquoi");
    stt.requestPhraseSoFar();
    const flush = stt.flush(); await vi.advanceTimersByTimeAsync(100);
    expect(finalizes()).toBe(1); // the turn's own Finalize waits for the pending answer
    ws.results("Pourquoi es-tu", { is_final: true, from_finalize: true });
    await vi.advanceTimersByTimeAsync(100);
    expect(finalizes()).toBe(2);
    expect(heard.some(([, final]) => final === true)).toBe(false);
    ws.results("parti ?", { is_final: true, from_finalize: true });
    await vi.advanceTimersByTimeAsync(50); await flush;
    expect(heard.at(-1)).toEqual(["Pourquoi es-tu parti ?", true]);
    stt.stop();
  });

  it("gives up an unanswered request and still drops an unasked finalize result", async () => {
    const { stt, ws, heard, finalizes } = await open();
    ws.results("tardif", { is_final: true, from_finalize: true });
    expect(heard).toEqual([]);
    ws.results("Tu habitais");
    stt.requestPhraseSoFar();
    const flush = stt.flush(); await vi.advanceTimersByTimeAsync(700);
    expect(finalizes()).toBe(2);
    ws.results("Tu habitais où ?", { is_final: true, from_finalize: true });
    await vi.advanceTimersByTimeAsync(50); await flush;
    expect(heard.at(-1)).toEqual(["Tu habitais où ?", true]);
    stt.stop();
  });

  it("keeps the last words the player saw when the settled text only drops them", async () => {
    const { stt, ws, heard } = await open();
    ws.results("Et pourquoi il y avait toutes ces armes");
    const flush = stt.flush(); await vi.advanceTimersByTimeAsync(50);
    ws.results("Et pourquoi il y avait toutes ces", { is_final: true, from_finalize: true });
    await vi.advanceTimersByTimeAsync(50); await flush;
    expect(heard.at(-1)).toEqual(["Et pourquoi il y avait toutes ces armes", true]);
    stt.resume();
    ws.results("Et le chien");
    const next = stt.flush(); await vi.advanceTimersByTimeAsync(50);
    ws.results("Et le chat ?", { is_final: true, from_finalize: true }); // a real correction wins
    await vi.advanceTimersByTimeAsync(50); await next;
    expect(heard.at(-1)).toEqual(["Et le chat ?", true]);
    stt.stop();
  });
});

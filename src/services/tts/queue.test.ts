import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/tts", () => ({
  generateSpeech: vi.fn(),
  playAudioBlob: vi.fn(),
  // null = provider without streaming → the queue takes the classic blob path.
  tryCreateStreamingPlayback: vi.fn(() => null),
}));

import { generateSpeech, playAudioBlob, tryCreateStreamingPlayback } from "@/services/tts";
import { TTSQueue } from "@/services/tts/queue";

describe("TTSQueue drain status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports played segments when generation and playback succeed", async () => {
    vi.mocked(generateSpeech).mockResolvedValue(new Blob(["audio"], { type: "audio/mpeg" }));
    vi.mocked(playAudioBlob).mockImplementation(async (_blob, onPlaybackStart) => {
      onPlaybackStart?.(0);
      return { status: "played", playbackStartMs: 0, playbackTotalMs: 0 };
    });
    const queue = new TTSQueue();

    queue.enqueue("Bonjour.");
    const result = await queue.drain();

    expect(result).toEqual({
      status: "played",
      playedSegments: 1,
      failedSegments: 0,
      generatedSegments: 1,
      playbackStartMs: 0,
      playbackTotalMs: 0,
      firstPlaybackStartMs: expect.any(Number),
      generationWallMs: expect.any(Number),
    });
  });

  it("marks later sentences of a reply as continuations so the audio tag is not repeated", async () => {
    vi.mocked(generateSpeech).mockResolvedValue(new Blob(["audio"], { type: "audio/mpeg" }));
    vi.mocked(playAudioBlob).mockResolvedValue({ status: "played", playbackStartMs: 0, playbackTotalMs: 0 });
    const queue = new TTSQueue();
    const performance = { emotion: "urgent", intensity: 1, source: "speech_state", actingNl: "x" } as const;

    queue.enqueue("Première phrase.", { performance });
    queue.enqueue("Deuxième phrase.", { performance });
    await queue.drain();

    const calls = vi.mocked(generateSpeech).mock.calls;
    expect(calls[0][1]?.performance?.continuation).toBeUndefined();
    expect(calls[1][1]?.performance?.continuation).toBe(true);
  });

  it("reports failure instead of hiding playback errors", async () => {
    vi.mocked(generateSpeech).mockResolvedValue(new Blob(["audio"], { type: "audio/mpeg" }));
    vi.mocked(playAudioBlob).mockRejectedValue(new Error("Audio playback failed"));
    const queue = new TTSQueue();

    queue.enqueue("Bonjour.");
    const result = await queue.drain();

    expect(result.status).toBe("failed");
    expect(result.failedSegments).toBe(1);
    expect(result.error?.message).toContain("Audio playback failed");
  });

  it("aborts in-flight generation when the owning turn is cancelled", async () => {
    vi.mocked(generateSpeech).mockImplementation((_text, options) => new Promise((_resolve, reject) => {
      options?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
    }));
    const queue = new TTSQueue();

    queue.enqueue("Bonjour.");
    await Promise.resolve();
    queue.cancel();
    const result = await queue.drain();

    expect(result.status).toBe("cancelled");
    expect(vi.mocked(generateSpeech).mock.calls[0][1]?.signal?.aborted).toBe(true);
  });

  it("limits parallel generation to two segments while keeping playback ordered", async () => {
    const resolvers: Array<(blob: Blob) => void> = [];
    let active = 0;
    let maxActive = 0;
    vi.mocked(generateSpeech).mockImplementation(() => new Promise<Blob>((resolve) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      resolvers.push((blob) => {
        active -= 1;
        resolve(blob);
      });
    }));
    vi.mocked(playAudioBlob).mockResolvedValue({ status: "played", playbackStartMs: 0, playbackTotalMs: 0 });
    const queue = new TTSQueue({ maxConcurrentGenerations: 2 });

    for (const text of ["Première phrase.", "Deuxième phrase.", "Troisième phrase.", "Quatrième phrase."]) {
      queue.enqueue(text);
    }
    const drained = queue.drain();

    await vi.waitFor(() => expect(vi.mocked(generateSpeech)).toHaveBeenCalledTimes(2));
    resolvers[0](new Blob(["one"]));
    await vi.waitFor(() => expect(vi.mocked(generateSpeech)).toHaveBeenCalledTimes(3));
    resolvers[1](new Blob(["two"]));
    await vi.waitFor(() => expect(vi.mocked(generateSpeech)).toHaveBeenCalledTimes(4));
    resolvers[2](new Blob(["three"]));
    resolvers[3](new Blob(["four"]));

    await expect(drained).resolves.toMatchObject({ status: "played", playedSegments: 4 });
    expect(maxActive).toBe(2);
  });

  it("plays streaming handles sequentially, opening each gate in turn", async () => {
    const openOrder: string[] = [];
    const makeHandle = (label: string) => {
      let resolveFinished!: (v: { playbackTotalMs: number }) => void;
      const finished = new Promise<{ playbackTotalMs: number }>((res) => { resolveFinished = res; });
      return {
        handle: {
          open: vi.fn(() => openOrder.push(label)),
          started: Promise.resolve(),
          finished,
          generationDone: Promise.resolve({ provider: "gradium", transport: "websocket" }),
          cancel: vi.fn(),
        },
        endPlayback: () => resolveFinished({ playbackTotalMs: 100 }),
      };
    };
    const first = makeHandle("first");
    const second = makeHandle("second");
    const handles = [first, second];
    vi.mocked(tryCreateStreamingPlayback).mockImplementation(() => handles.shift()!.handle as never);

    const queue = new TTSQueue();
    queue.enqueue("Première phrase.");
    queue.enqueue("Deuxième phrase.");
    const drained = queue.drain();

    await vi.waitFor(() => expect(openOrder).toEqual(["first"]));
    expect(second.handle.open).not.toHaveBeenCalled();
    first.endPlayback();
    await vi.waitFor(() => expect(openOrder).toEqual(["first", "second"]));
    second.endPlayback();

    await expect(drained).resolves.toMatchObject({ status: "played", playedSegments: 2, generatedSegments: 2 });
    expect(vi.mocked(generateSpeech)).not.toHaveBeenCalled();
  });
});

describe("TTSQueue soft stop (interruption douce)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tryCreateStreamingPlayback).mockReset();
    vi.mocked(tryCreateStreamingPlayback).mockReturnValue(null);
  });

  /** Blob playback that only ends when `end()` is called, or when its signal aborts. */
  function controllablePlayback() {
    const ends: Array<() => void> = [];
    vi.mocked(generateSpeech).mockResolvedValue(new Blob(["audio"], { type: "audio/mpeg" }));
    vi.mocked(playAudioBlob).mockImplementation((_blob, onPlaybackStart, signal) => new Promise((resolve, reject) => {
      onPlaybackStart?.(0);
      ends.push(() => resolve({ status: "played", playbackStartMs: 0, playbackTotalMs: 5 }));
      signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
    }));
    return ends;
  }

  it("lets the sentence being heard finish, drops the next ones, and reports only what was heard", async () => {
    const ends = controllablePlayback();
    const queue = new TTSQueue();
    queue.enqueue("Première phrase.");
    queue.enqueue("Deuxième phrase.");
    queue.enqueue("Troisième phrase.");
    await vi.waitFor(() => expect(ends).toHaveLength(1));

    const stopped = queue.softStop(5_000);
    ends[0]();
    await stopped;
    const result = await queue.drain();

    expect(vi.mocked(playAudioBlob)).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("cancelled");
    expect(result.playedSegments).toBe(1);
    expect(result.failedSegments).toBe(0);
    expect(result.soft).toEqual({ heardTexts: ["Première phrase."], cutMidSegment: false });
  });

  it("cuts the sentence at the cap and does not count it as heard", async () => {
    controllablePlayback();
    const queue = new TTSQueue();
    queue.enqueue("Une très longue phrase qui ne finit pas.");
    await vi.waitFor(() => expect(vi.mocked(playAudioBlob)).toHaveBeenCalledTimes(1));

    const started = performance.now();
    const stopped = queue.softStop(40);
    await stopped;
    const result = await queue.drain();

    expect(performance.now() - started).toBeGreaterThanOrEqual(35);
    expect(result.status).toBe("cancelled");
    expect(result.failedSegments).toBe(0);
    expect(result.soft).toEqual({ heardTexts: [], cutMidSegment: true });
  });

  it("fades a streamed sentence out at the cap when the handle can ramp", async () => {
    const fade = vi.fn();
    const cancel = vi.fn();
    let rejectFinished!: (e: unknown) => void;
    const finished = new Promise<{ playbackTotalMs: number }>((_res, rej) => { rejectFinished = rej; });
    finished.catch(() => {});
    vi.mocked(tryCreateStreamingPlayback).mockReturnValue({
      open: vi.fn(), started: Promise.resolve(), finished,
      generationDone: new Promise(() => {}),
      fadeOutAndCancel: (ms: number) => { fade(ms); rejectFinished(new DOMException("aborted", "AbortError")); },
      cancel,
    } as never);
    const queue = new TTSQueue();
    queue.enqueue("Phrase streamée.");
    await vi.waitFor(() => expect(vi.mocked(tryCreateStreamingPlayback)).toHaveBeenCalled());
    await new Promise(r => setTimeout(r, 10));

    await queue.softStop(20, 150);
    const result = await queue.drain();

    expect(fade).toHaveBeenCalledWith(150);
    expect(cancel).not.toHaveBeenCalled();
    expect(result.failedSegments).toBe(0);
    expect(result.soft?.cutMidSegment).toBe(true);
  });

  it("cancels at once when nothing is playing yet", async () => {
    vi.mocked(generateSpeech).mockImplementation(() => new Promise(() => {}));
    const queue = new TTSQueue();
    queue.enqueue("Pas encore audible.");
    await queue.softStop(2_000);
    const result = await queue.drain();
    expect(result.status).toBe("cancelled");
    expect(result.playedSegments).toBe(0);
    expect(vi.mocked(playAudioBlob)).not.toHaveBeenCalled();
  });

  it("a hard cancel still stops immediately, also after a soft stop (hang-up)", async () => {
    controllablePlayback();
    const queue = new TTSQueue();
    queue.enqueue("Phrase en cours.");
    await vi.waitFor(() => expect(vi.mocked(playAudioBlob)).toHaveBeenCalledTimes(1));
    const stopped = queue.softStop(60_000);
    queue.cancel();
    await stopped;
    const result = await queue.drain();
    expect(result.status).toBe("cancelled");
    expect(result.failedSegments).toBe(0);
  });
});

describe("TTSQueue hard cut", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.mocked(tryCreateStreamingPlayback).mockReturnValue(null); });

  it("reports only the segments heard to their end", async () => {
    vi.mocked(generateSpeech).mockResolvedValue(new Blob(["audio"], { type: "audio/mpeg" }));
    let second!: () => void;
    const secondStarted = new Promise<void>((resolve) => { second = resolve; });
    vi.mocked(playAudioBlob)
      .mockImplementationOnce(async () => ({ status: "played", playbackStartMs: 0, playbackTotalMs: 0 }))
      .mockImplementationOnce((_blob, _start, signal) => new Promise((_resolve, reject) => {
        second();
        signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
      }));
    const queue = new TTSQueue();
    queue.enqueue("Première phrase.");
    queue.enqueue("Deuxième phrase.");
    await secondStarted;
    queue.cancel();
    const result = await queue.drain();
    expect(result.status).toBe("cancelled");
    expect(result.heardSegments).toEqual(["Première phrase."]);
  });
});

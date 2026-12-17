import { describe, expect, it, vi } from "vitest";
import type { FusedRAGQueryDetailed, SouvenirSearch } from "@/services/ragQueryFusion";
import { createSouvenirPrefetcher, createVoiceStopTrigger, souvenirSearchKey, startAfterSilence } from "@/services/souvenirPrefetch";

const search = (question: string, signal?: AbortSignal): SouvenirSearch => ({
  question, recentContext: "Bonjour. Bonjour, je t'écoute.", matchCount: 4, matchThreshold: 0.3, fusion: true,
  options: { characterId: "c1", retrieveK: 30, rerank: true, rerankModel: "rerank-3", timeoutMs: 3500, signal },
});
const found = (id: string, extra: Partial<FusedRAGQueryDetailed> = {}) =>
  ({ matches: [{ id }], ...extra }) as unknown as FusedRAGQueryDetailed;

describe("souvenir prefetch", () => {
  it("gives the turn the early result without a second call when the search is the same", async () => {
    let clock = 1_000;
    const run = vi.fn(async (asked: SouvenirSearch) => found(asked.question));
    const prefetch = createSouvenirPrefetcher(run, () => clock);
    expect(prefetch.start(search("Tu te souviens de l'usine ?"), "s1")).toBe(true);
    clock += 760;
    const taken = await prefetch.take(search("Tu te souviens de l'usine ?", new AbortController().signal), "s1");
    expect(taken).toEqual({ result: found("Tu te souviens de l'usine ?"), status: "used", leadMs: 760 });
    expect(run).toHaveBeenCalledTimes(1);
    expect(prefetch.pending).toBe(false);
  });

  it("searches again when the final sentence differs, even by a comma", async () => {
    const run = vi.fn(async (asked: SouvenirSearch) => found(asked.question));
    const prefetch = createSouvenirPrefetcher(run);
    prefetch.start(search("Et l'usine"), "s1");
    const earlySignal = run.mock.calls[0][0].options.signal!;
    const taken = await prefetch.take(search("Et l'usine ?"), "s1");
    expect(taken.status).toBe("redone");
    expect(taken.leadMs).toBe(0);
    expect(taken.result).toEqual(found("Et l'usine ?"));
    expect(run).toHaveBeenCalledTimes(2);
    expect(earlySignal.aborted).toBe(true);
  });

  it("searches again when a parameter, the session or the character differs", async () => {
    const run = vi.fn(async (asked: SouvenirSearch) => found(asked.question));
    const prefetch = createSouvenirPrefetcher(run);
    prefetch.start(search("Et après ?"), "s1");
    expect((await prefetch.take({ ...search("Et après ?"), matchCount: 6 }, "s1")).status).toBe("redone");
    prefetch.start(search("Et après ?"), "s1");
    expect((await prefetch.take(search("Et après ?"), "s2")).status).toBe("redone");
    expect(souvenirSearchKey(search("a"), "s1")).not.toBe(souvenirSearchKey({ ...search("a"), fusion: false }, "s1"));
    expect(souvenirSearchKey(search("a"), "s1")).toBe(souvenirSearchKey(search("a", new AbortController().signal), "s1"));
  });

  it("does not count a failed or degraded early search: the turn runs its own", async () => {
    for (const early of [found("x", { error: "HTTP 500" }), found("x", { rerankError: "voyage" }),
      found("x", { fusion: { questionMatchIds: [], contextMatchIds: [], questionError: "timeout", contextError: null, questionServerMs: null } })]) {
      const run = vi.fn<(asked: SouvenirSearch) => Promise<FusedRAGQueryDetailed>>()
        .mockResolvedValueOnce(early).mockResolvedValueOnce(found("own"));
      const prefetch = createSouvenirPrefetcher(run);
      prefetch.start(search("Raconte"), "s1");
      expect(await prefetch.take(search("Raconte"), "s1")).toEqual({ result: found("own"), status: "redone", leadMs: 0, reason: "failed" });
    }
    const run = vi.fn<(asked: SouvenirSearch) => Promise<FusedRAGQueryDetailed>>()
      .mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(found("own"));
    const prefetch = createSouvenirPrefetcher(run);
    prefetch.start(search("Raconte"), "s1");
    expect((await prefetch.take(search("Raconte"), "s1")).result).toEqual(found("own"));
  });

  it("reports no early search when none was started", async () => {
    const run = vi.fn(async () => found("own"));
    expect(await createSouvenirPrefetcher(run).take(search("Bonjour"), "s1"))
      .toEqual({ result: found("own"), status: "absent", leadMs: 0, reason: "no_text" });
  });

  it("says why the early search did not serve", async () => {
    const run = vi.fn(async () => found("own"));
    const prefetch = createSouvenirPrefetcher(run);
    const why = async (early: string, turn: string) => {
      prefetch.start(search(early), "s1");
      return (await prefetch.take(search(turn), "s1")).reason;
    };
    expect(await why("La toute première fois,", "La toute première fois.")).toBe("mismatch_punctuation");
    expect(await why("Pourquoi tu avais", "Pourquoi tu avais si peur")).toBe("mismatch_words");
    prefetch.start(search("Je"), "s1");
    prefetch.cancel("text_changed");
    prefetch.note("voice_active");
    expect(await prefetch.take(search("Je voulais"), "s1")).toMatchObject({ status: "redone", reason: "text_changed" });
    prefetch.note("voice_active");
    expect(await prefetch.take(search("Je voulais"), "s1")).toMatchObject({ status: "absent", reason: "voice_active" });
  });

  it("waits for the voice to stop before starting", () => {
    vi.useFakeTimers();
    try {
      let quiet = 0;
      const start = vi.fn();
      const waiting = vi.fn();
      startAfterSilence(300, () => quiet, start, waiting);
      expect(waiting).toHaveBeenLastCalledWith("not_stable");
      vi.advanceTimersByTime(500);
      expect(start).not.toHaveBeenCalled();
      expect(waiting).toHaveBeenLastCalledWith("voice_active");
      quiet = 200;
      vi.advanceTimersByTime(50);
      expect(start).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(500);
      expect(start).toHaveBeenCalledTimes(1);
      const cancel = startAfterSilence(300, () => 1_000, start, waiting);
      cancel();
      vi.advanceTimersByTime(500);
      expect(start).toHaveBeenCalledTimes(1);
    } finally { vi.useRealTimers(); }
  });

  it("an abandoned early search is aborted and emits nothing", async () => {
    let release!: (value: FusedRAGQueryDetailed) => void;
    const run = vi.fn((_asked: SouvenirSearch) => new Promise<FusedRAGQueryDetailed>((resolve) => { release = resolve; }));
    const prefetch = createSouvenirPrefetcher(run);
    prefetch.start(search("Je voulais"), "s1");
    const signal = run.mock.calls[0][0].options.signal!;
    prefetch.cancel();
    expect(signal.aborted).toBe(true);
    expect(prefetch.pending).toBe(false);
    release(found("late"));
    await Promise.resolve();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("searches again after each pause of the player, and the finished sentence is served early", async () => {
    const run = vi.fn(async (asked: SouvenirSearch) => found(asked.question));
    const prefetch = createSouvenirPrefetcher(run);
    for (const pause of ["Max,", "Max, tu te souviens"]) {
      expect(prefetch.start(search(pause), "s1")).toBe(true);
      expect(prefetch.start(search(pause), "s1")).toBe(false); // same search already running
      prefetch.cancel("text_changed"); // the player went on
    }
    expect(prefetch.start(search("Max, tu te souviens de la ferme ?"), "s1")).toBe(true);
    expect(await prefetch.take(search("Max, tu te souviens de la ferme ?"), "s1"))
      .toMatchObject({ status: "used", result: found("Max, tu te souviens de la ferme ?") });
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("throws away at most three early searches per spoken block", async () => {
    const run = vi.fn(async (asked: SouvenirSearch) => found(asked.question));
    const prefetch = createSouvenirPrefetcher(run);
    for (const text of ["a", "b", "c"]) {
      expect(prefetch.start(search(text), "s1")).toBe(true);
      prefetch.cancel("text_changed");
    }
    expect(prefetch.start(search("d"), "s1")).toBe(false);
    expect(await prefetch.take(search("d"), "s1")).toMatchObject({ status: "redone", reason: "text_changed" });
    // The next block has its allowance back.
    expect(prefetch.start(search("Autre chose"), "s1")).toBe(true);
    prefetch.reset();
    expect(prefetch.start(search("Encore"), "s1")).toBe(true);
  });

  it("stops with the turn: an aborted turn does not receive the early result", async () => {
    const run = vi.fn((asked: SouvenirSearch) => new Promise<FusedRAGQueryDetailed>((_resolve, reject) => {
      asked.options.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    }));
    const prefetch = createSouvenirPrefetcher(run);
    prefetch.start(search("Dis-moi"), "s1");
    const turn = new AbortController();
    const taken = prefetch.take(search("Dis-moi", turn.signal), "s1");
    turn.abort(new Error("player-barge-in"));
    await expect(taken).rejects.toThrow("player-barge-in");
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("voice stop trigger", () => {
  it("asks once per voice stop, and again only after more voice", () => {
    const ask = vi.fn();
    const trigger = createVoiceStopTrigger(ask);
    trigger.signal(false, 0); // silence before any voice
    trigger.signal(true, 100);
    trigger.signal(false, 579); // a small pause before the last word must not split the sentence
    expect(ask).not.toHaveBeenCalled();
    trigger.signal(false, 580);
    trigger.signal(false, 900);
    expect(ask).toHaveBeenCalledTimes(1);
    trigger.signal(true, 1_000); // the player goes on
    trigger.signal(false, 1_480);
    expect(ask).toHaveBeenCalledTimes(2);
  });
});

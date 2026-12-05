import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRAGDetailed = vi.fn();
vi.mock("@/services/ragService", () => ({ queryRAGDetailed: (...args: unknown[]) => queryRAGDetailed(...args) }));

import { searchSouvenirs, type SouvenirSearch } from "./ragQueryFusion";

const result = (ids: string[], extra: Record<string, unknown> = {}) => ({
  matches: ids.map((id) => ({ id })), latencyMs: 400, serverLatencyMs: 380, error: undefined, ...extra,
});
const search = (extra: Partial<SouvenirSearch> = {}): SouvenirSearch => ({
  question: "Et l'hôtel ?", recentContext: "On parlait du lac.", matchCount: 4, matchThreshold: 0.35,
  options: { timeoutMs: 3_500 } as SouvenirSearch["options"], fusion: true, ...extra,
});
/** `context` answers the search that carries the recent context, `question` the other one. */
const answer = (context: unknown, question: unknown) =>
  queryRAGDetailed.mockImplementation(async (_question: string, recent: string) => (recent ? context : question));
const ids = (matches: Array<{ id: string }>) => matches.map((match) => match.id);

describe("searchSouvenirs", () => {
  beforeEach(() => queryRAGDetailed.mockReset());

  it("searches once, unchanged, when the setting is off", async () => {
    answer(result(["a"]), result(["z"]));
    const found = await searchSouvenirs(search({ fusion: false }));
    expect(queryRAGDetailed).toHaveBeenCalledTimes(1);
    expect(queryRAGDetailed.mock.calls[0].slice(0, 4)).toEqual(["Et l'hôtel ?", "On parlait du lac.", 4, 0.35]);
    expect(queryRAGDetailed.mock.calls[0][4]).toEqual({ timeoutMs: 3_500 });
    expect(found.fusion).toBeUndefined();
  });

  it("searches once on the first sentence, which has no context to differ from", async () => {
    answer(result(["a"]), result(["z"]));
    await searchSouvenirs(search({ recentContext: "" }));
    expect(queryRAGDetailed).toHaveBeenCalledTimes(1);
  });

  it("alternates both lists, the question alone first, without repeating a souvenir", async () => {
    answer(result(["lac", "hotel", "peter"]), result(["hotel", "abri", "lea"]));
    const found = await searchSouvenirs(search());
    expect(ids(found.matches)).toEqual(["hotel", "lac", "abri", "lea"]);
    expect(found.fusion).toMatchObject({ questionMatchIds: ["hotel", "abri", "lea"], contextMatchIds: ["lac", "hotel", "peter"] });
    expect(queryRAGDetailed.mock.calls.every((call) => (call[4] as { timeoutMs: number }).timeoutMs === 3_400)).toBe(true);
  });

  it("keeps the contextual results when the question alone finds nothing", async () => {
    answer(result(["lac", "hotel"]), result([]));
    expect(ids((await searchSouvenirs(search())).matches)).toEqual(["lac", "hotel"]);
  });

  it("uses the other search when one fails, without reporting a failed turn", async () => {
    answer(result([], { error: "timeout" }), result(["abri"]));
    const found = await searchSouvenirs(search());
    expect(ids(found.matches)).toEqual(["abri"]);
    expect(found.error).toBeUndefined();
    expect(found.fusion?.contextError).toBe("timeout");
  });

  it("reports the error when both fail", async () => {
    answer(result([], { error: "HTTP 500" }), result([], { error: "HTTP 429" }));
    const found = await searchSouvenirs(search());
    expect(found.matches).toEqual([]);
    expect(found.error).toBe("HTTP 500");
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  assertLoadEnvironment, BUDGET_CAP_USD, CostMeter, estimateTier, llmCost, parseTiers, percentile, planLines, reportMarkdown,
  requestName, seededRandom, summarizeTier, TIERS, turnCost, UNIT_COSTS, type LoadEvent,
} from "../../scripts/load/core";
import { PLAYER_LINES } from "../../scripts/load/lines";

const BASE = "https://example.supabase.co";
type Body = LoadEvent extends infer E ? E extends LoadEvent ? Omit<E, "player" | "at"> : never : never;
const event = (body: Body, player = 1) => ({ ...body, player, at: 0 }) as LoadEvent;
const turn = (over: Partial<Extract<LoadEvent, { kind: "turn" }>> = {}) => event({
  kind: "turn", turn: 1, ok: true, firstSoundMs: 1500, firstSegmentMs: 1200, ragMs: 300, llmMs: 900, gmMs: 4000, ragMatches: 4, fallback: null, error: null, ...over,
});
const request = (name: string, status: number, ms: number) => event({ kind: "request", name, status, ms });

describe("load test tiers and cost", () => {
  it("plays 1, 5, 10 then 20 callers, the last with 18 simulated voices and 2 human videos", () => {
    expect(TIERS.map((tier) => tier.size)).toEqual([1, 5, 10, 20]);
    for (const tier of TIERS) expect(tier.simulated + tier.humanVideos).toBe(tier.size);
    expect(TIERS.at(-1)).toMatchObject({ simulated: 18, humanVideos: 2 });
  });

  it("keeps the whole plan under the cap, high estimate included", () => {
    const high = TIERS.reduce((sum, tier) => sum + estimateTier(tier).high, 0);
    expect(high).toBeLessThan(BUDGET_CAP_USD);
    expect(planLines(TIERS).at(-1)).toContain("40.00 $");
  });

  it("counts the human video minutes in the last tier", () => {
    const tier = TIERS[3];
    const withoutVideo = estimateTier({ ...tier, humanVideos: 0 });
    expect(estimateTier(tier).expected - withoutVideo.expected).toBeCloseTo(2 * tier.minutes * UNIT_COSTS.videoMinute);
  });

  it("refuses an unknown tier", () => {
    expect(parseTiers("1,20").map((tier) => tier.size)).toEqual([1, 20]);
    expect(parseTiers(undefined)).toHaveLength(4);
    expect(parseTiers("10v")).toEqual([expect.objectContaining({ simulated: 8, humanVideos: 2 })]);
    expect(() => parseTiers("50")).toThrow(/Palier inconnu/);
  });

  it("prices an unknown feature above the known small ones, and never reads a non-LLM price as a feature", () => {
    expect(llmCost("prd4_chat")).toBe(UNIT_COSTS.prd4_chat);
    expect(llmCost("videoMinute")).toBe(UNIT_COSTS.otherLlm);
    expect(llmCost(undefined)).toBe(UNIT_COSTS.otherLlm);
  });
});

describe("cost meter", () => {
  it("replaces an estimate by the real cost instead of adding it", () => {
    const meter = new CostMeter();
    meter.set("llm:a", 0.005);
    meter.set("llm:a", 0.002);
    meter.set("tts:b", 0.01);
    expect(meter.total).toBeCloseTo(0.012);
  });

  it("stops before the cap, with room for the turns in flight", () => {
    const meter = new CostMeter(1);
    meter.set("a", 0.95);
    expect(meter.mustStop(0)).toBe(false);
    expect(meter.mustStop(18)).toBe(true);
    meter.set("b", 0.05);
    expect(meter.mustStop(0)).toBe(true);
  });

  it("refuses a tier whose high estimate would pass the cap, earlier spending included", () => {
    const meter = new CostMeter();
    const estimate = estimateTier(TIERS[3]);
    expect(meter.canStart(estimate)).toBe(true);
    meter.addFixed(BUDGET_CAP_USD - estimate.high + 0.01);
    expect(meter.canStart(estimate)).toBe(false);
    expect(() => meter.addFixed(-1)).toThrow();
  });

  it("ignores an unusable amount", () => {
    const meter = new CostMeter();
    meter.set("a", Number.NaN);
    meter.set("b", -3);
    expect(meter.total).toBe(0);
    expect(turnCost()).toBeGreaterThan(0.03);
  });
});

describe("environment guard", () => {
  it("accepts sandbox-ulrich only", () => {
    expect(() => assertLoadEnvironment("sandbox-ulrich", "sandbox-ulrich")).not.toThrow();
    for (const value of ["prod", "sandbox-romed", null, undefined, ""]) expect(() => assertLoadEnvironment("sandbox-ulrich", value)).toThrow(/arrêt/);
    expect(() => assertLoadEnvironment()).toThrow(/arrêt/);
  });
});

describe("request names", () => {
  it("separates the deferred cost calls from the character calls", () => {
    expect(requestName("POST", `${BASE}/functions/v1/proxy-llm`, JSON.stringify({ messages: [] }))).toBe("proxy-llm");
    expect(requestName("POST", `${BASE}/functions/v1/proxy-llm`, JSON.stringify({ _action: "get_generation_cost", generation_id: "g" }))).toBe("proxy-llm:cost");
  });

  it("names tables, procedures and authentication without identifiers", () => {
    expect(requestName("patch", `${BASE}/rest/v1/sessions?id=eq.123`)).toBe("PATCH sessions");
    expect(requestName("POST", `${BASE}/rest/v1/rpc/acquire_conversation_seat`)).toBe("rpc:acquire_conversation_seat");
    expect(requestName("POST", `${BASE}/auth/v1/signup`)).toBe("auth:signup");
    expect(requestName("GET", "https://api.example.com/x?token=secret")).toBe("api.example.com");
  });
});

describe("tier summary", () => {
  it("interpolates percentiles and keeps an empty series empty", () => {
    expect(percentile([10, 20, 30, 40], 0.5)).toBe(25);
    expect(percentile([5], 0.95)).toBe(5);
    expect(percentile([], 0.5)).toBeNull();
  });

  it("counts failures, fallbacks, 429 and refused places", () => {
    const summary = summarizeTier([
      turn(), turn({ firstSoundMs: 2500 }), turn({ ok: false, firstSoundMs: null, fallback: "timeout" }),
      request("proxy-llm", 200, 800), request("proxy-llm", 429, 50), request("PATCH sessions", 0, 3000),
      event({ kind: "seat", witness: false, granted: "voice", reason: "voice", occupancy: null }),
      event({ kind: "seat", witness: false, granted: null, reason: "voice_full", occupancy: null }, 2),
      event({ kind: "seat", witness: true, granted: null, reason: "voice_full", occupancy: null }, 19),
      event({ kind: "tts", ok: false, firstByteMs: null, characters: 10, error: "429" }),
      event({ kind: "cost", id: "llm:a", usd: 0.005, measured: false }), event({ kind: "cost", id: "llm:a", usd: 0.004, measured: true }),
    ]);
    expect(summary).toMatchObject({ turns: 3, turnsFailed: 1, fallbacks: 1, ttsFailed: 1, requestErrors: 2, rateLimited: 1,
      firstSound: { count: 2, medianMs: 2000 }, seats: { granted: 1, refused: 1, witnessRefused: true } });
    expect(summary.costUsd).toBeCloseTo(0.004);
    expect(summary.requests[0]).toMatchObject({ name: "proxy-llm", count: 2, errors: 1, rateLimited: 1 });
  });

  it("writes one row per tier, and says when the extra player was wrongly accepted", () => {
    const summary = summarizeTier([event({ kind: "seat", witness: true, granted: "voice", reason: "voice", occupancy: null }, 19)]);
    const report = reportMarkdown([{ tier: TIERS[3], summary, stopped: "plafond" }]);
    expect(report).toContain("| 20 | 0 |");
    expect(report).toContain("accepté, anormal");
    expect(report).toContain("Arrêté avant la fin : plafond");
  });
});

describe("simulated players", () => {
  it("keeps the same rhythm from one run to the next", () => {
    const [a, b, other] = [seededRandom(7), seededRandom(7), seededRandom(8)];
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect(other()).not.toBe(first[0]);
    for (const value of first) { expect(value).toBeGreaterThanOrEqual(0); expect(value).toBeLessThan(1); }
  });

  it("has enough distinct lines and never says goodbye", () => {
    for (const lines of Object.values(PLAYER_LINES)) {
      expect(new Set(lines).size).toBe(lines.length);
      expect(lines.length).toBeGreaterThanOrEqual(15);
      expect(lines.join(" ")).not.toMatch(/au revoir|à bientôt|à plus/i);
    }
  });
});

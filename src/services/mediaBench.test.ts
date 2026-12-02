import { describe, expect, it } from "vitest";
import {
  CORPUS_BENCH_CANDIDATES,
  MEDIA_BENCH_CANDIDATES,
  classifyMedia,
  estimateCorpusCostUsd,
  estimateMediaCostUsd,
  mediaSummaryMarkdown,
  summarizeCorpus,
  summarizeMedia,
  type MediaRecord,
} from "./mediaBench";
import { OPENROUTER_CATALOGUE_SNAPSHOT } from "../../supabase/functions/_shared/llmModels";

const record = (over: Partial<MediaRecord>): MediaRecord => ({
  candidate: "a", task: "describe", videoId: "v1", text: "Une femme marche.", finishReason: "stop",
  reasoningTokens: null, latencyMs: 4000, costUsd: 0.001, ...over,
});

describe("classifyMedia", () => {
  it("tells text, silence, thinking-truncated, plain empty and errors apart", () => {
    expect(classifyMedia(record({}))).toBe("ok");
    expect(classifyMedia(record({ task: "transcribe", text: " [AUCUNE PAROLE] " }))).toBe("no_speech");
    expect(classifyMedia(record({ text: "", finishReason: "length", reasoningTokens: 1200 }))).toBe("empty_truncated");
    expect(classifyMedia(record({ text: "", reasoningTokens: 300 }))).toBe("empty_truncated");
    expect(classifyMedia(record({ text: "", finishReason: "stop" }))).toBe("empty");
    expect(classifyMedia(record({ text: "", error: "llm_502" }))).toBe("error");
  });
});

describe("summarizeMedia", () => {
  it("groups per candidate and task, counting each outcome", () => {
    const rows = summarizeMedia([
      record({ text: "x".repeat(100), latencyMs: 3000 }),
      record({ text: "", finishReason: "length", reasoningTokens: 900, latencyMs: 9000 }),
      record({ task: "transcribe", text: "[AUCUNE PAROLE]" }),
    ]);
    const describeRow = rows.find((r) => r.task === "describe")!;
    expect(describeRow).toMatchObject({ calls: 2, ok: 1, emptyTruncated: 1, medianChars: 100, medianLatencyMs: 6000 });
    expect(rows.find((r) => r.task === "transcribe")).toMatchObject({ calls: 1, noSpeech: 1, ok: 0, medianChars: null });
    expect(mediaSummaryMarkdown(rows)).toContain("| a | describe | 2 | 1 | 0 | 1 |");
  });
});

describe("estimates", () => {
  it("stay in the cents for two short videos and grow with the thinking candidate", () => {
    const videos = [{ seconds: 10 }, { seconds: 10 }];
    const all = estimateMediaCostUsd(videos, MEDIA_BENCH_CANDIDATES, ["describe", "transcribe"]);
    expect(all).toBeGreaterThan(0);
    expect(all).toBeLessThan(0.05);
    const thinking = MEDIA_BENCH_CANDIDATES.filter((c) => c.id === "flash-lite-3.5");
    const plain = MEDIA_BENCH_CANDIDATES.filter((c) => c.id === "flash-lite-2.5");
    expect(estimateMediaCostUsd(videos, thinking, ["describe"])).toBeGreaterThan(estimateMediaCostUsd(videos, plain, ["describe"]));
  });

  it("estimates the corpus stage per 60-question batch", () => {
    const small = estimateCorpusCostUsd(60, 1500, CORPUS_BENCH_CANDIDATES);
    expect(estimateCorpusCostUsd(600, 1500, CORPUS_BENCH_CANDIDATES)).toBeGreaterThan(small * 5);
  });
});

describe("summarizeCorpus", () => {
  it("reports coverage, keep rate, retries and failures", () => {
    const [row] = summarizeCorpus([
      { candidate: "m", sent: 60, decided: 60, kept: 30, attempts: 1, latencyMs: 5000, costUsd: 0.002 },
      { candidate: "m", sent: 60, decided: 54, kept: 27, attempts: 2, latencyMs: 9000, costUsd: 0.003 },
      { candidate: "m", sent: 60, decided: 0, kept: 0, attempts: 2, latencyMs: 1000, costUsd: null, error: "invalid" },
    ]);
    expect(row).toMatchObject({ batches: 3, failures: 1, coverage: 95, keepRate: 50, retries: 1, medianLatencyMs: 5000, costUsd: 0.005 });
  });
});

describe("candidates", () => {
  it("are all in the checked OpenRouter catalogue snapshot", () => {
    for (const candidate of [...MEDIA_BENCH_CANDIDATES, ...CORPUS_BENCH_CANDIDATES]) {
      expect(OPENROUTER_CATALOGUE_SNAPSHOT).toContain(candidate.model);
    }
  });
});

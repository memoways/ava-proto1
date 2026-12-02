import { describe, expect, it } from "vitest";
import { DEFAULT_QUESTIONNAIRE_SCORE_MODEL } from "./settingsService";
import { corpusFromV1, estimateCostUsd, SCORE_BENCH_CANDIDATES, summarize, summaryMarkdown } from "./questionnaireScoreBench";

const rows = [{
  id: "abcdef1234",
  questionnaire_responses: {
    version: "conversational-v1",
    dimensions: {
      fluidity: { question: "Q", answer: "Fluide.", follow_up: { question: "Pourquoi ?", answer: "Réponses rapides." }, score: "4" },
      interest: { question: "Q", answer: "Bof", follow_up: null, score: null },
      immersion: { question: "Q", answer: "  ", score: 3 },
      unknown: { question: "Q", answer: "x", score: 2 },
    },
  },
}, { id: "zz", questionnaire_responses: { version: "conversational-v2" } }];

describe("modèle par défaut de la note inférée", () => {
  it("n'est pas le modèle retiré d'OpenRouter et reste un candidat du banc", () => {
    expect(DEFAULT_QUESTIONNAIRE_SCORE_MODEL).not.toBe("google/gemini-2.5-flash");
    expect(SCORE_BENCH_CANDIDATES.map((c) => c.model)).toContain(DEFAULT_QUESTIONNAIRE_SCORE_MODEL);
  });
});

describe("banc de la note inférée", () => {
  it("garde seulement les réponses v1 notées par le participant, avec leur relance", () => {
    expect(corpusFromV1(rows)).toEqual([{
      id: "abcdef12:fluidity", dimension: "interface", question: "Q", truth: 4,
      text: "Fluide.\n\nRelance — Pourquoi ?\nRéponses rapides.",
    }]);
  });

  it("mesure proposées, exactes, ±1, échecs et écart moyen", () => {
    const summary = summarize([
      { candidate: "a", itemId: "1", truth: 4, result: { score: 4, confidence: 0.9 }, latencyMs: 100, costUsd: 0.001 },
      { candidate: "a", itemId: "2", truth: 2, result: { score: 3, confidence: 0.8 }, latencyMs: 300, costUsd: 0.001 },
      { candidate: "a", itemId: "3", truth: 5, result: { score: 2, confidence: 0.3 }, latencyMs: 200, costUsd: null },
      { candidate: "a", itemId: "4", truth: 3, result: null, latencyMs: 50, costUsd: null },
    ]);
    expect(summary).toEqual([{ candidate: "a", calls: 4, failures: 1, proposed: 2, exact: 1, withinOne: 2, mae: 1.33,
      medianLatencyMs: 150, costUsd: 0.002 }]);
    expect(summaryMarkdown(summary, 4)).toContain("| a | 4 | 1 | 2/4 (50 %) | 1 (50 %) | 2 (100 %) | 1.33 | 150 ms | 0.0020 $ |");
  });

  it("estime un coût positif et borné", () => {
    const items = corpusFromV1(rows);
    const cost = estimateCostUsd(items, SCORE_BENCH_CANDIDATES, 1500);
    expect(cost).toBeGreaterThan(0);
    expect(cost).toBeLessThan(0.01);
  });
});

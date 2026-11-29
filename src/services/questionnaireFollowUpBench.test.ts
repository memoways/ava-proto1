import { describe, expect, it } from "vitest";
import { corpusFromSessions, summarizeFollowUps, SYNTHETIC_ITEMS } from "./questionnaireFollowUpBench";

describe("banc des relances (v2 lot 4)", () => {
  it("prend la réponse d'origine de chaque étape, jamais la relance, sans relance attendue", () => {
    const items = corpusFromSessions([{ id: "a8dd3b1f-xxxx", questionnaire_responses: { dimensions: {
      interface: { answer: "Tout était clair.", follow_up: { question: "À quel moment ?", answer: "Jamais." } },
      characters: { answer: "  " },
    } } }]);
    expect(items).toEqual([expect.objectContaining({ id: "a8dd3b1f-interface", answer: "Tout était clair.", expectFollowUp: false, origin: "session" })]);
  });

  it("garde des réponses inventées suffisantes et lacunaires", () => {
    expect(SYNTHETIC_ITEMS.some((i) => i.expectFollowUp)).toBe(true);
    expect(SYNTHETIC_ITEMS.some((i) => !i.expectFollowUp)).toBe(true);
  });

  it("compte les relances en trop et manquées", () => {
    const summary = summarizeFollowUps([
      { itemId: "a", origin: "session", expectFollowUp: false, followUp: "Pourquoi ?", latencyMs: 1, costUsd: 0.001 },
      { itemId: "b", origin: "lacking", expectFollowUp: true, followUp: null, latencyMs: 1, costUsd: 0.001 },
      { itemId: "c", origin: "covered", expectFollowUp: false, followUp: null, latencyMs: 1, costUsd: null },
    ]);
    expect(summary).toMatchObject({ total: 3, correct: 1, errors: 0 });
    expect(summary.unexpected).toHaveLength(1);
    expect(summary.missed).toHaveLength(1);
  });
});

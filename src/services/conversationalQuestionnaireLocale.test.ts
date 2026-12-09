// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import type { QuestionnaireConversationalData } from "@/types";
import { conversationalRows, filterByLocale } from "./conversationalQuestionnaireAggregate";
import { languageInstruction, sanitizeFollowUp } from "./conversationalFollowUp";
import { buildScoreMessages } from "./conversationalScoreInference";
import { DIMENSION_LABELS, SCORE_PROMPTS, playerDimensionLabel, playerScorePrompt } from "./conversationalQuestionnaireFlow";
import { CONVERSATIONAL_DIMENSIONS, emptyDimensionAnswer, emptyQuickChoices } from "./conversationalQuestionnaire";
import { UI_CATALOG } from "./locale/catalog";
import { cacheFrench, needsFrenchReading, questionnaireTexts, readCachedFrench, untranslated } from "./locale/questionnaireFrench";

function data(answer: string): QuestionnaireConversationalData {
  const dimensions = Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, emptyDimensionAnswer(key)]));
  dimensions.interface = { ...emptyDimensionAnswer("interface"), question: "How easy was it?", answer, score: 4 };
  return { version: "conversational-v2", dimensions, choices: emptyQuickChoices(), summary: { text: "", validated_at: null, edited_by_user: false } } as unknown as QuestionnaireConversationalData;
}

describe("voice questionnaire in the session language (lot M8)", () => {
  it("keeps the stored French titles and score questions identical to the catalogue's French", () => {
    expect(DIMENSION_LABELS.start_role).toBe("Démarrage et rôle");
    expect(DIMENSION_LABELS.characters).toBe("Conversation avec les personnages");
    expect(SCORE_PROMPTS.technical).toBe("Quelle note donneriez-vous à la qualité technique, de 1 à 5 (5 = aucun problème) ?");
    for (const key of CONVERSATIONAL_DIMENSIONS) {
      expect(DIMENSION_LABELS[key]).toBe(UI_CATALOG[`voiceQuestionnaire.dimension.${key}`].fr);
      expect(SCORE_PROMPTS[key]).toBe(UI_CATALOG[`voiceQuestionnaire.scorePrompt.${key}`].fr);
    }
  });

  it("shows the player the text of the session language, not the stored French", () => {
    const english = (key: string) => `EN:${key}`;
    expect(playerDimensionLabel("interface", english as never)).toBe("EN:voiceQuestionnaire.dimension.interface");
    expect(playerScorePrompt("wrap_up", english as never)).toBe("EN:voiceQuestionnaire.scorePrompt.wrap_up");
  });

  it("adds a language line to the follow-up and score requests only outside French", () => {
    expect(languageInstruction("fr")).toBe("");
    expect(languageInstruction(undefined)).toBe("");
    expect(languageInstruction("en")).toContain("English");
    const request = { dimension: "interface" as const, question: "Q ?", text: "It was fine." };
    const french = buildScoreMessages("PROMPT", request)[1].content;
    const frenchExplicit = buildScoreMessages("PROMPT", { ...request, locale: "fr" })[1].content;
    expect(frenchExplicit).toBe(french);
    expect(buildScoreMessages("PROMPT", { ...request, locale: "en" })[1].content).toContain("English");
  });

  it("refuses English forbidden follow-ups only for non-French sessions", () => {
    const rude = "Was the delay of a few seconds annoying?";
    expect(sanitizeFollowUp(rude, "en")).toBeNull();
    expect(sanitizeFollowUp("What made it hard to follow?", "en")).toBe("What made it hard to follow?");
    expect(sanitizeFollowUp(rude)).toBe(rude);
  });

  it("reads French translations from the cache only while the original text is unchanged", () => {
    const original = data("It was easy.");
    const texts = questionnaireTexts(original);
    expect(texts.map((item) => item.id)).toEqual(expect.arrayContaining(["dimensions.interface.question", "dimensions.interface.answer"]));
    expect(untranslated(texts, new Map())).toHaveLength(texts.length);
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
    cacheFrench("s1", texts, new Map([["dimensions.interface.answer", "C'était facile."]]));
    expect(readCachedFrench("s1", texts).get("dimensions.interface.answer")).toBe("C'était facile.");
    const edited = questionnaireTexts(data("It was hard."));
    expect(readCachedFrench("s1", edited).size).toBe(0);
  });

  it("asks for a French reading only for another known language", () => {
    expect(needsFrenchReading("en")).toBe(true);
    expect(needsFrenchReading("fr")).toBe(false);
    expect(needsFrenchReading("unknown")).toBe(false);
    expect(needsFrenchReading(undefined)).toBe(false);
  });

  describe("language filter", () => {
    let rows: ReturnType<typeof conversationalRows>;
    beforeEach(() => {
      rows = conversationalRows([
        { id: "a", questionnaire_responses: data("x"), locale: "fr" },
        { id: "b", questionnaire_responses: data("y"), locale: "en" },
        { id: "c", questionnaire_responses: data("z"), locale: null },
      ]);
    });
    it("keeps the language of each session and filters by it", () => {
      expect(rows.map((row) => row.locale)).toEqual(["fr", "en", "unknown"]);
      expect(filterByLocale(rows, "all")).toHaveLength(3);
      expect(filterByLocale(rows, "en").map((row) => row.sessionId)).toEqual(["b"]);
    });
  });
});

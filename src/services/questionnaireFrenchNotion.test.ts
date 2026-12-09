// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { QuestionnaireConversationalData } from "@/types";
import {
  buildFrenchReadingProps,
  buildQuestionnaireProps,
  FRENCH_READING_HEADING,
  languageProp,
  readingSourceHash,
} from "../../supabase/functions/_shared/questionnaireNotionProps";
import { CONVERSATIONAL_DIMENSIONS, emptyDimensionAnswer, emptyQuickChoices } from "./conversationalQuestionnaire";
import { sourceHash } from "./locale/catalog";
import { questionnaireTexts, validFrench } from "./locale/questionnaireFrench";

function questionnaire(): QuestionnaireConversationalData {
  const dimensions = Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, emptyDimensionAnswer(key)]));
  dimensions.interface = {
    ...emptyDimensionAnswer("interface"), question: "How easy was it?", answer: "  It was easy. ", score: 4,
    follow_up: { question: "What helped?", answer: "The big button." }, score_comment: "Mostly fine.",
  };
  return {
    version: "conversational-v2", status: "completed", dimensions,
    choices: { ...emptyQuickChoices(), global_opinion: "Great idea." },
    summary: { text: "", validated_at: null, edited_by_user: false },
  } as unknown as QuestionnaireConversationalData;
}

function entries(q: QuestionnaireConversationalData, french: Record<string, string>) {
  return Object.fromEntries(questionnaireTexts(q).filter((t) => french[t.id]).map((t) => [t.id, { hash: sourceHash(t.text), fr: french[t.id] }]));
}

const text = (prop: unknown) => (prop as { rich_text: { text: { content: string } }[] }).rich_text.map((c) => c.text.content).join("");

describe("questionnaire language and French reading in Notion (lot M8b)", () => {
  it("uses the same fingerprint on the server as in the app", () => {
    for (const sample of ["It was easy.", "Ça va", "", "😀 long text ".repeat(40)]) expect(readingSourceHash(sample)).toBe(sourceHash(sample));
  });

  it("fills « Langue » from the session language only, for every version", () => {
    expect(languageProp("en")).toEqual({ select: { name: "Anglais" } });
    expect(languageProp("fr")).toEqual({ select: { name: "Français" } });
    expect(languageProp("xx")).toBeNull();
    expect(buildQuestionnaireProps({ sessionId: "s", locale: "de", questionnaire: questionnaire() as never })["Langue"]).toEqual({ select: { name: "Allemand" } });
    expect(buildQuestionnaireProps({ sessionId: "s", questionnaire: { version: "prd4" } })["Langue"]).toBeUndefined();
  });

  it("adds the French under the original, never in its place", () => {
    const q = questionnaire();
    const props = buildFrenchReadingProps(q as never, "en", entries(q, {
      "dimensions.interface.answer": "C'était facile.",
      "dimensions.interface.follow_up.question": "Qu'est-ce qui a aidé ?",
      "dimensions.interface.follow_up.answer": "Le gros bouton.",
      "dimensions.interface.score_comment": "Plutôt bien.",
      "choices.opinion": "Super idée.",
    }));
    expect(props["Langue"]).toEqual({ select: { name: "Anglais" } });
    expect(text(props["Interface verbatim"])).toBe([
      "It was easy.", "", "Relance — What helped?", "The big button.", "", "Note — Mostly fine.", "",
      FRENCH_READING_HEADING, "C'était facile.", "", "Relance — Qu'est-ce qui a aidé ?", "Le gros bouton.", "", "Note — Plutôt bien.",
    ].join("\n"));
    expect(text(props["Avis global"])).toBe(`Great idea.\n\n${FRENCH_READING_HEADING}\nSuper idée.`);
    expect(Object.keys(props).sort()).toEqual(["Avis global", "Interface verbatim", "Langue"]);
  });

  it("ignores a translation made for another text, and writes only the language in French", () => {
    const q = questionnaire();
    const stale = { "dimensions.interface.answer": { hash: sourceHash("It was hard."), fr: "C'était dur." } };
    expect(Object.keys(buildFrenchReadingProps(q as never, "en", stale))).toEqual(["Langue"]);
    expect(buildFrenchReadingProps(q as never, "fr", entries(q, { "choices.opinion": "x" }))).toEqual({ Langue: { select: { name: "Français" } } });
    expect(validFrench(questionnaireTexts(q), stale).size).toBe(0);
  });
});

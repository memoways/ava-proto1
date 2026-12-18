import { describe, expect, it, vi } from "vitest";
import type { ConversationalSessionContext } from "@/types";
import { baseDimensionQuestions } from "./conversationalQuestionnaire";
import {
  buildFollowUpMessages,
  COMPLEMENTARY_INSTRUCTION,
  complementaryCandidates,
  countWords,
  parseFollowUpResponse,
  requestFollowUp,
  type FollowUpRequest,
} from "./conversationalFollowUp";
import { COMPLEMENTARY_ITEMS, summarizeFollowUps } from "./questionnaireFollowUpBench";
import { defaultQuestionnaireQuestionsSettings, mergeQuestionnaireQuestionsSettings } from "./settingsService";

const LIST = ["Qu'est-ce qui vous a paru évident ?", "Racontez le moment où vous avez hésité, en 2 mots."];

const context = {
  session_id: "s1", film: "vu", teaser: { seen: true, skipped: false }, starting_character: "max",
  characters_called: ["max"], handoffs: [], cinematics: [], duration_seconds: 200, turn_count: 4,
  avg_latency_ms: 1800, max_latency_ms: 3000, mic_errors: 0, hands_free: false, end_reason: "timer",
  device_class: "desktop", call_mode: "tts", avatar_fallback: false, role_profile: null, posture: null,
  transcript_available: true,
} satisfies ConversationalSessionContext;

const request: FollowUpRequest = { dimension: "interface", question: "Q ?", answer: "Plutôt facile.", context };

describe("réglage des questions (v2 lot 8)", () => {
  it("défauts : les questions du code, aucune complémentaire, seuil de 8 mots", () => {
    const defaults = defaultQuestionnaireQuestionsSettings();
    expect(defaults.questions).toEqual(baseDimensionQuestions());
    expect(Object.values(defaults.complementary).flat()).toEqual([]);
    expect(defaults.shortAnswerMaxWords).toBe(8);
  });

  it("complète champ par champ, ignore les lignes vides et les valeurs invalides", () => {
    const base = mergeQuestionnaireQuestionsSettings(defaultQuestionnaireQuestionsSettings(), {
      questions: { interface: "Question de production" } as never,
      complementary: { interface: ["Une de production ?"] } as never,
    });
    const own = mergeQuestionnaireQuestionsSettings(base, {
      questions: { interface: "  ", technical: "Sans point d'interrogation. Dites-nous tout." } as never,
      complementary: { technical: [" Une ? ", "", 3] } as never,
      shortAnswerMaxWords: 999,
    });
    expect(own.questions.interface).toBe("Question de production");
    expect(own.questions.technical).toBe("Sans point d'interrogation. Dites-nous tout.");
    expect(own.complementary.interface).toEqual(["Une de production ?"]);
    expect(own.complementary.technical).toEqual(["Une ?"]);
    expect(own.shortAnswerMaxWords).toBe(8);
    // An emptied list stays empty.
    expect(mergeQuestionnaireQuestionsSettings(base, { complementary: { interface: [] } as never }).complementary.interface).toEqual([]);
  });
});

describe("questions sur les vidéos vues (contextuel, lot 1)", () => {
  const merge = (videoQuestions: unknown) =>
    mergeQuestionnaireQuestionsSettings(defaultQuestionnaireQuestionsSettings(), { videoQuestions } as never).videoQuestions;

  it("une par défaut, de 0 à 4, une valeur invalide garde le défaut", () => {
    expect([0, 1, 2, 3, 4].map(merge)).toEqual([0, 1, 2, 3, 4]);
    expect([undefined, "3", -1, 5, 1.5, null].map(merge)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("aucune vidéo vue : ni suggestion au modèle, ni relance du modèle sur une vidéo", async () => {
    const characters: FollowUpRequest = { ...request, dimension: "characters" };
    const seen: FollowUpRequest = { ...characters, context: { ...context, cinematics: [{ id: "v1", partial: false }] } };
    const text = (value: FollowUpRequest) => buildFollowUpMessages("P", value).map((message) => message.content).join("\n");
    expect(text(characters)).not.toContain("scènes du film");
    expect(text(seen)).toContain("scènes du film");
    const llm = vi.fn(async () => '{"follow_up": "Que pensez-vous des vidéos ?"}');
    expect(await requestFollowUp(characters, { llm, prompt: "P", timeoutMs: 1000 })).toBeNull();
    expect(await requestFollowUp(seen, { llm, prompt: "P", timeoutMs: 1000 })).toBe("Que pensez-vous des vidéos ?");
  });
});

describe("questions complémentaires (v2 lot 8)", () => {
  it("n'offre la liste qu'à une réponse courte", () => {
    expect(countWords("Euh, oui — voilà !")).toBe(3);
    expect(complementaryCandidates("un deux trois quatre cinq six sept huit", LIST, 8)).toEqual(LIST);
    expect(complementaryCandidates("un deux trois quatre cinq six sept huit neuf", LIST, 8)).toEqual([]);
    expect(complementaryCandidates("Facile.", LIST, 0)).toEqual([]);
    expect(complementaryCandidates("…", LIST, 8)).toEqual([]);
  });

  it("sans liste, les messages sont ceux d'avant", () => {
    const [system, user] = buildFollowUpMessages("PROMPT", { ...request, complementary: [] });
    expect(system.content).toBe("PROMPT");
    expect(user.content).not.toContain("Questions complémentaires");
  });

  it("avec une liste, numérote les questions et ajoute la consigne de choix", () => {
    const [system, user] = buildFollowUpMessages("PROMPT", { ...request, complementary: LIST });
    expect(system.content).toBe(`PROMPT\n\n${COMPLEMENTARY_INSTRUCTION}`);
    expect(user.content).toContain(`Questions complémentaires :\n1. ${LIST[0]}\n2. ${LIST[1]}`);
  });

  it("envoie la question choisie mot pour mot ; la relance garde la priorité", () => {
    // The author's text is not filtered (digit, no final « ? »).
    expect(parseFollowUpResponse('{"follow_up": null, "choice": 2}', LIST)).toBe(LIST[1]);
    expect(parseFollowUpResponse('{"follow_up": "Comment était la prise en main ?", "choice": 1}', LIST)).toBe("Comment était la prise en main ?");
    expect(parseFollowUpResponse('{"follow_up": null, "choice": null}', LIST)).toBeNull();
    expect(parseFollowUpResponse('{"follow_up": null, "choice": 3}', LIST)).toBeNull();
    expect(parseFollowUpResponse('{"follow_up": null, "choice": 0}', LIST)).toBeNull();
    expect(parseFollowUpResponse('{"follow_up": null, "choice": 1}')).toBeNull();
  });

  it("passe la liste jusqu'à la lecture de la réponse", async () => {
    const llm = vi.fn().mockResolvedValue('{"follow_up": null, "choice": 1}');
    await expect(requestFollowUp({ ...request, complementary: LIST }, { llm, prompt: "p", timeoutMs: 10 })).resolves.toBe(LIST[0]);
  });

  it("le banc compte une question prise à la mauvaise source", () => {
    const records = COMPLEMENTARY_ITEMS.map((item) => ({
      itemId: item.id, origin: item.origin, expectFollowUp: item.expectFollowUp, complementary: item.complementary,
      followUp: item.expectFollowUp ? item.complementary![0] : null, latencyMs: 1, costUsd: 0,
    }));
    const summary = summarizeFollowUps(records);
    expect(summary.wrongSource.map((r) => r.itemId)).toEqual(["short-technical-yes", "short-characters-offtopic"]);
    expect(summary.correct).toBe(records.length - 2);
  });
});

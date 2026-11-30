import { describe, expect, it } from "vitest";
import type { ConversationMessage, QuestionnaireConversationalData } from "@/types";
import {
  baseDimensionQuestions,
  buildProgressQuestionnaire,
  buildSessionContext,
  CONVERSATIONAL_DIMENSIONS,
  emptyDimensionAnswer,
  emptyQuickChoices,
  normalizeQuickChoices,
  normalizeScore,
  RADAR_DIMENSIONS,
  radarScores,
  validateConversationalQuestionnaire,
  type SessionContextInput,
} from "./conversationalQuestionnaire";

const msg = (role: ConversationMessage["role"], content: string, extra: Partial<ConversationMessage> = {}): ConversationMessage =>
  ({ role, content, timestamp: 1, ...extra });

function input(overrides: Partial<SessionContextInput> = {}): SessionContextInput {
  return {
    sessionId: "session-1",
    film: "vu",
    teaserSeen: true,
    teaserSkipped: false,
    startingCharacter: "max",
    conversation: [],
    watchedVideos: [],
    durationSeconds: 300,
    turnLatenciesMs: [],
    micErrors: 0,
    handsFree: false,
    endReason: "timer",
    deviceClass: "desktop",
    callMode: "streaming_avatar",
    avatarFallback: false,
    roleProfile: null,
    posture: null,
    ...overrides,
  };
}

function questionnaire(scores: Partial<Record<string, unknown>> = {}): QuestionnaireConversationalData {
  const dimensions = Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => {
    const score = key in scores ? scores[key] : null;
    return [key, { ...emptyDimensionAnswer(`Question ${key}`), answer: "réponse", score, score_source: score == null ? null : "touch" }];
  })) as QuestionnaireConversationalData["dimensions"];
  return {
    version: "conversational-v2",
    status: "completed",
    started_at: "2026-11-08T09:55:00.000Z",
    last_step: 6,
    submitted_at: "2026-11-08T10:00:00.000Z",
    dimensions,
    choices: emptyQuickChoices(),
    summary: { text: "Synthèse", edited_by_user: false, validated_at: "2026-11-08T10:00:00.000Z" },
    consent: { transcript_storage: true, opt_in_updates: false, opt_in_feedback: false },
    session_context: buildSessionContext(input()),
  };
}

describe("buildSessionContext", () => {
  it("reprend les personnages réellement entendus et les passages Max ↔ Emma depuis le journal", () => {
    const context = buildSessionContext(input({
      conversation: [
        msg("max", "Salut."),
        msg("user", "Passe-moi Emma", { spokenWith: "max" }),
        msg("emma", "C'est Emma.", { callTransfer: { from: "max", returning: false } }),
        msg("user", "Retour à Max", { spokenWith: "emma" }),
        msg("max", "Re.", { callTransfer: { from: "emma", returning: true } }),
      ],
    }));
    expect(context.characters_called).toEqual(["max", "emma"]);
    expect(context.handoffs).toEqual([
      { from: "max", to: "emma", returning: false },
      { from: "emma", to: "max", returning: true },
    ]);
    expect(context.turn_count).toBe(2);
    expect(context.transcript_available).toBe(true);
  });

  it("ignore une réplique vide : un personnage qui n'a rien dit n'est pas compté comme appelé", () => {
    const context = buildSessionContext(input({ conversation: [msg("max", "Bonjour"), msg("emma", "   ")] }));
    expect(context.characters_called).toEqual(["max"]);
    expect(context.handoffs).toEqual([]);
  });

  it("calcule les latences en écartant les valeurs invalides et garde null sans mesure", () => {
    expect(buildSessionContext(input({ turnLatenciesMs: [1000, 2001, Number.NaN, -5] }))).toMatchObject({
      avg_latency_ms: 1501, max_latency_ms: 2001,
    });
    expect(buildSessionContext(input())).toMatchObject({ avg_latency_ms: null, max_latency_ms: null });
  });

  it("reprend film, teaser, appareil, mode d'appel, repli avatar, mains libres et raison de fin", () => {
    const context = buildSessionContext(input({
      film: "pas_vu", teaserSeen: true, teaserSkipped: true, deviceClass: "smartphone", callMode: "tts",
      avatarFallback: false, handsFree: true, endReason: "user_ended", micErrors: 2,
      watchedVideos: [{ id: "v1", partial: true }, { id: "v1", partial: false }, { id: "v2", partial: false }],
    }));
    expect(context).toMatchObject({
      film: "pas_vu", teaser: { seen: true, skipped: true }, device_class: "smartphone", call_mode: "tts",
      hands_free: true, end_reason: "user_ended", mic_errors: 2,
      cinematics: [{ id: "v1", partial: false }, { id: "v2", partial: false }],
    });
  });
});

describe("questions de base", () => {
  it("ne demandent jamais un fait que la session connaît déjà (film vu, appareil, mesures)", () => {
    const questions = Object.values(baseDimensionQuestions()).join(" ").toLowerCase();
    for (const known of ["avez-vous vu le film", "teaser", "appareil", "téléphone", "tablette", "ordinateur", "durée",
      "latence", "combien", "avatar", "milliseconde"]) {
      expect(questions).not.toContain(known);
    }
  });

  it("posent six questions ouvertes au vouvoiement, dans l'ordre des étapes", () => {
    const questions = baseDimensionQuestions();
    expect(Object.keys(questions)).toEqual([...CONVERSATIONAL_DIMENSIONS]);
    for (const [key, text] of Object.entries(questions)) {
      expect(text).toMatch(/vous|Racontez|Parlez/);
      expect(text).not.toMatch(/\b(tu|ton|ta|tes|toi)\b/i);
      // v2 lot 7 ter: the wrap-up also invites any other feedback after its question.
      expect(text.trim().endsWith("?")).toBe(key !== "wrap_up");
      // v2 lot 4: short, one main idea, a single question mark.
      expect(text.length).toBeLessThanOrEqual(130);
      expect(text.match(/\?/g)).toHaveLength(1);
    }
  });

  it("regroupe aimé, moins aimé, idées et tout retour dans le bilan", () => {
    expect(baseDimensionQuestions().wrap_up).toBe(
      "Pour finir : qu'avez-vous aimé ou moins aimé ? Idées, propositions ou tout autre retour sont les bienvenus.");
  });

  it("garde le Bilan hors du radar à cinq axes", () => {
    expect(RADAR_DIMENSIONS).toEqual(["start_role", "interface", "characters", "immersion", "technical"]);
    expect(CONVERSATIONAL_DIMENSIONS.at(-1)).toBe("wrap_up");
  });
});

describe("enregistrement progressif", () => {
  it("construit un instantané « en cours » avec la dernière étape validée bornée à 0–6, null à l'ouverture", () => {
    const dimensions = questionnaire().dimensions;
    const context = buildSessionContext(input());
    expect(buildProgressQuestionnaire(dimensions, context, "2026-11-29T10:00:00.000Z", 2)).toMatchObject({
      version: "conversational-v2", status: "in_progress", started_at: "2026-11-29T10:00:00.000Z", last_step: 2,
    });
    expect(buildProgressQuestionnaire(dimensions, context, "t", 9).last_step).toBe(6);
    expect(buildProgressQuestionnaire(dimensions, context, "t", 0).last_step).toBe(0);
    expect(buildProgressQuestionnaire(dimensions, context, "t", -1).last_step).toBeNull();
    expect(buildProgressQuestionnaire(dimensions, context, "t", null).last_step).toBeNull();
    expect(buildProgressQuestionnaire(dimensions, context, "t", 1).choices).toEqual(emptyQuickChoices());
  });

  it("ne garde des choix rapides que les options exactes de Notion", () => {
    expect(normalizeQuickChoices({
      age: "18-25" as never, familiarity: "Souvent", duration: "Juste", recommendation: 0 as never,
      // Retired questions are dropped.
      usage_contexts: ["Chez soi"], willing_to_pay: "Oui", amount: "15–30 CHF", last_word: "Ancien", global_opinion: "Ancien",
    })).toEqual({
      age: null, familiarity: "Souvent", duration: "Juste", recommendation: null,
    });
  });

  it("refuse de stocker en base un instantané non validé", () => {
    const data = { ...questionnaire(), status: "in_progress" } as unknown as QuestionnaireConversationalData;
    expect(validateConversationalQuestionnaire(data)).toContain("status");
  });
});

describe("non évalué ≠ 0", () => {
  it("normalise seulement un entier 1–5 ; 0 et le reste deviennent null", () => {
    expect([1, 2, 3, 4, 5].map(normalizeScore)).toEqual([1, 2, 3, 4, 5]);
    expect([0, 6, 2.5, "3", undefined, null, Number.NaN].map(normalizeScore)).toEqual([null, null, null, null, null, null, null]);
  });

  it("refuse un score 0 au lieu de le stocker", () => {
    expect(validateConversationalQuestionnaire(questionnaire({ start_role: 0 }))).toContain("dimensions.start_role.score");
  });

  it("accepte des dimensions non évaluées et les met à part dans le radar", () => {
    const data = questionnaire({ start_role: 4, immersion: 2 });
    expect(validateConversationalQuestionnaire(data)).toEqual([]);
    expect(radarScores(data)).toEqual({
      rated: { start_role: 4, immersion: 2 },
      notRated: ["interface", "characters", "technical"],
    });
  });

  it("exige une source de note cohérente", () => {
    const data = questionnaire({ start_role: 4 });
    data.dimensions.start_role.score_source = null;
    expect(validateConversationalQuestionnaire(data)).toContain("dimensions.start_role.score_source");
  });
});

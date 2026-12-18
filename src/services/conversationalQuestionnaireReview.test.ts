import { describe, expect, it } from "vitest";
import type { ConversationalDimensionKey, ConversationalSessionContext, DimensionAnswer, QuestionnaireConversationalData } from "@/types";
import { CONVERSATIONAL_DIMENSIONS, radarScores, validateConversationalQuestionnaire } from "./conversationalQuestionnaire";
import {
  buildFinalQuestionnaire,
  changeScore,
  editDimensionText,
  isEditedByUser,
  reviewBlockers,
  startReview,
  validatedSummary,
} from "./conversationalQuestionnaireReview";
import { aggregateConversational, conversationalRows, filterByDevice } from "./conversationalQuestionnaireAggregate";

const context = (device: ConversationalSessionContext["device_class"] = "smartphone"): ConversationalSessionContext => ({
  session_id: "s1", film: "vu", teaser: { seen: true, skipped: false }, starting_character: "max",
  characters_called: ["max"], handoffs: [], cinematics: [], duration_seconds: 200, turn_count: 4,
  avg_latency_ms: 1800, max_latency_ms: 3000, mic_errors: 0, hands_free: false, end_reason: "timer",
  device_class: device, call_mode: "tts", avatar_fallback: false, role_profile: null, posture: null,
  transcript_available: true,
});

function dims(scores: Array<1 | 2 | 3 | 4 | 5 | null>): Record<ConversationalDimensionKey, DimensionAnswer> {
  const out = {} as Record<ConversationalDimensionKey, DimensionAnswer>;
  CONVERSATIONAL_DIMENSIONS.forEach((key, i) => {
    out[key] = {
      question: `Q ${key}`,
      answer: `Réponse ${key}`,
      follow_up: key === "start_role" ? { question: "Pourquoi ?", answer: "Les silences." } : null,
      score: scores[i] ?? null,
      score_source: (scores[i] ?? null) === null ? null : i === 0 ? "voice_confirmed" : "touch",
      score_comment: null,
      ai_score: null,
      ai_confidence: null,
    };
  });
  return out;
}

const now = new Date("2026-11-08T12:00:00Z");

describe("final validation", () => {
  it("requires consent and keeps nothing edited when the participant only validates", () => {
    const review = startReview(dims([4, null, 3, 5, 2]));
    expect(reviewBlockers(review)).toEqual(["consent"]);
    expect(buildFinalQuestionnaire(review, context(), now)).toBeNull();
    const data = buildFinalQuestionnaire({ ...review, consent: true }, context(), now)!;
    expect(validateConversationalQuestionnaire(data)).toEqual([]);
    expect(data.summary).toEqual({ text: validatedSummary(data.dimensions), edited_by_user: false, validated_at: now.toISOString() });
    expect(data.summary.text).toContain("Utilisation et interface — non évalué");
    expect(data.summary.text).toContain("Bilan — non évalué");
    expect(data).toMatchObject({ version: "conversational-v2", status: "completed", last_step: 6, started_at: now.toISOString() });
    expect(data.consent).toEqual({ transcript_storage: true, opt_in_updates: false, opt_in_feedback: false });
    expect(data.dimensions.start_role.score_source).toBe("voice_confirmed");
  });

  it("marks edited_by_user as soon as one text changes, and not for whitespace", () => {
    const review = startReview(dims([4, 4, 4, 4, 4]));
    expect(isEditedByUser(editDimensionText(review, "immersion", "answer", "Réponse immersion  "))).toBe(false);
    expect(isEditedByUser(editDimensionText(review, "start_role", "follow_up", "Les longs silences."))).toBe(true);
    // No follow-up was asked: there is nothing to edit.
    expect(editDimensionText(review, "interface", "follow_up", "x")).toBe(review);
  });

  it("changes a score only through an explicit tap and keeps the original source when unchanged", () => {
    const review = startReview(dims([4, null, 3, 5, 2]));
    const touched = changeScore(review, "start_role", 2);
    expect(touched.dimensions.start_role).toMatchObject({ score: 2, score_source: "touch" });
    expect(isEditedByUser(touched)).toBe(true);
    expect(changeScore(touched, "start_role", 4).dimensions.start_role.score_source).toBe("voice_confirmed");
    expect(changeScore(review, "immersion", null).dimensions.immersion).toMatchObject({ score: null, score_source: null });
    expect(changeScore(review, "immersion", 0 as never).dimensions.immersion.score).toBeNull();
  });

  it("keeps the consent given on the welcome screen and the opening time", () => {
    const review = startReview(dims([4, 4, 4, 4, 4, 3]), true);
    expect(reviewBlockers(review)).toEqual([]);
    const data = buildFinalQuestionnaire(review, context(), now, "2026-11-08T11:50:00.000Z")!;
    expect(data.started_at).toBe("2026-11-08T11:50:00.000Z");
    expect(data.dimensions.wrap_up.score).toBe(3);
  });

  it("blocks an invalid email and drops opt-ins without an email", () => {
    const review = { ...startReview(dims([4, 4, 4, 4, 4])), consent: true, optInUpdates: true, optInFeedback: true };
    expect(reviewBlockers({ ...review, email: "lea@" })).toEqual(["email"]);
    expect(buildFinalQuestionnaire(review, context(), now)!.consent).toEqual({ transcript_storage: true, opt_in_updates: false, opt_in_feedback: false });
    expect(buildFinalQuestionnaire({ ...review, email: " lea@example.com " }, context(), now)!.consent).toEqual({
      transcript_storage: true, contact_email: "lea@example.com", opt_in_updates: true, opt_in_feedback: true,
    });
  });

  it("keeps not-rated dimensions out of the radar, never at 0", () => {
    const data = buildFinalQuestionnaire({ ...startReview(dims([4, null, 3, null, 2])), consent: true }, context(), now)!;
    const radar = radarScores(data);
    expect(radar.notRated).toEqual(["interface", "immersion"]);
    expect(Object.values(radar.rated)).not.toContain(0);
    expect(radar.rated).toEqual({ start_role: 4, characters: 3, technical: 2 });
  });
});

function payload(scores: Array<1 | 2 | 3 | 4 | 5 | null>, device: ConversationalSessionContext["device_class"]): QuestionnaireConversationalData {
  return buildFinalQuestionnaire({ ...startReview(dims(scores)), consent: true }, context(device), now)!;
}

describe("admin aggregate", () => {
  const sessions = [
    { id: "a-session", name: "A", questionnaire_responses: payload([4, null, 3, 5, 2], "smartphone") },
    { id: "b-session", name: null, questionnaire_responses: payload([2, null, null, 3, 4], "desktop") },
    { id: "c-prd4", name: "PRD4", questionnaire_responses: { version: "prd4", answers: {}, technical: {} } },
    { id: "d-legacy", name: "Legacy", questionnaire_responses: { experience_rating: 8, nps: 9 } },
    { id: "e-none", name: "Vide", questionnaire_responses: null },
  ];

  it("keeps only conversational answers and leaves PRD4/legacy aside", () => {
    expect(conversationalRows(sessions).map((row) => row.sessionId)).toEqual(["a-session", "b-session"]);
    expect(conversationalRows(sessions)[1].label).toBe("b-sessio");
  });

  it("averages only the given scores and counts « non évalué » apart", () => {
    const aggregate = aggregateConversational(conversationalRows(sessions));
    expect(aggregate.total).toBe(2);
    expect(aggregate.dimensions.start_role).toEqual({ mean: 3, rated: 2, notRated: 0 });
    expect(aggregate.dimensions.interface).toEqual({ mean: null, rated: 0, notRated: 2 });
    expect(aggregate.dimensions.characters).toEqual({ mean: 3, rated: 1, notRated: 1 });
    expect(aggregate.dimensions.immersion).toEqual({ mean: 4, rated: 2, notRated: 0 });
    expect(aggregate.dimensions.wrap_up).toEqual({ mean: null, rated: 0, notRated: 2 });
    expect(aggregate.verbatims.start_role[0]).toMatchObject({ label: "A", device: "smartphone", score: 4, followUp: { question: "Pourquoi ?", answer: "Les silences." } });
  });

  it("filters by device", () => {
    const rows = conversationalRows(sessions);
    expect(filterByDevice(rows, "all")).toHaveLength(2);
    expect(filterByDevice(rows, "desktop").map((row) => row.sessionId)).toEqual(["b-session"]);
    expect(aggregateConversational(filterByDevice(rows, "tablet")).total).toBe(0);
    expect(aggregateConversational(filterByDevice(rows, "smartphone")).dimensions.technical.mean).toBe(2);
  });
});

describe("questionnaire layout per device", () => {
  it("maps the session device class to a layout, desktop when unknown", async () => {
    const { questionnaireLayoutFor, isTouchLayout } = await import("./conversationalQuestionnaireLayout");
    expect(questionnaireLayoutFor("smartphone")).toBe("phone");
    expect(questionnaireLayoutFor("tablet")).toBe("tablet");
    expect(questionnaireLayoutFor("desktop")).toBe("desktop");
    expect(questionnaireLayoutFor(undefined)).toBe("desktop");
    expect(isTouchLayout("tablet")).toBe(true);
    expect(isTouchLayout("desktop")).toBe(false);
  });
});

describe("questions about the videos seen", () => {
  const withVideos = (answers: string[]) => {
    const dimensions = dims([4, 4, 4, 4, 4, 4]);
    dimensions.immersion.video_questions = answers.map((answer, i) => ({
      video_id: `v${i + 1}`, reason: i ? "worked" as const : "doubtful" as const, question: `Vidéo ${i + 1} ?`, answer,
    }));
    return dimensions;
  };
  const build = (answers: string[]) => buildFinalQuestionnaire({ ...startReview(withVideos(answers)), consent: true }, context(), now)!;

  it("stores the questions really asked, readable by the existing follow-up readers", () => {
    const data = build(["Trop longue.", "Très belle."]);
    expect(validateConversationalQuestionnaire(data)).toEqual([]);
    expect(data.dimensions.immersion.video_questions).toHaveLength(2);
    expect(data.dimensions.immersion.follow_up).toEqual({ question: "Vidéo 1 ?", answer: "Trop longue.\n\nRelance — Vidéo 2 ?\nTrès belle." });
  });

  it("starts the flat text with the first answered question, and keeps an unanswered one traceable", () => {
    expect(build(["", "Très belle."]).dimensions.immersion.follow_up).toEqual({ question: "Vidéo 2 ?", answer: "Très belle." });
    expect(build(["", ""]).dimensions.immersion.follow_up).toEqual({ question: "Vidéo 1 ?", answer: "" });
  });

  it("lets each answer be corrected in the review, without touching the captured one", () => {
    const review = startReview(withVideos(["Trop longue.", "Très belle."]));
    const edited = editDimensionText(review, "immersion", 1, "Belle, mais sombre.");
    expect(isEditedByUser(review)).toBe(false);
    expect(isEditedByUser(edited)).toBe(true);
    expect(review.dimensions.immersion.video_questions![1].answer).toBe("Très belle.");
    expect(buildFinalQuestionnaire({ ...edited, consent: true }, context(), now)!.dimensions.immersion.follow_up!.answer).toContain("Belle, mais sombre.");
    expect(editDimensionText(review, "immersion", 7, "x")).toBe(review);
  });
});

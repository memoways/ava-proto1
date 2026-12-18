import { describe, expect, it } from "vitest";
import type { ConversationalSessionContext } from "@/types";
import { baseDimensionQuestions, CONVERSATIONAL_DIMENSIONS } from "./conversationalQuestionnaire";
import {
  adjustScore,
  applyFollowUp,
  applyInferredScore,
  canRequestFollowUp,
  confirmScore,
  currentDimension,
  currentVideoQuestion,
  detectSpokenScore,
  progressValueText,
  proposableScore,
  SCORE_CONFIDENCE_THRESHOLD,
  scoreInferenceText,
  startFlow,
  submitAnswer,
  submitFollowUpAnswer,
  submitProfile,
  submitVideoAnswer,
  submitWrapUpChoices,
  validatedStepCount,
  type FlowState,
} from "./conversationalQuestionnaireFlow";
import { getGameplaySettings, normalizeQuestionnaireMode } from "./settingsService";

const context: ConversationalSessionContext = {
  session_id: "s1",
  film: "pas_vu",
  teaser: { seen: true, skipped: false },
  starting_character: "max",
  characters_called: ["max", "emma"],
  handoffs: [{ from: "max", to: "emma", returning: false }],
  cinematics: [],
  duration_seconds: 240,
  turn_count: 6,
  avg_latency_ms: 2400,
  max_latency_ms: 5200,
  mic_errors: 1,
  hands_free: true,
  end_reason: "timer",
  device_class: "smartphone",
  call_mode: "tts",
  avatar_fallback: false,
  role_profile: null,
  posture: null,
  transcript_available: true,
};

const questions = baseDimensionQuestions(context);

/** Profile validated: the first open question. */
const opened = () => submitProfile(startFlow(questions), { age: "26–35", familiarity: "Parfois" });

/** Answer, follow-up (none), no inferred score, tapped score: one open step. */
function runDimension(state: FlowState, answer: string, score: 1 | 2 | 3 | 4 | 5 | null): FlowState {
  return confirmScore(applyInferredScore(applyFollowUp(submitAnswer(state, answer), null), null), score, "touch");
}

describe("conversational questionnaire flow", () => {
  it("chains steps 0–6 in order with a spoken progress value and never advances on its own", () => {
    let state = startFlow(questions);
    expect(state.step).toBe("profile");
    expect(progressValueText(state)).toBeUndefined();
    expect(validatedStepCount(state)).toBeNull();
    state = submitProfile(state, { age: "18–25", familiarity: "Jamais" });
    expect(state.choices).toMatchObject({ age: "18–25", familiarity: "Jamais" });
    const seen: string[] = [];
    for (let i = 0; i < CONVERSATIONAL_DIMENSIONS.length; i += 1) {
      seen.push(currentDimension(state));
      expect(progressValueText(state)).toBe(`Dimension ${i + 1} sur 6`);
      expect(validatedStepCount(state)).toBe(i);
      const answered = submitAnswer(state, "Ça marchait parce que la voix était claire.");
      // Still on the same dimension until the participant confirms a score.
      expect(currentDimension(answered)).toBe(seen[i]);
      state = confirmScore(applyInferredScore(applyFollowUp(answered, null), null), 4, "touch");
    }
    expect(seen).toEqual([...CONVERSATIONAL_DIMENSIONS]);
    expect(state.step).toBe("wrap_up_choices");
    expect(progressValueText(state)).toBe("Dimension 6 sur 6");
    expect(validatedStepCount(state)).toBe(5);
    state = submitWrapUpChoices(state, { duration: "Juste", recommendation: 4 });
    expect(state.step).toBe("review");
    expect(progressValueText(state)).toBe("Dimension 6 sur 6");
    expect(validatedStepCount(state)).toBe(6);
    expect(state.choices).toEqual({ age: "18–25", familiarity: "Jamais", duration: "Juste", recommendation: 4 });
  });

  it("keeps unanswered choices empty", () => {
    const state = submitProfile(startFlow(questions), { age: null, familiarity: null });
    expect(state.choices).toEqual({ age: null, familiarity: null, duration: null, recommendation: null });
  });

  it("asks at most one follow-up per dimension", () => {
    let state = submitAnswer(opened(), "Bof.");
    expect(state.step).toBe("follow_up_pending");
    expect(state.followUpRequested).toEqual(["start_role"]);
    state = applyFollowUp(state, "Qu'est-ce qui vous a fait dire bof ?");
    expect(state.step).toBe("follow_up");
    state = submitFollowUpAnswer(state, "Il y avait des blancs.");
    expect(state.step).toBe("score_pending");
    expect(state.dimensions.start_role.follow_up).toEqual({ question: "Qu'est-ce qui vous a fait dire bof ?", answer: "Il y avait des blancs." });
    // Re-entering the answer step for the same dimension cannot request a second follow-up.
    const replay: FlowState = { ...state, step: "answer" };
    expect(canRequestFollowUp(replay)).toBe(false);
    expect(submitAnswer(replay, "Encore bof.").step).toBe("score_pending");
  });

  it("no follow-up when everything is covered (null): the score is inferred next", () => {
    const state = applyFollowUp(submitAnswer(opened(), "Très fluide, rôle clair, vidéo utile."), null);
    expect(state.step).toBe("score_pending");
    expect(state.dimensions.start_role.follow_up).toBeNull();
  });

  it("a score said by the participant is proposed at once, without inference", () => {
    const state = applyFollowUp(submitAnswer(opened(), "Très fluide, je dirais 4."), null);
    expect(state.step).toBe("score");
    expect(state.proposedScore).toBe(4);
    expect(state.proposedSource).toBe("voice");
  });

  it("proposes the inferred score, records it as « note IA », and keeps the validated score apart", () => {
    const pending = applyFollowUp(submitAnswer(opened(), "J'ai adoré, tout était clair."), null);
    const scoring = applyInferredScore(pending, { score: 4, confidence: 0.85 });
    expect(scoring.step).toBe("score");
    expect(scoring.proposedScore).toBe(4);
    expect(scoring.proposedSource).toBe("ai");
    expect(scoring.dimensions.start_role).toMatchObject({ ai_score: 4, ai_confidence: 0.85 });
    // ✓
    const confirmed = confirmScore(scoring, 4, "ai_confirmed").dimensions.start_role;
    expect(confirmed).toMatchObject({ score: 4, score_source: "ai_confirmed", ai_score: 4 });
    // − / +
    const adjusted = confirmScore(scoring, adjustScore(4, 1), "ai_adjusted").dimensions.start_role;
    expect(adjusted).toMatchObject({ score: 5, score_source: "ai_adjusted", ai_score: 4 });
    // « je préfère ne pas noter »: null, never 0, the proposal is still recorded.
    const declined = confirmScore(scoring, null, "touch").dimensions.start_role;
    expect(declined).toMatchObject({ score: null, score_source: null, ai_score: 4 });
  });

  it("low confidence, failure or no score: nothing proposed, the score is asked directly", () => {
    const pending = applyFollowUp(submitAnswer(opened(), "Je ne sais pas."), null);
    for (const result of [null, { score: 3 as const, confidence: 0.4 }, { score: null, confidence: 0.9 }, { score: 9 as never, confidence: 1 }]) {
      const state = applyInferredScore(pending, result);
      expect(state.step).toBe("score");
      expect(state.proposedScore).toBeNull();
      expect(state.dimensions.start_role.ai_score).toBeNull();
      // A claimed confirmation without a proposal is a plain touch.
      expect(confirmScore(state, 3, "ai_confirmed").dimensions.start_role.score_source).toBe("touch");
    }
    expect(proposableScore({ score: 2, confidence: SCORE_CONFIDENCE_THRESHOLD })).toBe(2);
  });

  it("proposes nothing for « Oui. » alone: gpt-5.6-luna answers 4 with 0.72, below the threshold", () => {
    expect(proposableScore({ score: 4, confidence: 0.72 })).toBeNull();
    expect(proposableScore({ score: 4, confidence: 0.9 })).toBe(4);
  });

  it("adjusts within 1–5 only", () => {
    expect(adjustScore(5, 1)).toBe(5);
    expect(adjustScore(1, -1)).toBe(1);
    expect(adjustScore(3, -1)).toBe(2);
    expect(adjustScore(null, 1)).toBeNull();
  });

  it("infers from the answer, then « Relance — … » and its answer", () => {
    let state = applyFollowUp(submitAnswer(opened(), "Bof."), "Qu'est-ce qui manquait ?");
    state = submitFollowUpAnswer(state, "Des consignes.");
    expect(scoreInferenceText(state.dimensions.start_role)).toBe("Bof.\n\nRelance — Qu'est-ce qui manquait ?\nDes consignes.");
  });

  it("keeps « not rated » (null) distinct from any score and never defaults", () => {
    let state = opened();
    for (const key of CONVERSATIONAL_DIMENSIONS) expect(state.dimensions[key].score).toBeNull();
    state = runDimension(state, "Je ne sais pas trop.", null);
    expect(state.dimensions.start_role.score).toBeNull();
    expect(state.dimensions.start_role.score_source).toBeNull();
    expect(state.dimensions.start_role.score).not.toBe(0);
    state = runDimension(state, "Intéressant au début.", 1);
    expect(state.dimensions.interface.score).toBe(1);
  });

  it("confirms a spoken score only for the score heard; otherwise it is a touch", () => {
    const scoring = applyFollowUp(submitAnswer(opened(), "Franchement 3 sur 5."), null);
    expect(scoring.proposedScore).toBe(3);
    expect(confirmScore(scoring, 3, "voice_confirmed").dimensions.start_role.score_source).toBe("voice_confirmed");
    expect(confirmScore(scoring, 5, "voice_confirmed").dimensions.start_role.score_source).toBe("touch");
  });

  it("detects spoken scores without inventing one", () => {
    expect(detectSpokenScore("je dirais 4")).toBe(4);
    expect(detectSpokenScore("Je mettrais cinq")).toBe(5);
    expect(detectSpokenScore("2/5")).toBe(2);
    expect(detectSpokenScore("trois sur cinq")).toBe(3);
    expect(detectSpokenScore("j’ai parlé 4 minutes avec Max")).toBeNull();
    expect(detectSpokenScore("je dirais 7")).toBeNull();
    expect(detectSpokenScore("c'était bien")).toBeNull();
  });

  it("never turns session context into a question", () => {
    const texts = Object.values(questions).join(" ").toLowerCase();
    for (const forbidden of ["avez-vous vu le film", "smartphone", "latence", "durée", "avatar", "mains libres"]) {
      expect(texts).not.toContain(forbidden);
    }
  });
});

describe("questionnaire mode setting", () => {
  it("falls back to the PRD4 form unless conversational is chosen explicitly", () => {
    expect(getGameplaySettings().QUESTIONNAIRE_MODE).toBe("prd4");
    expect(normalizeQuestionnaireMode(undefined)).toBe("prd4");
    expect(normalizeQuestionnaireMode("anything")).toBe("prd4");
    expect(normalizeQuestionnaireMode(true)).toBe("prd4");
    expect(normalizeQuestionnaireMode("conversational")).toBe("conversational");
  });
});

describe("questions about the videos seen", () => {
  const videoPlan = [
    { videoId: "v1", question: "Vidéo 1 ?", reason: "doubtful" as const },
    { videoId: "v2", question: "Vidéo 2 ?", reason: "worked" as const },
  ];
  const atImmersion = (plan: typeof videoPlan) => {
    let state = submitProfile(startFlow(questions, plan), { age: "26–35", familiarity: "Parfois" });
    while (currentDimension(state) !== "immersion") state = runDimension(state, "Réponse", 3);
    return state;
  };

  it("take the place of the follow-up, one after the other, and only those shown are recorded", () => {
    let state = submitAnswer(atImmersion(videoPlan), "Touchant, parce que sombre.");
    expect(state.step).toBe("video_question");
    expect(currentVideoQuestion(state)).toEqual({ question: "Vidéo 1 ?", rank: 1, total: 2 });
    expect(state.dimensions.immersion.video_questions).toHaveLength(1);
    state = submitVideoAnswer(state, " Trop longue. ");
    expect(currentVideoQuestion(state)).toEqual({ question: "Vidéo 2 ?", rank: 2, total: 2 });
    state = submitVideoAnswer(state, "");
    expect(state.step).not.toBe("video_question");
    expect(state.step).not.toBe("follow_up_pending");
    expect(state.followUpRequested).not.toContain("immersion");
    expect(state.dimensions.immersion.video_questions).toEqual([
      { video_id: "v1", reason: "doubtful", question: "Vidéo 1 ?", answer: "Trop longue." },
      { video_id: "v2", reason: "worked", question: "Vidéo 2 ?", answer: "" },
    ]);
    expect(state.dimensions.immersion.follow_up).toBeNull();
  });

  it("change nothing in the step when no video is planned", () => {
    const state = submitAnswer(atImmersion([]), "Touchant.");
    expect(state.step).toBe("follow_up_pending");
    expect(state.dimensions.immersion.video_questions).toBeUndefined();
  });

  it("leave the other steps with their follow-up", () => {
    const state = submitAnswer(submitProfile(startFlow(questions, videoPlan), { age: null, familiarity: null }), "Bien.");
    expect(state.step).toBe("follow_up_pending");
  });
});

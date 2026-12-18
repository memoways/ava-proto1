/**
 * Conversational questionnaire — pure state machine (v2 lot 2: steps 0–6).
 *
 * Plan: docs/plan_questionnaire_conversationnel.md. Step 0 (profile) is two
 * quick choices; steps 1–6 are one open question each: open answer → at most
 * ONE targeted follow-up → score → the participant moves on explicitly. The
 * score is a spoken score confirmed, the model's inferred score confirmed (✓)
 * or adjusted (− / +), a tapped 1–5, or « je préfère ne pas noter » (null,
 * never 0). Step 6 ends with two quick choices; step 7 (usage) is quick
 * choices and an optional last word. Nothing advances on its own.
 */
import type {
  ConversationalDimensionKey,
  ConversationalQuickChoices,
  ConversationalScore,
  DimensionAnswer,
} from "@/types";
import {
  CONVERSATIONAL_DIMENSIONS,
  emptyDimensionAnswer,
  emptyQuickChoices,
  normalizeQuickChoices,
  normalizeScore,
  TOTAL_STEPS,
} from "./conversationalQuestionnaire";
import { VIDEO_QUESTIONS_DIMENSION, type VideoQuestion } from "./questionnaireVideoQuestions";
import { sessionUiText } from "./locale/uiText";
import type { UiTextLookup } from "./locale/translations";
import { UI_CATALOG, type UiTextKey } from "./locale/catalog";

export type FlowStep =
  | "profile"
  | "answer"
  | "follow_up_pending"
  | "follow_up"
  | "video_question"
  | "score_pending"
  | "score"
  | "wrap_up_choices"
  | "review";

export type ScoreSource = NonNullable<DimensionAnswer["score_source"]>;

/** Typed model output: a score 1–5 (or null) and a confidence 0–1. */
export interface ScoreInference {
  score: ConversationalScore;
  confidence: number;
}

/**
 * Below this confidence the model's score is not proposed: the score is asked directly.
 * 0.75 and not 0.6: on « Oui. » alone, gpt-5.6-luna answers 4 with 0.72, which proposes a
 * note from no appraisal at all (2 December 2026). Provisional, to measure again on the bench
 * (`npm run eval:questionnaire-score`) with Luna, whose confidences run higher than flash-lite's.
 */
export const SCORE_CONFIDENCE_THRESHOLD = 0.75;

export interface FlowState {
  index: number;
  step: FlowStep;
  dimensions: Record<ConversationalDimensionKey, DimensionAnswer>;
  choices: ConversationalQuickChoices;
  /** Dimensions for which a follow-up was already requested (answered or not): never twice. */
  followUpRequested: ConversationalDimensionKey[];
  /** Questions on the videos seen, asked in their step in place of the follow-up; empty = none. */
  videoPlan: readonly VideoQuestion[];
  /** Score shown for confirmation, never applied silently. */
  proposedScore: ConversationalScore;
  /** Where the proposal comes from: the participant's own words, or the model. */
  proposedSource: "voice" | "ai" | null;
}

/** Catalogue keys by dimension, spelled out so each key is read where it is shown (lot M8). */
const DIMENSION_KEYS = {
  start_role: "voiceQuestionnaire.dimension.start_role",
  interface: "voiceQuestionnaire.dimension.interface",
  characters: "voiceQuestionnaire.dimension.characters",
  immersion: "voiceQuestionnaire.dimension.immersion",
  technical: "voiceQuestionnaire.dimension.technical",
  wrap_up: "voiceQuestionnaire.dimension.wrap_up",
} as const satisfies Record<ConversationalDimensionKey, UiTextKey>;

const SCORE_PROMPT_KEYS = {
  start_role: "voiceQuestionnaire.scorePrompt.start_role",
  interface: "voiceQuestionnaire.scorePrompt.interface",
  characters: "voiceQuestionnaire.scorePrompt.characters",
  immersion: "voiceQuestionnaire.scorePrompt.immersion",
  technical: "voiceQuestionnaire.scorePrompt.technical",
  wrap_up: "voiceQuestionnaire.scorePrompt.wrap_up",
} as const satisfies Record<ConversationalDimensionKey, UiTextKey>;

function frenchOf(keys: Record<ConversationalDimensionKey, UiTextKey>): Record<ConversationalDimensionKey, string> {
  return Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, UI_CATALOG[keys[key]].fr])) as Record<ConversationalDimensionKey, string>;
}

/** French titles, as stored and read by the admin, the export and the model: from the catalogue's French. */
export const DIMENSION_LABELS: Record<ConversationalDimensionKey, string> = frenchOf(DIMENSION_KEYS);

export const PROFILE_LABEL = "Profil";

/**
 * What the participant reads, in the session language (lot M8). The constants
 * above stay French: the admin, the export, the summary and the model read them.
 */
export function playerDimensionLabel(key: ConversationalDimensionKey, uiText: UiTextLookup = sessionUiText): string {
  return uiText(DIMENSION_KEYS[key]);
}

export function playerScorePrompt(key: ConversationalDimensionKey, uiText: UiTextLookup = sessionUiText): string {
  return uiText(SCORE_PROMPT_KEYS[key]);
}

/** How the score question names each step (« … de 1 à 5 ? »), in French. */
export const SCORE_PROMPTS: Record<ConversationalDimensionKey, string> = frenchOf(SCORE_PROMPT_KEYS);

export function currentDimension(state: FlowState): ConversationalDimensionKey {
  return CONVERSATIONAL_DIMENSIONS[Math.min(state.index, CONVERSATIONAL_DIMENSIONS.length - 1)];
}

/** Step number 0–6 shown to the participant. */
export function currentStepNumber(state: FlowState): number {
  if (state.step === "profile") return 0;
  if (state.step === "review") return TOTAL_STEPS;
  return Math.min(state.index, CONVERSATIONAL_DIMENSIONS.length - 1) + 1;
}

/**
 * Spoken value of the progress bar (aria-valuetext). Never shown on screen:
 * a visible « X/6 » misled when complementary questions appear (task of
 * 2 December 2026). The profile (step 0) has none.
 */
export function progressValueText(state: FlowState, uiText: UiTextLookup = sessionUiText): string | undefined {
  const step = currentStepNumber(state);
  return step === 0 ? undefined : uiText("voiceQuestionnaire.progressValue", { step: String(step), total: String(TOTAL_STEPS) });
}

export function stepTitle(state: FlowState, uiText: UiTextLookup = sessionUiText): string {
  if (state.step === "profile") return uiText("voiceQuestionnaire.profileTitle");
  return playerDimensionLabel(currentDimension(state), uiText);
}

export function startFlow(questions: Record<ConversationalDimensionKey, string>, videoPlan: readonly VideoQuestion[] = []): FlowState {
  const dimensions = {} as Record<ConversationalDimensionKey, DimensionAnswer>;
  for (const key of CONVERSATIONAL_DIMENSIONS) dimensions[key] = emptyDimensionAnswer(questions[key]);
  return {
    index: 0,
    step: "profile",
    dimensions,
    choices: emptyQuickChoices(),
    followUpRequested: [],
    videoPlan,
    proposedScore: null,
    proposedSource: null,
  };
}

function patch(state: FlowState, key: ConversationalDimensionKey, change: Partial<DimensionAnswer>): FlowState["dimensions"] {
  return { ...state.dimensions, [key]: { ...state.dimensions[key], ...change } };
}

/** Step 0: age and familiarity (each may stay unanswered). */
export function submitProfile(
  state: FlowState,
  profile: Pick<ConversationalQuickChoices, "age" | "familiarity">,
): FlowState {
  if (state.step !== "profile") return state;
  const choices = normalizeQuickChoices({ ...state.choices, ...profile });
  return { ...state, choices, step: "answer" };
}

/** Whether the answer validated now may still receive a follow-up. */
export function canRequestFollowUp(state: FlowState): boolean {
  return state.step === "answer" && !state.followUpRequested.includes(currentDimension(state));
}

/**
 * Moves to the score: a score the participant said is proposed at once;
 * otherwise the step becomes `score_pending` and the caller asks the model.
 */
function toScore(state: FlowState, dimensions: FlowState["dimensions"]): FlowState {
  const d = dimensions[currentDimension(state)];
  const spoken = detectSpokenScore(d.follow_up?.answer ?? "") ?? detectSpokenScore(d.answer);
  if (spoken !== null) return { ...state, dimensions, step: "score", proposedScore: spoken, proposedSource: "voice" };
  return { ...state, dimensions, step: "score_pending", proposedScore: null, proposedSource: null };
}

/**
 * The participant validated the open answer. When a follow-up may be asked
 * the step becomes `follow_up_pending` (the caller asks proxy-llm),
 * otherwise the score.
 */
export function submitAnswer(state: FlowState, text: string): FlowState {
  if (state.step !== "answer") return state;
  const answer = text.trim();
  if (!answer) return state;
  const key = currentDimension(state);
  const dimensions = patch(state, key, { answer });
  if (key === VIDEO_QUESTIONS_DIMENSION && state.videoPlan.length) return askVideoQuestion(state, dimensions, 0);
  if (canRequestFollowUp(state)) {
    return { ...state, dimensions, step: "follow_up_pending", followUpRequested: [...state.followUpRequested, key] };
  }
  return toScore(state, dimensions);
}

/** Shows one planned question; only a question really shown is recorded. */
function askVideoQuestion(state: FlowState, dimensions: FlowState["dimensions"], rank: number): FlowState {
  const key = currentDimension(state);
  const { videoId, reason, question } = state.videoPlan[rank];
  const asked = [...(dimensions[key].video_questions ?? []), { video_id: videoId, reason, question, answer: "" }];
  return { ...state, step: "video_question", dimensions: { ...dimensions, [key]: { ...dimensions[key], video_questions: asked } } };
}

/** The video question on screen, with its rank; null outside that step. */
export function currentVideoQuestion(state: FlowState): { question: string; rank: number; total: number } | null {
  if (state.step !== "video_question") return null;
  const asked = state.dimensions[currentDimension(state)].video_questions ?? [];
  const last = asked[asked.length - 1];
  return last ? { question: last.question, rank: asked.length, total: state.videoPlan.length } : null;
}

/** Answer to the video question on screen (empty = « Passer »), then the next one, then the score. */
export function submitVideoAnswer(state: FlowState, text: string): FlowState {
  if (state.step !== "video_question") return state;
  const key = currentDimension(state);
  const asked = state.dimensions[key].video_questions ?? [];
  const dimensions = patch(state, key, {
    video_questions: asked.map((item, index) => (index === asked.length - 1 ? { ...item, answer: text.trim() } : item)),
  });
  if (asked.length < state.videoPlan.length) return askVideoQuestion(state, dimensions, asked.length);
  // The score stays that of the step: it is read on the main answer, never on a comment about one video.
  return toScore(state, dimensions);
}

/** Result of the follow-up request: a question, or null (all covered, failure, timeout). */
export function applyFollowUp(state: FlowState, question: string | null): FlowState {
  if (state.step !== "follow_up_pending") return state;
  const key = currentDimension(state);
  const cleaned = question?.trim() ?? "";
  if (!cleaned) return toScore(state, state.dimensions);
  return { ...state, step: "follow_up", dimensions: patch(state, key, { follow_up: { question: cleaned, answer: "" } }) };
}

/** Empty text = « Passer ». */
export function submitFollowUpAnswer(state: FlowState, text: string): FlowState {
  if (state.step !== "follow_up") return state;
  const key = currentDimension(state);
  const followUp = state.dimensions[key].follow_up;
  if (!followUp) return state;
  return toScore(state, patch(state, key, { follow_up: { ...followUp, answer: text.trim() } }));
}

/** Text the score is inferred from: the answer and the follow-up exchange. */
export function scoreInferenceText(d: DimensionAnswer): string {
  const parts = [d.answer.trim()];
  if (d.follow_up?.answer.trim()) parts.push(`Relance — ${d.follow_up.question}\n${d.follow_up.answer.trim()}`);
  return parts.filter(Boolean).join("\n\n");
}

/** Model score proposed only when it is a valid 1–5 with enough confidence. */
export function proposableScore(result: ScoreInference | null): ConversationalScore {
  if (!result) return null;
  const score = normalizeScore(result.score);
  return score !== null && Number.isFinite(result.confidence) && result.confidence >= SCORE_CONFIDENCE_THRESHOLD ? score : null;
}

/**
 * Result of the score inference (null on failure or timeout). The proposed
 * score is recorded as `ai_score` (« … note IA ») whatever the participant
 * validates next; a low confidence proposes nothing and asks directly.
 */
export function applyInferredScore(state: FlowState, result: ScoreInference | null): FlowState {
  if (state.step !== "score_pending") return state;
  const key = currentDimension(state);
  const proposed = proposableScore(result);
  const confidence = result && Number.isFinite(result.confidence) ? Math.max(0, Math.min(1, result.confidence)) : null;
  return {
    ...state,
    step: "score",
    dimensions: patch(state, key, { ai_score: proposed, ai_confidence: proposed === null ? null : confidence }),
    proposedScore: proposed,
    proposedSource: proposed === null ? null : "ai",
  };
}

/** The source actually recorded: a claimed confirmation must match the proposal. */
function effectiveSource(state: FlowState, score: ConversationalScore, source: ScoreSource): DimensionAnswer["score_source"] {
  if (score === null) return null;
  const proposed = state.proposedScore;
  if (source === "voice_confirmed") return state.proposedSource === "voice" && score === proposed ? "voice_confirmed" : "touch";
  if (source === "ai_confirmed") return state.proposedSource === "ai" && score === proposed ? "ai_confirmed" : "touch";
  if (source === "ai_adjusted") {
    if (state.proposedSource !== "ai" || proposed === null) return "touch";
    return score === proposed ? "ai_confirmed" : "ai_adjusted";
  }
  return "touch";
}

/** − / + on the proposed score, kept within 1–5. */
export function adjustScore(score: ConversationalScore, delta: -1 | 1): ConversationalScore {
  if (score === null) return null;
  return normalizeScore(Math.max(1, Math.min(5, score + delta)));
}

/**
 * Confirms the score of the current dimension. `null` = « je préfère ne pas
 * noter ». After « Bilan », the step-6 quick choices follow.
 */
export function confirmScore(
  state: FlowState,
  score: ConversationalScore,
  source: ScoreSource,
): FlowState {
  if (state.step !== "score") return state;
  const key = currentDimension(state);
  const normalized = normalizeScore(score);
  const dimensions = patch(state, key, {
    score: normalized,
    score_source: effectiveSource(state, normalized, source),
  });
  const isLast = state.index >= CONVERSATIONAL_DIMENSIONS.length - 1;
  return {
    ...state,
    dimensions,
    index: isLast ? state.index : state.index + 1,
    step: isLast ? "wrap_up_choices" : "answer",
    proposedScore: null,
    proposedSource: null,
  };
}

/** Step 6 quick choices: felt duration and recommendation 1–5 (each may stay unanswered). */
export function submitWrapUpChoices(
  state: FlowState,
  choices: Pick<ConversationalQuickChoices, "duration" | "recommendation">,
): FlowState {
  if (state.step !== "wrap_up_choices") return state;
  return { ...state, choices: normalizeQuickChoices({ ...state.choices, ...choices }), step: "review" };
}

const NUMBER_WORDS: Record<string, 1 | 2 | 3 | 4 | 5> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };
const NUMBER = "([1-5]|un|une|deux|trois|quatre|cinq)";
const SCORE_PATTERNS: RegExp[] = [
  new RegExp(`\\b${NUMBER}\\s*(?:/|sur)\\s*(?:5|cinq)\\b`, "i"),
  new RegExp(`\\b(?:je\\s+(?:dirais|mettrais|donnerais|donne|mets|note)|(?:ma\\s+)?note\\s*(?::|de)?|j'?\\s*(?:dirais|mettrais|donnerais))\\s+${NUMBER}\\b`, "i"),
];

/**
 * A score the participant said themselves (« je dirais 4 », « 3 sur 5 »).
 * Returned for confirmation only; never stored without a tap.
 */
export function detectSpokenScore(text: string): ConversationalScore {
  const normalized = text.toLowerCase().replace(/[’`]/g, "'");
  for (const pattern of SCORE_PATTERNS) {
    const match = normalized.match(pattern);
    if (!match) continue;
    const raw = match[1];
    const value = /^[1-5]$/.test(raw) ? Number(raw) : NUMBER_WORDS[raw];
    const score = normalizeScore(value);
    if (score !== null) return score;
  }
  return null;
}

export function isFlowComplete(state: FlowState): boolean {
  return state.step === "review";
}

/** Whether the flow waits for a model call (no progress snapshot then). */
export function isPending(state: FlowState): boolean {
  return state.step === "follow_up_pending" || state.step === "score_pending";
}

/**
 * Number (0–6) of the last fully validated step (« Dernière étape »), null
 * while the profile is not validated. Step 6 counts once its quick choices
 * are validated.
 */
export function validatedStepCount(state: FlowState): number | null {
  switch (state.step) {
    case "profile": return null;
    case "wrap_up_choices": return CONVERSATIONAL_DIMENSIONS.length - 1;
    case "review": return TOTAL_STEPS;
    default: return state.index;
  }
}

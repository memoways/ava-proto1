/**
 * Questions about the videos really seen (contextual questionnaire, lot 1), pure.
 *
 * Plan: docs/plan_questionnaire_contextuel.md. The back-office sets how many (0–4, `videoQuestions`). They are asked in
 * the « Immersion et émotion » step, in place of its follow-up, so one question weighs no more than before. No video
 * seen: no question about videos at all, the author's own ones included. No model call.
 */
import type { ConversationalDimensionKey, ConversationalSessionContext } from "@/types";
import { baseDimensionQuestions, CONVERSATIONAL_DIMENSIONS } from "./conversationalQuestionnaire";
import type { QuestionnaireQuestionsSettings } from "./settingsService";
import { foldCharacterName } from "./characterRegistry";
import { DEFAULT_LOCALE, type Locale } from "./locale/locales";
import {
  VIDEO_DETAIL_PATTERNS, VIDEO_NAMES, videoLabel, videoQuestionText,
  type VideoDetail, type VideoPlace, type VideoWho,
} from "./locale/questionnaireVideoTexts";

/** The step that carries the video questions. */
export const VIDEO_QUESTIONS_DIMENSION: ConversationalDimensionKey = "immersion";

/** One video the player saw, in viewing order. */
export interface SeenVideo {
  id: string;
  /** Cut before its end. */
  partial: boolean;
  /** How sure the choice was (0–1); null when unknown. */
  confidence: number | null;
  /** Score 0–5 given in test mode during this call; null when not rated. */
  rating: number | null;
}

/** What the catalogue knows of a video; every field may be missing. */
export interface VideoFacts {
  id: string;
  nature?: string | null;
  description?: string | null;
  ai_description?: string | null;
  on_screen?: string[] | null;
}

export type VideoQuestionReason = "doubtful" | "worked";

export interface VideoQuestion {
  videoId: string;
  question: string;
  /** Why this video was picked: kept for the analysis, never shown to the participant. */
  reason: VideoQuestionReason;
}

/**
 * How likely the video was a problem, higher = more doubtful. A score given during the call decides alone; otherwise a
 * cut video, then a hesitant choice. An order between the videos of one call, not a measure of quality.
 */
export function videoDoubt(video: SeenVideo): number {
  if (video.rating !== null) return (5 - video.rating) * 2;
  const hesitation = video.confidence === null ? 0.5 : 1 - Math.max(0, Math.min(1, video.confidence));
  return 4 + (video.partial ? 3 : 0) + hesitation * 2;
}

/** Share of the videos that worked: none for one question, one for two or three, two for four. */
export function workedShare(count: number): number {
  return Math.floor(count / 2);
}

function who(facts: VideoFacts | undefined): VideoWho {
  const names = (facts?.on_screen ?? []).map(foldCharacterName);
  return (Object.keys(VIDEO_NAMES) as Array<keyof typeof VIDEO_NAMES>).filter((key) => names.includes(key));
}

/** What the image shows, never the title: the AI description, else the first sentence of the human one. */
function details(facts: VideoFacts | undefined): VideoDetail[] {
  const seen = facts?.ai_description?.trim() || facts?.description?.trim().split(/(?<=[.!?])\s/)[0] || "";
  return VIDEO_DETAIL_PATTERNS.filter(([, pattern]) => pattern.test(seen)).map(([detail]) => detail);
}

/**
 * Picks at most `count` videos, the most doubtful first, then those that worked, and writes one question for each. A
 * video that cannot be told from another one already named is left out rather than asked about vaguely.
 */
export function planVideoQuestions(input: {
  count: number;
  seen: readonly SeenVideo[];
  facts: readonly VideoFacts[];
  locale?: Locale;
}): VideoQuestion[] {
  const { seen } = input;
  const locale = input.locale ?? DEFAULT_LOCALE;
  const count = Math.min(Math.max(0, Math.floor(input.count)), seen.length);
  if (!count) return [];
  const byId = new Map(input.facts.map((facts) => [facts.id, facts]));
  const used = new Set<string>();
  const picked: VideoQuestion[] = [];

  const ask = (index: number, reason: VideoQuestionReason): boolean => {
    const video = seen[index];
    const facts = byId.get(video.id);
    const people = who(facts);
    const label = [...details(facts).map((detail) => videoLabel(people, detail, locale)), videoLabel(people, null, locale)]
      .find((candidate) => candidate !== null && !used.has(candidate)) ?? null;
    const place: VideoPlace | null = seen.length === 1 ? "only" : index === 0 ? "first" : index === seen.length - 1 ? "last" : null;
    const key = label ?? (place ? `place:${place}` : null);
    if (!key || used.has(key)) return false;
    used.add(key);
    picked.push({
      videoId: video.id,
      reason,
      question: videoQuestionText({ nature: facts?.nature === "extract" ? "extract" : "cinematic", partial: video.partial, label, place, rank: picked.length, locale }),
    });
    return true;
  };

  // Equal doubt: the most recent video first, the best remembered.
  const doubtfulFirst = seen.map((_, index) => index).sort((a, b) => videoDoubt(seen[b]) - videoDoubt(seen[a]) || b - a);
  const remaining = new Set(doubtfulFirst);
  const take = (order: readonly number[], target: number, reason: VideoQuestionReason) => {
    for (const index of order) {
      if (picked.length >= target) return;
      if (!remaining.delete(index)) continue;
      ask(index, reason);
    }
  };
  take(doubtfulFirst, count - workedShare(count), "doubtful");
  take([...doubtfulFirst].reverse(), count, "worked");
  return picked;
}

/** Videos that are not those of the conversation: the introduction and the live avatar. */
const OTHER_VIDEOS = /vid[ée]o\s+d['’]introduction|avatars?\s+vid[ée]o|vid[ée]o\s+de\s+l['’]avatar|introduct(?:ion|ory)\s+video|video\s+avatars?|einf[üu]hrungsvideo|video-?avatars?/giu;
const SHOWN_VIDEOS = /vid[ée]o|cin[ée]mati[qc]|extraits?\s+du\s+film|intercalaire|film\s+clip|clip\s+from\s+the\s+film|filmausschnitt/iu;

/** Whether a question is about the videos shown during the conversation. */
export function mentionsShownVideos(question: string): boolean {
  return SHOWN_VIDEOS.test(question.replace(OTHER_VIDEOS, " "));
}

/**
 * The author's questions for this session, read on the French texts (before translation). No video seen: those about
 * videos are removed. Video questions planned: the general ones are removed, the adapted ones replace them.
 */
export function questionsForSeenVideos(settings: QuestionnaireQuestionsSettings, seenCount: number): QuestionnaireQuestionsSettings {
  const adapted = seenCount > 0 && settings.videoQuestions > 0;
  if (seenCount > 0 && !adapted) return settings;
  const defaults = baseDimensionQuestions();
  const questions = { ...settings.questions };
  const complementary = { ...settings.complementary };
  for (const key of CONVERSATIONAL_DIMENSIONS) {
    if (seenCount === 0 && mentionsShownVideos(questions[key])) questions[key] = defaults[key];
    complementary[key] = complementary[key].filter((question) => !mentionsShownVideos(question));
  }
  return { ...settings, questions, complementary };
}

/** A follow-up written by the model about videos nobody saw. The introduction and the live avatar stay allowed. */
export function followUpAboutUnseenVideo(
  question: string,
  dimension: ConversationalDimensionKey,
  context: Pick<ConversationalSessionContext, "cinematics" | "call_mode">,
): boolean {
  if (context.cinematics.length || dimension === "start_role") return false;
  if (dimension === "technical" && context.call_mode === "streaming_avatar") return false;
  return mentionsShownVideos(question);
}

/**
 * French reading of a questionnaire answered in another language (multilingual
 * plan, lot M8). The answer stays as the person gave it, in the language they
 * spoke; this only proposes a French translation next to it, for the team
 * (admin, export), never in place of it and never sent to Notion.
 *
 * Spending rule: the estimate is shown before any call and the request is
 * refused above the limits of the other drafts (`estimateLineDrafts`). One call,
 * on demand, per questionnaire. The result is kept in this browser, tied to the
 * exact texts, so reading it again costs nothing; nothing is written to the
 * database (writing it there needs Ulrich's agreement, plan lot M8).
 */
import { callLLM } from "../openRouterLLM";
import { CONVERSATIONAL_DIMENSIONS, globalOpinionText } from "../conversationalQuestionnaire";
import type { QuestionnaireConversationalData } from "@/types";
import { DEFAULT_LOCALE, type Locale } from "./locales";
import { sourceHash } from "./catalog";
import {
  MAX_DRAFT_CALL_TOKENS, TRANSLATION_DRAFT_MODEL, estimateLineDrafts, type DraftEstimate,
} from "./translationDrafts";

export interface QuestionnaireText {
  /** Stable place of the text in the questionnaire (`dimensions.interface.answer`). */
  id: string;
  text: string;
}

/** Every free text of the questionnaire, in reading order; empty texts are skipped. */
export function questionnaireTexts(data: QuestionnaireConversationalData): QuestionnaireText[] {
  const found: QuestionnaireText[] = [];
  const add = (id: string, text: string | null | undefined) => {
    const trimmed = (text ?? "").trim();
    if (trimmed) found.push({ id, text: trimmed });
  };
  for (const key of CONVERSATIONAL_DIMENSIONS) {
    const dimension = data.dimensions?.[key];
    if (!dimension) continue;
    add(`dimensions.${key}.question`, dimension.question);
    add(`dimensions.${key}.answer`, dimension.answer);
    add(`dimensions.${key}.follow_up.question`, dimension.follow_up?.question);
    add(`dimensions.${key}.follow_up.answer`, dimension.follow_up?.answer);
    add(`dimensions.${key}.score_comment`, dimension.score_comment);
  }
  add("choices.opinion", globalOpinionText(data.choices));
  return found;
}

/** A questionnaire in French needs no reading; so does a language not known (older sessions). */
export function needsFrenchReading(locale: unknown): locale is Exclude<Locale, "fr"> {
  return typeof locale === "string" && locale !== DEFAULT_LOCALE && locale !== "unknown" && locale.length > 0;
}

export function estimateFrenchReading(texts: readonly QuestionnaireText[]): DraftEstimate {
  return estimateLineDrafts(texts.map((item) => item.text));
}

const LANGUAGE_NAMES_EN: Record<string, string> = { en: "English", de: "German", es: "Spanish" };

export function buildFrenchReadingMessages(texts: readonly QuestionnaireText[], locale: string) {
  const language = LANGUAGE_NAMES_EN[locale] ?? locale;
  const system = [
    `You translate into French answers and questions of a short feedback form written in ${language} by a participant of an interactive fiction, "Où est Ava ?".`,
    "The translation is for the team that reads the feedback: faithful, same tone and same level of detail. Do not summarize, correct, soften or add anything. Keep proper names unchanged.",
    "Return only JSON: an object mapping each number to its French translation.",
  ].join("\n");
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: JSON.stringify(Object.fromEntries(texts.map((item, index) => [String(index + 1), item.text]))) },
  ];
}

/** French reading keyed by text id; an unusable answer leaves the text without translation. */
export async function translateQuestionnaireToFrench(
  texts: readonly QuestionnaireText[],
  locale: string,
  llm: typeof callLLM = callLLM,
): Promise<Map<string, string>> {
  const estimate = estimateFrenchReading(texts);
  if (!estimate.allowed) throw new Error(estimate.reason ?? "Traduction refusée.");
  const keys = texts.map((_, index) => String(index + 1));
  const raw = await llm(buildFrenchReadingMessages(texts, locale), {
    model: TRANSLATION_DRAFT_MODEL,
    temperature: 0.1,
    max_tokens: Math.min(MAX_DRAFT_CALL_TOKENS, Math.max(400, estimate.outputTokens * 2)),
    timeoutMs: 60_000,
    reasoning: false,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "questionnaire_french",
        strict: true,
        schema: { type: "object", properties: Object.fromEntries(keys.map((key) => [key, { type: "string" }])), required: keys, additionalProperties: false },
      },
    },
    feature_key: "questionnaire_translation",
  });
  let answer: Record<string, unknown> = {};
  try {
    answer = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, ""));
  } catch {
    // Every text stays without translation.
  }
  return new Map(texts.flatMap((item, index) => {
    const value = answer?.[String(index + 1)];
    return typeof value === "string" && value.trim() ? [[item.id, value.trim()] as const] : [];
  }));
}

// ── Kept in this browser ────────────────────────────────────────────────────

const STORAGE_PREFIX = "ava_questionnaire_french_v1:";

interface StoredReading {
  entries: Record<string, { hash: string; fr: string }>;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The translations still valid for these exact texts (a corrected answer loses its translation). */
export function readCachedFrench(sessionId: string, texts: readonly QuestionnaireText[]): Map<string, string> {
  const result = new Map<string, string>();
  try {
    const stored = JSON.parse(storage()?.getItem(`${STORAGE_PREFIX}${sessionId}`) ?? "null") as StoredReading | null;
    for (const item of texts) {
      const entry = stored?.entries?.[item.id];
      if (entry && entry.hash === sourceHash(item.text) && typeof entry.fr === "string") result.set(item.id, entry.fr);
    }
  } catch {
    // Unreadable: nothing is kept.
  }
  return result;
}

export function cacheFrench(sessionId: string, texts: readonly QuestionnaireText[], french: ReadonlyMap<string, string>): void {
  const entries: StoredReading["entries"] = {};
  for (const item of texts) {
    const fr = french.get(item.id);
    if (fr) entries[item.id] = { hash: sourceHash(item.text), fr };
  }
  try {
    storage()?.setItem(`${STORAGE_PREFIX}${sessionId}`, JSON.stringify({ entries } satisfies StoredReading));
  } catch {
    // Storage full or refused: the reading is shown, just not kept.
  }
}

/** Texts without a valid translation yet. */
export function untranslated(texts: readonly QuestionnaireText[], french: ReadonlyMap<string, string>): QuestionnaireText[] {
  return texts.filter((item) => !french.has(item.id));
}

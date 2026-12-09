/**
 * French reading of a questionnaire answered in another language (multilingual
 * plan, lots M8 and M8b). The answer stays as the person gave it, in the
 * language they spoke; this only proposes a French translation next to it, for
 * the team (admin, export, Notion), never in place of it.
 *
 * Spending rule: the estimate is shown before any call and the request is
 * refused above the limits of the other drafts (`estimateLineDrafts`). One call,
 * on demand, per questionnaire. Since M8b the result is saved in
 * `questionnaire_french_readings` (the same for the whole team), tied to the
 * exact texts, then written into the questionnaire's Notion row by
 * `sync-questionnaire` (action `french_reading`). The browser copy of M8 stays
 * as a fallback when the table cannot be read.
 */
import { supabase } from "@/integrations/supabase/client";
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

// ── Saved for the team (lot M8b) ────────────────────────────────────────────

const TABLE = "questionnaire_french_readings";

export type StoredEntries = Record<string, { hash: string; fr: string }>;

function entriesFor(texts: readonly QuestionnaireText[], french: ReadonlyMap<string, string>): StoredEntries {
  const entries: StoredEntries = {};
  for (const item of texts) {
    const fr = french.get(item.id);
    if (fr) entries[item.id] = { hash: sourceHash(item.text), fr };
  }
  return entries;
}

/** Translations of `entries` still valid for these exact texts. */
export function validFrench(texts: readonly QuestionnaireText[], entries: unknown): Map<string, string> {
  const result = new Map<string, string>();
  if (!entries || typeof entries !== "object") return result;
  for (const item of texts) {
    const entry = (entries as Record<string, { hash?: unknown; fr?: unknown } | undefined>)[item.id];
    if (entry && entry.hash === sourceHash(item.text) && typeof entry.fr === "string" && entry.fr) result.set(item.id, entry.fr);
  }
  return result;
}

/** Saved reading, else this browser's copy (table unreadable, e.g. before the migration). */
export async function loadFrenchReading(sessionId: string, texts: readonly QuestionnaireText[]): Promise<Map<string, string>> {
  try {
    const { data, error } = await supabase.from(TABLE as never).select("entries").eq("session_id", sessionId).maybeSingle();
    if (error) throw error;
    const saved = validFrench(texts, (data as { entries?: unknown } | null)?.entries);
    return saved.size ? saved : readCachedFrench(sessionId, texts);
  } catch {
    return readCachedFrench(sessionId, texts);
  }
}

/**
 * Saves the reading for the team, then writes it into the questionnaire's
 * Notion row. Each step reports on its own: a Notion failure keeps the saved
 * reading. The browser copy is always kept too.
 */
export async function saveFrenchReading(
  sessionId: string,
  locale: string,
  texts: readonly QuestionnaireText[],
  french: ReadonlyMap<string, string>,
): Promise<{ saved: boolean; notion: boolean; error?: string }> {
  cacheFrench(sessionId, texts, french);
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth?.user?.id ?? null;
  const { error } = await supabase.from(TABLE as never).upsert({
    session_id: sessionId,
    locale,
    entries: entriesFor(texts, french),
    model: TRANSLATION_DRAFT_MODEL,
    created_by: userId,
    updated_by: userId,
  } as never, { onConflict: "session_id" });
  if (error) return { saved: false, notion: false, error: error.message };
  const { data, error: notionError } = await supabase.functions.invoke("sync-questionnaire", {
    body: { action: "french_reading", sessionId },
  });
  if (notionError || !(data as { success?: boolean } | null)?.success) {
    return { saved: true, notion: false, error: notionError?.message ?? (data as { reason?: string } | null)?.reason ?? "Notion non mis à jour" };
  }
  return { saved: true, notion: true };
}

/** Texts without a valid translation yet. */
export function untranslated(texts: readonly QuestionnaireText[], french: ReadonlyMap<string, string>): QuestionnaireText[] {
  return texts.filter((item) => !french.has(item.id));
}

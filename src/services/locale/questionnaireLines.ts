/**
 * Questions of the spoken questionnaire written in the back-office (multilingual
 * plan, lot M8): the six main questions and the complementary ones, in a
 * non-French session.
 *
 * Rows of `translations_global`, scope `questionnaire`, `entity_id` `question`,
 * `field` the hash of the French text: one translation for every environment,
 * and a question rewritten in French simply has no translation until it gets
 * one. French stays as written and needs no read; a missing translation shows
 * the French question and is reported (alert in a sandbox, error in production).
 *
 * What the participant answers stays in the language they spoke, and the
 * stored question is the one they saw.
 */
import { supabase } from "@/integrations/supabase/client";
import { getRuntimeContext } from "@/services/environmentContext";
import type { ConversationalDimensionKey } from "@/types";
import type { QuestionnaireQuestionsSettings } from "@/services/settingsService";
import { DEFAULT_LOCALE, type Locale } from "./locales";
import { sourceHash } from "./catalog";
import { getSessionLocale } from "./runtime";
import { isTranslatableLocale, type TranslatableLocale, type TranslationOrigin, type TranslationRow } from "./translations";

export const QUESTIONNAIRE_LINE_SCOPE = "questionnaire";
export const QUESTIONNAIRE_LINE_ENTITY = "question";
const LOAD_TIMEOUT_MS = 3000;

export function questionnaireLineField(french: string): string {
  return `line.${sourceHash(french.trim())}`;
}

const loaded = new Map<Locale, Map<string, string>>();
const pending = new Map<Locale, Promise<void>>();
const reported = new Set<string>();

async function read(locale: TranslatableLocale): Promise<void> {
  const { data, error } = await supabase
    .from("translations_global" as never)
    .select("entity_id,field,value")
    .eq("scope", QUESTIONNAIRE_LINE_SCOPE)
    .eq("locale", locale);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Pick<TranslationRow, "entity_id" | "field" | "value">[];
  loaded.set(locale, new Map(rows.map((row) => [`${row.entity_id}:${row.field}`, row.value])));
}

/** Called before the questionnaire opens. A slow or failed read never blocks it: the French questions are shown. */
export function loadQuestionnaireLines(locale: Locale = getSessionLocale()): Promise<void> {
  if (!isTranslatableLocale(locale) || loaded.has(locale)) return Promise.resolve();
  let request = pending.get(locale);
  if (!request) {
    request = read(locale)
      .catch((error) => { console.warn("[traductions] Questions du questionnaire illisibles :", error); })
      .finally(() => pending.delete(locale));
    pending.set(locale, request);
  }
  return Promise.race([request, new Promise<void>((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS))]);
}

/** The question as shown in the session language. */
export function sayQuestionnaireLine(french: string, locale: Locale = getSessionLocale()): string {
  if (locale === DEFAULT_LOCALE) return french;
  const field = questionnaireLineField(french);
  const translated = loaded.get(locale)?.get(`${QUESTIONNAIRE_LINE_ENTITY}:${field}`)?.trim();
  if (translated) return translated;
  const report = `${locale}:${field}`;
  if (!reported.has(report)) {
    reported.add(report);
    const environmentId = getRuntimeContext().environmentId;
    const message = `[traductions] Question du questionnaire sans traduction en ${locale} (${environmentId}) : « ${french} » montrée en français.`;
    if (environmentId === "prod") console.error(message);
    else console.warn(message);
  }
  return french;
}

/** The back-office questions in the session language; French returns the same object. */
export function localizeQuestionnaireQuestions(
  settings: QuestionnaireQuestionsSettings,
  locale: Locale = getSessionLocale(),
): QuestionnaireQuestionsSettings {
  if (locale === DEFAULT_LOCALE) return settings;
  const keys = Object.keys(settings.questions) as ConversationalDimensionKey[];
  return {
    ...settings,
    questions: Object.fromEntries(keys.map((key) => [key, sayQuestionnaireLine(settings.questions[key], locale)])) as Record<ConversationalDimensionKey, string>,
    complementary: Object.fromEntries(
      keys.map((key) => [key, settings.complementary[key].map((question) => sayQuestionnaireLine(question, locale))]),
    ) as Record<ConversationalDimensionKey, string[]>,
  };
}

/** Every French text a translation can attach to, without duplicates, in reading order. */
export function questionnaireLineSources(settings: Pick<QuestionnaireQuestionsSettings, "questions" | "complementary">): string[] {
  const keys = Object.keys(settings.questions) as ConversationalDimensionKey[];
  const all = keys.flatMap((key) => [settings.questions[key], ...settings.complementary[key]]);
  return [...new Set(all.map((text) => text.trim()).filter(Boolean))];
}

/** Row written when a translated question is saved: always back to draft. */
export function questionnaireLineRow(input: {
  french: string;
  locale: TranslatableLocale;
  value: string;
  origin: TranslationOrigin;
}): TranslationRow {
  const french = input.french.trim();
  return {
    locale: input.locale,
    scope: QUESTIONNAIRE_LINE_SCOPE,
    entity_id: QUESTIONNAIRE_LINE_ENTITY,
    field: questionnaireLineField(french),
    value: input.value.trim(),
    source_text: french,
    source_hash: sourceHash(french),
    status: "draft",
    stale: false,
    origin: input.origin,
    reviewed_by: null,
    reviewed_at: null,
    validated_by: null,
    validated_at: null,
  };
}

/** Test helper. */
export function resetQuestionnaireLinesForTests(): void {
  loaded.clear();
  pending.clear();
  reported.clear();
}

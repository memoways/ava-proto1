/**
 * Scripted lines spoken by a character without any model call (greetings and
 * recovery lines) in a non-French session (multilingual plan, lot M4).
 *
 * Rows of `translations_global`, scope `character`, `entity_id` the character,
 * `field` the hash of the French line: one text for every environment, and a
 * rewritten French line simply has no translation until it gets one. French
 * stays in the code and needs no read; a missing translation speaks the French
 * line and is reported.
 */
import { supabase } from "@/integrations/supabase/client";
import { getRuntimeContext } from "@/services/environmentContext";
import { DEFAULT_LOCALE, type Locale } from "./locales";
import { sourceHash } from "./catalog";
import { getSessionLocale } from "./runtime";
import { isTranslatableLocale, type TranslatableLocale, type TranslationOrigin, type TranslationRow } from "./translations";

export const CHARACTER_LINE_SCOPE = "character";
const LOAD_TIMEOUT_MS = 3000;

export function characterLineField(french: string): string {
  return `line.${sourceHash(french)}`;
}

const loaded = new Map<Locale, Map<string, string>>();
const pending = new Map<Locale, Promise<void>>();
const reported = new Set<string>();

async function read(locale: TranslatableLocale): Promise<void> {
  const { data, error } = await supabase
    .from("translations_global" as never)
    .select("entity_id,field,value")
    .eq("scope", CHARACTER_LINE_SCOPE)
    .eq("locale", locale);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Pick<TranslationRow, "entity_id" | "field" | "value">[];
  loaded.set(locale, new Map(rows.map((row) => [`${row.entity_id}:${row.field}`, row.value])));
}

/**
 * Called before a call opens. French resolves at once. A slow or failed read
 * never blocks the call: the French lines are spoken and the next call retries.
 */
export function loadCharacterLines(locale: Locale = getSessionLocale()): Promise<void> {
  if (!isTranslatableLocale(locale) || loaded.has(locale)) return Promise.resolve();
  let request = pending.get(locale);
  if (!request) {
    request = read(locale)
      .catch((error) => { console.warn("[traductions] Répliques des personnages illisibles :", error); })
      .finally(() => pending.delete(locale));
    pending.set(locale, request);
  }
  return Promise.race([request, new Promise<void>((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS))]);
}

/** The line as the character says it in the session language. */
export function sayCharacterLine(character: string, french: string, locale: Locale = getSessionLocale()): string {
  if (locale === DEFAULT_LOCALE) return french;
  const field = characterLineField(french);
  const translated = loaded.get(locale)?.get(`${character}:${field}`)?.trim();
  if (translated) return translated;
  const report = `${locale}:${character}:${field}`;
  if (!reported.has(report)) {
    reported.add(report);
    const environmentId = getRuntimeContext().environmentId;
    const message = `[traductions] Réplique de ${character} sans traduction en ${locale} (${environmentId}) : « ${french} » dite en français.`;
    if (environmentId === "prod") console.error(message);
    else console.warn(message);
  }
  return french;
}

/** Row written when a translated line is saved: always back to draft. */
export function characterLineRow(input: {
  character: string;
  french: string;
  locale: TranslatableLocale;
  value: string;
  origin: TranslationOrigin;
}): TranslationRow {
  return {
    locale: input.locale,
    scope: CHARACTER_LINE_SCOPE,
    entity_id: input.character,
    field: characterLineField(input.french),
    value: input.value.trim(),
    source_text: input.french,
    source_hash: sourceHash(input.french),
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
export function resetCharacterLinesForTests(): void {
  loaded.clear();
  pending.clear();
  reported.clear();
}

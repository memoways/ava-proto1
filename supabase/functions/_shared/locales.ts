/**
 * Language codes known to Ava, shared by the browser (`src/services/locale/`)
 * and the Edge Functions (multilingual plan, lot M2). The only other place
 * where a language code is written; guarded by
 * `src/services/locale/noHardcodedLocale.test.ts`.
 *
 * Adding a language means adding its code here and to the `sessions.locale`
 * constraint.
 */
export const LOCALES = ["fr", "en", "de", "es"] as const;

export type Locale = (typeof LOCALES)[number];

/** Option names of the « Langue » select of the Notion base « Questionnaire AVA » (lot M8b). */
export const LOCALE_NOTION_NAMES: Record<Locale, string> = { fr: "Français", en: "Anglais", de: "Allemand", es: "Espagnol" };

/**
 * Language names stored by older Tavus settings (`properties.language`, deprecated), with their
 * code. Wider than `LOCALES`: a stored Italian or Dutch name keeps its code (lot M7).
 */
export const LEGACY_LANGUAGE_NAME_CODES: Record<string, string> = {
  french: "fr",
  english: "en",
  spanish: "es",
  german: "de",
  italian: "it",
  portuguese: "pt",
  dutch: "nl",
};

/** Reference language: every fallback lands here. */
export const DEFAULT_LOCALE: Locale = "fr";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Edge allow-list for the language code a proxy forwards upstream: a known
 * language (`de`, `de-CH` → `de`, `EN` → `en`) or, when allowed, detection
 * (`auto`, or `any` for Gradium).
 * Missing or unknown values give the French default, as before lot M2.
 */
export function edgeLanguageCode(value: unknown, options: { allowAuto?: boolean } = {}): string {
  if (typeof value !== "string") return DEFAULT_LOCALE;
  const text = value.trim().toLowerCase();
  if (options.allowAuto && (text === "auto" || text === "any")) return text;
  const primary = text.split(/[-_]/)[0];
  return isLocale(primary) ? primary : DEFAULT_LOCALE;
}

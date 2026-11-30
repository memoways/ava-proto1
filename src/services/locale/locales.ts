/**
 * Languages known to Ava (multilingual plan, lot M1). The only place in the
 * application where a language code is written: every other module reads the
 * session language through `src/services/locale/` (guarded by
 * `noHardcodedLocale.test.ts`).
 *
 * Spanish is an extension (plan, lot M11): nothing here is limited to three
 * languages. Adding a language means adding its code here and to the
 * `sessions.locale` constraint.
 */
export const LOCALES = ["fr", "en", "de", "es"] as const;

export type Locale = (typeof LOCALES)[number];

/** Reference language: French is always open and every fallback lands here. */
export const DEFAULT_LOCALE: Locale = "fr";

/** Each language named in itself (shown to players in the language selector). */
export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  fr: "Français",
  en: "English",
  de: "Deutsch",
  es: "Español",
};

/** Names shown in the back-office (which stays in French). */
export const LOCALE_ADMIN_NAMES: Record<Locale, string> = {
  fr: "Français",
  en: "Anglais",
  de: "Allemand",
  es: "Espagnol",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Language code of a link value or a browser tag (`de-CH` → `de`, `EN` → `en`);
 * `null` for anything unknown.
 */
export function parseLocaleTag(value: unknown): Locale | null {
  if (typeof value !== "string") return null;
  const primary = value.trim().toLowerCase().split(/[-_]/)[0];
  return isLocale(primary) ? primary : null;
}

/** Filter key of sessions recorded before the language existed (column not readable yet). */
export const UNKNOWN_LOCALE = "unknown";

export function sessionLocaleKey(session: { locale?: unknown }): Locale | typeof UNKNOWN_LOCALE {
  return isLocale(session.locale) ? session.locale : UNKNOWN_LOCALE;
}

/** Back-office label of a session's language ("Inconnue" before the column exists). */
export function sessionLocaleAdminLabel(session: { locale?: unknown }): string {
  const key = sessionLocaleKey(session);
  return key === UNKNOWN_LOCALE ? "Inconnue" : LOCALE_ADMIN_NAMES[key];
}

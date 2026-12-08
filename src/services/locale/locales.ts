/**
 * Languages known to Ava (multilingual plan, lot M1). With
 * `supabase/functions/_shared/locales.ts` (the same list, shared with the Edge
 * Functions since lot M2), the only place where a language code is written:
 * every other module reads the session language through `src/services/locale/`
 * (guarded by `noHardcodedLocale.test.ts`).
 *
 * Spanish is an extension (plan, lot M11): nothing here is limited to three
 * languages. Adding a language means adding its code there and to the
 * `sessions.locale` constraint.
 */
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from "../../../supabase/functions/_shared/locales";

export { DEFAULT_LOCALE, LOCALES, isLocale, type Locale };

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

/**
 * Languages of the Gamiways newsletter (run by Memoways, lot M3a). A session in
 * another language subscribes in French, the newsletter's default.
 */
export const NEWSLETTER_LOCALES = ["fr", "en"] as const;
export type NewsletterLocale = (typeof NEWSLETTER_LOCALES)[number];

export function newsletterLocale(locale: Locale): NewsletterLocale {
  return (NEWSLETTER_LOCALES as readonly string[]).includes(locale) ? locale as NewsletterLocale : "fr";
}

/**
 * Session language resolution at the welcome screen (multilingual plan,
 * section 3.1): link `?lang=` → invitation → station → remembered choice →
 * browser → French.
 *
 * The first source that names a known language decides. A known language that
 * is not open in this environment falls back to French (never to a later
 * source): a `?lang=de` link on a closed language plays French, not the
 * browser's English. Unknown values are ignored and the next source is read.
 */
import { DEFAULT_LOCALE, parseLocaleTag, type Locale } from "./locales";

export type LocaleSource = "link" | "invitation" | "station" | "remembered" | "browser" | "default";

export interface LocaleCandidates {
  link?: string | null;
  /** Language of an external test invitation (not stored yet: arrives with the invitations). */
  invitation?: string | null;
  /** Language of a festival station (not stored yet: arrives with the stations). */
  station?: string | null;
  remembered?: string | null;
  /** `navigator.languages`, most preferred first. */
  browser?: readonly string[] | null;
}

export interface ResolvedLocale {
  locale: Locale;
  source: LocaleSource;
  /** Language asked by the deciding source, when it differs from the result (closed language). */
  refused: Locale | null;
}

export function resolveSessionLocale(candidates: LocaleCandidates, open: readonly Locale[]): ResolvedLocale {
  const ordered: Array<[LocaleSource, Locale | null]> = [
    ["link", parseLocaleTag(candidates.link)],
    ["invitation", parseLocaleTag(candidates.invitation)],
    ["station", parseLocaleTag(candidates.station)],
    ["remembered", parseLocaleTag(candidates.remembered)],
    ["browser", (candidates.browser ?? []).map(parseLocaleTag).find((locale) => locale !== null) ?? null],
  ];
  for (const [source, locale] of ordered) {
    if (!locale) continue;
    if (open.includes(locale)) return { locale, source, refused: null };
    return { locale: DEFAULT_LOCALE, source, refused: locale };
  }
  return { locale: DEFAULT_LOCALE, source: "default", refused: null };
}

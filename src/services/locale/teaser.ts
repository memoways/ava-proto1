/**
 * Introduction teaser per language (multilingual plan, section 3.6, lot M6b).
 *
 * One Gumlet address per language. A language without its own version plays the French teaser,
 * reported once (alert in a sandbox, error in production). No English version exists on
 * 9 December 2026: add its address here when Ulrich provides it.
 */
import { getRuntimeContext } from "@/services/environmentContext";
import { DEFAULT_LOCALE, type Locale } from "./locales";

export const TEASER_VIDEO_URLS: Readonly<Partial<Record<Locale, string>>> = {
  [DEFAULT_LOCALE]: "https://video.gumlet.io/673f29f4a5e1bf70aa645cb7/6acc8341689a80cf2e4a427d/main.m3u8",
};

const reported = new Set<Locale>();

/** Teaser of `locale`, else the French one (reported once per language). */
export function teaserVideoUrl(locale: Locale): string {
  const own = TEASER_VIDEO_URLS[locale];
  if (own) return own;
  if (!reported.has(locale)) {
    reported.add(locale);
    const environmentId = getRuntimeContext().environmentId;
    const message = `[traductions] Teaser sans version en ${locale} (${environmentId}) : teaser français joué.`;
    if (environmentId === "prod") console.error(message);
    else console.warn(message);
  }
  return TEASER_VIDEO_URLS[DEFAULT_LOCALE] as string;
}

export function resetTeaserReportsForTests(): void {
  reported.clear();
}

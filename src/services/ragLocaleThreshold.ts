import { DEFAULT_LOCALE, type Locale } from "@/services/locale/locales";

/**
 * The souvenirs are indexed in French only: the same question resembles them less in English or German
 * (31 Dec 2026, 41 parallel questions: 0.05 on average, up to 0.13 on greetings and « how do you feel »).
 * At the French threshold, 43 % of the right souvenirs were dropped; 0.10 lower gives the French recall back.
 * The reranker still orders what passes.
 */
export const OTHER_LANGUAGE_SIMILARITY_GAP = 0.1;

/** The threshold of the settings is tuned on French; a session in another language uses it lowered. */
export function matchThresholdForLocale(threshold: number | undefined, locale: Locale): number | undefined {
  if (locale === DEFAULT_LOCALE) return threshold;
  return Math.max(0, Number(((threshold ?? 0.3) - OTHER_LANGUAGE_SIMILARITY_GAP).toFixed(4)));
}

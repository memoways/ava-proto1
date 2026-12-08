/**
 * Linguistic rules of the engine in the session language (multilingual plan, section 3.5, lot M5).
 *
 * French keeps its rules unchanged; English has its own, with its corpus (`en.corpus.test.ts`). A language
 * without a lexicon yet (German with lot M9) keeps the French rules, as before this lot: they then conclude
 * on nothing and the Game Master's evidence decides, as it does today.
 */
import { DEFAULT_LOCALE, type Locale } from "@/services/locale/locales";
import { getSessionLocale } from "@/services/locale/runtime";
import { enLexicon } from "./en";
import { frLexicon } from "./fr";
import type { Lexicon } from "./types";

export type { Lexicon };

const LEXICONS: Partial<Record<Locale, Lexicon>> = { fr: frLexicon, en: enLexicon };

export function getLexicon(locale: Locale = getSessionLocale()): Lexicon {
  return LEXICONS[locale] ?? LEXICONS[DEFAULT_LOCALE]!;
}

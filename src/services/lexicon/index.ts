/**
 * Linguistic rules of the engine in the session language (multilingual plan, section 3.5, lot M5).
 *
 * French keeps its rules unchanged; English (lot M5) and German (lot M9a) have their own, each with its corpus
 * (`en.corpus.test.ts`, `de.corpus.test.ts`). A language without a lexicon yet (Spanish) keeps the French rules:
 * they then conclude on nothing and the Game Master's evidence decides.
 */
import { DEFAULT_LOCALE, type Locale } from "@/services/locale/locales";
import { getSessionLocale } from "@/services/locale/runtime";
import { deLexicon } from "./de";
import { enLexicon } from "./en";
import { frLexicon } from "./fr";
import type { Lexicon } from "./types";

export type { Lexicon };

const LEXICONS: Partial<Record<Locale, Lexicon>> = { fr: frLexicon, en: enLexicon, de: deLexicon };

export function getLexicon(locale: Locale = getSessionLocale()): Lexicon {
  return LEXICONS[locale] ?? LEXICONS[DEFAULT_LOCALE]!;
}

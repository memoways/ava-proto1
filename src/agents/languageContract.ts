/**
 * Language contract of a non-French session (multilingual plan, lot M4).
 *
 * The character sheet, memory, souvenirs and every instruction stay in French:
 * one source of facts. Only the spoken output changes language. French sessions
 * are returned untouched, byte for byte.
 */
import { DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, type Locale } from "@/services/locale/locales";
import type { MaxPromptAssemblyTrace } from "@/types";

export const LANGUAGE_CONTRACT_KEY = "language_contract";
export const LANGUAGE_CONTRACT_TITLE = "LANGUE DE LA CONVERSATION";

/** The four prompt variants state the output language in a rule of this shape. */
const SPOKEN_LANGUAGE_MANDATE = /^(- (?:Parle|Tu es)[^\n]*à la première personne, )en français/gm;

/** Name of the session language as written inside the French prompts. */
export function promptLanguageName(locale: Locale): string {
  return LOCALE_ADMIN_NAMES[locale].toLocaleLowerCase("fr");
}

export function buildLanguageContract(locale: Locale): string {
  const language = promptLanguageName(locale);
  return `# ${LANGUAGE_CONTRACT_TITLE} — INVARIANT PRIORITAIRE NON TRONQUABLE
- Cette conversation se déroule en ${language}. Tu réponds uniquement en ${language} oral, comme une personne dont c'est la langue au téléphone : aucun calque du français, aucun mot français.
- Ta fiche, ta mémoire, tes souvenirs et les consignes sont écrits en français : ce sont tes faits. Tu les dis en ${language}, sans les citer en français ni parler de traduction.
- Le tutoiement ou le vouvoiement décrit par ta fiche se rend par l'équivalent naturel en ${language}.
- Les noms propres (personnes, lieux, titres) restent tels quels.
- Les répliques d'exemple écrites en français donnent le ton, pas les mots.`;
}

export function withSpokenLanguage(text: string, locale: Locale): string {
  return text.replace(SPOKEN_LANGUAGE_MANDATE, `$1en ${promptLanguageName(locale)}`);
}

/**
 * Applied once, after any variant has assembled its prompt, so the contract sits
 * outside every truncation budget.
 */
export function applyLanguageContract(trace: MaxPromptAssemblyTrace, locale: Locale): MaxPromptAssemblyTrace {
  if (locale === DEFAULT_LOCALE) return trace;
  const contract = buildLanguageContract(locale);
  const rendered = `\n\n${contract}`;
  const prompt = withSpokenLanguage(trace.finalSystemPrompt, locale) + rendered;
  const added = prompt.length - trace.finalSystemPrompt.length;
  return {
    ...trace,
    technicalRules: withSpokenLanguage(trace.technicalRules, locale),
    injectedSections: [...trace.injectedSections, { key: LANGUAGE_CONTRACT_KEY, title: LANGUAGE_CONTRACT_TITLE, content: contract }],
    budget: trace.budget && {
      ...trace.budget,
      totalSystemChars: trace.budget.totalSystemChars + added,
      totalMessageChars: trace.budget.totalMessageChars + added,
      sections: [...trace.budget.sections, {
        key: LANGUAGE_CONTRACT_KEY, title: LANGUAGE_CONTRACT_TITLE, chars: rendered.length,
        originalChars: contract.length, included: true, truncated: false,
      }],
    },
    finalSystemPrompt: prompt,
  };
}

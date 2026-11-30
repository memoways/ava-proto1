import { normalizeCharacterNames } from "@/services/characterNames";
import { stripTavusEmotionTags } from "@/services/streamingAvatar/protocolCommands";
import { DEFAULT_LOCALE, applyPronunciations, getLocaleRuntime, getSessionLocale, type Locale } from "@/services/locale";

/** French readings of acronyms (`IA` → « I A », `RAG` → « rague »): French sessions only (lot M2). */
function frenchReadings(text: string): string {
  return text
    .replace(/\bIA\b/g, "I A")
    .replace(/\bRAG\b/g, "rague");
}

/**
 * Provider-agnostic text preparation for TTS.
 * Strips markdown, narration brackets, and normalises punctuation so every TTS
 * provider receives clean prose. French readings apply to French sessions only;
 * the language's pronunciations (Expérience › Langues) apply last.
 */
export function prepareTextForTTS(text: string, locale: Locale = getSessionLocale()): string {
  const cleaned = cleanTextForTTS(text, locale);
  return applyPronunciations(cleaned, getLocaleRuntime(locale).tts.pronunciations);
}

function cleanTextForTTS(text: string, locale: Locale): string {
  // A Tavus Echo tag is face-only: never read aloud (removing `>` alone left `<emotion value=…/`).
  const unmarked = normalizeCharacterNames(stripTavusEmotionTags(text))
    .replace(/\r\n/g, "\n")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/[_`#>]/g, "")
    .replace(/\[(?:il|elle|max)\s+[^\]]+\]/gi, "")
    .replace(/\((?:il|elle|max)\s+[^)]+\)/gi, "")
    .replace(/\bA\.V\.A\.?/g, (match, offset: number, whole: string) =>
      match.endsWith(".") && /^\s*(?:$|[A-ZÀ-Ý«"])/.test(whole.slice(offset + match.length)) ? "Ava." : "Ava");
  return (locale === DEFAULT_LOCALE ? frenchReadings(unmarked) : unmarked)
    .replace(/\bSTT\b/g, "S T T")
    .replace(/\bTTS\b/g, "T T S")
    .replace(/\bGM\b/g, "game master")
    .replace(/…/g, "...")
    .replace(/\.{4,}/g, "...")
    .replace(/[◆•]/g, ",")
    .replace(/\s+([,;:.!?])/g, "$1")
    .replace(/([,;:.!?])(?=\S)/g, "$1 ")
    .replace(/\. \. \./g, "...")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

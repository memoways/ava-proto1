/** Shared by the Edge token proxy and the browser runtime to prevent drift. */
import { DEFAULT_LOCALE } from "./locales.ts";

export const DEEPGRAM_DEFAULT_MODEL = "nova-3";
/**
 * Nova-3 multilingual, used only when no language is given (token default of `proxy-stt`) or when the
 * admin asks for detection. The app sends the session language (`fr`, `en`, `de`) since 20 December 2026
 * (`sttLanguageRequest`): detection lost short French words. In `multi`, the languages of the game are
 * hinted; Deepgram still transcribes another one it hears.
 */
export const DEEPGRAM_DEFAULT_LANGUAGE = "multi";
export const DEEPGRAM_INPUT_LANGUAGE_HINTS = [DEFAULT_LOCALE, "en", "de"] as const;

/** Empty or `auto`: detection. An explicit code limits the stream to that single language. */
export function resolveDeepgramLanguage(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  return !text || /^(auto|multi)$/i.test(text) ? DEEPGRAM_DEFAULT_LANGUAGE : text;
}

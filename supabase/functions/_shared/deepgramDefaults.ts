/** Shared by the Edge token proxy and the browser runtime to prevent drift. */
import { DEFAULT_LOCALE } from "./locales.ts";

export const DEEPGRAM_DEFAULT_MODEL = "nova-3";
/**
 * Nova-3 multilingual: the player may speak any language (Ulrich, 16 December 2026).
 * The languages of the game are hinted; Deepgram still transcribes another one it hears.
 */
export const DEEPGRAM_DEFAULT_LANGUAGE = "multi";
export const DEEPGRAM_INPUT_LANGUAGE_HINTS = [DEFAULT_LOCALE, "en", "de"] as const;

/** Empty or `auto`: detection. An explicit code limits the stream to that single language. */
export function resolveDeepgramLanguage(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  return !text || /^(auto|multi)$/i.test(text) ? DEEPGRAM_DEFAULT_LANGUAGE : text;
}

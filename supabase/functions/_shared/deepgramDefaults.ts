/** Shared by the Edge token proxy and the browser runtime to prevent drift. */
import { DEFAULT_LOCALE } from "./locales.ts";

export const DEEPGRAM_DEFAULT_MODEL = "nova-3";
/**
 * One language per stream, never detection: the language is the player's choice
 * on the welcome screen, fixed for the whole session (Ulrich, 16 December 2026).
 */
export const DEEPGRAM_DEFAULT_LANGUAGE: string = DEFAULT_LOCALE;

const DETECTION = new Set(["multi", "auto"]);

/** A single language code. Detection values, still stored by older settings or secrets, give the default language. */
export function resolveDeepgramLanguage(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  return !text || DETECTION.has(text.toLowerCase()) ? DEEPGRAM_DEFAULT_LANGUAGE : text;
}

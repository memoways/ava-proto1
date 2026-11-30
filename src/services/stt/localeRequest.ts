/**
 * Session language → STT request (multilingual plan, lot M2). Pure: the façade
 * (`src/services/stt/index.ts`) is the only caller, providers only read the
 * resulting `STTCreateOptions.language`.
 *
 * - Provider: the language's own, else STT Config; a provider that does not
 *   serve the language falls back to Deepgram (reported as a fallback).
 * - Code: the language's explicit code (`multi` asks the provider to detect);
 *   else French keeps the provider setting (unchanged requests), another
 *   language sends its own code — the language is fixed for the session.
 */
import { DEFAULT_LOCALE, LOCALES, STT_DETECT_LANGUAGE, type Locale, type LocaleRuntime } from "@/services/locale";
import type { STTLanguageRequest, STTProviderId } from "./types";

/**
 * Languages each provider is allowed to serve. Read from each provider's
 * documentation (lot M2 table in docs/plan_multilingue_ava.md); real trials
 * are recorded there. Gamilab is French until its team confirms otherwise.
 */
export const STT_LOCALE_SUPPORT: Record<STTProviderId, readonly Locale[]> = {
  deepgram: LOCALES,
  assemblyai: LOCALES,
  openai_whisper: LOCALES,
  gradium: LOCALES,
  gamilab: [DEFAULT_LOCALE],
};

/** How each provider is asked to detect the language (Gradium documents `any`). */
const DETECTION_CODE: Record<STTProviderId, string | null> = {
  deepgram: STT_DETECT_LANGUAGE,
  assemblyai: STT_DETECT_LANGUAGE,
  openai_whisper: "auto",
  gradium: "any",
  gamilab: null,
};

export function sttServesLocale(provider: STTProviderId, locale: Locale): boolean {
  return STT_LOCALE_SUPPORT[provider].includes(locale);
}

/** Provider asked for this language: its own, else STT Config; Deepgram when that one cannot serve it. */
export function sttProviderForLocale(runtime: LocaleRuntime, configured: STTProviderId): { requested: STTProviderId; provider: STTProviderId } {
  const requested = runtime.stt.provider ?? configured;
  return { requested, provider: sttServesLocale(requested, runtime.code) ? requested : "deepgram" };
}

/** `undefined` when nothing differs from the provider settings (French by default). */
export function sttLanguageRequest(runtime: LocaleRuntime, provider: STTProviderId): STTLanguageRequest | undefined {
  const { code: locale, stt } = runtime;
  const explicit = stt.languageCode;
  const code = explicit === STT_DETECT_LANGUAGE || explicit === "auto"
    ? DETECTION_CODE[provider]
    : explicit || (locale === DEFAULT_LOCALE ? null : locale);
  const model = stt.provider === provider && stt.model ? stt.model : null;
  const extraTerms = [...stt.dictionary];
  if (code === null && model === null && extraTerms.length === 0 && locale === DEFAULT_LOCALE) return undefined;
  return { locale, code, model, extraTerms };
}

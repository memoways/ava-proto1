/**
 * Session language → STT request (multilingual plan, lot M2). Pure: the façade
 * (`src/services/stt/index.ts`) is the only caller, providers only read the
 * resulting `STTCreateOptions.language`.
 *
 * - Provider: the language's own, else STT Config; a provider that does not
 *   serve the language falls back to Deepgram (reported as a fallback).
 * - Code: always the session language chosen at the start (or a regional form
 *   of it, `en-GB`). Never detection, never another language, whatever the
 *   settings say (Ulrich, 16 December 2026).
 */
import { DEFAULT_LOCALE, LOCALES, lockedLanguageCode, type Locale, type LocaleRuntime } from "@/services/locale";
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

export function sttServesLocale(provider: STTProviderId, locale: Locale): boolean {
  return STT_LOCALE_SUPPORT[provider].includes(locale);
}

/** Provider asked for this language: its own, else STT Config; Deepgram when that one cannot serve it. */
export function sttProviderForLocale(runtime: LocaleRuntime, configured: STTProviderId): { requested: STTProviderId; provider: STTProviderId } {
  const requested = runtime.stt.provider ?? configured;
  return { requested, provider: sttServesLocale(requested, runtime.code) ? requested : "deepgram" };
}

export function sttLanguageRequest(runtime: LocaleRuntime, provider: STTProviderId): STTLanguageRequest {
  const { code: locale, stt } = runtime;
  return {
    locale,
    code: lockedLanguageCode(locale, stt.languageCode),
    model: stt.provider === provider && stt.model ? stt.model : null,
    extraTerms: [...stt.dictionary],
  };
}

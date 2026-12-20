/**
 * Session language → STT request (multilingual plan, lot M2). Pure: the façade
 * (`src/services/stt/index.ts`) is the only caller, providers only read the
 * resulting `STTCreateOptions.language`.
 *
 * - Provider: the language's own, else STT Config; a provider that does not
 *   serve the language falls back to Deepgram (reported as a fallback).
 * - Code: the session language, in every session (Ulrich, 20 December 2026,
 *   after the December tests: detection lost words in French, 87 % against
 *   94 %, and wrote some in Arabic or Hebrew). The language's admin code may
 *   name a regional form of it (`en-GB`), or ask for the provider's detection
 *   (`multi`, `auto`, `any`); any other code is ignored. The reply and the voice
 *   always keep the session language.
 */
import { DEFAULT_LOCALE, LOCALES, parseLocaleTag, type Locale, type LocaleRuntime } from "@/services/locale";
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

/** How each provider is asked to understand any language (Gradium documents `any`); Gamilab only serves French. Only on the admin's request. */
const DETECTION_CODE: Record<STTProviderId, string> = {
  deepgram: "multi",
  assemblyai: "multi",
  openai_whisper: "auto",
  gradium: "any",
  gamilab: DEFAULT_LOCALE,
};

export function sttServesLocale(provider: STTProviderId, locale: Locale): boolean {
  return STT_LOCALE_SUPPORT[provider].includes(locale);
}

/** Provider asked for this language: its own, else STT Config; Deepgram when that one cannot serve it. */
export function sttProviderForLocale(runtime: LocaleRuntime, configured: STTProviderId): { requested: STTProviderId; provider: STTProviderId } {
  const requested = runtime.stt.provider ?? configured;
  return { requested, provider: sttServesLocale(requested, runtime.code) ? requested : "deepgram" };
}

/** Admin codes that ask for the provider's detection instead of the session language (any case). */
const DETECTION_REQUEST = /^(multi|auto|any)$/i;

/** Code sent to the provider: the session language, its regional form, or detection on the admin's request. */
function sttLanguageCode(locale: Locale, adminCode: string, provider: STTProviderId): string {
  const code = adminCode.trim();
  if (DETECTION_REQUEST.test(code)) return DETECTION_CODE[provider];
  return /^[a-z]{2}(?:-[a-z0-9]{2,8})?$/i.test(code) && parseLocaleTag(code) === locale ? code : locale;
}

export function sttLanguageRequest(runtime: LocaleRuntime, provider: STTProviderId): STTLanguageRequest {
  const { code: locale, stt } = runtime;
  return {
    locale,
    code: sttLanguageCode(locale, stt.languageCode ?? "", provider),
    model: stt.provider === provider && stt.model ? stt.model : null,
    extraTerms: [...stt.dictionary],
  };
}

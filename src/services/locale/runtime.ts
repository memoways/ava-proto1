/**
 * The session language, read in one place by the whole application
 * (multilingual plan, section 3.1). Fixed when the session is created; no
 * detection during the call.
 *
 * `LocaleRuntime` carries the code (lot M1) and the STT and TTS services of the
 * language (lot M2, `ava_locale_services`) and its avatar (lot M7).
 */
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";
import { getLocaleServices, type LocaleSTTServices, type LocaleTTSServices } from "./services";
import type { LocaleAvatarSettings } from "./avatars";

export interface LocaleRuntime {
  code: Locale;
  /** STT of the language; empty fields inherit STT Config. */
  stt: LocaleSTTServices;
  /** TTS of the language; empty fields inherit the engine settings. */
  tts: LocaleTTSServices;
  /** Avatar service and voices of the language; empty fields inherit. */
  avatar: LocaleAvatarSettings;
}

const REMEMBERED_CHOICE_KEY = "ava:locale:choice";

let current: Locale = DEFAULT_LOCALE;

export function getSessionLocale(): Locale {
  return current;
}

/** Services of a language (the session's by default) as read from the local copy of `ava_locale_services`. */
export function getLocaleRuntime(locale: Locale = current): LocaleRuntime {
  const code = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const services = getLocaleServices()[code];
  return { code, stt: services.stt, tts: services.tts, avatar: services.avatar };
}

/** Sets the session language; the page's `<html lang>` follows it. */
export function setSessionLocale(locale: Locale): Locale {
  current = isLocale(locale) ? locale : DEFAULT_LOCALE;
  if (typeof document !== "undefined") document.documentElement.lang = current;
  return current;
}

/** Language picked earlier in the selector, on this browser. */
export function readRememberedLocale(): string | null {
  try {
    return localStorage.getItem(REMEMBERED_CHOICE_KEY);
  } catch {
    return null;
  }
}

export function rememberLocaleChoice(locale: Locale): void {
  try {
    localStorage.setItem(REMEMBERED_CHOICE_KEY, locale);
  } catch {
    // A restricted browser simply resolves again next time.
  }
}

/** Test helper. */
export function resetSessionLocaleForTests(): void {
  current = DEFAULT_LOCALE;
}

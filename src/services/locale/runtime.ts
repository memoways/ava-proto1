/**
 * The session language, read in one place by the whole application
 * (multilingual plan, section 3.1). Fixed when the session is created; no
 * detection during the call.
 *
 * `LocaleRuntime` only carries the code at lot M1. STT and TTS settings per
 * language arrive at lot M2, avatars at M7, the text catalogue at M3.
 */
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";

export interface LocaleRuntime {
  code: Locale;
}

const REMEMBERED_CHOICE_KEY = "ava:locale:choice";

let current: Locale = DEFAULT_LOCALE;

export function getSessionLocale(): Locale {
  return current;
}

export function getLocaleRuntime(): LocaleRuntime {
  return { code: current };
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

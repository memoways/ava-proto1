/**
 * Player screens read their texts here (multilingual plan, section 3.2, lot
 * M3b): `const uiText = useUiText(); uiText("welcome.start")`.
 *
 * Without a provider, or in French, the lookup returns the catalogue's French,
 * so a screen rendered alone (tests, access gates before the language choice)
 * shows exactly the French it showed before lot M3b.
 *
 * `UiTextProvider` follows the session language. Switching to another language
 * loads its translations once (cache of `loadUiTranslations`); until they
 * arrive the screen keeps the texts it shows, then every text switches at
 * once. Switching back to French is immediate. A missing translation shows
 * French, reported once per key (alert in a sandbox, error in production).
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_LOCALE, type Locale } from "./locales";
import { createUiTextLookup, loadUiTranslations, reportMissingUiText, type MissingUiText, type UiTextLookup } from "./translations";

const FRENCH_LOOKUP: UiTextLookup = createUiTextLookup({ locale: DEFAULT_LOCALE, environmentId: "prod", translations: new Map() });

interface UiTextState {
  uiText: UiTextLookup;
  /** Language whose texts are shown (French while another language loads). */
  shownLocale: Locale;
}

const UiTextContext = createContext<UiTextState>({ uiText: FRENCH_LOOKUP, shownLocale: DEFAULT_LOCALE });

interface Loaded {
  locale: Locale;
  environmentId: string;
  translations: ReadonlyMap<string, string>;
}

export function UiTextProvider({
  locale,
  environmentId,
  onMissing = reportMissingUiText,
  children,
}: {
  locale: Locale;
  environmentId: string;
  onMissing?: (missing: MissingUiText) => void;
  children: ReactNode;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const onMissingRef = useRef(onMissing);
  onMissingRef.current = onMissing;

  useEffect(() => {
    if (locale === DEFAULT_LOCALE) return;
    let active = true;
    const settle = (translations: ReadonlyMap<string, string>) => {
      if (active) setLoaded({ locale, environmentId, translations });
    };
    loadUiTranslations(locale, environmentId).then(settle, () => settle(new Map()));
    return () => { active = false; };
  }, [locale, environmentId]);

  const ready = locale === DEFAULT_LOCALE || (loaded?.locale === locale && loaded.environmentId === environmentId);
  const current = useMemo<UiTextState | null>(() => {
    if (locale === DEFAULT_LOCALE) return { uiText: FRENCH_LOOKUP, shownLocale: DEFAULT_LOCALE };
    if (!ready || !loaded) return null;
    return {
      uiText: createUiTextLookup({
        locale,
        environmentId,
        translations: loaded.translations,
        onMissing: (missing) => onMissingRef.current(missing),
      }),
      shownLocale: locale,
    };
  }, [locale, environmentId, ready, loaded]);

  // While another language loads, keep what the screen shows: no flash of French.
  const shown = useRef<UiTextState>({ uiText: FRENCH_LOOKUP, shownLocale: DEFAULT_LOCALE });
  if (current) shown.current = current;

  return <UiTextContext.Provider value={shown.current}>{children}</UiTextContext.Provider>;
}

/** Text lookup of the session language (French without a provider). */
export function useUiText(): UiTextLookup {
  return useContext(UiTextContext).uiText;
}

/** Language of the texts shown, for the `lang` attribute of a screen. */
export function useUiTextLocale(): Locale {
  return useContext(UiTextContext).shownLocale;
}

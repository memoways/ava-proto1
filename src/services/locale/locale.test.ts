import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  LOCALES,
  defaultLocaleSettings,
  getLocaleRuntime,
  getSessionLocale,
  isLocaleOpen,
  normalizeLocaleSettings,
  openLocales,
  parseLocaleTag,
  readRememberedLocale,
  rememberLocaleChoice,
  resetSessionLocaleForTests,
  resolveSessionLocale,
  sessionLocaleAdminLabel,
  sessionLocaleKey,
  setSessionLocale,
} from "./index";

afterEach(() => {
  resetSessionLocaleForTests();
  localStorage.clear();
});

describe("locales", () => {
  it("knows four languages and French by default", () => {
    expect(LOCALES).toEqual(["fr", "en", "de", "es"]);
    expect(DEFAULT_LOCALE).toBe("fr");
  });

  it("reads link values and browser tags, ignoring unknown values", () => {
    expect(parseLocaleTag("de-CH")).toBe("de");
    expect(parseLocaleTag(" EN ")).toBe("en");
    expect(parseLocaleTag("es_ES")).toBe("es");
    expect(parseLocaleTag("ja")).toBeNull();
    expect(parseLocaleTag("")).toBeNull();
    expect(parseLocaleTag(null)).toBeNull();
  });

  it("labels sessions recorded before the column as unknown", () => {
    expect(sessionLocaleKey({ locale: "en" })).toBe("en");
    expect(sessionLocaleKey({})).toBe("unknown");
    expect(sessionLocaleKey({ locale: "xx" })).toBe("unknown");
    expect(sessionLocaleAdminLabel({ locale: "de" })).toBe("Allemand");
    expect(sessionLocaleAdminLabel({ locale: null })).toBe("Inconnue");
  });
});

describe("language status per environment", () => {
  it("defaults to French only, French always public", () => {
    expect(defaultLocaleSettings()).toEqual({ fr: "public", en: "closed", de: "closed", es: "closed" });
    expect(normalizeLocaleSettings({ fr: "closed", en: "sandbox", de: "nope", es: 3 })).toEqual({
      fr: "public", en: "sandbox", de: "closed", es: "closed",
    });
    expect(normalizeLocaleSettings(null)).toEqual(defaultLocaleSettings());
  });

  it("opens sandbox languages to the team and testers, never to the public", () => {
    expect(isLocaleOpen("sandbox", "public")).toBe(false);
    expect(isLocaleOpen("sandbox", "sandbox")).toBe(true);
    expect(isLocaleOpen("sandbox", "internal")).toBe(true);
    expect(isLocaleOpen("sandbox", "user_test")).toBe(true);
    expect(isLocaleOpen("public", "public")).toBe(true);
    expect(isLocaleOpen("closed", "internal")).toBe(false);
  });

  it("lists open languages French first", () => {
    const settings = normalizeLocaleSettings({ en: "sandbox", de: "public" });
    expect(openLocales(settings, "public")).toEqual(["fr", "de"]);
    expect(openLocales(settings, "sandbox")).toEqual(["fr", "en", "de"]);
    expect(openLocales(defaultLocaleSettings(), "sandbox")).toEqual(["fr"]);
  });
});

describe("resolveSessionLocale", () => {
  const all = ["fr", "en", "de", "es"] as const;

  it("follows link → invitation → station → remembered → browser → French", () => {
    const full = { link: "en", invitation: "de", station: "es", remembered: "de", browser: ["es-ES"] };
    expect(resolveSessionLocale(full, all)).toEqual({ locale: "en", source: "link", refused: null });
    expect(resolveSessionLocale({ ...full, link: null }, all).source).toBe("invitation");
    expect(resolveSessionLocale({ ...full, link: null, invitation: null }, all).source).toBe("station");
    expect(resolveSessionLocale({ remembered: "de", browser: ["es"] }, all)).toMatchObject({ locale: "de", source: "remembered" });
    expect(resolveSessionLocale({ browser: ["ja", "de-CH", "en"] }, all)).toMatchObject({ locale: "de", source: "browser" });
    expect(resolveSessionLocale({}, all)).toEqual({ locale: "fr", source: "default", refused: null });
  });

  it("falls back to French on a closed language, without reading later sources", () => {
    expect(resolveSessionLocale({ link: "de", browser: ["en"] }, ["fr", "en"])).toEqual({
      locale: "fr", source: "link", refused: "de",
    });
    expect(resolveSessionLocale({ browser: ["en-US"] }, ["fr"])).toEqual({ locale: "fr", source: "browser", refused: "en" });
  });

  it("skips unknown values and keeps reading", () => {
    expect(resolveSessionLocale({ link: "klingon", remembered: "en" }, all)).toMatchObject({ locale: "en", source: "remembered" });
    expect(resolveSessionLocale({ link: "", browser: [] }, all)).toMatchObject({ locale: "fr", source: "default" });
  });
});

describe("session language runtime", () => {
  it("starts in French and makes <html lang> follow the session", () => {
    expect(getSessionLocale()).toBe("fr");
    setSessionLocale("en");
    expect(getSessionLocale()).toBe("en");
    expect(getLocaleRuntime()).toEqual({
      code: "en",
      stt: { provider: null, model: "", languageCode: "", dictionary: [] },
      tts: { languageCode: "", pronunciations: [] },
      avatar: { provider: null, voices: { max: {}, emma: {} } },
    });
    expect(document.documentElement.lang).toBe("en");
  });

  it("remembers the selector choice on this browser", () => {
    expect(readRememberedLocale()).toBeNull();
    rememberLocaleChoice("de");
    expect(readRememberedLocale()).toBe("de");
  });
});

import { afterEach, describe, expect, it } from "vitest";
import {
  applyPronunciations,
  defaultLocaleServicesSettings,
  getLocaleRuntime,
  mergeDictionaryTerms,
  normalizeLocaleServices,
  normalizeServiceLanguageCode,
  primeLocaleServicesFromLocal,
  resetLocaleServicesCacheForTests,
  resetSessionLocaleForTests,
  resolveLocaleVoice,
  serviceLanguageCode,
  LOCALE_SERVICES_KEY,
  type LocaleServicesSettings,
} from "@/services/locale";
import { writeEnvironmentStorage } from "@/services/environmentContext";
import { edgeLanguageCode } from "../../../supabase/functions/_shared/locales";

const catalogue = { max: { elevenlabs: "max-el-fr", gradium: "max-gr" }, emma: { elevenlabs: "emma-el-fr" } };
const maxProfile = { ttsProvider: "elevenlabs", ttsVoiceId: "max-el-fr", other: 1 };

function withServices(edit: (settings: LocaleServicesSettings) => void): LocaleServicesSettings {
  const settings = defaultLocaleServicesSettings();
  edit(settings);
  return normalizeLocaleServices(settings);
}

afterEach(() => {
  resetLocaleServicesCacheForTests();
  resetSessionLocaleForTests();
  localStorage.clear();
});

describe("ava_locale_services normalization", () => {
  it("defaults every language to inherit everything", () => {
    const settings = normalizeLocaleServices(undefined);
    for (const locale of ["fr", "en", "de", "es"] as const) {
      expect(settings[locale].stt).toEqual({ provider: null, model: "", languageCode: "", dictionary: [] });
      expect(settings[locale].tts).toEqual({ languageCode: "", pronunciations: [] });
      expect(settings[locale].characters.max).toEqual({ engine: null, voices: {} });
      expect(settings[locale].devices.tablet).toEqual({ max: null, emma: null });
    }
  });

  it("keeps known values and drops unknown providers, codes, voices and looping pronunciations", () => {
    const settings = normalizeLocaleServices({
      en: {
        stt: { provider: "deepgram", model: " nova-3 ", languageCode: "en-US", dictionary: ["Léo", "léo", " ", "Protogyne"] },
        tts: { languageCode: "english", pronunciations: [{ written: "Léo", spoken: "Lay-o" }, { written: "Ava", spoken: "Ava Ava" }, { written: "", spoken: "x" }] },
        characters: { max: { engine: "cartesia", voices: { cartesia: "max-ca-en", elevenlabs: "bad id", nope: "x" } } },
        devices: { smartphone: { max: "gradium", emma: "unknown" } },
      },
      xx: { stt: { provider: "deepgram" } },
    });
    expect(settings.en.stt).toEqual({ provider: "deepgram", model: "nova-3", languageCode: "en-US", dictionary: ["Léo", "Protogyne"] });
    expect(settings.en.tts).toEqual({ languageCode: "", pronunciations: [{ written: "Léo", spoken: "Lay-o" }] });
    expect(settings.en.characters.max).toEqual({ engine: "cartesia", voices: { cartesia: "max-ca-en" } });
    expect(settings.en.devices.smartphone).toEqual({ max: "gradium", emma: null });
    expect(settings).not.toHaveProperty("xx");
  });

  it("accepts language codes, detection and regional tags only", () => {
    expect(normalizeServiceLanguageCode("multi")).toBe("multi");
    expect(normalizeServiceLanguageCode("AUTO")).toBe("auto");
    expect(normalizeServiceLanguageCode("Any")).toBe("any");
    expect(normalizeServiceLanguageCode("de_CH")).toBe("de-CH");
    expect(normalizeServiceLanguageCode("deutsch")).toBe("");
  });

  it("feeds the language runtime from the local copy", () => {
    writeEnvironmentStorage(LOCALE_SERVICES_KEY, JSON.stringify({ de: { stt: { languageCode: "de" }, tts: { languageCode: "de" } } }));
    primeLocaleServicesFromLocal();
    expect(getLocaleRuntime("de").stt.languageCode).toBe("de");
    expect(getLocaleRuntime().code).toBe("fr");
    expect(getLocaleRuntime().stt.languageCode).toBe("");
  });
});

describe("language code sent to a provider", () => {
  it("keeps the provider setting in French and sends the session language otherwise", () => {
    expect(serviceLanguageCode("fr", "", "fr")).toBe("fr");
    expect(serviceLanguageCode("fr", "", "auto")).toBe("fr");
    expect(serviceLanguageCode("fr", "en", "fr")).toBe("fr");
    expect(serviceLanguageCode("fr", "", "fr-CA")).toBe("fr-CA");
    expect(serviceLanguageCode("fr", "", "")).toBe("");
    expect(serviceLanguageCode("en", "", "fr")).toBe("en");
    expect(serviceLanguageCode("de", "de-DE", "fr")).toBe("de-DE");
  });

  it("Edge allow-list: known languages or auto, else French", () => {
    expect(edgeLanguageCode("en")).toBe("en");
    expect(edgeLanguageCode("DE-ch")).toBe("de");
    expect(edgeLanguageCode(undefined)).toBe("fr");
    expect(edgeLanguageCode("klingon")).toBe("fr");
    expect(edgeLanguageCode("auto")).toBe("fr");
    expect(edgeLanguageCode("auto", { allowAuto: true })).toBe("auto");
    expect(edgeLanguageCode("any", { allowAuto: true })).toBe("any");
  });
});

describe("voice resolution: device × language → language → device → global", () => {
  it("returns the device-resolved profile untouched without a language entry (French by default)", () => {
    const resolved = resolveLocaleVoice(maxProfile, "max", "desktop", "fr", defaultLocaleServicesSettings(), catalogue);
    expect(resolved).toEqual({ ...maxProfile, localeVoiceSource: null });
    expect(resolveLocaleVoice(maxProfile, "max", "desktop", "en", defaultLocaleServicesSettings(), catalogue).ttsVoiceId).toBe("max-el-fr");
  });

  it("uses the language voice for the same engine", () => {
    const services = withServices((s) => { s.en.characters.max.voices.elevenlabs = "max-el-en"; });
    expect(resolveLocaleVoice(maxProfile, "max", "desktop", "en", services, catalogue))
      .toMatchObject({ ttsProvider: "elevenlabs", ttsVoiceId: "max-el-en", localeVoiceSource: "locale" });
    expect(resolveLocaleVoice(maxProfile, "max", "desktop", "fr", services, catalogue).ttsVoiceId).toBe("max-el-fr");
  });

  it("language engine wins over the device engine; device × language wins over the language", () => {
    const services = withServices((s) => {
      s.de.characters.max = { engine: "cartesia", voices: { cartesia: "max-ca-de", gradium: "max-gr-de" } };
      s.de.devices.smartphone.max = "gradium";
    });
    expect(resolveLocaleVoice(maxProfile, "max", "desktop", "de", services, catalogue))
      .toMatchObject({ ttsProvider: "cartesia", ttsVoiceId: "max-ca-de", localeVoiceSource: "locale" });
    expect(resolveLocaleVoice(maxProfile, "max", "smartphone", "de", services, catalogue))
      .toMatchObject({ ttsProvider: "gradium", ttsVoiceId: "max-gr-de", localeVoiceSource: "device_locale" });
  });

  it("a language engine without its own voice takes the catalogue voice, else the engine default", () => {
    const services = withServices((s) => { s.en.characters.max.engine = "gradium"; s.en.characters.emma.engine = "fish"; });
    expect(resolveLocaleVoice(maxProfile, "max", "tablet", "en", services, catalogue).ttsVoiceId).toBe("max-gr");
    expect(resolveLocaleVoice({ ttsProvider: "elevenlabs", ttsVoiceId: "emma-el-fr" }, "emma", "tablet", "en", services, catalogue))
      .toMatchObject({ ttsProvider: "fish", ttsVoiceId: null });
  });

  it("leaves other characters untouched", () => {
    const services = withServices((s) => { s.en.characters.max.engine = "gradium"; });
    expect(resolveLocaleVoice(maxProfile, "ava", "desktop", "en", services, catalogue)).toEqual({ ...maxProfile, localeVoiceSource: null });
  });
});

describe("dictionary and pronunciations", () => {
  it("adds the language's proper nouns after the shared ones", () => {
    expect(mergeDictionaryTerms(["Max", "Léo"], [])).toEqual(["Max", "Léo"]);
    expect(mergeDictionaryTerms(["Max", "Léo"], ["léo", "Protogyne"])).toEqual(["Max", "Léo", "Protogyne"]);
  });

  it("rewrites whole words only, accents included", () => {
    const list = [{ written: "Léo", spoken: "Lay-o" }, { written: "Ava", spoken: "Ay-va" }];
    expect(applyPronunciations("Léo et Ava, pas Léonie ni Avalon.", list)).toBe("Lay-o et Ay-va, pas Léonie ni Avalon.");
  });
});

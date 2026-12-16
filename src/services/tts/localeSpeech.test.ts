import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/gameAuth", () => ({
  authenticatedFunctionFetch: vi.fn(async () => new Response(new Uint8Array([1]), { headers: { "Content-Type": "audio/mpeg" } })),
}));

import { authenticatedFunctionFetch } from "@/services/gameAuth";
import { writeEnvironmentStorage } from "@/services/environmentContext";
import {
  LOCALE_SERVICES_KEY,
  primeLocaleServicesFromLocal,
  resetLocaleServicesCacheForTests,
  inworldLanguage,
  resetSessionLocaleForTests,
  setSessionLocale,
} from "@/services/locale";
import { buildElevenLabsRequest } from "./providers/elevenlabs";
import { cartesiaProvider } from "./providers/cartesia";
import { withLocaleRewriteRules } from "./providers/gradium";
import { resolveGradiumSettings } from "./providerSettings";
import { prepareTextForTTS } from "./textPrep";

function lastBody() {
  const calls = vi.mocked(authenticatedFunctionFetch).mock.calls;
  return JSON.parse(String(calls.at(-1)?.[1]?.body));
}

afterEach(() => {
  resetSessionLocaleForTests();
  resetLocaleServicesCacheForTests();
  localStorage.clear();
  vi.mocked(authenticatedFunctionFetch).mockClear();
});

describe("TTS per session language (lot M2)", () => {
  it("French: the ElevenLabs request is exactly the previous one", () => {
    const { body } = buildElevenLabsRequest("L'IA de Ava.");
    expect(body.languageCode).toBe("fr");
    expect(body.text).toBe("L'I A de Ava.");
  });

  it("English: ElevenLabs gets en, French readings and the Ahva spelling stop", () => {
    setSessionLocale("en");
    const { body } = buildElevenLabsRequest("L'IA de Ava.", { auditionModelId: "eleven_v3" });
    expect(body.languageCode).toBe("en");
    expect(body.text).toBe("L'IA de Ava.");
    setSessionLocale("fr");
    expect(buildElevenLabsRequest("Ava.", { auditionModelId: "eleven_v3" }).body.text).toBe("Ahva.");
  });

  it("the speech workshop language overrides the session's, explicit codes and pronunciations apply", () => {
    writeEnvironmentStorage(LOCALE_SERVICES_KEY, JSON.stringify({
      de: { tts: { languageCode: "de", pronunciations: [{ written: "Léo", spoken: "Le-o" }] } },
    }));
    primeLocaleServicesFromLocal();
    const { body } = buildElevenLabsRequest("Léo arrive.", { locale: "de" });
    expect(body.languageCode).toBe("de");
    expect(body.text).toBe("Le-o arrive.");
    expect(prepareTextForTTS("Léo arrive.")).toBe("Léo arrive.");
  });

  it("Cartesia: session language, emotion only in English", async () => {
    await cartesiaProvider.generate("Bonjour.", { voiceId: "v" });
    expect(lastBody().language).toBe("fr");
    setSessionLocale("en");
    await cartesiaProvider.generate("Bonjour.", { voiceId: "v", performance: { emotion: "sad", intensity: 2, source: "manual", actingNl: "" } as never });
    expect(lastBody()).toMatchObject({ language: "en", generationConfig: { emotion: expect.any(String) } });
    setSessionLocale("de");
    await cartesiaProvider.generate("Bonjour.", { voiceId: "v", performance: { emotion: "sad", intensity: 2, source: "manual", actingNl: "" } as never });
    expect(lastBody().language).toBe("de");
    expect(lastBody().generationConfig.emotion).toBeUndefined();
  });

  it("Gradium rewrite rules and Inworld AUTO", () => {
    const settings = resolveGradiumSettings("max");
    expect(withLocaleRewriteRules(settings)).toBe(settings);
    setSessionLocale("en");
    expect(withLocaleRewriteRules(settings).rewriteRules).toBe("en");
    expect(inworldLanguage("AUTO", "en", "")).toBe("en");
    expect(inworldLanguage("AUTO", "fr", "")).toBe("fr");
    expect(inworldLanguage("AUTO", "en", "en-US")).toBe("en-US");
    expect(inworldLanguage("fr-FR", "fr", "")).toBe("fr-FR");
    expect(inworldLanguage("fr-FR", "de", "")).toBe("de");
  });
});

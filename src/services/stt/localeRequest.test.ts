import { afterEach, describe, expect, it, vi } from "vitest";

const authenticatedFunctionFetch = vi.hoisted(() => vi.fn());
vi.mock("@/services/latencyTelemetry", () => ({ recordAudioLatency: vi.fn() }));
vi.mock("@/services/gameAuth", () => ({ authenticatedFunctionFetch }));

import { defaultLocaleServicesSettings, getLocaleRuntime, type LocaleRuntime } from "@/services/locale";
import { DeepgramSTT } from "@/services/deepgramSTT";
import { sttLanguageRequest, sttProviderForLocale } from "./localeRequest";
import { assemblyAILanguageParams } from "./providers/assemblyaiSTT";
import type { STTLanguageRequest } from "./types";

function runtime(code: LocaleRuntime["code"], stt: Partial<LocaleRuntime["stt"]> = {}): LocaleRuntime {
  const base = defaultLocaleServicesSettings()[code];
  return { code, stt: { ...base.stt, ...stt }, tts: base.tts, avatar: base.avatar };
}

afterEach(() => { vi.unstubAllGlobals(); authenticatedFunctionFetch.mockReset(); });

describe("STT request of the session language", () => {
  it("listens to every language in every game, with the provider's own detection code", () => {
    expect(getLocaleRuntime().code).toBe("fr");
    const detection = { deepgram: "multi", assemblyai: "multi", openai_whisper: "auto", gradium: "any" } as const;
    for (const [provider, code] of Object.entries(detection) as [keyof typeof detection, string][]) {
      for (const locale of ["fr", "en", "de"] as const) {
        expect(sttLanguageRequest(runtime(locale), provider)).toEqual({ locale, code, model: null, extraTerms: [] });
      }
    }
    // Gamilab only knows French.
    expect(sttLanguageRequest(runtime("fr"), "gamilab").code).toBe("fr");
  });

  it("the admin code limits listening to the game's language, never to another one", () => {
    for (const languageCode of ["multi", "auto", "any", "en", "en-US", "xx"]) {
      expect(sttLanguageRequest(runtime("fr", { languageCode }), "deepgram").code).toBe("multi");
    }
    expect(sttLanguageRequest(runtime("fr", { languageCode: "fr" }), "deepgram").code).toBe("fr");
    expect(sttLanguageRequest(runtime("en", { languageCode: "en-GB" }), "deepgram").code).toBe("en-GB");
  });

  it("keeps the model of the language's own provider and its extra terms", () => {
    expect(sttLanguageRequest(runtime("de", { provider: "deepgram", model: "nova-3-general" }), "deepgram").model).toBe("nova-3-general");
    expect(sttLanguageRequest(runtime("de", { provider: "assemblyai", model: "x" }), "deepgram").model).toBeNull();
    expect(sttLanguageRequest(runtime("fr", { dictionary: ["Agotha"] }), "deepgram")).toEqual({ locale: "fr", code: "multi", model: null, extraTerms: ["Agotha"] });
  });

  it("provider: the language's own, else STT Config; Gamilab outside French falls back to Deepgram", () => {
    expect(sttProviderForLocale(runtime("fr"), "gamilab")).toEqual({ requested: "gamilab", provider: "gamilab" });
    expect(sttProviderForLocale(runtime("en"), "gamilab")).toEqual({ requested: "gamilab", provider: "deepgram" });
    expect(sttProviderForLocale(runtime("de", { provider: "openai_whisper" }), "deepgram")).toEqual({ requested: "openai_whisper", provider: "openai_whisper" });
  });

  it("AssemblyAI: only the language's model is added, never detection", () => {
    expect(assemblyAILanguageParams(undefined)).toEqual({});
    expect(assemblyAILanguageParams({ locale: "de", code: "de", model: null, extraTerms: [] })).toEqual({});
    expect(assemblyAILanguageParams({ locale: "de", code: "de", model: "universal-3-6-pro", extraTerms: [] })).toEqual({ speech_model: "universal-3-6-pro" });
  });
});

describe("Deepgram stream URL per language", () => {
  async function openedUrl(language: STTLanguageRequest) {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({ key: "jwt", language: "multi" })));
    const urls: string[] = [];
    class TestSocket { static OPEN = 1; readyState = 0; constructor(url: string) { urls.push(url); } close() {} }
    class TestRecorder { static isTypeSupported() { return true; } state = "inactive"; start() {} stop() {} }
    vi.stubGlobal("WebSocket", TestSocket);
    vi.stubGlobal("MediaRecorder", TestRecorder);
    const stt = new DeepgramSTT(vi.fn(), { initialStream: { getTracks: () => [{ stop: vi.fn() }] } as unknown as MediaStream, language });
    try { await stt.start(); } finally { stt.stop(); }
    return new URL(urls[0]);
  }

  it.each(["fr", "en", "de"] as const)("%s session: every language is heard, with the three hints and the game's terms", async (locale) => {
    const url = await openedUrl({ ...sttLanguageRequest(runtime(locale), "deepgram"), extraTerms: ["Agotha"] });
    expect(url.searchParams.get("language")).toBe("multi");
    expect(url.searchParams.getAll("language_hint")).toEqual(["fr", "en", "de"]);
    expect(url.searchParams.getAll("keyterm")).toContain("Agotha");
  });

  it("a single language set by the team is sent alone, without hints", async () => {
    const url = await openedUrl({ locale: "en", code: "en-GB", model: null, extraTerms: [] });
    expect(url.searchParams.get("language")).toBe("en-GB");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
  });
});

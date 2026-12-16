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
  it("sends the language chosen at the start to every provider, French included", () => {
    expect(getLocaleRuntime().code).toBe("fr");
    for (const provider of ["deepgram", "assemblyai", "openai_whisper", "gradium", "gamilab"] as const) {
      expect(sttLanguageRequest(runtime("fr"), provider).code).toBe("fr");
      expect(sttLanguageRequest(runtime("en"), provider)).toEqual({ locale: "en", code: "en", model: null, extraTerms: [] });
      expect(sttLanguageRequest(runtime("de"), provider).code).toBe("de");
    }
  });

  it("no setting can ask for detection or another language; a regional form is kept", () => {
    for (const languageCode of ["multi", "auto", "any", "en", "en-US", "xx"]) {
      expect(sttLanguageRequest(runtime("fr", { languageCode }), "deepgram").code).toBe("fr");
    }
    expect(sttLanguageRequest(runtime("en", { languageCode: "en-GB" }), "deepgram").code).toBe("en-GB");
  });

  it("keeps the model of the language's own provider and its extra terms", () => {
    expect(sttLanguageRequest(runtime("de", { provider: "deepgram", model: "nova-3-general" }), "deepgram").model).toBe("nova-3-general");
    expect(sttLanguageRequest(runtime("de", { provider: "assemblyai", model: "x" }), "deepgram").model).toBeNull();
    expect(sttLanguageRequest(runtime("fr", { dictionary: ["Agotha"] }), "deepgram")).toEqual({ locale: "fr", code: "fr", model: null, extraTerms: ["Agotha"] });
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

  it("French session: language=fr, no detection, whatever an older setting or the token says", async () => {
    localStorage.setItem("ava_stt_provider_settings", JSON.stringify({ deepgram: { language: "multi" } }));
    const url = await openedUrl({ locale: "fr", code: "fr", model: null, extraTerms: [] });
    expect(url.searchParams.get("language")).toBe("fr");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
  });

  it("English session: language=en, no hints, language's terms added", async () => {
    const url = await openedUrl({ locale: "en", code: "en", model: null, extraTerms: ["Agotha"] });
    expect(url.searchParams.get("language")).toBe("en");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
    expect(url.searchParams.getAll("keyterm")).toContain("Agotha");
  });
});

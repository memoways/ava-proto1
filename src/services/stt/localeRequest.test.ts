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
  it("French without settings changes nothing (no request at all)", () => {
    expect(getLocaleRuntime().code).toBe("fr");
    for (const provider of ["deepgram", "assemblyai", "openai_whisper", "gradium", "gamilab"] as const) {
      expect(sttLanguageRequest(runtime("fr"), provider)).toBeUndefined();
    }
  });

  it("another language sends its own code, fixed for the session", () => {
    expect(sttLanguageRequest(runtime("en"), "deepgram")).toEqual({ locale: "en", code: "en", model: null, extraTerms: [] });
    expect(sttLanguageRequest(runtime("de"), "openai_whisper")?.code).toBe("de");
  });

  it("explicit code, detection per provider, model of the language's own provider, extra terms", () => {
    expect(sttLanguageRequest(runtime("en", { languageCode: "en-GB" }), "deepgram")?.code).toBe("en-GB");
    expect(sttLanguageRequest(runtime("en", { languageCode: "multi" }), "deepgram")?.code).toBe("multi");
    expect(sttLanguageRequest(runtime("en", { languageCode: "multi" }), "openai_whisper")?.code).toBe("auto");
    expect(sttLanguageRequest(runtime("en", { languageCode: "multi" }), "gradium")?.code).toBe("any");
    expect(sttLanguageRequest(runtime("de", { provider: "deepgram", model: "nova-3-general" }), "deepgram")?.model).toBe("nova-3-general");
    expect(sttLanguageRequest(runtime("de", { provider: "assemblyai", model: "x" }), "deepgram")?.model).toBeNull();
    expect(sttLanguageRequest(runtime("fr", { dictionary: ["Agotha"] }), "deepgram")).toEqual({ locale: "fr", code: null, model: null, extraTerms: ["Agotha"] });
  });

  it("provider: the language's own, else STT Config; Gamilab outside French falls back to Deepgram", () => {
    expect(sttProviderForLocale(runtime("fr"), "gamilab")).toEqual({ requested: "gamilab", provider: "gamilab" });
    expect(sttProviderForLocale(runtime("en"), "gamilab")).toEqual({ requested: "gamilab", provider: "deepgram" });
    expect(sttProviderForLocale(runtime("de", { provider: "openai_whisper" }), "deepgram")).toEqual({ requested: "openai_whisper", provider: "openai_whisper" });
  });

  it("AssemblyAI: default multilingual model, only the language's model and detection are added", () => {
    expect(assemblyAILanguageParams(undefined)).toEqual({});
    expect(assemblyAILanguageParams({ locale: "de", code: "de", model: null, extraTerms: [] })).toEqual({});
    expect(assemblyAILanguageParams({ locale: "de", code: "multi", model: "universal-3-6-pro", extraTerms: [] }))
      .toEqual({ speech_model: "universal-3-6-pro", language_detection: "true" });
  });
});

describe("Deepgram stream URL per language", () => {
  async function openedUrl(language: STTLanguageRequest | undefined) {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({ key: "jwt" })));
    const urls: string[] = [];
    class TestSocket { static OPEN = 1; readyState = 0; constructor(url: string) { urls.push(url); } close() {} }
    class TestRecorder { static isTypeSupported() { return true; } state = "inactive"; start() {} stop() {} }
    vi.stubGlobal("WebSocket", TestSocket);
    vi.stubGlobal("MediaRecorder", TestRecorder);
    const stt = new DeepgramSTT(vi.fn(), { initialStream: { getTracks: () => [{ stop: vi.fn() }] } as unknown as MediaStream, language });
    try { await stt.start(); } finally { stt.stop(); }
    return new URL(urls[0]);
  }

  it("French: multi with the French, English and German hints, as before", async () => {
    const url = await openedUrl(undefined);
    expect(url.searchParams.get("language")).toBe("multi");
    expect(url.searchParams.getAll("language_hint")).toEqual(["fr", "en", "de"]);
  });

  it("English session: language=en, no hints, language's terms added", async () => {
    const url = await openedUrl({ locale: "en", code: "en", model: null, extraTerms: ["Agotha"] });
    expect(url.searchParams.get("language")).toBe("en");
    expect(url.searchParams.getAll("language_hint")).toEqual([]);
    expect(url.searchParams.getAll("keyterm")).toContain("Agotha");
  });
});

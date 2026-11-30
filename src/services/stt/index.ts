import { observeVoice, observeService } from "../voiceTurnTelemetryV2";
import { DeepgramSTT } from "@/services/deepgramSTT";
import { debugLogger } from "@/services/debugLogger";
import { GamilabSTT, prefetchGamilabSDK } from "./providers/gamilabSTT";
import { GradiumSTT } from "./providers/gradiumSTT";
import { OpenAIWhisperSTT } from "./providers/openaiWhisperSTT";
import { AssemblyAISTT } from "./providers/assemblyaiSTT";
import { getSTTRuntimeConfig } from "./runtimeConfig";
import { loadSTTSettingsFromDB } from "./settings";
import { getLocaleRuntime } from "@/services/locale";
import { sttLanguageRequest, sttProviderForLocale } from "./localeRequest";
import type { STTCreateOptions, STTProviderId, STTSession, TranscriptCallback } from "./types";

export type { STTProviderId, STTProviderStatus, STTSession, STTSettings } from "./types";
export { STT_PROVIDER_LIST, getSTTProviderDefinition } from "./registry";
export {
  DEFAULT_STT_SETTINGS,
  getSTTProvider,
  getSTTSettings,
  loadSTTSettingsFromDB,
  normalizeSTTProviderId,
  resetSTTSettings,
  resetSTTSettingsCache,
  saveSTTSettingsLocal,
  saveSTTSettingsToDB,
} from "./settings";
export { getSTTProviderRuntimeStatuses, getSTTRuntimeConfig, resetSTTRuntimeConfigCache } from "./runtimeConfig";
export { prefetchGamilabSDK };
export { STT_LOCALE_SUPPORT, sttLanguageRequest, sttProviderForLocale, sttServesLocale } from "./localeRequest";

function createDeepgramSTT(onTranscript: TranscriptCallback, opts?: STTCreateOptions): STTSession {
  return new DeepgramSTT(onTranscript, opts);
}

export async function resolveRuntimeSTTProvider(providerId?: STTProviderId): Promise<STTProviderId> {
  const selectedProvider = providerId ?? (await loadSTTSettingsFromDB()).activeProvider;
  if (selectedProvider === "deepgram") return "deepgram";

  const config = await getSTTRuntimeConfig();
  if (config.configured[selectedProvider]) return selectedProvider;

  debugLogger.log({
    service: "stt",
    level: "warn",
    direction: "in",
    label: `STT provider ${selectedProvider} unavailable, falling back to Deepgram`,
  });
  return "deepgram";
}

/**
 * The only way the experience opens an STT session. Reads the session language
 * (`src/services/locale/`): its provider, model, language code and extra proper
 * nouns go to the provider through `opts.language`. French with no language
 * setting sends exactly the STT Config requests.
 */
export async function createConfiguredSTT(
  onTranscript: TranscriptCallback,
  opts?: STTCreateOptions,
): Promise<STTSession> {
  const runtime = getLocaleRuntime();
  const configured = (await loadSTTSettingsFromDB()).activeProvider;
  const forLocale = sttProviderForLocale(runtime, configured);
  if (forLocale.provider !== forLocale.requested) {
    debugLogger.log({
      service: "stt",
      level: "warn",
      direction: "in",
      label: `STT provider ${forLocale.requested} does not serve ${runtime.code}, falling back to Deepgram`,
    });
  }
  const requested = forLocale.requested;
  const provider = await resolveRuntimeSTTProvider(forLocale.provider);
  const language = sttLanguageRequest(runtime, provider);
  const sessionOpts: STTCreateOptions | undefined = language ? { ...opts, language } : opts;
  let session: STTSession;
  const transcript: TranscriptCallback = (text, final) => {
    if (final) {
      observeVoice(opts?.onVoiceObservation, "transcript_final");
      const meta = session?.getLastFinalTelemetry?.();
      observeService(opts?.onServiceObserved, {
        service: "stt", requested_provider: requested, requested_model: null,
        resolved_provider: provider, resolved_model: null,
        effective_provider: meta?.provider ?? provider, effective_model: meta?.model ?? null,
        transport: provider === "openai_whisper" ? "http_batch" : "websocket",
        fallback: requested !== provider,
      });
    }
    onTranscript(text, final);
  };
  if (provider === "gamilab") {
    void Promise.resolve(opts?.initialStream).then((stream) => stream?.getTracks().forEach((track) => track.stop())).catch(() => {});
    session = new GamilabSTT(transcript, sessionOpts);
  } else if (provider === "gradium") session = new GradiumSTT(transcript, sessionOpts);
  else if (provider === "openai_whisper") session = new OpenAIWhisperSTT(transcript, sessionOpts);
  else if (provider === "assemblyai") session = new AssemblyAISTT(transcript, sessionOpts);
  else session = createDeepgramSTT(transcript, sessionOpts);
  return session;
}

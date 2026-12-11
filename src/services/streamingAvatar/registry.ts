import { normalizeCharacterNames } from "@/services/characterNames";
import { LocalTTSOutput } from "./localTtsOutput";
import { AvatarVideoRecorder, observeVideoCallbacks, observeVideoOutput, type VideoRecorderOptions } from "./videoDiagnostics";
import type {
  OutputMode,
  ResponseOutput,
  ResponseOutputCallbacks,
  ResponseOutputTurnContext,
  StreamingAvatarProviderId,
  StreamingAvatarSettings,
} from "./types";

export interface ResponseOutputFactoryContext {
  mode: OutputMode;
  avatarSettings: StreamingAvatarSettings;
  callbacks?: ResponseOutputCallbacks;
}

type AvatarOutputFactory = (
  settings: StreamingAvatarSettings,
  callbacks: ResponseOutputCallbacks,
) => Promise<ResponseOutput>;

const avatarProviders: Record<StreamingAvatarProviderId, AvatarOutputFactory> = {
  heygen: async (settings, callbacks) => {
    const { HeyGenStreamingAvatarOutput } = await import("./providers/heygen");
    return new HeyGenStreamingAvatarOutput(
      settings.heygen,
      callbacks,
      settings.connectionTimeoutMs,
      settings.fallbackTimeoutMs,
    );
  },
  tavus: async (settings, callbacks) => {
    const { TavusStreamingAvatarOutput } = await import("./providers/tavus");
    return new TavusStreamingAvatarOutput(
      settings.tavus,
      callbacks,
      settings.connectionTimeoutMs,
      settings.fallbackTimeoutMs,
    );
  },
  anam: async (settings, callbacks) => {
    const { AnamStreamingAvatarOutput } = await import("./providers/anam");
    return new AnamStreamingAvatarOutput(
      settings.anam,
      callbacks,
      settings.connectionTimeoutMs,
      settings.fallbackTimeoutMs,
    );
  },
  lemonslice: async (settings, callbacks) => {
    const { LemonSliceStreamingAvatarOutput } = await import("./providers/lemonslice");
    return new LemonSliceStreamingAvatarOutput(
      settings.lemonslice,
      callbacks,
      settings.connectionTimeoutMs,
      settings.fallbackTimeoutMs,
    );
  },
  nuance: async (settings, callbacks) => {
    const { NuanceStreamingAvatarOutput } = await import("./providers/nuance");
    return new NuanceStreamingAvatarOutput(
      settings.nuance,
      callbacks,
      settings.connectionTimeoutMs,
      settings.fallbackTimeoutMs,
    );
  },
};

/**
 * Last line of defence for character names: whatever the provider (local TTS or a
 * video avatar that voices the text itself), it only ever receives "Ava", never "Eva".
 */
export function withCanonicalCharacterNames(output: ResponseOutput): ResponseOutput {
  return new Proxy(output, {
    get(target, prop) {
      if (prop === "renderText") {
        return (text: string, turn?: ResponseOutputTurnContext) =>
          target.renderText(normalizeCharacterNames(text), turn);
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export async function createResponseOutput(
  context: ResponseOutputFactoryContext,
): Promise<ResponseOutput> {
  if (context.mode === "tts") return withCanonicalCharacterNames(new LocalTTSOutput());
  const provider = context.avatarSettings.activeProvider;
  let output: ResponseOutput | null = null;
  const recorder = new AvatarVideoRecorder({
    provider,
    requested: requestedVideoSettings(context.avatarSettings),
    model: () => output?.model,
    source: () => output?.videoStatsSource?.(),
  });
  output = await avatarProviders[provider](context.avatarSettings, observeVideoCallbacks(context.callbacks ?? {}, recorder));
  return observeVideoOutput(withCanonicalCharacterNames(output), recorder);
}

/** Video settings asked of the active service, for the diagnostic (technical values only). */
export function requestedVideoSettings(settings: StreamingAvatarSettings): VideoRecorderOptions["requested"] {
  switch (settings.activeProvider) {
    case "anam":
      return {
        video_quality: settings.anam.sessionOptions.videoQuality,
        region: settings.anam.sessionOptions.region,
        lip_sync_mode: settings.anam.lipSync?.mode ?? "initial",
      };
    case "tavus":
      return { green_screen: settings.tavus.applyGreenscreen, eu_policy: settings.tavus.euPolicy };
    case "heygen":
      return { video_quality: settings.heygen.quality, encoding: settings.heygen.encoding };
    default:
      return {};
  }
}

export function listStreamingAvatarProviders(): StreamingAvatarProviderId[] {
  return Object.keys(avatarProviders) as StreamingAvatarProviderId[];
}

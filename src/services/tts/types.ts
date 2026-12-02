/**
 * Multi-provider TTS abstraction.
 *
 * Each provider implements `generate(text, ctx)` and returns a Blob + meta.
 * The façade in `src/services/tts/index.ts` routes calls based on the active provider
 * stored in admin settings (key: `tts_active_provider`).
 *
 * Adding a new provider:
 *   1. Create src/services/tts/providers/<name>.ts implementing TTSProvider
 *   2. Register it in src/services/tts/registry.ts
 *   3. Add a settings panel in TTSConfigTab (or rely on the generic schema renderer)
 *   4. Optionally add a proxy edge function under supabase/functions/proxy-tts-<name>/
 */

export type TTSProviderId = "elevenlabs" | "inworld" | "fish" | "gradium" | "cartesia";

/** Stitching context — most providers ignore it, ElevenLabs uses it for prosody continuity. */
export interface TTSGenerateContext {
  /** Sentence played just before this one (≤ 500 chars used) */
  previousText?: string;
  /** Sentence queued after this one (≤ 500 chars used) */
  nextText?: string;
  /** Optional voice override (provider-specific id) */
  voiceId?: string;
  /** Active character key (max, emma, …) so providers can apply per-character tuning. */
  characterKey?: string;
  /** Per-turn acting intent, mapped by each provider to its own API knobs. */
  performance?: import("./performanceIntent").PerformanceIntent;
  /** Explicit temporary sandbox context; never installed as live settings. */
  speechAudition?: import('./speechPerformanceSettings').SpeechAuditionSnapshot;
  /** Exact request evidence, emitted by provider adapters before transport. */
  onAuditionRequest?: (request: TTSAuditionRequest) => void;
  /** Audition-only model override; runtime model settings remain untouched. */
  auditionModelId?: string;
  /** Per-request network deadline; the live game keeps the 12 s default, the workshop passes a wider one. */
  timeoutMs?: number;
  /** Derive after the validated private header, before the first audio segment. */
  resolveSpeechPerformance?: (state: string | null, text: string) => import('./performanceIntent').PerformanceIntent;
  /** Observability context propagated to PostHog/Supabase telemetry. */
  session_id?: string | null;
  turn_id?: string | null;
  turn_index?: number | null;
  attempt_id?: string;
  onVoiceObservation?: import("../voiceTurnTelemetryV2").VoiceObserver;
  onServiceObserved?: (value: import("../voiceTurnTelemetryV2").ServiceObservation) => void;
  /** Cancels provider generation when the owning conversation turn becomes stale. */
  signal?: AbortSignal;
  /** Language of this line (speech workshop); omitted: the session language. */
  locale?: import("@/services/locale").Locale;
  /** Lab-only Gradium buffer preset; omitted means the current live default. */
  bufferPreset?: import("./gradiumStreamPlayer").GradiumBufferPreset;
}

export interface TTSAuditionRequest {
  transport: 'websocket' | 'rest';
  body: Record<string, unknown>;
  controls?: import('./gradiumSpeech').GradiumSpeechPart[];
}
export interface TTSGenerateResult {
  blob: Blob;
  meta: {
    provider: TTSProviderId;
    model?: string;
    statusCode?: number;
    firstByteMs?: number;
    totalMs?: number;
    /** REST currently keeps cleaned words but cannot attest experimental pauses. */
    pauseRendering?: 'disabled' | 'rest_unavailable';
  };
}

/** Generation stats reported by a streaming playback handle (for telemetry). */
export interface TTSStreamGenerationStats {
  provider: TTSProviderId;
  model?: string;
  /** "websocket" (Gradium), "http_stream" (ElevenLabs chunked MP3) or "http_stream_pcm"
   *  (ElevenLabs raw PCM through Web Audio) when audio streamed live, "rest_fallback"
   *  when the blob path took over. */
  transport: "websocket" | "http_stream" | "http_stream_pcm" | "rest_fallback";
  statusCode?: number;
  /** Why the blob path took over (`rest_fallback` only), e.g. "mse: NotSupportedError: …". */
  fallbackReason?: string | null;
  /** Time to first audio chunk (ms since handle creation). */
  firstByteMs?: number;
  /** Time until all audio was generated/received (ms since handle creation). */
  totalMs?: number;
  /** Present only for an explicit sandbox audition. */
  auditionAudio?: Blob;
  auditionCapture?: 'complete' | 'limit_exceeded';
  pauseRendering?: 'disabled' | 'rest_unavailable' | 'websocket';
  bufferPreset?: import("./gradiumStreamPlayer").GradiumBufferPreset | null;
  prebufferMs?: number | null;
  rebufferMs?: number | null;
  rebufferCount?: number | null;
  underrunCount?: number | null;
  maxGapMs?: number | null;
}

/**
 * Progressive playback of one text segment. Generation starts immediately on
 * creation and buffers behind a closed gate; audio only becomes audible after
 * `open()` — this is how TTSQueue keeps sentences strictly sequential while
 * still generating ahead.
 */
export interface TTSStreamPlaybackHandle {
  /** Opens the playback gate: buffered + future audio gets scheduled from here on. */
  open(): void;
  /** Resolves when audio is audible (requires open()). Rejects on failure before that. */
  started: Promise<void>;
  /** Resolves when playback of all audio has finished. Rejects on error/abort. */
  finished: Promise<{ playbackTotalMs: number }>;
  /** Resolves when generation completed (all audio received/buffered) — before or
   *  after playback ends. Used by TTSQueue to release its concurrency slot. */
  generationDone: Promise<TTSStreamGenerationStats>;
  /** Stops generation and playback immediately. Idempotent. */
  cancel(reason?: unknown): void;
  /**
   * Soft interruption: ramps the volume to zero over `fadeMs`, then cancels. Absent when the
   * transport cannot ramp (callers then use `cancel()`).
   */
  fadeOutAndCancel?(fadeMs: number, reason?: unknown): void;
}

export interface TTSProvider {
  id: TTSProviderId;
  label: string;
  description: string;
  /** Generates speech for a single text segment. Throws on error. */
  generate(text: string, ctx?: TTSGenerateContext): Promise<TTSGenerateResult>;
  /**
   * Optional streaming capability (progressive playback). Returns null when
   * streaming is disabled/unsupported — callers then use `generate()`.
   * Providers without this member always use the blob path.
   */
  createStreamingPlayback?(text: string, ctx?: TTSGenerateContext): TTSStreamPlaybackHandle | null;
}

/** Structured provider failure used for bounded retry decisions. */
export interface TTSProviderRequestError extends Error {
  statusCode?: number;
  providerErrorType?: string;
  providerErrorCode?: string;
  retryCount?: number;
}

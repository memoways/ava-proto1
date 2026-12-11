export type STTProviderId = "deepgram" | "gamilab" | "openai_whisper" | "assemblyai" | "gradium";

export type STTProviderStatus = "ready" | "missing_config" | "error" | "disabled";

export type STTMode = "streaming" | "batch" | "hybrid";

export type TranscriptCallback = (text: string, isFinal: boolean) => void;

export type STTErrorCallback = (
  error: Error,
  context?: Record<string, unknown>,
) => void;

export type STTTelemetryContext = {
  session_id?: string | null;
  turn_id?: string | null;
  turn_index?: number | null;
};

export interface STTProviderDefinition {
  id: STTProviderId;
  label: string;
  description: string;
  mode: STTMode;
  expectedSecrets: string[];
  implemented: boolean;
  /** Whether the provider consumes the shared STT custom dictionary. */
  supportsDictionary: boolean;
  /** Human-readable description of how the dictionary is injected. */
  dictionaryMethod?: string;
}


export interface STTSettings {
  activeProvider: STTProviderId;
}

export interface STTFinalTelemetryBase {
  t_stt_ms: number;
  stt_text_len: number;
  trigger: string;
  provider?: string;
  model?: string;
  language?: string;
  selectedMimeType?: string;
  turn_id?: string | null;
}

export interface STTSession {
  readonly isActive: boolean;
  start(): Promise<void>;
  stop(): void | Promise<void>;
  pause(): void;
  resume(): void;
  /** Resolve only after the provider has preserved its latest audio/text tail. */
  flush(): Promise<void>;
  setManualMode(manual: boolean): void;
  /** Settle the words heard so far without ending the turn; the answer comes through `onPhraseSoFar`. */
  requestPhraseSoFar?(): void;
  getStream?(): MediaStream | null;
  getLastFinalTelemetry?(): STTFinalTelemetryBase | null;
}

export interface STTCreateOptions {
  onVoiceObservation?: import("../voiceTurnTelemetryV2").VoiceObserver;
  onServiceObserved?: (value: import("../voiceTurnTelemetryV2").ServiceObservation) => void;
  onError?: STTErrorCallback;
  /** Answer to `requestPhraseSoFar`, after the matching provisional text. Never a turn. */
  onPhraseSoFar?: (text: string) => void;
  getTelemetryContext?: () => STTTelemetryContext;
  /** Optional microphone stream request started synchronously from the user gesture. */
  initialStream?: MediaStream | Promise<MediaStream>;
  /**
   * Session language, set by the façade only (multilingual lot M2). Absent:
   * every provider sends exactly its STT Config settings (French as before).
   */
  language?: STTLanguageRequest;
}

export interface STTLanguageRequest {
  /** Session language code (`fr`, `en`, …), for telemetry. */
  locale: string;
  /** Code sent to the provider; `null` keeps the provider setting. Detection: `multi` (Deepgram, AssemblyAI) or `auto`. */
  code: string | null;
  /** Model of the language for this provider; `null` keeps the provider setting. */
  model: string | null;
  /** Proper nouns of the language added to the shared dictionary. */
  extraTerms: string[];
}

export interface STTProviderRuntimeStatus {
  provider: STTProviderId;
  status: STTProviderStatus;
  message?: string;
}

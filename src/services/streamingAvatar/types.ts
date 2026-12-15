import { AVA_CHARACTER_KEYS } from "../characterRegistry";
import type { AvatarLineFeed } from "./avatarAudioBridge";
import type { CharacterServiceIds } from "./characterIds";
import type {
  AnamAvatarSettings,
  HeyGenEncoding,
  HeyGenQuality,
  HeyGenVoiceSettings,
  KnownStreamingAvatarProvider,
  LemonSliceAvatarSettings,
  NuanceAvatarSettings,
  NuanceDriveMode,
  NuancePersonaId,
  SelectableStreamingAvatarProvider,
} from "../../../supabase/functions/_shared/streamingAvatarRequest";

export type {
  AnamAvatarSettings,
  AnamCueTag,
  AnamDirectorNotes,
  AnamSessionOptions,
  AnamVoiceGenerationOptions,
  HeyGenCartesiaVoice,
  HeyGenElevenLabsVoice,
  HeyGenFishVoice,
  HeyGenVoiceEngine,
  HeyGenVoiceSettings,
  LemonSliceAvatarSettings,
  NuanceAvatarSettings,
  NuanceDriveMode,
  NuancePersonaId,
} from "../../../supabase/functions/_shared/streamingAvatarRequest";

export type OutputMode = "tts" | "streaming_avatar";
/** Providers that can be selected and started today (factory + secret). */
export type StreamingAvatarProviderId = SelectableStreamingAvatarProvider;
/** Every provider Ava knows; today all of them are selectable. */
export type KnownStreamingAvatarProviderId = KnownStreamingAvatarProvider;
export type StreamingAvatarConnectionState =
  | "inactive"
  | "connecting"
  /** Connected, warming up before the first line: the UI stays on the connection screen. */
  | "warming"
  | "ready"
  | "speaking"
  | "disconnected"
  | "failed";

export interface OutputSettings {
  mode: OutputMode;
}

export interface HeyGenAvatarSettings {
  avatarId: string;
  voiceId: string;
  contextId: string;
  language: string;
  quality: HeyGenQuality;
  encoding: HeyGenEncoding;
  /** 0 = not sent, LiveAvatar applies the subscription limit. */
  maxSessionDurationSeconds: number;
  voiceSettings: HeyGenVoiceSettings;
  sandbox: boolean;
}

/** Facial emotions accepted by Tavus `conversation.set_emotion` (Phoenix-4+ faces). */
export const TAVUS_EMOTIONS = [
  "sadness",
  "fear",
  "anger",
  "disgust",
  "contempt",
  "surprise",
  "neutral",
  "happiness",
] as const;
export type TavusEmotion = (typeof TAVUS_EMOTIONS)[number];

/**
 * Echo-mode text tags (`<emotion value="…"/>`), a different vocabulary from `set_emotion`.
 * Tavus documents these eleven values for Phoenix-4+ faces.
 */
export const TAVUS_ECHO_EMOTIONS = [
  "neutral",
  "angry",
  "excited",
  "elated",
  "content",
  "sad",
  "dejected",
  "scared",
  "contempt",
  "disgusted",
  "surprised",
] as const;
export type TavusEchoEmotion = (typeof TAVUS_ECHO_EMOTIONS)[number];

/**
 * Who voices a Tavus line. `ava` (default): Ava's own TTS (character voice, active engine and
 * settings) is sent as Echo audio and Tavus only animates the face and the lips. `tavus`: Echo
 * text, read by the PAL's own voice.
 */
export const TAVUS_VOICE_SOURCES = ["ava", "tavus"] as const;
export type TavusVoiceSource = (typeof TAVUS_VOICE_SOURCES)[number];

/** Characters that get a per-character Tavus block in the admin: all the registered ones. */
export const TAVUS_AVATAR_CHARACTERS: readonly string[] = AVA_CHARACTER_KEYS;

/** Per-character overrides; an absent or empty field falls back to the global value. */
export interface TavusCharacterOverride {
  faceId?: string;
  echoEmotion?: TavusEchoEmotion;
  emotion?: TavusEmotion;
  listeningEmotion?: TavusEmotion;
  voiceSource?: TavusVoiceSource;
}

/** Effective Tavus face and emotions for one character (see `resolveTavusCharacterSettings`). */
export interface ResolvedTavusCharacterSettings {
  faceId: string;
  echoEmotion: TavusEchoEmotion;
  emotion: TavusEmotion;
  listeningEmotion: TavusEmotion;
  voiceSource: TavusVoiceSource;
}

export interface TavusAvatarSettings {
  replicaId: string;
  personaId: string;
  /** `properties.languages` codes; the first one opens the conversation. */
  languages: string[];
  maxDurationSeconds: number;
  participantAbsentTimeoutSeconds: number;
  participantLeftTimeoutSeconds: number;
  enableClosedCaptions: boolean;
  /** Ignored by Phoenix-4.5 faces. */
  applyGreenscreen: boolean;
  /** Tavus `policy: "eu"` (AI Act resolution of `auto` settings). */
  euPolicy: boolean;
  /** Face emotion while speaking (`set_emotion`); Ava's characters are in distress. */
  emotion: TavusEmotion;
  /** Face emotion held while listening; sadness reads as pitiful, so closed and neutral by default. */
  listeningEmotion: TavusEmotion;
  /** Echo tag prefixed to each spoken line, chosen directly among the 11 Echo values. */
  echoEmotion: TavusEchoEmotion;
  /** Voice of the lines; absent in older JSON means Ava's audio. */
  voiceSource: TavusVoiceSource;
  /**
   * Lot T7 (prototype): speak the first safe phrase while the LLM is still answering. Only with
   * Ava's audio; every other case keeps the whole reply validated before the first word.
   */
  streamedLlm: boolean;
  /** Per-character overrides keyed by character (`max`, `emma`); empty means global. */
  characters: Record<string, TavusCharacterOverride>;
}

/**
 * Video service of one character (`ava_streaming_avatar_settings.characterLinks`). While video is
 * on, a linked character opens its call on that provider; an absent field follows the same
 * provider's global value. Tavus per-character fields stay in `tavus.characters`.
 * `{ provider: "none" }` (« Pas de vidéo », 27 November) keeps the character voice-only.
 */
export type CharacterVideoLink = CharacterProviderLink | CharacterNoVideoLink;

export interface CharacterNoVideoLink {
  provider: "none";
}

export type CharacterProviderLink =
  | { provider: "nuance"; personaId?: NuancePersonaId; expressiveness?: number; drive?: NuanceDriveMode }
  | { provider: "tavus" }
  | { provider: "heygen"; avatarId?: string; voiceId?: string }
  | { provider: "anam"; avatarId?: string; voiceId?: string }
  | { provider: "lemonslice"; agentId?: string; agentImageUrl?: string };

export interface StreamingAvatarSettings {
  activeProvider: StreamingAvatarProviderId;
  connectionTimeoutMs: number;
  fallbackTimeoutMs: number;
  heygen: HeyGenAvatarSettings;
  tavus: TavusAvatarSettings;
  anam: AnamAvatarSettings;
  lemonslice: LemonSliceAvatarSettings;
  nuance: NuanceAvatarSettings;
  /**
   * Which video service each character uses in THIS environment (`provider`, plus its own
   * behaviour such as Nuance expressiveness); no entry = global rule. The IDs of the link are
   * filled from `characterIds` and never typed here.
   */
  characterLinks: Record<string, CharacterVideoLink>;
  /**
   * Every character's IDs at every video service, entered once and held by the production row
   * (see `avatarIdentity.ts`): `characterIds.max.tavus.faceId`, `characterIds.emma.anam.avatarId`…
   */
  characterIds: CharacterServiceIds;
}

export interface ResponseOutputPrepareContext {
  sessionId: string;
  signal?: AbortSignal;
  /** Character on screen when the output connects (Tavus picks its Face from it). */
  characterKey?: string;
}

export interface ResponseOutputTurnContext {
  /** Scripted greeting, eligible for completed REST audio caching. */
  cacheOpening?: boolean;
  sessionId?: string;
  turnId?: string;
  turnIndex?: number;
  attemptId?: string;
  onVoiceObservation?: import("../voiceTurnTelemetryV2").VoiceObserver;
  onServiceObserved?: (value: import("../voiceTurnTelemetryV2").ServiceObservation) => void;
  signal?: AbortSignal;
  onPlaybackStart?: () => void;
  /** Per-character TTS voice override; used by the Max→Emma V1 handoff. */
  voiceId?: string;
  /** Per-character TTS provider override. */
  providerId?: import("@/services/tts/types").TTSProviderId;
  /** Active character key so Gradium (and later providers) can apply per-character tuning. */
  characterKey?: string;
  /** Per-turn acting intent forwarded to the TTS queue. */
  performance?: import("@/services/tts/performanceIntent").PerformanceIntent;
  /** Face cue chosen for this line (Anam), recorded in the turn telemetry. */
  onAvatarCue?: (value: import("../voiceTurnTelemetryV2").AvatarCueObservation) => void;
}

export interface ResponseOutputResult {
  status: "played" | "failed" | "cancelled" | "skipped";
  provider: string;
  model?: string;
  firstPlaybackStartMs: number;
  playbackTotalMs: number;
  generatedSegments: number;
  playedSegments: number;
  failedSegments: number;
  started: boolean;
  services?: import("../voiceTurnTelemetryV2").ServiceObservation[];
  generationWallMs?: number;
  error?: Error;
  videoLatency?: VideoLatencyObservation;
  /** Soft interruption only: the segments heard to their end, and whether the cap cut one. */
  soft?: { heardTexts: string[]; cutMidSegment: boolean };
  /** Cut reply of the local voice queue: segments heard to their end, in order. */
  heardSegments?: string[];
}

export interface VideoLatencyObservation {
  provider: string;
  model?: string;
  waitMs: number;
  status: "started" | "failed" | "cancelled" | "not_measured";
  precision: "provider_speech_event";
  fallbackUsed?: boolean;
}

/** Technical-only fields; never include room URLs, tokens or spoken text. */
export interface AvatarMediaDiagnostics {
  event: "tracks" | "playback" | "network" | "cpu" | "warm_up" | "speaking_cue" | "av_sync" | "server_warning" | "connection_closed";
  /** Provider message of a warning or a closed connection, already stripped of URLs, addresses and text. */
  detail?: string | null;
  audioTracks?: number;
  videoTracks?: number;
  playback?: "playing" | "blocked" | "failed";
  errorName?: string;
  networkState?: string;
  audioBitrate?: number | null;
  videoBitrate?: number | null;
  audioPacketLoss?: number | null;
  videoPacketLoss?: number | null;
  audioJitter?: number | null;
  videoJitter?: number | null;
  roundTripTime?: number | null;
  cpuState?: "low" | "high";
  /** Wait before the opening line; `warmUpComplete` false when the bound was reached. */
  warmUpMs?: number;
  warmUpComplete?: boolean;
  /** Stats-based check before the opening line; null when the peer connection is not reachable. */
  steadyStream?: boolean | null;
  videoFps?: number | null;
  /** Selected ICE pair at warm-up (see `networkPath.ts`): types and protocols, never addresses. */
  localCandidateType?: string | null;
  remoteCandidateType?: string | null;
  transportProtocol?: string | null;
  relayProtocol?: string | null;
  roundTripTimeMs?: number | null;
  incomingBitrateKbps?: number | null;
  /** Region set in the admin ("auto" lets the provider choose). */
  requestedRegion?: string;
  cpuReason?: string;
  /** Per line (Anam AN2): cue chosen and its acting intent; labels only, never spoken text. */
  cue?: string;
  cueSent?: boolean;
  cueOrigin?: "intent" | "fixed" | "fallback";
  emotion?: string | null;
  intensity?: number | null;
  performanceSource?: string | null;
  speechState?: string | null;
  tempered?: boolean;
  /** Anam lip sync: video minus audio playout instant (ms, positive = image ahead of voice). */
  avOffsetMs?: number | null;
  /** `corrected`: playout targets moved; `ineffective`: corrections undone by the browser, stopped. */
  avSyncState?: "corrected" | "ineffective";
  audioPlayoutTargetMs?: number;
  videoPlayoutTargetMs?: number;
}

export interface ResponseOutputCallbacks {
  onMediaDiagnostics?: (diagnostics: AvatarMediaDiagnostics) => void;
  onConnectionStateChange?: (state: StreamingAvatarConnectionState) => void;
  onStreamReady?: () => void;
  onDisconnected?: (reason?: string) => void;
  onSpeakStart?: (turnId?: string) => void;
  onSpeakEnd?: (turnId?: string) => void;
  onTranscript?: (text: string, turnId?: string) => void;
}

export type AvatarVideoFit = "cover" | "contain";

export interface ResponseOutput {
  readonly mode: OutputMode;
  readonly provider: string;
  /** Technical avatar/model identifier actually selected by this instance. */
  readonly model?: string;
  readonly externalSessionId: string | null;
  /**
   * How the live video fills the conversation screen. Absent means "cover" (HeyGen, Tavus,
   * Anam); LemonSlice only renders portrait/square frames, so it asks for the whole frame.
   */
  readonly videoFit?: AvatarVideoFit;
  prepare(context: ResponseOutputPrepareContext): Promise<void>;
  renderText(text: string, context?: ResponseOutputTurnContext): Promise<ResponseOutputResult>;
  /** Lot T7: true when `renderTextStream` can speak a reply that is still being generated. */
  canStreamText?(): boolean;
  /** Lot T7: speaks the segments of `feed` as they arrive; same result contract as `renderText`. */
  renderTextStream?(feed: AvatarLineFeed, context?: ResponseOutputTurnContext): Promise<ResponseOutputResult>;
  attachMedia(element: HTMLMediaElement): void;
  /** Transport figures for the video diagnostic; absent: only the video element is read. */
  videoStatsSource?(): import("./videoDiagnostics").AvatarVideoStatsSource;
  interrupt(): void;
  /**
   * Interruption douce (voice only): the sentence being heard goes to its end, at most `maxMs`, then
   * fades. Returns false when this output has no such mode or nothing is playing: use `interrupt()`.
   */
  softInterrupt?(maxMs: number): boolean;
  /** Listening posture while the player speaks (HeyGen, LemonSlice); others ignore the call. */
  setListening?(listening: boolean): void;
  dispose(): Promise<void>;
}

export class AvatarRenderError extends Error {
  readonly started: boolean;

  constructor(message: string, started: boolean, options?: { cause?: unknown }) {
    super(message);
    this.name = "AvatarRenderError";
    this.started = started;
    if (options && "cause" in options) {
      (this as { cause?: unknown }).cause = options.cause;
    }
  }
}

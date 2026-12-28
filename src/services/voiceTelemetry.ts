import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/services/posthogService";
import type { BrowserDiagnostics } from "@/services/browserCapabilities";
import type { OnboardingVariant, VoiceModality } from "@/types";
import { getRuntimeContext } from "@/services/environmentContext";
import { getDeviceClass, type DeviceClass } from "@/services/deviceClass";
import { getSessionLocale } from "@/services/locale/runtime";
import type { Locale } from "@/services/locale/locales";

export type VoiceBlockerStep =
  | "stt"
  | "rag"
  | "knowledge_build"
  | "gm_pre"
  | "max_llm"
  | "validator"
  | "tts_generation"
  | "video"
  | "audio_playback"
  | "gm_post"
  | "unknown";

export type VoiceSeverity = "ok" | "slow" | "critical" | "failed";

export interface VoiceTurnTimings {
  t_stt_total_ms?: number;
  t_rag_rewrite_ms?: number;
  t_rag_query_ms?: number;
  t_rag_total_ms?: number;
  t_knowledge_build_ms?: number;
  t_gm_pre_ms?: number;
  t_max_llm_ms?: number;
  t_validator_ms?: number;
  t_tts_first_byte_ms?: number;
  t_tts_total_ms?: number;
  t_video_wait_ms?: number;
  t_audio_playback_start_ms?: number;
  t_audio_playback_total_ms?: number;
  t_gm_post_ms?: number;
  t_turn_response_ready_ms?: number;
  t_turn_voice_ready_ms?: number;
  t_turn_end_to_end_ms?: number;
}

export interface VoiceTurnCompletedInput {
  /** Output failure detail (error name/message and Web Audio state) — diagnostic only, no content. */
  error_detail?: { name: string; message: string; audio_context_state: string | null } | null;
  session_id?: string | null;
  turn_id: string;
  turn_index: number;
  character: string;
  variant?: OnboardingVariant | null;
  voice_modality?: VoiceModality | null;
  user_message_len?: number;
  max_response_len?: number;
  timings: VoiceTurnTimings;
  models?: {
    max_model?: string;
    gm_model?: string;
    validator_model?: string;
  };
  stt?: {
    provider?: string;
    model?: string;
    mode?: string;
  };
  rag?: {
    matches_count?: number;
    top_similarity?: number;
  };
  tts?: {
    provider?: string;
    model?: string;
    segments_count?: number;
    segments_played?: number;
    segments_failed?: number;
  };
  video?: import("./streamingAvatar/types").VideoLatencyObservation;
  browser?: Partial<BrowserDiagnostics>;
  audio_unlocked?: boolean;
  stt_trigger?: "silence" | "ptt_flush" | "manual" | "unknown";
  latency_origin?: "ptt_finalized" | "transcript_final" | "text_submitted";
  had_fallback?: boolean;
  had_error?: boolean;
  error_type?: string | null;
}

export type VoiceTurnCompletedPayload = VoiceTurnCompletedInput &
  Required<Pick<VoiceTurnCompletedInput, "turn_id" | "turn_index" | "character">> &
  VoiceTurnTimings & {
    browser_family: string;
    browser_name: string;
    /** Device class frozen for the page (smartphone, tablet, desktop). */
    device_class: DeviceClass;
    /** Session language (multilingual lot M1), fixed for the call. */
    locale: Locale;
    media_recorder_mime: string;
    tts_provider?: string;
    tts_model?: string;
    video_provider?: string;
    video_model?: string;
    video_status?: import("./streamingAvatar/types").VideoLatencyObservation["status"];
    stt_provider?: string;
    stt_model?: string;
    stt_mode?: string;
    tts_segments_count?: number;
    tts_segments_played?: number;
    tts_segments_failed?: number;
    max_model?: string;
    gm_model?: string;
    validator_model?: string;
    rag_matches_count?: number;
    rag_top_similarity?: number;
    blocker_step: VoiceBlockerStep;
    blocker_reason: string;
    severity: VoiceSeverity;
    first_sound_status: "measured" | "failed" | "not_measured";
  };

/** `error_type` of a reply that failed and was replaced by a rescue line of the character. */
export const CHARACTER_RESCUE_LINE_ERROR = "character_rescue_line";

export interface VoiceErrorRecord {
  session_id?: string | null;
  turn_id?: string | null;
  turn_index?: number | null;
  component: "stt" | "tts" | "video" | "audio_playback" | "llm" | "rag" | "gm" | "browser" | "orchestrator";
  provider?: string | null;
  error_type: string;
  error_message?: string;
  recoverable?: boolean;
  fallback_used?: string | null;
  browser?: Partial<BrowserDiagnostics>;
  metadata?: Record<string, unknown>;
}

const STEP_BUDGET_MS: Record<VoiceBlockerStep, number> = {
  stt: 900,
  rag: 350,
  knowledge_build: 50,
  gm_pre: 100,
  max_llm: 1200,
  validator: 400,
  tts_generation: 800,
  video: 800,
  audio_playback: 1800,
  gm_post: 800,
  unknown: Number.POSITIVE_INFINITY,
};

let voiceTurnEventsUnavailable = false;
let voiceErrorEventsUnavailable = false;

function isMissingTelemetryTable(errorMessage?: string): boolean {
  return /Could not find the table|schema cache|relation .* does not exist/i.test(errorMessage || "");
}

function safe(fn: () => void) {
  try {
    fn();
  } catch (err) {
    console.warn("[voiceTelemetry]", err);
  }
}

function firstNumber(...values: Array<number | undefined>): number | undefined {
  return values.find((v): v is number => typeof v === "number" && Number.isFinite(v));
}

function serviceNameFromProvider(provider?: string | null): string {
  if (!provider) return "unknown";
  return provider.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "unknown";
}

export function createVoiceTurnId(sessionId: string | null | undefined, turnIndex: number): string {
  const prefix = sessionId || "local";
  return `${prefix}:${turnIndex}`;
}

export function detectBrowserFamily(userAgent = globalThis.navigator?.userAgent || ""): { browser_family: string; browser_name: string } {
  if (/Firefox\//i.test(userAgent)) return { browser_family: "Firefox", browser_name: "Firefox" };
  if (/Edg\//i.test(userAgent)) return { browser_family: "Chromium", browser_name: "Edge" };
  if (/OPR\//i.test(userAgent)) return { browser_family: "Chromium", browser_name: "Opera" };
  if (/Brave/i.test(userAgent)) return { browser_family: "Chromium", browser_name: "Brave" };
  if (/Chrome\//i.test(userAgent) || /Chromium\//i.test(userAgent)) return { browser_family: "Chromium", browser_name: "Chrome" };
  if (/Safari\//i.test(userAgent)) return { browser_family: "WebKit", browser_name: "Safari" };
  return { browser_family: "Unknown", browser_name: "Unknown" };
}

export function pickVoiceTurnBlocker(timings: VoiceTurnTimings, hadError = false): {
  blocker_step: VoiceBlockerStep;
  blocker_reason: string;
  severity: VoiceSeverity;
} {
  const candidates: Array<{ step: VoiceBlockerStep; value?: number }> = [
    { step: "stt", value: timings.t_stt_total_ms },
    { step: "rag", value: timings.t_rag_total_ms },
    { step: "knowledge_build", value: timings.t_knowledge_build_ms },
    { step: "gm_pre", value: timings.t_gm_pre_ms },
    { step: "max_llm", value: timings.t_max_llm_ms },
    { step: "validator", value: timings.t_validator_ms },
    { step: "tts_generation", value: timings.t_tts_total_ms },
    { step: "video", value: timings.t_video_wait_ms },
  ];

  let worst: { step: VoiceBlockerStep; ratio: number } | null = null;
  for (const candidate of candidates) {
    if (candidate.value == null || candidate.value <= 0) continue;
    const ratio = candidate.value / STEP_BUDGET_MS[candidate.step];
    if (!worst || ratio > worst.ratio) worst = { step: candidate.step, ratio };
  }

  if (hadError) {
    return {
      blocker_step: worst?.step ?? "unknown",
      blocker_reason: "error",
      severity: "failed",
    };
  }

  if (!worst || worst.ratio < 1) {
    return { blocker_step: "unknown", blocker_reason: "within_budget", severity: "ok" };
  }

  return {
    blocker_step: worst.step,
    blocker_reason: "over_budget",
    severity: worst.ratio >= 2 ? "critical" : "slow",
  };
}

export function buildVoiceTurnCompletedPayload(input: VoiceTurnCompletedInput): VoiceTurnCompletedPayload {
  const timings = { ...input.timings };
  const responseReady = firstNumber(
    timings.t_turn_response_ready_ms,
    (timings.t_stt_total_ms ?? 0) +
      (timings.t_rag_total_ms ?? 0) +
      (timings.t_gm_pre_ms ?? 0) +
      (timings.t_max_llm_ms ?? 0) +
      (timings.t_validator_ms ?? 0),
  );
  // The first sound is valid only when the playback layer observed its actual
  // start. TTS completion and the first LLM token are different measurements.
  const voiceReady = firstNumber(timings.t_turn_voice_ready_ms);
  const endToEnd = firstNumber(
    timings.t_turn_end_to_end_ms,
    voiceReady == null ? undefined : voiceReady + (timings.t_audio_playback_total_ms ?? 0),
  );
  const browser = detectBrowserFamily(input.browser?.userAgent);
  const blocker = pickVoiceTurnBlocker(
    {
      ...timings,
      t_turn_response_ready_ms: responseReady,
      t_turn_voice_ready_ms: voiceReady,
      t_turn_end_to_end_ms: endToEnd,
    },
    !!input.had_error,
  );

  return {
    ...input,
    ...timings,
    t_turn_response_ready_ms: responseReady,
    t_turn_voice_ready_ms: voiceReady,
    t_turn_end_to_end_ms: endToEnd,
    browser_family: browser.browser_family,
    browser_name: browser.browser_name,
    device_class: getDeviceClass(),
    locale: getSessionLocale(),
    media_recorder_mime: input.browser?.selectedMimeType || "",
    tts_provider: input.tts?.provider,
    tts_model: input.tts?.model,
    video_provider: input.video?.provider,
    video_model: input.video?.model,
    video_status: input.video?.status,
    stt_provider: input.stt?.provider,
    stt_model: input.stt?.model,
    stt_mode: input.stt?.mode,
    tts_segments_count: input.tts?.segments_count,
    tts_segments_played: input.tts?.segments_played,
    tts_segments_failed: input.tts?.segments_failed,
    max_model: input.models?.max_model,
    gm_model: input.models?.gm_model,
    validator_model: input.models?.validator_model,
    rag_matches_count: input.rag?.matches_count,
    rag_top_similarity: input.rag?.top_similarity,
    blocker_step: blocker.blocker_step,
    blocker_reason: blocker.blocker_reason,
    severity: blocker.severity,
    first_sound_status: voiceReady != null
      ? "measured"
      : input.had_error
        ? "failed"
        : "not_measured",
  };
}

export function recordVoiceTurnCompleted(payload: VoiceTurnCompletedPayload): void {
  const runtime = getRuntimeContext();
  safe(() => trackEvent("voice_turn_completed", payload as unknown as Record<string, unknown>));
  safe(() => recordAvaLatencyEvents(payload));
  safe(() => {
    if (voiceTurnEventsUnavailable) return;
    void supabase
      .from("voice_turn_events" as never)
      .insert({
        session_id: payload.session_id ?? null,
        turn_id: payload.turn_id,
        turn_index: payload.turn_index,
        event_name: "voice_turn_completed",
        severity: payload.severity,
        blocker_step: payload.blocker_step,
        environment_id: runtime.environmentId,
        context_type: runtime.contextType,
        metadata_json: payload,
      } as never)
      .then(({ error }) => {
        if (!error) return;
        if (isMissingTelemetryTable(error.message)) {
          voiceTurnEventsUnavailable = true;
          console.warn("[voiceTelemetry] voice_turn_events table unavailable; disabling internal inserts for this session");
          return;
        }
        console.warn("[voiceTelemetry] insert voice_turn_events", error.message);
      });
  });
}

function recordAvaLatencyEvents(payload: VoiceTurnCompletedPayload): void {
  const blocked = payload.severity === "slow" || payload.severity === "critical" || payload.severity === "failed";
  const blockageReason = blocked ? payload.blocker_step || payload.blocker_reason : null;
  const segments = [
    {
      key: "stt_ms",
      label: "STT",
      duration: payload.t_stt_total_ms,
      provider: payload.stt_provider || payload.stt?.provider || "Unknown",
      serviceName: serviceNameFromProvider(payload.stt_provider || payload.stt?.provider),
      model: payload.stt_model || payload.stt?.model || "Unknown",
      mode: payload.stt_mode || payload.stt?.mode || "realtime",
    },
    {
      key: "rag_ms",
      label: "RAG",
      duration: payload.t_rag_total_ms,
      provider: "Unknown",
      serviceName: "rag",
      model: "Unknown",
      mode: "",
    },
    {
      key: "gm_pre_ms",
      label: "GM pre-turn",
      duration: payload.t_gm_pre_ms,
      provider: "OpenRouter",
      serviceName: "openrouter",
      model: payload.gm_model || "Unknown",
      mode: "",
    },
    {
      key: "max_ms",
      label: "Personnage LLM",
      duration: payload.t_max_llm_ms,
      provider: "OpenRouter",
      serviceName: "openrouter",
      model: payload.max_model || "Unknown",
      mode: "",
    },
    {
      key: "validator_ms",
      label: "Validateur",
      duration: payload.t_validator_ms,
      provider: "OpenRouter",
      serviceName: "openrouter",
      model: payload.validator_model || payload.gm_model || "Unknown",
      mode: "",
    },
    {
      key: "tts_ms",
      label: "TTS",
      duration: payload.t_tts_total_ms,
      provider: payload.tts_provider || "Unknown",
      serviceName: payload.tts_provider || "Unknown",
      model: payload.tts_model || "Unknown",
      mode: "realtime",
    },
    {
      key: "gm_post_ms",
      label: "GM post-tour (hors attente)",
      duration: payload.t_gm_post_ms,
      provider: "OpenRouter",
      serviceName: "openrouter",
      model: payload.gm_model || "Unknown",
      mode: "",
    },
    {
      key: "video_ms",
      label: "Vidéo (voix intégrée)",
      duration: payload.t_video_wait_ms,
      provider: payload.video_provider || "Unknown",
      serviceName: payload.video_provider || "Unknown",
      model: payload.video_model || "Unknown",
      mode: "webrtc",
    },
  ].filter((segment) => typeof segment.duration === "number" && Number.isFinite(segment.duration) && segment.duration >= 0);

  trackEvent("ava_turn_latency_summary", {
    session_id: payload.session_id ?? null,
    turn_index: payload.turn_index,
    correlation_id: payload.turn_id,
    total_latency_ms: payload.t_turn_voice_ready_ms ?? null,
    response_ready_ms: payload.t_turn_response_ready_ms ?? null,
    first_sound_status: payload.first_sound_status,
    blocked,
    blockage_reason: blockageReason,
    segment_count: segments.length,
    stt_provider: payload.stt_provider || payload.stt?.provider || "Unknown",
    stt_model: payload.stt_model || payload.stt?.model || "Unknown",
    llm_provider: "OpenRouter",
    llm_model: payload.max_model || "Unknown",
    tts_provider: payload.tts_provider || "Unknown",
    tts_model: payload.tts_model || "Unknown",
    video_provider: payload.video_provider,
    video_model: payload.video_model,
    video_status: payload.video_status,
    t_video_wait_ms: payload.t_video_wait_ms,
  });

  for (const segment of segments) {
    trackEvent("ava_latency_segment", {
      session_id: payload.session_id ?? null,
      turn_index: payload.turn_index,
      correlation_id: payload.turn_id,
      segment_key: segment.key,
      segment_label: segment.label,
      duration_ms: segment.duration,
      provider: segment.provider,
      service_name: segment.serviceName,
      model: segment.model,
      mode: segment.mode,
      blocked: blocked && payload.blocker_step === segment.key.replace("_ms", "").replace("max", "max_llm").replace("tts", "tts_generation"),
      blockage_reason: blockageReason,
      scenario_id: payload.variant ?? null,
      avatar_id: payload.character,
      language: null,
    });
  }
}

export function recordVoiceError(record: VoiceErrorRecord): void {
  const runtime = getRuntimeContext();
  const browser = detectBrowserFamily(record.browser?.userAgent);
  const payload = {
    ...record,
    browser_family: browser.browser_family,
    browser_name: browser.browser_name,
    device_class: getDeviceClass(),
    locale: getSessionLocale(),
    media_recorder_mime: record.browser?.selectedMimeType || "",
    error_message: record.error_message?.slice(0, 500),
  };

  safe(() => trackEvent("voice_error", payload as Record<string, unknown>));
  safe(() => {
    if (voiceErrorEventsUnavailable) return;
    void supabase
      .from("voice_error_events" as never)
      .insert({
        session_id: record.session_id ?? null,
        turn_id: record.turn_id ?? null,
        turn_index: record.turn_index ?? null,
        component: record.component,
        provider: record.provider ?? null,
        error_type: record.error_type,
        error_message: record.error_message?.slice(0, 500) ?? null,
        recoverable: record.recoverable ?? true,
        fallback_used: record.fallback_used ?? null,
        environment_id: runtime.environmentId,
        context_type: runtime.contextType,
        metadata_json: payload,
      } as never)
      .then(({ error }) => {
        if (!error) return;
        if (isMissingTelemetryTable(error.message)) {
          voiceErrorEventsUnavailable = true;
          console.warn("[voiceTelemetry] voice_error_events table unavailable; disabling internal inserts for this session");
          return;
        }
        console.warn("[voiceTelemetry] insert voice_error_events", error.message);
      });
  });
}

let pendingV2Inserts = 0;
const MAX_PENDING_V2_INSERTS = 8;

/** At most three bounded technical records per attempt; no persistence awaited by voice. */
export function recordVoiceTurnV2(event: string, payload: import("./voiceTurnTelemetryV2").VoiceTurnV2): void {
  safe(() => trackEvent(event, payload as unknown as Record<string, unknown>));
  safe(() => {
    if (voiceTurnEventsUnavailable || pendingV2Inserts >= MAX_PENDING_V2_INSERTS) return;
    pendingV2Inserts++;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    void Promise.resolve().then(() => supabase.from("voice_turn_events" as never).insert({
      session_id: payload.session_id,
      turn_id: payload.turn_id,
      turn_index: payload.turn_index,
      event_name: event,
      severity: payload.status === "failed" || payload.status === "timeout" ? "failed" : "ok",
      blocker_step: "unknown",
      environment_id: payload.environment_id,
      context_type: payload.context_type,
      metadata_json: { ...payload, device_class: getDeviceClass(), locale: getSessionLocale() },
    } as never).abortSignal(controller.signal)).then(({ error }) => {
      if (error && isMissingTelemetryTable(error.message)) voiceTurnEventsUnavailable = true;
    }).catch(() => undefined).finally(() => {
      clearTimeout(timeout);
      pendingV2Inserts--;
    });
  });
}

/** Lip sync of one streaming avatar line (technical values only, never spoken text). */
export interface AvatarAvSyncRecord {
  provider: "anam";
  /** Admin lip sync mode for the session (auto, browser, manual) and the manual shift. */
  lip_sync_mode: string;
  manual_shift_ms: number | null;
  session_id: string | null;
  turn_id: string | null;
  line_index: number;
  model: string;
  voiced_samples: number;
  offset_median_ms: number | null;
  offset_min_ms: number | null;
  offset_max_ms: number | null;
  offset_spread_ms: number | null;
  corrections: number;
  /** Playout buffers applied; null when the browser keeps its own (browser mode). */
  audio_target_start_ms: number | null;
  video_target_start_ms: number | null;
  audio_target_end_ms: number | null;
  video_target_end_ms: number | null;
  sync_stopped: boolean;
  /** [ms since the text was sent, video minus audio playout ms or null, 1 voiced / 0 silent / -1 hidden]. */
  series: [number, number | null, number][];
}

/**
 * One row per avatar line in `voice_turn_events` (`avatar_av_sync`), fire and forget. The insert
 * policy only accepts a row carrying the session's environment and context type.
 */
export function recordAvatarAvSync(record: AvatarAvSyncRecord): void {
  safe(() => {
    if (voiceTurnEventsUnavailable || !record.session_id) return;
    const runtime = getRuntimeContext();
    void Promise.resolve().then(() => supabase.from("voice_turn_events" as never).insert({
      environment_id: runtime.environmentId,
      context_type: runtime.contextType,
      session_id: record.session_id,
      turn_id: record.turn_id ?? `avatar-line-${record.line_index}`,
      event_name: "avatar_av_sync",
      severity: "ok",
      blocker_step: "unknown",
      metadata_json: { ...record, device_class: getDeviceClass(), locale: getSessionLocale() },
    } as never)).then(({ error }) => {
      if (error && isMissingTelemetryTable(error.message)) voiceTurnEventsUnavailable = true;
      else if (error) console.warn("[voiceTelemetry] insert avatar_av_sync", error.message);
    }).catch(() => undefined);
  });
}

const MAX_PENDING_VIDEO_INSERTS = 16;
let pendingVideoInserts = 0;

/**
 * Avatar video diagnostic rows in `voice_turn_events` (see `streamingAvatar/videoDiagnostics.ts`),
 * fire and forget, technical values only.
 */
export function recordAvatarVideo(
  eventName: "avatar_video_session" | "avatar_video_line" | "avatar_video_event",
  sessionId: string | null,
  turnId: string,
  turnIndex: number | null,
  data: Record<string, unknown>,
): void {
  safe(() => {
    if (voiceTurnEventsUnavailable || !sessionId || pendingVideoInserts >= MAX_PENDING_VIDEO_INSERTS) return;
    const runtime = getRuntimeContext();
    pendingVideoInserts++;
    void Promise.resolve().then(() => supabase.from("voice_turn_events" as never).insert({
      environment_id: runtime.environmentId,
      context_type: runtime.contextType,
      session_id: sessionId,
      turn_id: turnId,
      turn_index: turnIndex,
      event_name: eventName,
      severity: "ok",
      blocker_step: "unknown",
      metadata_json: { ...data, device_class: getDeviceClass(), locale: getSessionLocale() },
    } as never)).then(({ error }) => {
      if (error && isMissingTelemetryTable(error.message)) voiceTurnEventsUnavailable = true;
      else if (error) console.warn(`[voiceTelemetry] insert ${eventName}`, error.message);
    }).catch(() => undefined).finally(() => { pendingVideoInserts--; });
  });
}

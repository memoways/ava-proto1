/**
 * Admin › Sessions › « Détail du tour », lot 2 — reads the voice telemetry already
 * written for each turn (`voice_turn_events`: `voice_turn_finished` and
 * `voice_turn_completed`) and turns it, with the GM entry and the prompt digest,
 * into plain French rows and visible alerts. Read only: nothing here is recorded,
 * and a missing field stays absent instead of being guessed.
 */
import type { PromptSectionsDigest } from "@/types";

export type AlertTone = "error" | "warning" | "info";

export interface TurnAlert {
  tone: AlertTone;
  text: string;
}

export interface ServiceReading {
  provider: string;
  model: string | null;
  fallback: boolean;
}

export interface VoiceTurnReading {
  /** voice_turn_finished.status: completed, interrupted, cancelled, timeout, failed, no_audio. */
  status?: string;
  inputMode?: string;
  /** Player end of speech (or text sent) → first estimated sound of the reply. */
  firstSoundMs?: number;
  stt?: ServiceReading;
  llm?: ServiceReading;
  captureError?: string;
  outputMode?: string;
  /** voice_turn_completed fields. */
  trigger?: string;
  severity?: string;
  blocker?: string;
  errorType?: string;
  hadFallback?: boolean;
  ragMatches?: number;
  ttsFailed?: number;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function num(value: unknown): number | undefined {
  const parsed = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : undefined;
}

function service(services: unknown, name: string): ServiceReading | undefined {
  if (!Array.isArray(services)) return undefined;
  const found = services.map(record).filter((item): item is Record<string, unknown> => item?.service === name).pop();
  if (!found) return undefined;
  const provider = text(found.effective_provider) ?? text(found.resolved_provider) ?? text(found.requested_provider);
  if (!provider) return undefined;
  return {
    provider,
    model: text(found.effective_model) ?? text(found.resolved_model) ?? text(found.requested_model) ?? null,
    fallback: found.fallback === true,
  };
}

function captureErrorOf(value: unknown): string | undefined {
  const error = record(value);
  if (!error) return undefined;
  return [text(error.kind), text(error.name)].filter(Boolean).join(" · ") || undefined;
}

/**
 * Rows from the two narrow selects of `voice_turn_events` (JSON paths flattened by
 * PostgREST). The last readable row of each turn wins, field by field.
 */
export function indexVoiceTurns(rows: ReadonlyArray<Record<string, unknown>>): Map<number, VoiceTurnReading> {
  const map = new Map<number, VoiceTurnReading>();
  for (const row of rows) {
    const turn = num(row.turn_index);
    if (turn == null) continue;
    const next: VoiceTurnReading = { ...map.get(turn) };
    if (row.event_name === "voice_turn_finished") {
      const status = text(row.status);
      if (status) next.status = status;
      const mode = text(row.input_mode);
      if (mode) next.inputMode = mode;
      const firstSound = num(row.first_sound);
      if (firstSound != null) next.firstSoundMs = firstSound;
      const stt = service(row.services, "stt");
      if (stt) next.stt = stt;
      const llm = service(row.services, "llm");
      if (llm) next.llm = llm;
      const capture = captureErrorOf(row.capture_error);
      if (capture) next.captureError = capture;
      const output = text(record(row.output_stream)?.mode);
      if (output) next.outputMode = output;
    } else if (row.event_name === "voice_turn_completed") {
      const trigger = text(row.trigger);
      if (trigger) next.trigger = trigger;
      const severity = text(row.severity);
      if (severity) next.severity = severity;
      const blocker = text(row.blocker_step);
      if (blocker && blocker !== "unknown") next.blocker = blocker;
      const errorType = text(row.error_type);
      if (errorType) next.errorType = errorType;
      if (row.had_fallback === true || row.had_fallback === "true") next.hadFallback = true;
      const matches = num(row.rag_matches);
      if (matches != null) next.ragMatches = matches;
      const failed = num(row.tts_failed);
      if (failed != null) next.ttsFailed = failed;
    } else {
      continue;
    }
    map.set(turn, next);
  }
  return map;
}

const STATUS_LABELS: Record<string, string> = {
  completed: "terminé",
  interrupted: "interrompu",
  cancelled: "annulé",
  timeout: "délai dépassé",
  failed: "échec",
  no_audio: "sans son",
  started: "commencé, jamais fini",
};

const INPUT_LABELS: Record<string, string> = {
  hands_free: "mains libres",
  push_to_talk: "appui pour parler",
  text: "texte",
};

const TRIGGER_LABELS: Record<string, string> = {
  silence: "fin de parole (silence)",
  ptt_flush: "bouton relâché",
  manual: "envoi manuel",
};

const OUTPUT_LABELS: Record<string, string> = {
  feed: "parle pendant que le modèle écrit",
  gradium_incremental: "parle pendant que le modèle écrit (Gradium)",
  batch: "attend la réponse entière",
  held_batch: "attend la réponse entière (passage en cours)",
};

const STEP_LABELS: Record<string, string> = {
  stt: "transcription",
  stt_ms: "transcription",
  rag: "souvenirs (RAG)",
  rag_ms: "souvenirs (RAG)",
  knowledge_build: "construction du prompt",
  gm_pre: "GM avant réponse",
  gm_pre_ms: "GM avant réponse",
  max_llm: "modèle",
  max_ms: "modèle",
  validator: "validation",
  tts_generation: "voix",
  tts_ms: "voix",
  video: "vidéo",
  video_ms: "vidéo",
  audio_playback: "lecture",
  gm_post: "GM après réponse",
};

const ERROR_LABELS: Record<string, string> = {
  streaming_avatar: "avatar vidéo",
  tts: "voix",
  stt: "transcription",
  llm: "modèle",
};

export function statusLabel(status: string | undefined): string | null {
  return status ? STATUS_LABELS[status] ?? status : null;
}

export function inputLabel(voice: VoiceTurnReading | undefined): string | null {
  if (!voice?.inputMode && !voice?.trigger) return null;
  const mode = voice.inputMode ? INPUT_LABELS[voice.inputMode] ?? voice.inputMode : null;
  const trigger = voice.trigger ? TRIGGER_LABELS[voice.trigger] ?? voice.trigger : null;
  return [mode, trigger].filter(Boolean).join(" · ");
}

export function serviceLabel(value: ServiceReading | undefined): string | null {
  if (!value) return null;
  return `${value.provider}${value.model ? ` · ${value.model}` : ""}${value.fallback ? " (repli)" : ""}`;
}

export function outputLabel(mode: string | undefined): string | null {
  return mode ? OUTPUT_LABELS[mode] ?? mode : null;
}

export function stepLabel(step: string | undefined): string | null {
  return step ? STEP_LABELS[step] ?? step : null;
}

export function formatSeconds(ms: number | undefined): string | null {
  if (ms == null) return null;
  return `${(ms / 1000).toLocaleString("fr-CH", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}

const WARNING_LABELS: Record<string, string> = {
  souvenirs_evinces: "souvenirs retirés faute de place",
  memoire_evincee: "mémoire de l'appel retirée faute de place",
  canon_evince: "canon retiré faute de place",
  canon_squeezed: "canon raccourci",
  established_facts_dropped: "faits établis retirés",
};

export interface TurnAlertInput {
  voice?: VoiceTurnReading;
  hasReply: boolean;
  gmFallbackKind?: string | null;
  gmStatus?: string | null;
  gmReason?: string | null;
  moderation?: boolean;
  digest?: PromptSectionsDigest | null;
}

/**
 * What went wrong or was left out at this turn, most serious first. Shown next to
 * the turn number so a problem is seen without opening the detail.
 */
export function turnAlerts(input: TurnAlertInput): TurnAlert[] {
  const alerts: TurnAlert[] = [];
  const { voice } = input;
  if (voice?.status === "failed" || voice?.status === "timeout" || voice?.severity === "failed") {
    const cause = voice.errorType ? ERROR_LABELS[voice.errorType] ?? voice.errorType : null;
    alerts.push({ tone: "error", text: `${voice.status === "timeout" ? "Délai dépassé" : "Échec"}${cause ? ` · ${cause}` : ""}` });
  }
  if (voice?.captureError) alerts.push({ tone: "error", text: `Micro : ${voice.captureError}` });
  if (input.gmFallbackKind) alerts.push({ tone: "error", text: `GM de secours · ${input.gmFallbackKind}` });
  if (voice?.ttsFailed) alerts.push({ tone: "error", text: `${voice.ttsFailed} morceau${voice.ttsFailed > 1 ? "x" : ""} de voix en échec` });
  if (input.gmStatus === "invalid" || input.gmStatus === "failed") {
    alerts.push({ tone: "warning", text: `Game Master ${input.gmStatus === "invalid" ? "invalide" : "en échec"}${input.gmReason ? ` · ${input.gmReason}` : ""}` });
  }
  if (voice?.stt?.fallback) alerts.push({ tone: "warning", text: `Transcription de repli · ${voice.stt.provider}` });
  if (voice?.llm?.fallback) alerts.push({ tone: "warning", text: `Modèle de repli · ${voice.llm.provider}` });
  if (voice?.hadFallback && !voice.stt?.fallback && !voice.llm?.fallback) alerts.push({ tone: "warning", text: "Repli utilisé" });
  for (const code of input.digest?.warnings ?? []) alerts.push({ tone: "warning", text: WARNING_LABELS[code] ?? code });
  if (input.moderation) alerts.push({ tone: "warning", text: "Modération signalée" });
  if (!input.hasReply) {
    if (voice?.status === "interrupted") alerts.push({ tone: "info", text: "Interrompu avant la réponse" });
    else if (voice?.status === "cancelled") alerts.push({ tone: "info", text: "Annulé avant la réponse" });
  }
  return alerts;
}

export interface TurnTimings {
  blocker?: string;
  rag_ms?: number;
  max_ms?: number;
  gm_pre_ms?: number;
  total_ms?: number;
}

/** Step durations stored on the reply (`conversation_log[].pipeline`). */
export function pipelineSummary(timings: TurnTimings | undefined): string | null {
  if (!timings) return null;
  const bits: string[] = [];
  if (typeof timings.rag_ms === "number") bits.push(`RAG ${timings.rag_ms} ms`);
  if (typeof timings.gm_pre_ms === "number") bits.push(`GM ${timings.gm_pre_ms} ms`);
  if (typeof timings.max_ms === "number") bits.push(`modèle ${timings.max_ms} ms`);
  if (typeof timings.total_ms === "number") bits.push(`total ${timings.total_ms} ms`);
  return bits.length ? bits.join(" · ") : null;
}

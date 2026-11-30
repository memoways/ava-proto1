import { observeVoice } from "../../voiceTurnTelemetryV2";
import { debugLogger } from "@/services/debugLogger";
import { recordAudioLatency } from "@/services/latencyTelemetry";
import { selectMediaRecorderMimeType } from "@/services/browserCapabilities";
import type { STTCreateOptions, STTLanguageRequest, STTSession, TranscriptCallback } from "../types";
import { DEFAULT_LOCALE, mergeDictionaryTerms } from "@/services/locale";
import { authenticatedFunctionFetch } from "@/services/gameAuth";
import { requestLatestRecorderData } from "../finalization";
import { getDictionaryTerms } from "../dictionary";
import { getSTTProviderSettings } from "../providerSettings";



const SUPABASE_PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID;
const ENDPOINT = `https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/proxy-stt-whisper`;

/**
 * OpenAI Whisper STT (batch mode).
 * Records mic audio via MediaRecorder, then sends the blob to /proxy-stt-whisper
 * on stop() or flush(). No partial transcripts — only one final per utterance.
 */
export class OpenAIWhisperSTT implements STTSession {
  private onTranscript: TranscriptCallback;
  private onVoiceObservation?: STTCreateOptions["onVoiceObservation"];
  private onError?: STTCreateOptions["onError"];
  private getTelemetryContext?: STTCreateOptions["getTelemetryContext"];
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private mimeType = "";
  private _active = false;
  private _paused = false;
  private startedAt = 0;
  private lastFinalTelemetry: import("../types").STTFinalTelemetryBase | null = null;
  private finalizePromise: Promise<void> | null = null;
  private initialStream?: MediaStream | Promise<MediaStream>;
  private languageRequest: STTLanguageRequest | undefined;

  constructor(onTranscript: TranscriptCallback, opts?: STTCreateOptions) {
    this.onTranscript = onTranscript;
    this.onVoiceObservation = opts?.onVoiceObservation;
    this.onError = opts?.onError;
    this.getTelemetryContext = opts?.getTelemetryContext;
    this.initialStream = opts?.initialStream;
    this.languageRequest = opts?.language;
  }

  get isActive() {
    return this._active;
  }
  getStream() {
    return this.stream;
  }
  getLastFinalTelemetry() {
    return this.lastFinalTelemetry;
  }
  setManualMode(_manual: boolean) {
    /* always manual: flush triggers final */
  }

  async start() {
    this.stream = await Promise.resolve(
      this.initialStream ?? navigator.mediaDevices.getUserMedia({ audio: true }),
    );
    this.initialStream = undefined;
    this.mimeType = selectMediaRecorderMimeType();
    this.recorder = new MediaRecorder(this.stream, this.mimeType ? { mimeType: this.mimeType } : undefined);
    this.chunks = [];
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.start(250);
    observeVoice(this.onVoiceObservation, "capture_started");
    observeVoice(this.onVoiceObservation, "capture_ready");
    this.startedAt = performance.now();
    this._active = true;
    this._paused = false;
    debugLogger.log({ service: "stt", level: "success", direction: "in", label: "Whisper STT recording" });
  }

  pause() {
    this._paused = true;
    try { this.recorder?.pause(); } catch { /* not supported on some browsers */ }
  }

  resume() {
    this._paused = false;
    try { this.recorder?.resume(); } catch { /* ignore */ }
  }

  flush(): Promise<void> {
    return this.finalize("ptt_flush");
  }

  async stop() {
    this._active = false;
    await this.finalize("stop");
    try { this.recorder?.stop(); } catch { /* ignore */ }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.recorder = null;
    this.stream = null;
    this.chunks = [];
  }

  private async finalize(trigger: "ptt_flush" | "stop") {
    if (this.finalizePromise) return this.finalizePromise;
    this.finalizePromise = this.finalizeOnce(trigger).finally(() => {
      this.finalizePromise = null;
    });
    return this.finalizePromise;
  }

  private async finalizeOnce(trigger: "ptt_flush" | "stop") {
    if (!this.recorder) return;
    try {
      // Force a final dataavailable
      await requestLatestRecorderData(this.recorder);
      try { this.recorder.pause(); } catch { /* unsupported; captured tail is already snapshotted */ }
      const blob = new Blob(this.chunks, { type: this.mimeType || "audio/webm" });
      this.chunks = [];
      if (blob.size < 1000) return; // ignore empty
      const text = await this.transcribe(blob);
      if (text) {
        const context = this.getTelemetryContext?.() ?? {};
        const t_stt_ms = Math.max(0, Math.round(performance.now() - this.startedAt));
        this.lastFinalTelemetry = {
          t_stt_ms,
          stt_text_len: text.length,
          trigger,
          provider: "OpenAI Whisper",
          model: "whisper-1",
          language: this.requestLanguage(),
        };
        recordAudioLatency({
          session_id: context.session_id ?? undefined,
          turn_index: context.turn_index ?? undefined,
          direction: "in",
          t_stt_ms,
          stt_text_len: text.length,
          metadata: {
            turn_id: context.turn_id ?? null,
            provider: "OpenAI Whisper",
            model: "whisper-1",
            mode: "batch",
            language: this.requestLanguage(),
            trigger,
          },
        });
        this.onTranscript(text, true);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      debugLogger.log({ service: "stt", level: "error", direction: "in", label: "Whisper finalize failed", detail: error.message });
      this.onError?.(error, { provider: "openai_whisper" });
    }
  }

  /** Session language code (lot M2), else the STT Config setting, else French. */
  private requestLanguage(): string {
    return this.languageRequest?.code || getSTTProviderSettings("openai_whisper").language || DEFAULT_LOCALE;
  }

  private requestModel(): string {
    return this.languageRequest?.model || getSTTProviderSettings("openai_whisper").model || "whisper-1";
  }

  private async transcribe(blob: Blob): Promise<string> {
    const form = new FormData();
    const ext = (this.mimeType.includes("mp4") ? "mp4" : "webm");
    const w = getSTTProviderSettings("openai_whisper");
    form.append("file", blob, `audio.${ext}`);
    form.append("language", this.requestLanguage());
    form.append("model", this.requestModel());
    form.append("temperature", String(w.temperature ?? 0));
    // Whisper `prompt` biases recognition toward the listed terms (≤ 224 tokens).
    const dict = mergeDictionaryTerms(getDictionaryTerms(), this.languageRequest?.extraTerms ?? []);
    if (dict.length > 0) {
      form.append("prompt", `Contexte : ${dict.join(", ")}.`);
    }

    const res = await authenticatedFunctionFetch(ENDPOINT, { method: "POST", body: form });
    if (!res.ok) throw new Error(`Whisper proxy ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return (data.text || "").trim();
  }
}

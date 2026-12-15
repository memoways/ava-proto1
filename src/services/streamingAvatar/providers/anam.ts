import {
  AnamEvent,
  createClient,
  MessageRole,
  type AnamClient,
  type DirectorNoteCueTag,
  type MessageDeliveryFailure,
  type MessageStreamEvent,
} from "@anam-ai/js-sdk";
import { endAvatarSession, startAvatarSession } from "../api";
import { AvSyncController, DEFAULT_AV_SYNC, VOICED_LEVEL, readAvSample, summarizeLine, type AvSyncOptions, type PlayoutTargets } from "../avSync";
import { recordAvatarAvSync, type AvatarAvSyncRecord } from "../../voiceTelemetry";
import { readNetworkPath, type AvatarNetworkPath } from "../networkPath";
import { splitAvatarText } from "../textSegmentation";
import { sanitizeProviderMessage } from "../videoDiagnostics";
import { abortable, type AvatarLineFeed } from "../avatarAudioBridge";
import {
  resolveAnamSpeakingCue,
  stripAnamCueTags,
} from "../../../../supabase/functions/_shared/streamingAvatarRequest";
import type { AvatarCueObservation } from "../../voiceTurnTelemetryV2";
import {
  AvatarRenderError,
  type AnamAvatarSettings,
  type ResponseOutput,
  type ResponseOutputCallbacks,
  type ResponseOutputPrepareContext,
  type ResponseOutputResult,
  type ResponseOutputTurnContext,
} from "../types";

interface PendingSpeech {
  turnId?: string;
  correlationId: string;
  started: boolean;
  ended: boolean;
  transcript: string;
  resolveStarted: () => void;
  rejectStarted: (error: Error) => void;
  resolveEnded: () => void;
  rejectEnded: (error: Error) => void;
  startedPromise: Promise<void>;
  endedPromise: Promise<void>;
}

export interface AnamWarmUpTiming {
  /** Longest wait for a ready session and a steady stream; past it Ava speaks anyway. */
  maxWaitMs: number;
  /** Pause once the stream is steady, before the opening line. */
  settleMs: number;
  /** Interval between two WebRTC stats samples. */
  pollMs: number;
  /** Consecutive steady samples required: video at full rate, no freeze, audio flowing. */
  steadySamples: number;
}

const DEFAULT_WARM_UP: AnamWarmUpTiming = { maxWaitMs: 10_000, settleMs: 500, pollMs: 250, steadySamples: 6 };
/** Below this decoded rate the stream is still ramping up (bandwidth estimation, keyframes). */
const STEADY_MIN_FPS = 20;
/** Largest opening correction: 3.6 s of buffer, within the 4 s jitterBufferTarget limit. */
const INITIAL_MAX_SHIFT_MS = 3_200;
/** Warm-up bound in initial mode: the browser grows a video buffer gradually. */
const INITIAL_WARM_UP_MAX_MS = 15_000;
/** Silence required before a playout buffer moves (the voice is never stretched mid-phrase). */
const SILENCE_BEFORE_CORRECTION_MS = 600;
/** Silence that ends a line record once its voice was heard. */
const LINE_END_SILENCE_MS = 1_200;
const MAX_LINE_MS = 90_000;
/** Samples kept per line record (250 ms apart: about 50 s). */
const MAX_LINE_SAMPLES = 200;

interface AvLine {
  index: number;
  turnId: string | null;
  openedAt: number;
  heardAt: number | null;
  /** [ms since the text was sent, offset or null, 1 voice audible / 0 silent / -1 not shown]. */
  series: [number, number | null, number][];
  voicedOffsets: number[];
  corrections: number;
  startAudioMs: number | null;
  startVideoMs: number | null;
}

interface InboundSample {
  at: number;
  framesDecoded: number;
  freezeCount: number;
  audioPackets: number;
}

/**
 * Anam in text mode: the persona says Ava's text through a talk stream (Anam LLM off,
 * `CUSTOMER_CLIENT_V1`). The SDK never opens the microphone (`disableInputAudio`), so no sound
 * reaches Anam. Persona transcript events mark the start and the end of each spoken line.
 * The speaking cue goes over the data channel (face only): an inline `[sad]` tag would also
 * drive an expressive voice, which shouts the first words then calms down. In "evolving" mode
 * the cue follows the turn's acting intent, so the face changes register with the session.
 */
export class AnamStreamingAvatarOutput implements ResponseOutput {
  readonly mode = "streaming_avatar" as const;
  readonly provider = "anam";
  get model() { return this.settings.avatarModel; }
  private readonly settings: AnamAvatarSettings;
  private readonly callbacks: ResponseOutputCallbacks;
  private readonly connectionTimeoutMs: number;
  private readonly speechStartTimeoutMs: number;
  private client: AnamClient | null = null;
  private mediaStream: MediaStream | null = null;
  private mediaElement: HTMLMediaElement | null = null;
  private avaSessionId = "";
  private _externalSessionId: string | null = null;
  private disposed = false;
  private ready = false;
  private currentSpeech: PendingSpeech | null = null;
  private mediaPlayback: Promise<void> | null = null;
  private readonly warmUpTiming: AnamWarmUpTiming;
  private resolveSessionReady!: () => void;
  private readonly sessionReady = new Promise<void>((resolve) => { this.resolveSessionReady = resolve; });
  private warmUp: Promise<void> | null = null;
  private readonly avSync: AvSyncController;
  private readonly avSyncPollMs: number;
  private avSyncTimer: ReturnType<typeof setInterval> | null = null;
  private avSyncBusy = false;
  private avSyncStopReported = false;
  /** Correction computed while the voice was audible, applied in the next silence. */
  private pendingTargets: PlayoutTargets | null = null;
  private lastAudioPackets = -1;
  /** Last time the voice was audible (playout level). */
  private voicedAt = 0;
  /** Once a line was sent, only offsets measured while the voice is audible drive the sync. */
  private linesStarted = 0;
  private line: AvLine | null = null;
  /** Initial mode: buffers handed back to the browser after the opening line. */
  private calibrationReleased = false;

  constructor(
    settings: AnamAvatarSettings,
    callbacks: ResponseOutputCallbacks,
    connectionTimeoutMs: number,
    speechStartTimeoutMs: number,
    warmUpTiming: AnamWarmUpTiming = DEFAULT_WARM_UP,
    avSyncOptions: AvSyncOptions = DEFAULT_AV_SYNC,
  ) {
    // Opening calibration: the whole measured offset at once (the browser converges far slower,
    // about 0.3 s per second of speech, and only while audio flows), up to the buffer limit.
    this.avSync = new AvSyncController(settings.lipSync?.mode === "initial" || !settings.lipSync
      ? { ...avSyncOptions, gain: 1, maxShiftMs: Math.max(avSyncOptions.maxShiftMs, INITIAL_MAX_SHIFT_MS) }
      : avSyncOptions);
    this.avSyncPollMs = avSyncOptions.pollMs;
    this.warmUpTiming = warmUpTiming;
    this.settings = settings;
    this.callbacks = callbacks;
    this.connectionTimeoutMs = connectionTimeoutMs;
    this.speechStartTimeoutMs = speechStartTimeoutMs;
  }

  get externalSessionId(): string | null {
    return this._externalSessionId;
  }

  async prepare(context: ResponseOutputPrepareContext): Promise<void> {
    if (this.client) return;
    this.avaSessionId = context.sessionId;
    this.callbacks.onConnectionStateChange?.("connecting");
    const started = await startAvatarSession({
      provider: "anam",
      sessionId: context.sessionId,
      anam: this.settings,
      signal: context.signal,
    });
    if (started.provider !== "anam") throw new Error("Unexpected avatar provider response");
    // Hung up while the token was issued: never open a stream nobody would close.
    if (this.disposed) throw new Error("Anam session was disposed during connection");
    this._externalSessionId = started.externalSessionId;
    const client = createClient(started.sessionToken, {
      // Ava keeps its microphone and STT: the SDK never asks for nor publishes input audio.
      // Client metrics stay on: connection telemetry only (milestones, ICE restarts, errors),
      // which feeds Anam's session performance page in Lab; no text and no audio.
      disableInputAudio: true,
    });
    this.client = client;
    this.bindEvents(client);
    const streams = await withDeadline(
      client.stream(),
      this.connectionTimeoutMs,
      "Anam connection timed out",
    );
    if (this.disposed) throw new Error("Anam session was disposed before the stream became ready");
    const mediaStream = new MediaStream();
    for (const stream of streams) {
      for (const track of stream.getTracks()) mediaStream.addTrack(track);
    }
    this.mediaStream = mediaStream;
    const initial = this.initialTargets();
    if (initial) this.applyPlayoutTargets(initial);
    this.startAvSync();
    this.reportTracks();
    if (!mediaStream.getVideoTracks().length || !mediaStream.getAudioTracks().length) {
      throw new Error(
        `Anam audio/video tracks missing (audio=${mediaStream.getAudioTracks().length}, video=${mediaStream.getVideoTracks().length})`,
      );
    }
    if (context.signal?.aborted) throw new DOMException("Avatar preparation aborted", "AbortError");
    if (this.mediaElement) {
      this.mediaElement.srcObject = mediaStream;
      this.playMedia();
    }
    this.ready = true;
    this.callbacks.onStreamReady?.();
    // The UI stays on the connection screen until the warm-up before the first line ends.
    this.callbacks.onConnectionStateChange?.("warming");
  }

  /** Latency lot 4: true when the admin switch lets a reply be spoken while it is generated. */
  canStreamText(): boolean {
    return this.settings.streamedLlm === true;
  }

  /**
   * Latency lot 4: one talk stream fed segment by segment. Each chunk leaves as soon as its segment
   * arrives (never held back for `endOfSpeech`); the stream is closed by `endMessage` once the feed
   * ended. Same result and failure contract as `renderText`.
   */
  async renderTextStream(
    feed: AvatarLineFeed,
    context?: ResponseOutputTurnContext,
  ): Promise<ResponseOutputResult> {
    if (!this.canStreamText()) throw new AvatarRenderError("Anam text streaming is not enabled", false);
    await this.assertRenderable(context);
    const client = this.client;
    if (!client) throw new AvatarRenderError("Anam video stream is not ready", false);
    const startedAt = performance.now();
    let firstStartedAt = 0;
    let sentChunks = 0;
    const talk = client.createTalkMessageStream();
    const speech = createPendingSpeech(talk.getCorrelationId(), context?.turnId);
    this.currentSpeech = speech;
    const abort = () => this.interrupt();
    context?.signal?.addEventListener("abort", abort, { once: true });
    this.openLine(context?.turnId);
    const stillCurrent = () => !this.disposed && !context?.signal?.aborted && this.currentSpeech === speech;
    try {
      this.sendSpeakingCue(context);
      const sending = (async () => {
        for (let index = 0; ; index++) {
          const next = feed.segmentAt(index);
          const segment = await (context?.signal ? abortable(next, context.signal) : next);
          if (!stillCurrent()) throw new DOMException("Avatar turn aborted", "AbortError");
          if (segment === null) break;
          for (const chunk of splitAvatarText(segment)) {
            if (!stillCurrent()) throw new DOMException("Avatar turn aborted", "AbortError");
            await talk.streamMessageChunk(chunk, false);
            sentChunks++;
          }
        }
        if (sentChunks === 0) throw new Error("Anam stream ended without text");
        await talk.endMessage();
      })();
      sending.catch(() => {});
      const started = withDeadline(speech.startedPromise, this.speechStartTimeoutMs, "Anam did not start speaking");
      started.catch(() => {});
      await Promise.race([started, sending.then(() => started)]);
      firstStartedAt = performance.now();
      context?.onPlaybackStart?.();
      await sending;
      await withDeadline(speech.endedPromise, 90_000, "Anam speech did not finish");
      return {
        status: "played",
        provider: "Anam",
        model: this.settings.avatarModel,
        firstPlaybackStartMs: Math.round(firstStartedAt - startedAt),
        playbackTotalMs: Math.round(performance.now() - firstStartedAt),
        generatedSegments: sentChunks,
        playedSegments: sentChunks,
        failedSegments: 0,
        started: true,
      };
    } catch (cause) {
      // A speech already started is stopped: a failed generation never leaves a line half sent.
      if (speech.started && !speech.ended && this.currentSpeech === speech) this.interrupt();
      throw new AvatarRenderError(
        cause instanceof Error ? cause.message : String(cause),
        speech.started,
        { cause },
      );
    } finally {
      context?.signal?.removeEventListener("abort", abort);
      if (this.currentSpeech === speech) this.currentSpeech = null;
    }
  }

  async renderText(
    text: string,
    context?: ResponseOutputTurnContext,
  ): Promise<ResponseOutputResult> {
    await this.assertRenderable(context);
    const client = this.client;
    if (!client) throw new AvatarRenderError("Anam video stream is not ready", false);
    const startedAt = performance.now();
    let firstStartedAt = 0;
    const chunks = splitAvatarText(text);
    const talk = client.createTalkMessageStream();
    const speech = createPendingSpeech(talk.getCorrelationId(), context?.turnId);
    this.currentSpeech = speech;
    const abort = () => this.interrupt();
    context?.signal?.addEventListener("abort", abort, { once: true });
    this.openLine(context?.turnId);
    try {
      this.sendSpeakingCue(context);
      // One talk stream per line, plain text: the voice keeps its own steady delivery.
      for (let index = 0; index < chunks.length; index++) {
        if (this.disposed || context?.signal?.aborted) throw new DOMException("Avatar turn aborted", "AbortError");
        await talk.streamMessageChunk(chunks[index], index === chunks.length - 1);
      }
      await withDeadline(speech.startedPromise, this.speechStartTimeoutMs, "Anam did not start speaking");
      firstStartedAt = performance.now();
      context?.onPlaybackStart?.();
      await withDeadline(speech.endedPromise, 90_000, "Anam speech did not finish");
      return {
        status: "played",
        provider: "Anam",
        model: this.settings.avatarModel,
        firstPlaybackStartMs: Math.round(firstStartedAt - startedAt),
        playbackTotalMs: Math.round(performance.now() - firstStartedAt),
        generatedSegments: chunks.length,
        playedSegments: chunks.length,
        failedSegments: 0,
        started: true,
      };
    } catch (cause) {
      throw new AvatarRenderError(
        cause instanceof Error ? cause.message : String(cause),
        speech.started,
        { cause },
      );
    } finally {
      context?.signal?.removeEventListener("abort", abort);
      if (this.currentSpeech === speech) this.currentSpeech = null;
    }
  }

  /** Connection, audible media and warm-up checks shared by every render entry point. */
  private async assertRenderable(context?: ResponseOutputTurnContext): Promise<void> {
    if (!this.client || !this.ready || !this._externalSessionId) {
      throw new AvatarRenderError("Anam video stream is not ready", false);
    }
    if (context?.signal?.aborted) throw new DOMException("Avatar turn aborted", "AbortError");
    // Do not send speech until the browser accepts audible media playback.
    if (!this.mediaElement || !this.mediaPlayback) {
      throw new AvatarRenderError("Anam media player is not attached", false);
    }
    try {
      await withDeadline(this.mediaPlayback, this.speechStartTimeoutMs, "Anam media playback timed out");
    } catch (cause) {
      throw new AvatarRenderError("Anam audio/video playback failed", false, { cause });
    }
    // The opening line waits for a warmed-up stream: sent on the first tracks, it came out of sync.
    this.warmUp ??= this.waitForWarmUp(this.mediaElement);
    await this.warmUp;
    if (this.disposed || context?.signal?.aborted) throw new DOMException("Avatar turn aborted", "AbortError");
  }

  videoStatsSource() {
    return { peerConnection: this.peerConnection() };
  }

  attachMedia(element: HTMLMediaElement): void {
    if (this.disposed) return;
    if (this.mediaElement === element && element.srcObject === this.mediaStream) return;
    if (this.mediaElement && this.mediaElement !== element) this.mediaElement.srcObject = null;
    this.mediaElement = element;
    if (this.mediaStream) {
      element.srcObject = this.mediaStream;
      this.playMedia();
    }
  }

  interrupt(): void {
    try {
      if (this.client?.isStreaming()) this.client.interruptPersona();
    } catch {
      // Not streaming any more: nothing to interrupt on Anam's side.
    }
    this.failCurrentSpeech(new Error("Anam speech interrupted"));
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.interrupt();
    this.stopAvSync();
    const client = this.client;
    this.client = null;
    await client?.stopStreaming().catch(() => {});
    if (this._externalSessionId && this.avaSessionId) {
      await endAvatarSession({
        provider: "anam",
        sessionId: this.avaSessionId,
        externalSessionId: this._externalSessionId,
      }).catch((error) => console.warn("[Anam] server cleanup failed", error));
    }
    this.mediaStream = null;
    if (this.mediaElement) this.mediaElement.srcObject = null;
    this.mediaElement = null;
    this.mediaPlayback = null;
    this.callbacks.onConnectionStateChange?.("inactive");
  }

  /**
   * Face-only cue for the whole next persona turn; it holds until the turn ends. A refused
   * send leaves the line spoken without a cue. Reported per line, labels only.
   */
  private sendSpeakingCue(context?: ResponseOutputTurnContext): AvatarCueObservation {
    const intent = context?.performance;
    const { cue, origin } = resolveAnamSpeakingCue(this.settings, intent, context?.characterKey);
    let sent = false;
    if (cue !== "none" && this.client) {
      try {
        this.client.sendDirectorNoteCue(cue as DirectorNoteCueTag, { atSeconds: 0 });
        sent = true;
      } catch (error) {
        console.warn("[Anam] speaking cue not sent", error);
      }
    }
    const observation: AvatarCueObservation = {
      provider: "anam",
      cue,
      sent,
      origin,
      emotion: intent?.emotion ?? null,
      intensity: intent?.intensity ?? null,
      source: intent?.source ?? null,
      speech_state: intent?.speechState ? intent.speechState.slice(0, 60) : null,
      tempered: Boolean(intent?.tempered),
    };
    try {
      context?.onAvatarCue?.(observation);
      this.callbacks.onMediaDiagnostics?.({
        event: "speaking_cue",
        cue,
        cueSent: sent,
        cueOrigin: origin,
        emotion: observation.emotion,
        intensity: observation.intensity,
        performanceSource: observation.source,
        speechState: observation.speech_state,
        tempered: observation.tempered,
      });
    } catch {
      // Diagnostics never block a line.
    }
    return observation;
  }

  private async waitForWarmUp(element: HTMLMediaElement): Promise<void> {
    const startedAt = performance.now();
    // The opening calibration needs the video buffer to grow to its target: a longer bound.
    const maxWaitMs = this.lipSyncMode === "initial"
      ? Math.max(this.warmUpTiming.maxWaitMs, INITIAL_WARM_UP_MAX_MS)
      : this.warmUpTiming.maxWaitMs;
    const deadline = startedAt + maxWaitMs;
    const ready = await Promise.race([
      Promise.all([this.sessionReady, waitForFirstFrame(element)]).then(() => true),
      delay(maxWaitMs).then(() => false),
    ]);
    const steady = ready ? await this.waitForSteadyStream(deadline) : { steady: false, videoFps: null };
    const path = await this.selectedNetworkPath();
    this.callbacks.onMediaDiagnostics?.({
      event: "warm_up",
      warmUpMs: Math.round(performance.now() - startedAt),
      warmUpComplete: ready && steady.steady !== false,
      steadyStream: steady.steady,
      videoFps: steady.videoFps,
      avOffsetMs: this.avSync.lastOffsetMs,
      ...this.playoutDiagnostics(),
      ...path,
      requestedRegion: this.settings.sessionOptions.region,
    });
    await delay(this.warmUpTiming.settleMs);
    // Shown once, right before the first line: no back and forth with the portrait.
    if (!this.disposed && this.ready) this.callbacks.onConnectionStateChange?.("ready");
  }

  /**
   * Polls the receiving stats until video decodes at full rate without freezing while audio
   * flows. `steady: null` when the SDK hides its peer connection (fixed settle only).
   */
  private async waitForSteadyStream(deadline: number): Promise<{ steady: boolean | null; videoFps: number | null }> {
    const pc = this.peerConnection();
    if (!pc) return { steady: null, videoFps: null };
    let previous: InboundSample | null = null;
    let streak = 0;
    let videoFps: number | null = null;
    while (!this.disposed && performance.now() < deadline) {
      const sample = await readInbound(pc).catch(() => null);
      if (sample && previous && sample.at > previous.at) {
        videoFps = Math.round(((sample.framesDecoded - previous.framesDecoded) * 1000) / (sample.at - previous.at));
        // Steady also means lips in sync: the opening line waits for the A/V correction.
        const steady = videoFps >= STEADY_MIN_FPS
          && sample.freezeCount === previous.freezeCount
          && sample.audioPackets > previous.audioPackets
          && (!this.correctsBeforeOpening() || this.avSync.isSettled(performance.now()));
        streak = steady ? streak + 1 : 0;
        if (streak >= this.warmUpTiming.steadySamples) return { steady: true, videoFps };
      }
      if (sample) previous = sample;
      await delay(this.warmUpTiming.pollMs);
    }
    return { steady: false, videoFps };
  }

  /** Route taken by the stream (direct or TURN fallback); null when the connection is private. */
  private async selectedNetworkPath(): Promise<AvatarNetworkPath | null> {
    const pc = this.peerConnection();
    if (!pc) return null;
    try {
      return await readNetworkPath(pc);
    } catch {
      return null;
    }
  }

  /**
   * Playout target per track. Both start on the same floor (without it the jitter buffers start
   * minimal, underrun and grow over the first lines); the A/V sync then delays the track ahead.
   */
  private applyPlayoutTargets(targets: PlayoutTargets): void {
    for (const receiver of this.peerConnection()?.getReceivers() ?? []) {
      const tunable = receiver as RTCRtpReceiver & { jitterBufferTarget?: number | null };
      if (!("jitterBufferTarget" in tunable)) continue; // Not supported by this browser.
      const kind = receiver.track?.kind;
      try {
        tunable.jitterBufferTarget = kind === "video" ? targets.videoMs : kind === "audio" ? targets.audioMs : DEFAULT_AV_SYNC.baseMs;
      } catch (error) {
        console.warn("[Anam] playout buffer not applied", error);
      }
    }
  }

  /** Measures the audio/video offset for the whole session and corrects it as it drifts. */
  private startAvSync(): void {
    if (this.avSyncTimer || !this.peerConnection()) return;
    this.avSyncTimer = setInterval(() => { void this.avSyncTick(); }, this.avSyncPollMs);
  }

  private stopAvSync(): void {
    if (this.avSyncTimer) clearInterval(this.avSyncTimer);
    this.avSyncTimer = null;
    this.closeLine();
  }

  private async avSyncTick(): Promise<void> {
    const pc = this.peerConnection();
    if (this.disposed || !pc) return this.stopAvSync();
    if (this.avSyncBusy) return;
    this.avSyncBusy = true;
    try {
      const sample = await readAvSample(pc).catch(() => null);
      if (!sample || this.disposed) return;
      const now = performance.now();
      const flowing = sample.audioPackets > this.lastAudioPackets;
      this.lastAudioPackets = sample.audioPackets;
      const element = this.mediaElement;
      // Only what the viewer sees counts: no sample while the element is detached or paused
      // (cinematic, screen change) or while audio stalls; the window restarts afterwards.
      const playing = Boolean(element && element.isConnected && !element.paused);
      // Without a playout level, Anam's own speech window stands in for the audible voice.
      const speech = this.currentSpeech;
      const voiced = playing && flowing && (sample.audioLevel === null
        ? Boolean(speech?.started && !speech.ended)
        : sample.audioLevel > VOICED_LEVEL);
      if (voiced) this.voicedAt = now;
      const offset = sample.offsetMs;
      this.recordLineSample(now, offset, voiced, playing);
      if (offset === null || !flowing || !playing) {
        this.avSync.discard();
        return;
      }
      // Before the first line the face idles: its offset sets the opening. Afterwards the idle
      // offset differs from the speaking one, so only audible speech drives the correction.
      // Browser and manual modes only measure (line records), they never move a buffer.
      // Initial mode stops correcting once the opening line is sent: the browser keeps the sync.
      if (this.lipSyncMode === "initial" && this.linesStarted > 0) return;
      if (!this.correctsBeforeOpening()) return;
      const drives = this.linesStarted === 0 || voiced;
      if (drives && !this.pendingTargets) {
        const targets = this.avSync.observe(offset, now);
        if (targets) this.pendingTargets = targets;
        else if (this.avSync.stopped && !this.avSyncStopReported) {
          this.avSyncStopReported = true;
          this.callbacks.onMediaDiagnostics?.({ event: "av_sync", avOffsetMs: offset, avSyncState: "ineffective", ...this.playoutDiagnostics() });
        }
      }
      // A buffer moved while the voice plays stretches it: corrections wait for a silence.
      if (this.pendingTargets && now - this.voicedAt >= SILENCE_BEFORE_CORRECTION_MS) {
        const targets = this.pendingTargets;
        this.pendingTargets = null;
        this.applyPlayoutTargets(targets);
        this.avSync.restartCooldown(now);
        if (this.line) this.line.corrections++;
        this.callbacks.onMediaDiagnostics?.({ event: "av_sync", avOffsetMs: offset, avSyncState: "corrected", ...this.playoutDiagnostics() });
      }
    } catch {
      // Diagnostics and sync never break a session.
    } finally {
      this.avSyncBusy = false;
    }
  }

  private get lipSyncMode() {
    return this.settings.lipSync?.mode ?? "initial";
  }

  /** Modes in which Ava measures and corrects (auto: all session; initial: before the opening). */
  private correctsBeforeOpening(): boolean {
    return this.lipSyncMode === "auto" || this.lipSyncMode === "initial";
  }

  /**
   * Playout targets set at connection. auto: same floor, then measured corrections; manual: the
   * floor plus the admin shift on the track ahead; browser: none, the browser keeps its defaults.
   */
  private initialTargets(): PlayoutTargets | null {
    const base = DEFAULT_AV_SYNC.baseMs;
    if (this.lipSyncMode === "browser") return null;
    if (this.lipSyncMode === "manual") {
      const shift = this.settings.lipSync?.manualShiftMs ?? 0;
      return { audioMs: base + Math.max(0, -shift), videoMs: base + Math.max(0, shift) };
    }
    return this.avSync.targets;
  }

  /** Buffers really applied, for the line records (null: the browser's own). */
  private appliedTargets(): PlayoutTargets | null {
    if (this.calibrationReleased) return null;
    return this.correctsBeforeOpening() ? this.avSync.targets : this.initialTargets();
  }

  /** One record per line, from the text sent until the voice has been silent for a while. */
  private openLine(turnId?: string): void {
    this.closeLine();
    // Idle samples from the warm-up or the last silence never mix with this line's voice.
    this.avSync.discard();
    this.linesStarted++;
    const applied = this.appliedTargets();
    const audioMs = applied?.audioMs ?? null;
    const videoMs = applied?.videoMs ?? null;
    this.line = {
      index: this.linesStarted, turnId: turnId ?? null, openedAt: performance.now(), heardAt: null,
      series: [], voicedOffsets: [], corrections: 0, startAudioMs: audioMs, startVideoMs: videoMs,
    };
  }

  private recordLineSample(now: number, offset: number | null, voiced: boolean, playing: boolean): void {
    const line = this.line;
    if (!line) return;
    if (line.series.length < MAX_LINE_SAMPLES) {
      line.series.push([Math.round(now - line.openedAt), offset, voiced ? 1 : playing ? 0 : -1]);
    }
    if (voiced) {
      line.heardAt ??= now;
      if (offset !== null) line.voicedOffsets.push(offset);
    }
    const quietSinceVoice = line.heardAt !== null && now - this.voicedAt >= LINE_END_SILENCE_MS;
    if (quietSinceVoice || now - line.openedAt >= MAX_LINE_MS) this.closeLine();
  }

  private closeLine(): void {
    const line = this.line;
    if (!line) return;
    this.line = null;
    const stats = summarizeLine(line.voicedOffsets);
    const applied = this.appliedTargets();
    const record: AvatarAvSyncRecord = {
      provider: "anam",
      lip_sync_mode: this.lipSyncMode,
      manual_shift_ms: this.lipSyncMode === "manual" ? this.settings.lipSync?.manualShiftMs ?? 0 : null,
      session_id: this.avaSessionId || null,
      turn_id: line.turnId,
      line_index: line.index,
      model: this.settings.avatarModel,
      voiced_samples: stats.samples,
      offset_median_ms: stats.medianMs,
      offset_min_ms: stats.minMs,
      offset_max_ms: stats.maxMs,
      offset_spread_ms: stats.spreadMs,
      corrections: line.corrections,
      audio_target_start_ms: line.startAudioMs,
      video_target_start_ms: line.startVideoMs,
      audio_target_end_ms: applied?.audioMs ?? null,
      video_target_end_ms: applied?.videoMs ?? null,
      sync_stopped: this.avSync.stopped,
      series: line.series,
    };
    try {
      recordAvatarAvSync(record);
    } catch {
      // Diagnostics never block a line.
    }
    // Initial mode: the opening line was played on Ava's calibration; the browser has heard
    // speech by now and keeps the sync alone (a fixed floor would block its own corrections).
    if (this.lipSyncMode === "initial" && line.index === 1 && !this.calibrationReleased) {
      this.calibrationReleased = true;
      this.releasePlayoutTargets();
    }
  }

  /** Hands the playout buffers back to the browser's own defaults. */
  private releasePlayoutTargets(): void {
    for (const receiver of this.peerConnection()?.getReceivers() ?? []) {
      const tunable = receiver as RTCRtpReceiver & { jitterBufferTarget?: number | null };
      if (!("jitterBufferTarget" in tunable)) continue;
      try {
        tunable.jitterBufferTarget = null;
      } catch {
        // Kept as is when the browser refuses.
      }
    }
  }

  private playoutDiagnostics(): { audioPlayoutTargetMs: number; videoPlayoutTargetMs: number } {
    const { audioMs, videoMs } = this.avSync.targets;
    return { audioPlayoutTargetMs: audioMs, videoPlayoutTargetMs: videoMs };
  }

  /** The SDK keeps its peer connection private; read it defensively, absent on other versions. */
  private peerConnection(): RTCPeerConnection | null {
    const internals = this.client as unknown as {
      streamingClient?: { getPeerConnection?: () => RTCPeerConnection | null };
    } | null;
    try {
      return internals?.streamingClient?.getPeerConnection?.() ?? null;
    } catch {
      return null;
    }
  }

  private bindEvents(client: AnamClient): void {
    client.addListener(AnamEvent.SESSION_READY, () => this.resolveSessionReady());
    client.addListener(AnamEvent.MESSAGE_STREAM_EVENT_RECEIVED, (event: MessageStreamEvent) => {
      const speech = this.currentSpeech;
      if (this.disposed || !speech || event.role !== MessageRole.PERSONA) return;
      if (!speech.started) {
        speech.started = true;
        speech.resolveStarted();
        this.callbacks.onConnectionStateChange?.("speaking");
        this.callbacks.onSpeakStart?.(speech.turnId);
      }
      speech.transcript += event.content;
      if (event.interrupted) {
        this.failCurrentSpeech(new Error("Anam speech interrupted"));
        return;
      }
      if (event.endOfSpeech && !speech.ended) {
        speech.ended = true;
        speech.resolveEnded();
        this.callbacks.onTranscript?.(stripAnamCueTags(speech.transcript).trim(), speech.turnId);
        this.callbacks.onConnectionStateChange?.("ready");
        this.callbacks.onSpeakEnd?.(speech.turnId);
      }
    });
    client.addListener(AnamEvent.TALK_STREAM_INTERRUPTED, (correlationId: string) => {
      if (this.currentSpeech?.correlationId === correlationId) {
        this.failCurrentSpeech(new Error("Anam speech interrupted"));
      }
    });
    client.addListener(AnamEvent.MESSAGE_DELIVERY_FAILED, (failure: MessageDeliveryFailure) => {
      if (this.currentSpeech?.correlationId === failure.correlationId) {
        this.failCurrentSpeech(new Error("Anam did not confirm the spoken text"));
      }
    });
    client.addListener(AnamEvent.SERVER_WARNING, (message: string) => {
      if (!this.disposed) this.callbacks.onMediaDiagnostics?.({ event: "server_warning", detail: sanitizeProviderMessage(message) });
    });
    client.addListener(AnamEvent.CONNECTION_CLOSED, (reason: string, details?: string) => {
      if (!this.disposed) this.callbacks.onMediaDiagnostics?.({ event: "connection_closed", detail: sanitizeProviderMessage(details) });
      this.handleDisconnected(String(reason).toLowerCase().slice(0, 80));
    });
  }

  private failCurrentSpeech(error: Error): void {
    const speech = this.currentSpeech;
    if (!speech) return;
    this.currentSpeech = null;
    speech.rejectStarted(error);
    speech.rejectEnded(error);
  }

  private playMedia(): void {
    const element = this.mediaElement;
    if (!element) return;
    element.muted = false;
    element.volume = 1;
    const playback = Promise.resolve().then(() => element.play()).then(() => {
      if (!this.disposed && this.mediaElement === element) this.callbacks.onMediaDiagnostics?.({ event: "playback", playback: "playing" });
    }).catch((error: unknown) => {
      const name = error instanceof Error ? error.name : "Error";
      if (!this.disposed && this.mediaElement === element) this.callbacks.onMediaDiagnostics?.({ event: "playback", playback: name === "NotAllowedError" ? "blocked" : "failed", errorName: name });
      throw error;
    });
    this.mediaPlayback = playback;
    void playback.catch(() => {}); // renderText observes the rejection before speech.
  }

  private reportTracks(): void {
    this.callbacks.onMediaDiagnostics?.({ event: "tracks", audioTracks: this.mediaStream?.getAudioTracks().length ?? 0, videoTracks: this.mediaStream?.getVideoTracks().length ?? 0 });
  }

  private handleDisconnected(reason: string): void {
    if (this.disposed) return;
    this.ready = false;
    this.stopAvSync();
    this.callbacks.onConnectionStateChange?.("disconnected");
    this.callbacks.onDisconnected?.(reason);
    this.failCurrentSpeech(new Error(`Anam disconnected: ${reason}`));
  }
}

function createPendingSpeech(correlationId: string, turnId?: string): PendingSpeech {
  let resolveStarted!: () => void;
  let rejectStarted!: (error: Error) => void;
  let resolveEnded!: () => void;
  let rejectEnded!: (error: Error) => void;
  const startedPromise = new Promise<void>((resolve, reject) => {
    resolveStarted = resolve;
    rejectStarted = reject;
  });
  const endedPromise = new Promise<void>((resolve, reject) => {
    resolveEnded = resolve;
    rejectEnded = reject;
  });
  void startedPromise.catch(() => {});
  void endedPromise.catch(() => {});
  return {
    turnId,
    correlationId,
    started: false,
    ended: false,
    transcript: "",
    resolveStarted,
    rejectStarted,
    resolveEnded,
    rejectEnded,
    startedPromise,
    endedPromise,
  };
}

function delay(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

/** Resolves once the element shows a decoded frame, so speech never starts on a black stream. */
function waitForFirstFrame(element: HTMLMediaElement): Promise<void> {
  const video = element as HTMLVideoElement;
  if (typeof video.requestVideoFrameCallback === "function") {
    return new Promise((resolve) => { video.requestVideoFrameCallback(() => resolve()); });
  }
  if (element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return Promise.resolve();
  return new Promise((resolve) => {
    element.addEventListener("loadeddata", () => resolve(), { once: true });
  });
}

async function readInbound(pc: RTCPeerConnection): Promise<InboundSample> {
  const sample: InboundSample = { at: performance.now(), framesDecoded: 0, freezeCount: 0, audioPackets: 0 };
  (await pc.getStats()).forEach((report: Record<string, unknown>) => {
    if (report.type !== "inbound-rtp") return;
    if (report.kind === "video") {
      sample.framesDecoded += Number(report.framesDecoded ?? 0);
      sample.freezeCount += Number(report.freezeCount ?? 0);
    } else if (report.kind === "audio") {
      sample.audioPackets += Number(report.packetsReceived ?? 0);
    }
  });
  return sample;
}

async function withDeadline<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

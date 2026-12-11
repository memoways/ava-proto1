/**
 * Diagnostic of the avatar video actually received, measured in the browser (no provider gives it
 * back afterwards). One sample per second while the video plays: the `<video>` element for every
 * provider, WebRTC `getStats()` when the connection is reachable (Anam), Daily `getNetworkStats()`
 * for Tavus and LemonSlice. Written to `voice_turn_events`:
 *
 * - `avatar_video_session`: one row at the start (provider, requested settings, warm-up, network
 *   path) and one at the end (whole-session aggregates);
 * - `avatar_video_line`: one row per spoken line;
 * - `avatar_video_event`: resolution change, freeze, provider warning, disconnection, degraded
 *   network, blocked playback.
 *
 * Technical values only: never an IP address, a room URL, a token or spoken text. A value the
 * provider does not give stays null (shown « non disponible »), never zero. Nothing here is awaited
 * by a line: a failing diagnostic never blocks nor delays the avatar.
 */
import type { DailyNetworkStats } from "@daily-co/daily-js";
import { recordAvatarVideo } from "../voiceTelemetry";
import type {
  AvatarMediaDiagnostics,
  ResponseOutput,
  ResponseOutputCallbacks,
  ResponseOutputPrepareContext,
  ResponseOutputTurnContext,
} from "./types";

/** Where a provider can be asked for transport figures; both absent: the element alone. */
export interface AvatarVideoStatsSource {
  peerConnection?: RTCPeerConnection | null;
  networkStats?: () => Promise<DailyNetworkStats>;
}

/** One reading. Counters are cumulative since the connection; the rest is instant. */
export interface VideoSample {
  at: number;
  width: number | null;
  height: number | null;
  frames: number | null;
  framesDropped: number | null;
  freezes: number | null;
  freezeMs: number | null;
  bytes: number | null;
  /** Instant bitrate when the provider gives it directly (Daily). */
  bitrateKbps: number | null;
  packetsLost: number | null;
  packetsReceived: number | null;
  /** Instant loss share 0..1 when the provider gives it directly (Daily). */
  lossRatio: number | null;
  jitterMs: number | null;
  rttMs: number | null;
  nack: number | null;
  pli: number | null;
  codec: string | null;
}

export interface VideoAggregate {
  samples: number;
  width_min: number | null;
  width_max: number | null;
  height_min: number | null;
  height_max: number | null;
  resolution_changes: number | null;
  bitrate_kbps_avg: number | null;
  bitrate_kbps_min: number | null;
  bitrate_kbps_max: number | null;
  fps_avg: number | null;
  fps_min: number | null;
  frames_dropped: number | null;
  freezes: number | null;
  freeze_ms: number | null;
  packets_lost: number | null;
  packet_loss_pct: number | null;
  jitter_ms_avg: number | null;
  jitter_ms_max: number | null;
  rtt_ms_avg: number | null;
  rtt_ms_max: number | null;
  nack: number | null;
  pli: number | null;
  codec: string | null;
}

export type VideoEventKind =
  | "resolution_change"
  | "freeze"
  | "server_warning"
  | "disconnect"
  | "network_state"
  | "playback_blocked"
  | "playback_failed"
  | "cpu_high";

export const MAX_VIDEO_LINES = 200;
export const MAX_VIDEO_EVENTS = 60;
export const MAX_VIDEO_EVENTS_PER_KIND = 20;
export const VIDEO_SAMPLE_MS = 1000;

const MAX_MESSAGE_LENGTH = 200;

/** Provider messages are kept only as technical text: addresses, URLs, tokens and quotes removed. */
export function sanitizeProviderMessage(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return value
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[url]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, "[ip]")
    .replace(/\b(?:[0-9a-f]{1,4}:){3,}[0-9a-f:]*/gi, "[ip]")
    .replace(/["«“][^"»”]{12,}["»”]/g, "[texte]")
    .replace(/'[^']{12,}'/g, "[texte]")
    .replace(/[A-Za-z0-9_\-+/=.]{24,}/g, "[masqué]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
}

const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const positive = (value: unknown): number | null => {
  const parsed = finite(value);
  return parsed !== null && parsed > 0 ? parsed : null;
};

class Stat {
  private count = 0;
  private sum = 0;
  min: number | null = null;
  max: number | null = null;
  add(value: number | null): void {
    if (value === null) return;
    this.count++;
    this.sum += value;
    this.min = this.min === null ? value : Math.min(this.min, value);
    this.max = this.max === null ? value : Math.max(this.max, value);
  }
  get avg(): number | null {
    return this.count ? Math.round(this.sum / this.count) : null;
  }
}

/** Increase of a cumulative counter; null when unknown or when the counter restarted. */
function delta(previous: number | null | undefined, current: number | null): number | null {
  if (current === null || previous === null || previous === undefined) return null;
  return current >= previous ? current - previous : null;
}

const add = (total: number | null, value: number | null): number | null => (value === null ? total : (total ?? 0) + value);

const rounded = (value: number | null): number | null => (value === null ? null : Math.round(value));

/** Aggregates the samples of one line, or of a whole session. */
export class VideoAccumulator {
  private samples = 0;
  private width = new Stat();
  private height = new Stat();
  private bitrate = new Stat();
  private fps = new Stat();
  private jitter = new Stat();
  private rtt = new Stat();
  private changes = 0;
  private size = "";
  private framesDropped: number | null = null;
  private freezes: number | null = null;
  private freezeMs: number | null = null;
  private lost: number | null = null;
  private received: number | null = null;
  private lossRatio = { count: 0, sum: 0 };
  private nack: number | null = null;
  private pli: number | null = null;
  private codec: string | null = null;

  /** `previous` is the sample taken just before, whether or not it belonged to this aggregate. */
  add(previous: VideoSample | null, current: VideoSample): void {
    this.samples++;
    this.width.add(current.width);
    this.height.add(current.height);
    if (current.width !== null && current.height !== null) {
      const size = `${current.width}×${current.height}`;
      if (this.size && this.size !== size) this.changes++;
      this.size = size;
    }
    this.jitter.add(current.jitterMs);
    this.rtt.add(current.rttMs);
    this.codec = current.codec ?? this.codec;
    const elapsed = previous ? current.at - previous.at : 0;
    const bytes = delta(previous?.bytes, current.bytes);
    this.bitrate.add(current.bitrateKbps ?? (bytes !== null && elapsed > 0 ? Math.round((bytes * 8) / elapsed) : null));
    const frames = delta(previous?.frames, current.frames);
    this.fps.add(frames !== null && elapsed > 0 ? Math.round((frames * 1000) / elapsed) : null);
    this.framesDropped = add(this.framesDropped, delta(previous?.framesDropped, current.framesDropped));
    this.freezes = add(this.freezes, delta(previous?.freezes, current.freezes));
    this.freezeMs = add(this.freezeMs, delta(previous?.freezeMs, current.freezeMs));
    this.lost = add(this.lost, delta(previous?.packetsLost, current.packetsLost));
    this.received = add(this.received, delta(previous?.packetsReceived, current.packetsReceived));
    if (current.lossRatio !== null) {
      this.lossRatio.count++;
      this.lossRatio.sum += current.lossRatio;
    }
    this.nack = add(this.nack, delta(previous?.nack, current.nack));
    this.pli = add(this.pli, delta(previous?.pli, current.pli));
  }

  result(): VideoAggregate {
    const total = this.lost === null || this.received === null ? null : this.lost + this.received;
    const share = total ? this.lost! / total : this.lossRatio.count ? this.lossRatio.sum / this.lossRatio.count : null;
    return {
      samples: this.samples,
      width_min: this.width.min,
      width_max: this.width.max,
      height_min: this.height.min,
      height_max: this.height.max,
      resolution_changes: this.size ? this.changes : null,
      bitrate_kbps_avg: this.bitrate.avg,
      bitrate_kbps_min: this.bitrate.min,
      bitrate_kbps_max: this.bitrate.max,
      fps_avg: this.fps.avg,
      fps_min: this.fps.min,
      frames_dropped: this.framesDropped,
      freezes: this.freezes,
      freeze_ms: rounded(this.freezeMs),
      packets_lost: this.lost,
      packet_loss_pct: share === null ? null : Math.round(share * 10_000) / 100,
      jitter_ms_avg: this.jitter.avg,
      jitter_ms_max: this.jitter.max,
      rtt_ms_avg: this.rtt.avg,
      rtt_ms_max: this.rtt.max,
      nack: this.nack,
      pli: this.pli,
      codec: this.codec,
    };
  }
}

type StatsEntry = Record<string, unknown>;

/** Video figures of a WebRTC stats report (inbound track and selected pair only). */
export async function readPeerVideo(pc: RTCPeerConnection): Promise<Partial<VideoSample>> {
  const reports: StatsEntry[] = [];
  const byId = new Map<string, StatsEntry>();
  (await pc.getStats()).forEach((report: StatsEntry, key: string) => {
    reports.push(report);
    byId.set(typeof report.id === "string" ? report.id : key, report);
  });
  const video = reports.find((r) => r.type === "inbound-rtp" && r.kind === "video");
  const transport = reports.find((r) => r.type === "transport" && typeof r.selectedCandidatePairId === "string");
  const pair = (transport ? byId.get(transport.selectedCandidatePairId as string) : undefined)
    ?? reports.find((r) => r.type === "candidate-pair" && (r.selected === true || (r.nominated === true && r.state === "succeeded")));
  const seconds = (value: unknown) => {
    const parsed = finite(value);
    return parsed === null ? null : Math.round(parsed * 1000);
  };
  const out: Partial<VideoSample> = {};
  const rtt = seconds(pair?.currentRoundTripTime);
  if (rtt !== null) out.rttMs = rtt;
  if (!video) return out;
  const codec = typeof video.codecId === "string" ? byId.get(video.codecId)?.mimeType : undefined;
  return {
    ...out,
    width: positive(video.frameWidth),
    height: positive(video.frameHeight),
    frames: finite(video.framesDecoded),
    framesDropped: finite(video.framesDropped),
    freezes: finite(video.freezeCount),
    freezeMs: seconds(video.totalFreezesDuration),
    bytes: finite(video.bytesReceived),
    packetsLost: finite(video.packetsLost),
    packetsReceived: finite(video.packetsReceived),
    jitterMs: seconds(video.jitter),
    nack: finite(video.nackCount),
    pli: finite(video.pliCount),
    codec: typeof codec === "string" ? codec.replace(/^video\//i, "").slice(0, 20) : null,
  };
}

/** Daily gives instant rates (bits per second, seconds, loss share): no frame size, no freeze. */
export function readDailyVideo(stats: DailyNetworkStats): Partial<VideoSample> {
  const latest = stats?.stats && "latest" in stats.stats ? stats.stats.latest : undefined;
  if (!latest) return {};
  const bits = finite(latest.videoRecvBitsPerSecond);
  const jitter = finite(latest.videoRecvJitter);
  const rtt = finite(latest.networkRoundTripTime);
  return {
    bitrateKbps: bits === null ? null : Math.round(bits / 1000),
    lossRatio: finite(latest.videoRecvPacketLoss),
    jitterMs: jitter === null ? null : Math.round(jitter * 1000),
    rttMs: rtt === null ? null : Math.round(rtt * 1000),
  };
}

function readElement(element: HTMLVideoElement): Partial<VideoSample> {
  const quality = element.getVideoPlaybackQuality?.();
  return {
    width: positive(element.videoWidth),
    height: positive(element.videoHeight),
    frames: finite(quality?.totalVideoFrames),
    framesDropped: finite(quality?.droppedVideoFrames),
  };
}

const EMPTY_SAMPLE: Omit<VideoSample, "at"> = {
  width: null, height: null, frames: null, framesDropped: null, freezes: null, freezeMs: null, bytes: null,
  bitrateKbps: null, packetsLost: null, packetsReceived: null, lossRatio: null, jitterMs: null, rttMs: null,
  nack: null, pli: null, codec: null,
};

interface OpenLine {
  index: number;
  turnId: string | null;
  turnIndex: number | null;
  accumulator: VideoAccumulator;
}

export interface VideoRecorderOptions {
  provider: string;
  /** Technical settings asked of the service; never identifiers of a room or a person. */
  requested: Record<string, string | number | boolean | null>;
  model?: () => string | undefined;
  source?: () => AvatarVideoStatsSource | null | undefined;
}

export class AvatarVideoRecorder {
  private sessionId: string | null = null;
  private element: HTMLVideoElement | null = null;
  private readonly resizeListener = () => this.noteResize();
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  private finished = false;
  private previous: VideoSample | null = null;
  /** Daily answers zeros until it has measured the connection once. */
  private bitrateSeen = false;
  private readonly total = new VideoAccumulator();
  private line: OpenLine | null = null;
  private lineCount = 0;
  private size = "";
  private networkState = "";
  private cpuState = "";
  private warmUp: Record<string, unknown> | null = null;
  private closeDetail: string | null = null;
  private startRecorded = false;
  private eventCounts = new Map<VideoEventKind, number>();
  private eventTotal = 0;
  private eventsDropped = 0;
  private readonly startedAt = performance.now();

  constructor(private readonly options: VideoRecorderOptions) {}

  open(sessionId: string): void {
    this.sessionId = sessionId;
  }

  attach(element: HTMLMediaElement): void {
    if (this.finished || !("videoWidth" in element)) return;
    if (this.element !== element) {
      this.element?.removeEventListener("resize", this.resizeListener);
      this.element = element as HTMLVideoElement;
      this.element.addEventListener("resize", this.resizeListener);
    }
    this.timer ??= setInterval(() => { void this.sample(); }, VIDEO_SAMPLE_MS);
  }

  async sample(): Promise<void> {
    const element = this.element;
    if (this.finished || this.busy || !element) return;
    // Only what the viewer sees: nothing while paused (cinematic), detached or in a hidden tab.
    if (!element.isConnected || element.paused || !element.videoWidth) return;
    if (typeof document !== "undefined" && document.hidden) {
      this.previous = null;
      return;
    }
    this.busy = true;
    try {
      const source = this.options.source?.();
      const transport = source?.peerConnection
        ? await readPeerVideo(source.peerConnection).catch(() => ({}))
        : source?.networkStats
          ? await source.networkStats().then(readDailyVideo).catch(() => ({}))
          : {};
      if (this.finished) return;
      const fromElement = readElement(element);
      const merged: VideoSample = { ...EMPTY_SAMPLE, ...fromElement, ...defined(transport), at: performance.now() };
      this.push(this.withoutUnmeasured(merged));
    } catch {
      // A diagnostic never breaks a session.
    } finally {
      this.busy = false;
    }
  }

  /** Before the first positive bitrate, the transport figures are not measured yet: not zeros. */
  private withoutUnmeasured(sample: VideoSample): VideoSample {
    if (this.bitrateSeen || sample.bitrateKbps === null) return sample;
    if (sample.bitrateKbps > 0) {
      this.bitrateSeen = true;
      return sample;
    }
    return { ...sample, bitrateKbps: null, lossRatio: null, jitterMs: null, rttMs: sample.rttMs || null };
  }

  private push(sample: VideoSample): void {
    const previous = this.previous;
    this.previous = sample;
    this.total.add(previous, sample);
    this.line?.accumulator.add(previous, sample);
    this.noteSize(sample.width, sample.height);
    const freezes = delta(previous?.freezes, sample.freezes);
    if (freezes) this.event("freeze", { count: freezes, duration_ms: rounded(delta(previous?.freezeMs, sample.freezeMs)) });
  }

  private noteResize(): void {
    try {
      if (this.element) this.noteSize(positive(this.element.videoWidth), positive(this.element.videoHeight));
    } catch {
      // Ignored: the next sample reads the size again.
    }
  }

  private noteSize(width: number | null, height: number | null): void {
    if (this.finished || width === null || height === null) return;
    const size = `${width}×${height}`;
    if (this.size && this.size !== size) this.event("resolution_change", { from: this.size, to: size });
    this.size = size;
  }

  openLine(turnId?: string, turnIndex?: number): void {
    if (this.finished) return;
    this.closeLine("cancelled");
    this.lineCount++;
    this.line = { index: this.lineCount, turnId: turnId ?? null, turnIndex: turnIndex ?? null, accumulator: new VideoAccumulator() };
  }

  /** The wait before the first sound (warm-up) is not part of the line's figures. */
  playbackStarted(): void {
    if (this.line) this.line.accumulator = new VideoAccumulator();
  }

  closeLine(status: "played" | "failed" | "cancelled", index?: number): void {
    const line = this.line;
    if (!line || (index !== undefined && line.index !== index)) return;
    this.line = null;
    this.recordStart();
    if (line.index > MAX_VIDEO_LINES) return;
    this.write("avatar_video_line", line.turnId ?? `avatar-line-${line.index}`, line.turnIndex, {
      line_index: line.index,
      status,
      ...line.accumulator.result(),
    });
  }

  get currentLineIndex(): number {
    return this.lineCount;
  }

  diagnostics(value: AvatarMediaDiagnostics): void {
    if (this.finished) return;
    switch (value.event) {
      case "warm_up":
        this.warmUp = {
          warm_up_ms: value.warmUpMs ?? null,
          warm_up_complete: value.warmUpComplete ?? null,
          steady_stream: value.steadyStream ?? null,
          warm_up_fps: value.videoFps ?? null,
          local_candidate_type: value.localCandidateType ?? null,
          remote_candidate_type: value.remoteCandidateType ?? null,
          transport_protocol: value.transportProtocol ?? null,
          relay_protocol: value.relayProtocol ?? null,
          rtt_ms: value.roundTripTimeMs ?? null,
          incoming_kbps: value.incomingBitrateKbps ?? null,
          requested_region: value.requestedRegion ?? null,
        };
        break;
      case "playback":
        if (value.playback === "blocked") this.event("playback_blocked", { detail: value.errorName ?? null });
        else if (value.playback === "failed") this.event("playback_failed", { detail: value.errorName ?? null });
        break;
      case "network": {
        const state = value.networkState ?? "";
        if (!state || state === "unknown" || state === this.networkState) break;
        const first = !this.networkState;
        this.networkState = state;
        if (!first || state !== "good") this.event("network_state", { to: state });
        break;
      }
      case "cpu": {
        const state = value.cpuState ?? "";
        if (state === "high" && this.cpuState !== "high") this.event("cpu_high", { detail: value.cpuReason ?? null });
        this.cpuState = state;
        break;
      }
      case "server_warning":
        this.event("server_warning", { detail: sanitizeProviderMessage(value.detail) });
        break;
      case "connection_closed":
        this.closeDetail = sanitizeProviderMessage(value.detail);
        break;
      default:
        break;
    }
  }

  disconnected(reason?: string): void {
    this.event("disconnect", { reason: sanitizeProviderMessage(reason), detail: this.closeDetail });
  }

  finish(): void {
    if (this.finished) return;
    this.closeLine("cancelled");
    this.recordStart();
    const summary = this.total.result();
    this.write("avatar_video_session", "avatar-video", null, {
      phase: "end",
      lines: this.lineCount,
      events: this.eventTotal,
      events_dropped: this.eventsDropped,
      duration_ms: Math.round(performance.now() - this.startedAt),
      ...summary,
    });
    this.finished = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.element?.removeEventListener("resize", this.resizeListener);
    this.element = null;
  }

  private recordStart(): void {
    if (this.startRecorded || !this.sessionId) return;
    this.startRecorded = true;
    this.write("avatar_video_session", "avatar-video", null, {
      phase: "start",
      requested: this.options.requested,
      warm_up: this.warmUp,
    });
  }

  private event(kind: VideoEventKind, data: Record<string, unknown>): void {
    if (this.finished) return;
    const count = this.eventCounts.get(kind) ?? 0;
    // A disconnection explains the rest: it is never dropped by the bounds.
    if (kind !== "disconnect" && (this.eventTotal >= MAX_VIDEO_EVENTS || count >= MAX_VIDEO_EVENTS_PER_KIND)) {
      this.eventsDropped++;
      return;
    }
    this.eventCounts.set(kind, count + 1);
    this.eventTotal++;
    this.write("avatar_video_event", this.line?.turnId ?? "avatar-video", this.line?.turnIndex ?? null, {
      kind,
      at_ms: Math.round(performance.now() - this.startedAt),
      ...data,
    });
  }

  private write(
    event: "avatar_video_session" | "avatar_video_line" | "avatar_video_event",
    turnId: string,
    turnIndex: number | null,
    data: Record<string, unknown>,
  ): void {
    try {
      recordAvatarVideo(event, this.sessionId, turnId, turnIndex, {
        provider: this.options.provider,
        model: this.options.model?.() ?? null,
        ...data,
      });
    } catch {
      // Diagnostics never block a line.
    }
  }
}

function defined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== null && entry !== undefined)) as Partial<T>;
}

/** Callbacks the provider receives: the recorder listens, then the caller is served unchanged. */
export function observeVideoCallbacks(callbacks: ResponseOutputCallbacks, recorder: AvatarVideoRecorder): ResponseOutputCallbacks {
  const safely = (work: () => void) => {
    try {
      work();
    } catch {
      // Diagnostics never block the caller.
    }
  };
  return {
    ...callbacks,
    onMediaDiagnostics: (value) => {
      safely(() => recorder.diagnostics(value));
      callbacks.onMediaDiagnostics?.(value);
    },
    onDisconnected: (reason) => {
      safely(() => recorder.disconnected(reason));
      callbacks.onDisconnected?.(reason);
    },
  };
}

/** Follows the output's life: session, media element, each spoken line, disposal. */
export function observeVideoOutput(output: ResponseOutput, recorder: AvatarVideoRecorder): ResponseOutput {
  const safely = (work: () => void) => {
    try {
      work();
    } catch {
      // Diagnostics never block the output.
    }
  };
  /** Same promise as the provider's; the line is closed on the side. */
  const line = <T extends { status: string }>(turn: ResponseOutputTurnContext | undefined, render: (turn?: ResponseOutputTurnContext) => Promise<T>) => {
    let index = 0;
    safely(() => {
      recorder.openLine(turn?.turnId, turn?.turnIndex);
      index = recorder.currentLineIndex;
    });
    const result = render(turn && {
      ...turn,
      onPlaybackStart: () => {
        safely(() => recorder.playbackStarted());
        turn.onPlaybackStart?.();
      },
    });
    void result.then(
      (value) => safely(() => recorder.closeLine(value.status === "cancelled" ? "cancelled" : value.status === "failed" ? "failed" : "played", index)),
      () => safely(() => recorder.closeLine(turn?.signal?.aborted ? "cancelled" : "failed", index)),
    );
    return result;
  };
  return new Proxy(output, {
    get(target, prop) {
      if (prop === "prepare") {
        return (context: ResponseOutputPrepareContext) => {
          safely(() => recorder.open(context.sessionId));
          return target.prepare(context);
        };
      }
      if (prop === "attachMedia") {
        return (element: HTMLMediaElement) => {
          safely(() => recorder.attach(element));
          target.attachMedia(element);
        };
      }
      if (prop === "renderText") {
        return (text: string, turn?: ResponseOutputTurnContext) => line(turn, (next) => target.renderText(text, next));
      }
      if (prop === "renderTextStream" && target.renderTextStream) {
        return (feed: Parameters<NonNullable<ResponseOutput["renderTextStream"]>>[0], turn?: ResponseOutputTurnContext) =>
          line(turn, (next) => target.renderTextStream!(feed, next));
      }
      if (prop === "dispose") {
        return () => {
          safely(() => recorder.finish());
          return target.dispose();
        };
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

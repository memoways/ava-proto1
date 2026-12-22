/**
 * Does the open microphone hear anything? A browser can allow a microphone that captures nothing (wrong
 * input, muted device): the call then stays silent without any error (22 December 2026, Chrome on Mac).
 * Measured on the device; no audio is kept or sent.
 */
import { speechFeatures } from "./localSpeechDetection";
import { createPcmCapture } from "./stt/pcmCapture";

/** `untested`: nothing measured. Never reported as silence. */
export type MicLevelVerdict = "ok" | "faint" | "silent" | "untested";

/**
 * Below one step of 16-bit audio: a muted or empty input. Kept far under a quiet room, which the browser's
 * noise reduction makes very quiet, so a player who only listens is never told the microphone is dead.
 */
const SIGNAL_RMS = 0.00002;
/** Loud enough for the recognition (same floor as `createLocalSpeechDetector`). */
const VOICE_RMS = 0.008;
/** Consecutive 20 ms frames of voice, so a knock on the table is not a voice. */
const VOICE_FRAMES = 4;
/** Half a second of clear sound counts too: a moving bar must never end on « we can't hear you ». */
const LOUD_FRAMES = 25;
/** During the call: time without any signal before the player is told. */
export const MIC_SILENT_NOTICE_MS = 12_000;

/** Pure: what a microphone opening has heard so far. */
export class MicLevelTracker {
  private frames = 0;
  private peak = 0;
  private voicedRun = 0;
  private loud = 0;
  private heard = false;

  push(rms: number, voiced: boolean): void {
    this.frames += 1;
    if (rms > this.peak) this.peak = rms;
    this.voicedRun = voiced ? this.voicedRun + 1 : 0;
    if (rms > VOICE_RMS) this.loud += 1;
    if (this.voicedRun >= VOICE_FRAMES || this.loud >= LOUD_FRAMES) this.heard = true;
  }

  get verdict(): MicLevelVerdict {
    if (this.heard) return "ok";
    if (this.frames === 0) return "untested";
    return this.peak < SIGNAL_RMS ? "silent" : "faint";
  }
}

/** Pure: a voice, close enough to be recognized. */
export function isVoiceFrame(samples: Float32Array, sampleRate: number): { rms: number; voiced: boolean } {
  const { rms, crossings, periodicity } = speechFeatures(samples, sampleRate);
  return { rms, voiced: rms > VOICE_RMS && crossings > 0.006 && crossings < 0.35 && periodicity > 0.38 };
}

/** 0 to 1 for the bar: a normal voice fills most of it. */
export function meterLevel(rms: number): number {
  if (rms <= SIGNAL_RMS) return 0;
  return Math.min(1, Math.max(0, (20 * Math.log10(rms) + 60) / 45));
}

/** Rejects when the browser cannot measure: the caller then says nothing about the level. */
export async function startMicMeter(
  stream: MediaStream,
  onFrame: (level: number, verdict: MicLevelVerdict) => void,
): Promise<{ stop(): void }> {
  const tracker = new MicLevelTracker();
  const capture = await createPcmCapture(stream, 16000, 320, (samples) => {
    const { rms, voiced } = isVoiceFrame(samples, 16000);
    tracker.push(rms, voiced);
    onFrame(meterLevel(rms), tracker.verdict);
  });
  return { stop: () => capture.stop() };
}

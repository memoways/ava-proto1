/**
 * Microphone access before the call (`docs/plan_micro_pret_avant_appel.md`).
 *
 * The browser's question is asked on the welcome screen, then checked again when a character is chosen,
 * always from a click: never after the greeting. Three different things, never mixed here: what the browser
 * allows (this module), whether the call microphone is open (`autoOpenMic.ts`) and what it hears (`micLevel.ts`).
 */
import { describeMicStartError, type MicStartErrorInfo } from "./micStartError";

/** `unknown`: the browser cannot say (in-app browsers, older versions). */
export type MicPermission = "granted" | "denied" | "prompt" | "unknown";

const DEVICE_KEY = "ava_mic_device";
const VERIFIED_KEY = "ava_mic_verified";
/** A browser that never answers the question must not hold the screen. */
const QUERY_TIMEOUT_MS = 800;

let known: MicPermission = "unknown";
let watched: PermissionStatus | null = null;
const listeners = new Set<(permission: MicPermission) => void>();

function setKnown(next: MicPermission) {
  if (next === known) return;
  known = next;
  for (const listener of listeners) listener(next);
}

/** Last answer of the browser, read without waiting: a click must reach `getUserMedia` directly (iOS). */
export function knownMicPermission(): MicPermission {
  return known;
}

/** Follows a change made in the browser settings while the page is open. */
export function onMicPermissionChange(listener: (permission: MicPermission) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export async function readMicPermission(): Promise<MicPermission> {
  try {
    if (!navigator.permissions?.query) { setKnown("unknown"); return known; }
    const status = await Promise.race([
      navigator.permissions.query({ name: "microphone" as PermissionName }),
      new Promise<null>((resolve) => { setTimeout(() => resolve(null), QUERY_TIMEOUT_MS); }),
    ]);
    if (!status) { setKnown("unknown"); return known; }
    if (watched) watched.onchange = null;
    watched = status;
    status.onchange = () => setKnown(status.state);
    setKnown(status.state);
  } catch {
    setKnown("unknown");
  }
  return known;
}

/** Safari, and every browser on iPhone and iPad. */
export function isWebKitBrowser(userAgent = globalThis.navigator?.userAgent ?? ""): boolean {
  return /AppleWebKit\//.test(userAgent) && !/Chrom(e|ium)\//.test(userAgent);
}

/**
 * Can the next opening show the browser's question? WebKit forgets an accepted microphone after a while
 * without capture (one minute on iPhone when no click opens it), whatever it answers to the query.
 */
export function micMayAsk(): boolean {
  return known !== "granted" || isWebKitBrowser();
}

export function preferredMicId(): string | null {
  try { return localStorage.getItem(DEVICE_KEY); } catch { return null; }
}

/** Kept on this device only, never sent. */
export function setPreferredMicId(deviceId: string): void {
  try { localStorage.setItem(DEVICE_KEY, deviceId); } catch { /* storage refused: default microphone */ }
}

/** A voice has been heard on this device: the welcome screen does not ask for a test again. */
export function isMicVerified(): boolean {
  try { return localStorage.getItem(VERIFIED_KEY) === "1"; } catch { return false; }
}

export function setMicVerified(verified: boolean): void {
  try {
    if (verified) localStorage.setItem(VERIFIED_KEY, "1");
    else localStorage.removeItem(VERIFIED_KEY);
  } catch { /* storage refused: the test comes back on the next visit */ }
}

/** Adds the player's microphone to a capture. `ideal`: unplugged, the browser takes the default one. */
export function micConstraints(audio: MediaTrackConstraints | true): MediaStreamConstraints {
  const deviceId = preferredMicId();
  if (!deviceId) return { audio };
  return { audio: { ...(audio === true ? {} : audio), deviceId: { ideal: deviceId } } };
}

export interface MicDevice { id: string; label: string }

/** Labels are only given by the browser once the microphone is allowed. */
export async function listMics(): Promise<MicDevice[]> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((device) => device.kind === "audioinput" && device.deviceId && device.label)
      .map((device) => ({ id: device.deviceId, label: device.label }));
  } catch {
    return [];
  }
}

export function stopMicStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop());
}

/** The input a stream really uses, when the browser says it. */
export function streamMicId(stream: MediaStream | null | undefined): string | null {
  return stream?.getAudioTracks?.()[0]?.getSettings?.().deviceId ?? null;
}

/** The ringing has started before the microphone is released. */
export const MIC_GATE_RELEASE_MS = 300;

/** Asks for the microphone, without any time limit: the player is reading the browser's question. */
export async function requestMic(): Promise<MediaStream> {
  // Called before any await, so the browser still sees the click.
  const request = navigator.mediaDevices?.getUserMedia
    ? navigator.mediaDevices.getUserMedia(micConstraints({ echoCancellation: true, noiseSuppression: true, autoGainControl: true }))
    : Promise.reject(new Error("getUserMedia unavailable"));
  try {
    return await request;
  } finally {
    void readMicPermission();
  }
}

/**
 * Call it directly from the click that starts a call. `null`: nothing to ask, the call can ring at once.
 * Otherwise the microphone is opened: the caller starts the call, then stops the stream (WebKit lets a page
 * that captures play sound without a click).
 */
export function ensureMicBeforeCall(): Promise<{ stream: MediaStream } | { error: MicStartErrorInfo }> | null {
  if (!micMayAsk()) return null;
  return requestMic().then((stream) => ({ stream }), (error) => ({ error: describeMicStartError(error) }));
}

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ensureMicBeforeCall, isWebKitBrowser, knownMicPermission, listMics, micConstraints, micMayAsk, onMicPermissionChange,
  readMicPermission, setPreferredMicId,
} from "./micAccess";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1";
const FIREFOX = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:145.0) Gecko/20100101 Firefox/145.0";

const stop = vi.fn();
const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;

function browser(options: { userAgent?: string; state?: PermissionState; query?: () => Promise<unknown>; getUserMedia?: () => Promise<MediaStream> }) {
  const status = { state: options.state, onchange: null as null | (() => void) };
  const getUserMedia = vi.fn(options.getUserMedia ?? (async () => stream));
  vi.stubGlobal("navigator", {
    userAgent: options.userAgent ?? CHROME,
    permissions: options.state || options.query ? { query: options.query ?? (async () => status) } : undefined,
    mediaDevices: { getUserMedia, enumerateDevices: async () => [
      { kind: "audioinput", deviceId: "a", label: "Micro interne" },
      { kind: "audioinput", deviceId: "", label: "" },
      { kind: "videoinput", deviceId: "c", label: "Caméra" },
    ] },
  });
  return { status, getUserMedia };
}

describe("microphone access before the call", () => {
  beforeEach(() => { localStorage.clear(); stop.mockClear(); });
  afterEach(() => vi.unstubAllGlobals());

  it("reads the browser's answer and follows a change in its settings", async () => {
    const { status } = browser({ state: "prompt" });
    expect(await readMicPermission()).toBe("prompt");
    const heard = vi.fn();
    const off = onMicPermissionChange(heard);
    status.state = "granted"; status.onchange!();
    expect(knownMicPermission()).toBe("granted");
    expect(heard).toHaveBeenCalledWith("granted");
    off();
  });

  it("says unknown when the browser cannot answer, refuses or never does", async () => {
    browser({});
    expect(await readMicPermission()).toBe("unknown");
    browser({ query: () => Promise.reject(new TypeError("microphone")) });
    expect(await readMicPermission()).toBe("unknown");
    vi.useFakeTimers();
    browser({ query: () => new Promise(() => {}) });
    const answer = readMicPermission();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await answer).toBe("unknown");
    vi.useRealTimers();
  });

  it("lets the call ring at once when the microphone is allowed", async () => {
    const { getUserMedia } = browser({ state: "granted" });
    await readMicPermission();
    expect(ensureMicBeforeCall()).toBeNull();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("asks in the click itself and hands over the open microphone", async () => {
    const { getUserMedia } = browser({ state: "prompt" });
    await readMicPermission();
    const check = ensureMicBeforeCall();
    expect(getUserMedia).toHaveBeenCalledTimes(1); // before any await
    expect(await check).toEqual({ stream });
    expect(stop).not.toHaveBeenCalled(); // the caller starts the call first
  });

  it("reopens the microphone on iPhone even when allowed: the permission is forgotten after a minute", async () => {
    const { getUserMedia } = browser({ state: "granted", userAgent: IPHONE_CHROME });
    await readMicPermission();
    expect(micMayAsk()).toBe(true);
    await ensureMicBeforeCall();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("returns the refusal, and a browser without microphone", async () => {
    browser({ state: "denied", getUserMedia: () => Promise.reject(new DOMException("Permission denied", "NotAllowedError")) });
    await readMicPermission();
    expect(await ensureMicBeforeCall()).toMatchObject({ error: { kind: "permission" } });
    vi.stubGlobal("navigator", { userAgent: CHROME });
    await readMicPermission();
    expect(await ensureMicBeforeCall()).toMatchObject({ error: { kind: "unsupported" } });
  });

  it("uses the chosen microphone without failing when it is unplugged", () => {
    expect(micConstraints(true)).toEqual({ audio: true });
    setPreferredMicId("usb");
    expect(micConstraints(true)).toEqual({ audio: { deviceId: { ideal: "usb" } } });
    expect(micConstraints({ echoCancellation: true })).toEqual({ audio: { echoCancellation: true, deviceId: { ideal: "usb" } } });
  });

  it("lists only named microphones", async () => {
    browser({ state: "granted" });
    expect(await listMics()).toEqual([{ id: "a", label: "Micro interne" }]);
  });

  it("tells WebKit from the other engines", () => {
    expect([CHROME, FIREFOX, IPHONE_CHROME].map((ua) => isWebKitBrowser(ua))).toEqual([false, false, true]);
  });
});

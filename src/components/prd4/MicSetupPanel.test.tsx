import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const meter = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }));
vi.mock("@hcaptcha/react-hcaptcha", () => ({ default: () => null }));
vi.mock("@/services/privacyConsent", () => ({ isPrivacyNoticeEnabled: () => false }));
vi.mock("@/services/micLevel", () => ({ startMicMeter: meter.start }));

import { describeMicStartError } from "@/services/micStartError";
import { MicGate, micHelpKey } from "./MicSetupPanel";
import WelcomeScreen from "./WelcomeScreen";

const stopTrack = vi.fn();
const stream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;
const refusal = () => new DOMException("Permission denied", "NotAllowedError");
type OnFrame = (level: number, verdict: "ok" | "faint" | "silent") => void;

function setup(state: PermissionState, getUserMedia = vi.fn(async () => stream), mics = ["Interne", "Casque"]) {
  Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => ({ state, onchange: null }) } });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia,
    enumerateDevices: async () => mics.map((label) => ({ kind: "audioinput", deviceId: label, label })) } });
  return getUserMedia;
}
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
async function welcome() {
  const onStart = vi.fn(async () => true);
  render(<MemoryRouter><WelcomeScreen onStart={onStart} privacyPreferences={null} onPrivacyChange={vi.fn()} /></MemoryRouter>);
  await flush();
  return onStart;
}
const button = (name: string) => screen.getByRole("button", { name });
const frames = (): OnFrame => meter.start.mock.calls.at(-1)![1];

describe("microphone on the welcome screen", () => {
  beforeEach(() => {
    vi.useFakeTimers(); localStorage.clear(); stopTrack.mockClear(); meter.stop.mockClear();
    meter.start.mockReset().mockResolvedValue({ stop: meter.stop });
  });
  afterEach(() => vi.useRealTimers());

  it("asks first, tests the voice, then gives way to « Commencer » with the microphone released", async () => {
    const getUserMedia = setup("prompt");
    await welcome();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Commencer" })).toBeNull();
    fireEvent.click(button("Autoriser le micro"));
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    await flush();
    expect(screen.getByText("Micro autorisé. Dis bonjour pour le tester.")).toBeTruthy();
    expect(button("Commencer")).toBeDisabled();
    act(() => frames()(0.8, "ok"));
    expect(screen.getByText("On t’entend. Ton micro est prêt.")).toBeTruthy();
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(button("Commencer")).toBeEnabled();
    expect(localStorage.getItem("ava_mic_verified")).toBe("1");
  });

  it("waits for a slow answer without failing", async () => {
    let grant!: (value: MediaStream) => void;
    setup("prompt", vi.fn(() => new Promise<MediaStream>((resolve) => { grant = resolve; })));
    await welcome();
    fireEvent.click(button("Autoriser le micro"));
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(screen.getByText("Réponds à la demande de ton navigateur pour autoriser le micro.")).toBeTruthy();
    await act(async () => { grant(stream); await vi.advanceTimersByTimeAsync(0); });
    expect(button("Commencer")).toBeDisabled();
  });

  it("explains a refusal and lets the player retry, without any way to start", async () => {
    const getUserMedia = setup("prompt", vi.fn().mockRejectedValueOnce(refusal()).mockResolvedValue(stream));
    const onStart = await welcome();
    fireEvent.click(button("Autoriser le micro"));
    await flush();
    expect(screen.getByRole("alert").textContent).toContain("Micro refusé");
    fireEvent.click(button("Autoriser le micro"));
    await flush();
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button("Commencer")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Continuer sans micro" })).toBeNull();
    expect(onStart).not.toHaveBeenCalled();
  });

  it("shows nothing about the microphone once it has been heard on this device", async () => {
    localStorage.setItem("ava_mic_verified", "1");
    const getUserMedia = setup("granted");
    await welcome();
    expect(screen.queryByTestId("mic-setup")).toBeNull();
    expect(screen.queryByText("Micro autorisé")).toBeNull();
    expect(button("Commencer")).toBeEnabled();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("asks again when the browser forgot the permission, without a second test", async () => {
    localStorage.setItem("ava_mic_verified", "1");
    setup("prompt");
    await welcome();
    fireEvent.click(button("Autoriser le micro"));
    await flush();
    expect(meter.start).not.toHaveBeenCalled();
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(button("Commencer")).toBeEnabled();
  });

  it("offers another microphone after six silent seconds and tests it", async () => {
    const getUserMedia = setup("granted");
    await welcome();
    fireEvent.click(button("Tester mon micro"));
    await flush();
    act(() => frames()(0, "silent"));
    await act(async () => { await vi.advanceTimersByTimeAsync(6_000); });
    expect(screen.getByText(/On ne t’entend pas/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Commencer" })?.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByLabelText("Micro utilisé"), { target: { value: "Casque" } });
    await flush();
    expect(getUserMedia).toHaveBeenLastCalledWith({ audio: expect.objectContaining({ deviceId: { ideal: "Casque" } }) });
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it("never reports silence when the level cannot be measured", async () => {
    setup("granted");
    meter.start.mockRejectedValue(new Error("no worklet"));
    await welcome();
    fireEvent.click(button("Tester mon micro"));
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(screen.queryByText(/On ne t’entend pas/)).toBeNull();
    expect(button("Commencer")).toBeEnabled();
    expect(localStorage.getItem("ava_mic_verified")).toBeNull();
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it("does not block a player when the meter receives no sound at all to judge", async () => {
    setup("granted");
    await welcome();
    fireEvent.click(button("Tester mon micro"));
    await act(async () => { await vi.advanceTimersByTimeAsync(6_000); });
    expect(button("Commencer")).toBeEnabled();
  });

  it("releases a microphone granted after the screen was left", async () => {
    let grant!: (value: MediaStream) => void;
    setup("prompt", vi.fn(() => new Promise<MediaStream>((resolve) => { grant = resolve; })));
    const view = render(<MemoryRouter><WelcomeScreen onStart={vi.fn(async () => true)} privacyPreferences={null} onPrivacyChange={vi.fn()} /></MemoryRouter>);
    await flush();
    fireEvent.click(button("Autoriser le micro"));
    view.unmount();
    await act(async () => { grant(stream); await vi.advanceTimersByTimeAsync(0); });
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(meter.start).not.toHaveBeenCalled();
  });
});

describe("microphone before the ringing", () => {
  it("offers retry and back after a refusal", () => {
    const onRetry = vi.fn(), onBack = vi.fn();
    render(<MicGate error={describeMicStartError(refusal(), true)} onRetry={onRetry} onBack={onBack} />);
    fireEvent.click(button("Réessayer")); fireEvent.click(button("Retour"));
    expect([onRetry, onBack].map((fn) => fn.mock.calls.length)).toEqual([1, 1]);
  });

  it("explains each refusal in the browser's terms", () => {
    const by = (message: string, webkit: boolean) => micHelpKey(describeMicStartError(new DOMException(message, "NotAllowedError"), true), webkit);
    expect(by("Permission denied by system", false)).toBe("micSetup.helpSystem");
    expect(by("Permission denied", false)).toBe("micSetup.helpAddress");
    expect(by("Permission denied", true)).toBe("micSetup.helpSafari");
    expect(micHelpKey(describeMicStartError(new DOMException("x", "NotFoundError"), true), false)).toBe("mic.noDeviceText");
  });
});

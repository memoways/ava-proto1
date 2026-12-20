import { describe, expect, it } from "vitest";
import { EMPTY_AUTO_OPEN_MEMORY, noteMicCutByPlayer, noteMicOpened, shouldAutoOpenMic, type AutoOpenMicInput } from "./autoOpenMic";

const ready: AutoOpenMicInput = {
  handsFree: true,
  inCall: true,
  callId: "call-1",
  openingPending: false,
  greetingDoneCallId: "call-1",
  held: false,
  listeningOrStarting: false,
  memory: EMPTY_AUTO_OPEN_MEMORY,
};

describe("shouldAutoOpenMic", () => {
  it("opens once the greeting is saved and said", () => {
    expect(shouldAutoOpenMic(ready)).toBe(true);
  });

  it("waits while the greeting is not saved yet", () => {
    expect(shouldAutoOpenMic({ ...ready, openingPending: true })).toBe(false);
  });

  it("waits while the greeting is still being said", () => {
    expect(shouldAutoOpenMic({ ...ready, greetingDoneCallId: null })).toBe(false);
    expect(shouldAutoOpenMic({ ...ready, greetingDoneCallId: "call-0" })).toBe(false);
  });

  it("waits while a video, a comment or a cinematic holds the microphone, then opens", () => {
    expect(shouldAutoOpenMic({ ...ready, held: true })).toBe(false);
    expect(shouldAutoOpenMic({ ...ready, held: false })).toBe(true);
  });

  it("never opens without hands-free, outside a call or without a call id", () => {
    expect(shouldAutoOpenMic({ ...ready, handsFree: false })).toBe(false);
    expect(shouldAutoOpenMic({ ...ready, inCall: false })).toBe(false);
    expect(shouldAutoOpenMic({ ...ready, callId: null })).toBe(false);
  });

  it("does nothing while the microphone already listens or is opening", () => {
    expect(shouldAutoOpenMic({ ...ready, listeningOrStarting: true })).toBe(false);
  });

  it("tries only once per call, even after a failure", () => {
    const memory = noteMicOpened(EMPTY_AUTO_OPEN_MEMORY, "call-1");
    expect(shouldAutoOpenMic({ ...ready, memory })).toBe(false);
  });

  it("keeps the microphone cut when the player cut it in this call", () => {
    const memory = noteMicCutByPlayer(noteMicOpened(EMPTY_AUTO_OPEN_MEMORY, "call-1"), "call-1");
    expect(shouldAutoOpenMic({ ...ready, memory })).toBe(false);
  });

  it("opens again on a new call (grid, shortcut, call back)", () => {
    const memory = noteMicCutByPlayer(noteMicOpened(EMPTY_AUTO_OPEN_MEMORY, "call-1"), "call-1");
    expect(shouldAutoOpenMic({ ...ready, callId: "call-2", greetingDoneCallId: "call-2", memory })).toBe(true);
  });

  it("ignores notes without a call id", () => {
    expect(noteMicOpened(EMPTY_AUTO_OPEN_MEMORY, null)).toBe(EMPTY_AUTO_OPEN_MEMORY);
    expect(noteMicCutByPlayer(EMPTY_AUTO_OPEN_MEMORY, null)).toBe(EMPTY_AUTO_OPEN_MEMORY);
  });
});

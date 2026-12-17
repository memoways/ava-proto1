import { describe, expect, it } from "vitest";
import { CINEMATIC_IDLE, cinematicTransitionStep, type CinematicTransitionState } from "./cinematicTransition";
import { createExtractTurnClaim, extractMayWaitForScreen, waitedExtractStart, type WaitedExtractContext } from "./videoTurnPriority";

describe("extract priority on a turn", () => {
  it("never makes the transformed video wait when extracts are off", async () => {
    await expect(createExtractTurnClaim(false).claimed).resolves.toBe(false);
  });

  it("holds the transformed video until a later extract answer, which wins", async () => {
    const claim = createExtractTurnClaim(true);
    let seen: boolean | null = null;
    void claim.claimed.then((taken) => { seen = taken; });
    await Promise.resolve();
    expect(seen).toBeNull();
    claim.settle(true);
    claim.settle(false);
    await expect(claim.claimed).resolves.toBe(true);
  });

  it("releases the transformed video when no extract is shown", async () => {
    const claim = createExtractTurnClaim(true);
    claim.settle(false);
    await expect(claim.claimed).resolves.toBe(false);
  });
});

describe("« il attend la fin »: an extract chosen while a cinematic is on screen", () => {
  type Video = { nature?: "extract" | "transformed" };
  const show = (video: Video, presentation: "overlay" | "interrupt") => cinematicTransitionStep<Video>(CINEMATIC_IDLE as CinematicTransitionState<Video>,
    { type: "decided", video, at: 0, presentation, conversationBusy: true, playerSpeaking: false, playsToEnd: true });
  const context: WaitedExtractContext = { turnIsCurrent: true, sameCharacter: true, playerSpeaking: false, screenFree: true, alreadyShown: false,
    enoughReplyLeft: true, presentation: "overlay" };

  it("waits behind a cinematic laid over the reply, never behind another extract nor a suspended conversation", () => {
    expect(extractMayWaitForScreen(show({ nature: "transformed" }, "overlay"))).toBe(true);
    expect(extractMayWaitForScreen(show({ nature: "extract" }, "overlay"))).toBe(false);
    expect(extractMayWaitForScreen(show({ nature: "transformed" }, "interrupt"))).toBe(false);
    expect(extractMayWaitForScreen(CINEMATIC_IDLE)).toBe(false);
  });

  it("starts over the voice when enough reply is left, alone after it otherwise", () => {
    expect(waitedExtractStart(context)).toEqual({ presentation: "overlay" });
    expect(waitedExtractStart({ ...context, enoughReplyLeft: false })).toEqual({ presentation: "interrupt" });
    expect(waitedExtractStart({ ...context, presentation: "interrupt" })).toEqual({ presentation: "interrupt" });
  });

  it("never covers the player, a new turn or another character", () => {
    expect(waitedExtractStart({ ...context, playerSpeaking: true })).toEqual({ blocked: "extract_wait_player_speaking" });
    expect(waitedExtractStart({ ...context, turnIsCurrent: false })).toEqual({ blocked: "extract_wait_other_turn" });
    expect(waitedExtractStart({ ...context, sameCharacter: false })).toEqual({ blocked: "extract_other_character" });
    expect(waitedExtractStart({ ...context, screenFree: false })).toEqual({ blocked: "extract_video_overlap" });
    expect(waitedExtractStart({ ...context, alreadyShown: true })).toEqual({ blocked: "extract_already_shown" });
  });
});

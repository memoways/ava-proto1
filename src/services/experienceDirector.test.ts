import { describe, expect, it } from "vitest";
import { validateDirectorDecision, type DirectorGuardContext } from "./experienceDirector";

const context: DirectorGuardContext = {
  configPublished: true,
  currentCharacter: "max",
  userTurn: 4,
  playedVideoIds: [],
  availableVideoIds: ["video-1"],
  lastVideoTurn: null,
  minimumVideoTurn: 3,
  minimumTurnsBetweenVideos: 2,
  maximumVideosPerSession: 2,
  cinematicsEnabled: true,
  resultIsCurrent: true,
};

describe("validateDirectorDecision", () => {
  it("blocks a cinematic already played", () => {
    const result = validateDirectorDecision({
      labels: { themes: ["famille"], topics: [], intentions: [] },
      nextTurnGuidance: null,
      memoryDelta: null,
      action: { type: "cinematic", videoId: "video-1", reason: "famille", confidence: 0.9 },
    }, { ...context, playedVideoIds: ["video-1"] });
    expect(result.blockedReason).toBe("cinematic_already_played");
  });

  it("turns a late result into none", () => {
    const result = validateDirectorDecision({
      labels: { themes: [], topics: [], intentions: [] },
      nextTurnGuidance: null,
      memoryDelta: null,
      action: { type: "end", reason: "clôture" },
    }, { ...context, resultIsCurrent: false });
    expect(result.action.type).toBe("none");
    expect(result.blockedReason).toBe("late_result");
  });

  it("blocks actions disabled by the published configuration", () => {
    const cinematic = validateDirectorDecision({
      labels: { themes: ["famille"], topics: [], intentions: [] },
      nextTurnGuidance: null,
      memoryDelta: null,
      action: { type: "cinematic", videoId: "video-1", reason: "famille", confidence: 0.9 },
    }, { ...context, cinematicsEnabled: false });
    expect(cinematic.blockedReason).toBe("cinematic_disabled");
  });

  it("never lets a historical handoff action through", () => {
    const result = validateDirectorDecision({
      labels: { themes: [], topics: [], intentions: [] },
      nextTurnGuidance: null,
      memoryDelta: null,
      action: { type: "handoff", targetCharacter: "emma", reason: "x", proposalGuidance: "y" } as never,
    }, context);
    expect(result.action.type).toBe("none");
  });

  it("blocks a cinematic outside the eligible list with the ineligible reason", () => {
    const cinematic = {
      labels: { themes: [], topics: [], intentions: [] },
      nextTurnGuidance: null,
      memoryDelta: null,
      action: { type: "cinematic" as const, videoId: "video-1", reason: "pertinent", confidence: 0.8 },
    };
    const blocked = validateDirectorDecision(cinematic, { ...context, eligibleVideoIds: ["video-2"] });
    expect(blocked.accepted).toBe(false);
    expect(blocked.blockedReason).toBe("ineligible");
    expect(blocked.action).toEqual({ type: "none" });
    expect(validateDirectorDecision(cinematic, { ...context, eligibleVideoIds: ["video-1"] }).accepted).toBe(true);
    // Without an eligibility list the historical guard is unchanged.
    expect(validateDirectorDecision(cinematic, context).accepted).toBe(true);
  });
});

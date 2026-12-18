import { describe, expect, it } from "vitest";
import { validateDirectorDecision } from "./experienceDirector";
import { shownByNature, unseenBalanceBlock, type UnseenBalanceSettings } from "./unseenCinematicBalance";

const ON: UnseenBalanceSettings = { UNSEEN_BALANCE: true, UNSEEN_CINEMATICS_AHEAD: 1, UNSEEN_MIN_TURNS_AFTER_VIDEO: 2 };
const start = { path: "unseen" as const, extractsEnabled: true, userTurn: 3, cinematicsShown: 0, extractsShown: 0, lastCinematicTurn: -Infinity, lastExtractTurn: -Infinity };

/** Replays the videos shown in a call (« 3:C » a cinematic at turn 3, « 10:X » an extract): the extracts stay, the rule holds cinematics. */
function replay(sequence: string, settings = ON) {
  let last = { C: -Infinity, X: -Infinity };
  const kept = { C: [] as number[], X: [] as number[] };
  for (const item of sequence.split(" ")) {
    const [turn, nature] = [Number(item.split(":")[0]), item.split(":")[1] as "C" | "X"];
    if (nature === "C" && unseenBalanceBlock(settings, { ...start, userTurn: turn, cinematicsShown: kept.C.length, extractsShown: kept.X.length,
      lastCinematicTurn: last.C, lastExtractTurn: last.X })) continue;
    kept[nature].push(turn);
    last = { ...last, [nature]: turn };
  }
  return kept;
}

describe("unseenBalanceBlock", () => {
  it("does nothing when off, on the « film vu » path, or without extracts", () => {
    const crowded = { ...start, cinematicsShown: 5, lastCinematicTurn: 2 };
    expect(unseenBalanceBlock({}, crowded)).toBeNull();
    expect(unseenBalanceBlock({ ...ON, UNSEEN_BALANCE: false }, crowded)).toBeNull();
    expect(unseenBalanceBlock(ON, { ...crowded, path: "seen" })).toBeNull();
    expect(unseenBalanceBlock(ON, { ...crowded, path: null })).toBeNull();
    expect(unseenBalanceBlock(ON, { ...crowded, extractsEnabled: false })).toBeNull();
    expect(unseenBalanceBlock(ON, crowded)).toBe("unseen_extracts_first");
  });

  it("allows one cinematic first, then one more per extract", () => {
    expect(unseenBalanceBlock(ON, start)).toBeNull();
    expect(unseenBalanceBlock(ON, { ...start, userTurn: 9, cinematicsShown: 1, lastCinematicTurn: 3 })).toBe("unseen_extracts_first");
    expect(unseenBalanceBlock(ON, { ...start, userTurn: 9, cinematicsShown: 1, extractsShown: 1, lastCinematicTurn: 3, lastExtractTurn: 5 })).toBeNull();
    expect(unseenBalanceBlock({ ...ON, UNSEEN_CINEMATICS_AHEAD: 0 }, start)).toBe("unseen_extracts_first");
  });

  it("leaves turns after an extract too", () => {
    const after = { ...start, extractsShown: 1, lastExtractTurn: 8 };
    expect(unseenBalanceBlock(ON, { ...after, userTurn: 9 })).toBe("unseen_after_video");
    expect(unseenBalanceBlock(ON, { ...after, userTurn: 10 })).toBeNull();
  });

  it("falls back to the defaults on an unreadable value", () => {
    expect(unseenBalanceBlock({ UNSEEN_BALANCE: true, UNSEEN_CINEMATICS_AHEAD: Number.NaN }, { ...start, cinematicsShown: 1 })).toBe("unseen_extracts_first");
  });

  // Videos really shown in the three « film pas vu » calls of 17 and 18 December 2026: 17 cinematics for 12 extracts.
  it("replayed on three real calls: 10 cinematics for 12 extracts, never two videos in a row", () => {
    expect(replay("3:C 10:X 12:X 13:C 15:C 17:X 19:C 20:X 21:C 23:X 25:C")).toEqual({ C: [3, 15, 19, 25], X: [10, 12, 17, 20, 23] });
    expect(replay("2:X 3:C 5:C 7:C 9:X 13:X 14:C 21:C")).toEqual({ C: [5, 7, 21], X: [2, 9, 13] });
    expect(replay("2:C 4:X 6:C 8:C 10:C 11:X 12:C 13:C 14:X 20:X")).toEqual({ C: [2, 6, 13], X: [4, 11, 14, 20] });
  });
});

describe("shownByNature", () => {
  it("counts each shown video once, an unknown one as a cinematic", () => {
    expect(shownByNature([{ id: "a", nature: "extract" }, { id: "b", nature: "transformed" }, { id: "c", nature: "extract" }], ["a", "b", "b", "gone"]))
      .toEqual({ extractsShown: 1, cinematicsShown: 2 });
  });
});

describe("the guard", () => {
  it("names the reason in the journal", () => {
    const context = { configPublished: true, currentCharacter: "max" as const, userTurn: 4, playedVideoIds: [], availableVideoIds: ["v"], lastVideoTurn: null,
      minimumVideoTurn: 2, minimumTurnsBetweenVideos: 1, maximumVideosPerSession: 0, cinematicsEnabled: true, resultIsCurrent: true };
    const decision = { labels: { themes: [], topics: [], intentions: [] }, nextTurnGuidance: null, memoryDelta: null,
      action: { type: "cinematic" as const, videoId: "v", reason: "test", confidence: 0.9 } };
    expect(validateDirectorDecision(decision, context).accepted).toBe(true);
    expect(validateDirectorDecision(decision, { ...context, balanceBlock: "unseen_extracts_first" }).blockedReason).toBe("unseen_extracts_first");
  });
});

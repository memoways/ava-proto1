import { describe, expect, it } from "vitest";
import { effectiveCinematicSpacing, recountContinues, recountSpacingJournal } from "./cinematicRecountSpacing";
import { spacingAllowsCinematic } from "./cinematicPrewarm";

describe("recountContinues", () => {
  it("accepts the same day and the next day of the film only", () => {
    expect(recountContinues("J-1", "J-1")).toBe(true);
    expect(recountContinues("J-2", "J-1")).toBe(true);
    expect(recountContinues("J-1", "J-2")).toBe(false);
    expect(recountContinues("J-4", "J-1")).toBe(false);
    expect(recountContinues(null, "J-1")).toBe(false);
    expect(recountContinues("J-1", null)).toBe(false);
  });
});

describe("effectiveCinematicSpacing", () => {
  const usual = { MIN_TURNS_BETWEEN: 3 };

  it("switch off: the usual spacing, whatever the days", () => {
    expect(effectiveCinematicSpacing(usual, { previous: "J-1", current: "J-1" })).toEqual({ minBetween: 3, recount: false });
    expect(effectiveCinematicSpacing({ ...usual, RECOUNT_SPACING: false, MIN_TURNS_BETWEEN_RECOUNT: 1 }, { previous: "J-1", current: "J-1" }))
      .toEqual({ minBetween: 3, recount: false });
    expect(recountSpacingJournal(usual, { previous: "J-1", current: "J-1" })).toEqual({});
  });

  it("switch on: shorter while the story continues, usual otherwise", () => {
    const on = { ...usual, RECOUNT_SPACING: true, MIN_TURNS_BETWEEN_RECOUNT: 2 };
    expect(effectiveCinematicSpacing(on, { previous: "J-1", current: "J-1" })).toEqual({ minBetween: 2, recount: true });
    expect(effectiveCinematicSpacing(on, { previous: "J-2", current: "J-1" })).toEqual({ minBetween: 2, recount: true });
    expect(effectiveCinematicSpacing(on, { previous: "J-1", current: "J-3" })).toEqual({ minBetween: 3, recount: false });
    expect(effectiveCinematicSpacing(on, { previous: null, current: "J-1" })).toEqual({ minBetween: 3, recount: false });
  });

  it("never longer than the usual spacing, never below one turn", () => {
    expect(effectiveCinematicSpacing({ MIN_TURNS_BETWEEN: 1, RECOUNT_SPACING: true, MIN_TURNS_BETWEEN_RECOUNT: 4 }, { previous: "J-1", current: "J-1" }))
      .toEqual({ minBetween: 1, recount: false });
    expect(effectiveCinematicSpacing({ MIN_TURNS_BETWEEN: 3, RECOUNT_SPACING: true, MIN_TURNS_BETWEEN_RECOUNT: 0 }, { previous: "J-1", current: "J-1" }))
      .toEqual({ minBetween: 1, recount: true });
  });

  it("frees turn 4 of the rifle story (12 Dec call): last video at turn 2, same day told", () => {
    const on = { MIN_TURNS_BETWEEN: 3, RECOUNT_SPACING: true, MIN_TURNS_BETWEEN_RECOUNT: 2 };
    const { minBetween } = effectiveCinematicSpacing(on, { previous: "J-1", current: "J-1" });
    expect(spacingAllowsCinematic({ turnIndex: 4, lastVideoTurn: 2, minBetween, minBeforeFirst: 2 })).toBe(true);
    const off = effectiveCinematicSpacing({ MIN_TURNS_BETWEEN: 3 }, { previous: "J-1", current: "J-1" });
    expect(spacingAllowsCinematic({ turnIndex: 4, lastVideoTurn: 2, minBetween: off.minBetween, minBeforeFirst: 2 })).toBe(false);
  });

  it("journals the rule when the switch is on", () => {
    expect(recountSpacingJournal({ MIN_TURNS_BETWEEN: 3, RECOUNT_SPACING: true }, { previous: "J-1", current: "J-1" }))
      .toEqual({ recountSpacing: { recount: true, minBetween: 2, previousDay: "J-1", currentDay: "J-1" } });
  });
});

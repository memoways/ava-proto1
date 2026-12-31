import { describe, expect, it } from "vitest";
import { videoTriggerDefaults, type VideoTriggerSettings } from "@/services/settingsService";
import {
  CINEMATIC_HEADER_KEYS, CINEMATIC_HIDDEN_KEYS, CINEMATIC_SETTING_GROUPS, CINEMATIC_TEST_KEYS, cinematicGroupKeys,
} from "./cinematicSettingGroups";

describe("cinematic setting groups", () => {
  const placed = [
    ...CINEMATIC_SETTING_GROUPS.flatMap((group) => group.keys),
    ...CINEMATIC_HEADER_KEYS, ...CINEMATIC_TEST_KEYS, ...CINEMATIC_HIDDEN_KEYS,
  ];

  it("places every cinematic setting exactly once", () => {
    const keys = Object.keys(videoTriggerDefaults) as (keyof VideoTriggerSettings)[];
    expect([...placed].sort()).toEqual([...keys].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("groups choice, rhythm, start and sound, in shooting words", () => {
    expect(CINEMATIC_SETTING_GROUPS.map((group) => group.id)).toEqual(["choice", "rhythm", "start", "sound"]);
    expect(CINEMATIC_SETTING_GROUPS.map((group) => group.title)).toEqual(["Le choix du plan", "Le rythme du montage", "Le départ du plan", "Le son"]);
    expect(cinematicGroupKeys("rhythm")).toContain("RECOUNT_SPACING");
    expect(cinematicGroupKeys("start")).toContain("PRELOAD");
  });

  it("the new switches stay off by default: nothing changes until someone turns them on", () => {
    expect(videoTriggerDefaults.RECOUNT_SPACING).toBe(false);
    expect(videoTriggerDefaults.MEMORY_LINK).toBe(false);
    expect(videoTriggerDefaults.PRELOAD).toBe(false);
    expect(videoTriggerDefaults.TOLD_MOMENT).toBe(false);
    expect(videoTriggerDefaults.TOLD_MOMENT_FALLBACK).toBe(false);
    expect(videoTriggerDefaults.UNSEEN_BALANCE).toBe(false);
  });
});

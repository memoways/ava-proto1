import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));

import { loadMissingTold, missingToldCsv, missingToldMarkdown, missingToldMoments, missingVideoLabel, shortMemoryTitle, type MissingToldReader, type ToldJournalLine } from "./toldMomentMissing";

const overlay = (sessionId: string, turnIndex: number, ...toldRefs: string[]): ToldJournalLine =>
  ({ sessionId, turnIndex, eventType: "cinematic_blocked", blockedReason: "overlay_told_moment_no_image", videoId: null, toldRefs });
const noExtract = (sessionId: string, turnIndex: number, ...toldRefs: string[]): ToldJournalLine =>
  ({ ...overlay(sessionId, turnIndex, ...toldRefs), blockedReason: "extract_selection_no_extract_for_memory" });
const video = (sessionId: string, turnIndex: number, videoId: string, eventType = "cinematic_played"): ToldJournalLine =>
  ({ sessionId, turnIndex, eventType, blockedReason: null, videoId, toldRefs: [] });

const catalog = [
  { id: "x-lise", title: "L'homme inconnu", nature: "extract", memory_refs: ["max:J-1.04"] },
  { id: "c-mort", title: "Max regarde le mort", nature: "transformed", memory_refs: ["max:J-3.16"] },
];
const titles = new Map([["max:J-3.13", "Dans la grange | un coup de feu"], ["max:J-1.04", "L'homme du lac"]]);

describe("missingToldMoments", () => {
  // Shape of the real call of 18 December 2026: the same turn writes the extract line and the overlay line.
  const lines = [
    overlay("s1", 6, "max:J-3.13"), noExtract("s1", 6, "max:J-3.13"), overlay("s1", 7, "max:J-3.13"), noExtract("s2", 4, "max:J-3.13"),
    video("s1", 10, "x-lise", "cinematic_recommended"), video("s1", 10, "x-lise"), overlay("s1", 11, "max:J-1.04"),
    noExtract("s1", 13, "max:J-3.16"),
    // The extract was missing, a cinematic came instead: not a moment without image.
    noExtract("s1", 15, "max:J-3.22"), video("s1", 15, "c-autre", "cinematic_recommended"),
  ];
  const rows = missingToldMoments({ lines, catalog, titles });

  it("counts a turn once per souvenir, the most frequent first", () => {
    expect(rows.map((row) => [row.ref, row.turns, row.calls])).toEqual([["max:J-3.13", 3, 2], ["max:J-1.04", 1, 1], ["max:J-3.16", 1, 1]]);
    expect(rows[0]).toMatchObject({ character: "Max", moment: "J-3.13", title: "Dans la grange | un coup de feu", withoutVideo: 3 });
  });

  it("tells a video to create from one already shown and one held by the rules", () => {
    expect(rows.map(missingVideoLabel)).toEqual(["aucune vidéo : à créer", "déjà montrée dans l'appel (1) : L'homme inconnu (extrait)",
      "existe, retenue par les réglages (1) : Max regarde le mort"]);
  });

  it("copies as CSV and as a Markdown table", () => {
    expect(missingToldCsv(rows)).toContain("J-3.13");
    const markdown = missingToldMarkdown(rows, "30 derniers jours");
    expect(markdown).toContain("| Max | J-3.13 | Dans la grange \\| un coup de feu | 3 | 2 | aucune vidéo : à créer |");
    expect(markdown).toContain("| Max | J-3.16 | titre illisible |");
  });
});

describe("a general image over a moment without image", () => {
  it("keeps the turn in the list: the moment still has no image of its own", () => {
    const covered: ToldJournalLine = { ...video("s1", 6, "c-autre", "cinematic_recommended"), toldRefs: ["max:permanent.06"], generalOverMoment: true };
    const rows = missingToldMoments({ lines: [covered, video("s1", 6, "c-autre"), noExtract("s1", 6, "max:permanent.06")], catalog, titles });
    expect(rows.map((row) => [row.ref, row.turns, row.withoutVideo])).toEqual([["max:permanent.06", 1, 1]]);
  });
});

describe("shortMemoryTitle", () => {
  it("keeps the title after the reference and the place", () => {
    expect(shortMemoryTitle("SOUVENIR MAX J-3.13 / dans le chalet voisin / jour — Dans la grange : un coup de feu")).toBe("Dans la grange : un coup de feu");
    expect(shortMemoryTitle("Autre titre")).toBe("Autre titre");
  });
});

describe("loadMissingTold", () => {
  const row = { session_id: "s1", turn_index: 6, event_type: "cinematic_blocked", blocked: "overlay_told_moment_no_image", video: null, told_refs: ["max:J-3.13", 4] };
  const reader = (over: Partial<MissingToldReader> = {}): MissingToldReader => ({
    told: async () => ({ data: [row], error: null }), covered: async () => ({ data: [], error: null }), shown: async () => ({ data: [], error: null }), titles: async () => titles, ...over });

  it("reads the period asked, then the videos of these calls only", async () => {
    const told = vi.fn(reader().told);
    const shown = vi.fn(reader().shown);
    const reading = await loadMissingTold({ sinceDays: 7, now: new Date("2026-12-18T10:00:00Z"), reader: reader({ told, shown }) });
    expect(told).toHaveBeenCalledWith("2026-12-11T10:00:00.000Z", 0, 999);
    expect(shown).toHaveBeenCalledWith(["s1"], 0, 999);
    expect(reading.lines[0].toldRefs).toEqual(["max:J-3.13"]);
  });

  it("shows a refused read, but only drops the titles when they cannot be read", async () => {
    await expect(loadMissingTold({ sinceDays: 7, reader: reader({ told: async () => ({ data: null, error: { message: "refusé" } }) }) })).rejects.toThrow("refusé");
    const reading = await loadMissingTold({ sinceDays: 7, reader: reader({ titles: async () => { throw new Error("fermé"); } }) });
    expect(reading.titles.size).toBe(0);
    expect(reading.lines).toHaveLength(1);
  });
});

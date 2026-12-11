import { describe, expect, it } from "vitest";
import { matchesCatalogueQuery, type CatalogueQuery } from "./videoCatalogueFilter";
import type { VideoTriggerRow } from "./videoTriggerService";

const video = {
  id: "1", title: "Rêve lumineux", themes: ["Départ"], characters: ["max"], video_url: "https://v/x",
  nature: "extract", dialogue: "silent", memory_refs: [],
} as unknown as VideoTriggerRow;
const query = (over: Partial<CatalogueQuery> = {}): CatalogueQuery => ({ search: "", filter: "all", character: "", ...over });

describe("matchesCatalogueQuery", () => {
  it("searches titles and themes without accents or case", () => {
    expect(matchesCatalogueQuery(video, query({ search: " reve " }), 0)).toBe(true);
    expect(matchesCatalogueQuery(video, query({ search: "depart" }), 0)).toBe(true);
    expect(matchesCatalogueQuery(video, query({ search: "gare" }), 0)).toBe(false);
  });

  it("filters on plays, media, transcript and souvenirs", () => {
    expect(matchesCatalogueQuery(video, query({ filter: "never" }), 0)).toBe(true);
    expect(matchesCatalogueQuery(video, query({ filter: "never" }), 2)).toBe(false);
    expect(matchesCatalogueQuery(video, query({ filter: "played" }), 2)).toBe(true);
    expect(matchesCatalogueQuery(video, query({ filter: "noMedia" }), 0)).toBe(false);
    expect(matchesCatalogueQuery(video, query({ filter: "transcript" }), 0)).toBe(false);
    expect(matchesCatalogueQuery(video, query({ filter: "noMemory" }), 0)).toBe(true);
  });

  it("keeps the videos of every character when one is chosen", () => {
    expect(matchesCatalogueQuery(video, query({ character: "emma" }), 0)).toBe(false);
    expect(matchesCatalogueQuery({ ...video, characters: ["all"] }, query({ character: "emma" }), 0)).toBe(true);
  });
});

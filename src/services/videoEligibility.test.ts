import { describe, expect, it } from "vitest";
import { selectEligibleVideos, videoAvailableForCharacter, type EligibilityVideo } from "./videoEligibility";

const v = (id: string, extra: Partial<EligibilityVideo> = {}): EligibilityVideo => ({ id, type: "mid_conversation", ...extra });
const ids = (videos: EligibilityVideo[]) => videos.map((video) => video.id);
const base = { currentCharacter: "max", playedVideoIds: [] as string[] };

const catalog = [
  v("ext-1", { nature: "extract", characters: ["max"] }),
  v("ext-2", { nature: "extract", characters: ["all"] }),
  v("tr-1", { nature: "transformed", characters: ["max", "emma"] }),
  v("tr-2", { nature: null, characters: null }),
];

describe("selectEligibleVideos", () => {
  it("keeps transformed videos only (empty nature counts as transformed); extracts never", () => {
    expect(ids(selectEligibleVideos(catalog, base))).toEqual(["tr-1", "tr-2"]);
  });

  it("filters by the character on the line, with all/empty/absent open to everyone", () => {
    const videos = [
      v("max-only", { characters: ["max"] }),
      v("emma-only", { characters: ["emma"] }),
      v("all", { characters: ["all"] }),
      v("empty", { characters: [] }),
      v("absent"),
    ];
    expect(ids(selectEligibleVideos(videos, { ...base, currentCharacter: "emma" })))
      .toEqual(["emma-only", "all", "empty", "absent"]);
  });

  it("excludes intro videos and already played videos", () => {
    const videos = [v("intro", { type: "intro" }), v("Intro2", { type: " Intro " }), v("played"), v("free")];
    expect(ids(selectEligibleVideos(videos, { ...base, playedVideoIds: ["played"] }))).toEqual(["free"]);
  });

  it("keeps the input order (no chronology imposed)", () => {
    const videos = [v("b"), v("a")];
    expect(ids(selectEligibleVideos(videos, base))).toEqual(["b", "a"]);
  });

  it("with untagged videos the pool matches today's list except intro", () => {
    const today = [v("x"), v("y", { type: "interlude" }), v("z", { type: "intro" })];
    expect(ids(selectEligibleVideos(today, base))).toEqual(["x", "y"]);
  });
});

describe("videoAvailableForCharacter", () => {
  it("is case-insensitive", () => {
    expect(videoAvailableForCharacter({ characters: ["Max"] }, "max")).toBe(true);
  });
});

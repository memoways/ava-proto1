import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCALE } from "./locales";
import { applyHlsSubtitles, applyNativeSubtitles, pickSubtitleTrackIndex } from "./videoSubtitles";
import { TEASER_VIDEO_URLS, resetTeaserReportsForTests, teaserVideoUrl } from "./teaser";

const gumletTracks = [{ lang: "de" }, { lang: "en-US" }];

describe("subtitle track of the session language (M6b)", () => {
  it("shows no track in French, even when the manifest has one", () => {
    expect(pickSubtitleTrackIndex([{ lang: DEFAULT_LOCALE }, ...gumletTracks], DEFAULT_LOCALE)).toBe(-1);
  });

  it("picks the track whose primary language is the session's", () => {
    expect(pickSubtitleTrackIndex(gumletTracks, "en")).toBe(1);
    expect(pickSubtitleTrackIndex(gumletTracks, "de")).toBe(0);
  });

  it("plays without subtitles when the language has no track", () => {
    expect(pickSubtitleTrackIndex([{ lang: "de" }], "en")).toBe(-1);
    expect(pickSubtitleTrackIndex([], "en")).toBe(-1);
  });

  it("ignores native tracks that are not subtitles or captions", () => {
    expect(pickSubtitleTrackIndex([{ lang: "en", kind: "metadata" }, { lang: "en", kind: "captions" }], "en")).toBe(1);
  });

  it("drives hls.js and turns a DEFAULT track off in French", () => {
    const hls = { subtitleTracks: gumletTracks, subtitleTrack: 0, subtitleDisplay: true };
    expect(applyHlsSubtitles(hls, DEFAULT_LOCALE)).toBe(-1);
    expect(hls).toMatchObject({ subtitleTrack: -1, subtitleDisplay: false });
    expect(applyHlsSubtitles(hls, "en")).toBe(1);
    expect(hls).toMatchObject({ subtitleTrack: 1, subtitleDisplay: true });
  });

  it("shows one native text track and disables the others (Safari/iOS)", () => {
    const tracks = [
      { language: "de", kind: "subtitles", mode: "showing" },
      { language: "en", kind: "subtitles", mode: "disabled" },
      { language: "en", kind: "metadata", mode: "hidden" },
    ] as unknown as TextTrack[];
    expect(applyNativeSubtitles(tracks, "en")).toBe(1);
    expect(tracks.map((track) => track.mode)).toEqual(["disabled", "showing", "hidden"]);
    expect(applyNativeSubtitles(tracks, DEFAULT_LOCALE)).toBe(-1);
    expect(tracks.map((track) => track.mode)).toEqual(["disabled", "disabled", "hidden"]);
  });
});

describe("teaser per language (M6b)", () => {
  afterEach(() => {
    resetTeaserReportsForTests();
    vi.restoreAllMocks();
  });

  it("keeps the French teaser address unchanged", () => {
    expect(teaserVideoUrl(DEFAULT_LOCALE)).toBe(
      "https://video.gumlet.io/673f29f4a5e1bf70aa645cb7/6acc8341689a80cf2e4a427d/main.m3u8",
    );
  });

  it("plays the French teaser for a language without its version, reported once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(TEASER_VIDEO_URLS.en).toBeUndefined();
    expect(teaserVideoUrl("en")).toBe(TEASER_VIDEO_URLS[DEFAULT_LOCALE]);
    expect(teaserVideoUrl("en")).toBe(TEASER_VIDEO_URLS[DEFAULT_LOCALE]);
    expect(warn.mock.calls.length + error.mock.calls.length).toBe(1);
  });
});

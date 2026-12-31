import { describe, expect, it } from "vitest";
import {
  createCinematicPrewarmer, memoryPrewarmCandidates, prewarmMediaRequests, prewarmPlaylists, spacingAllowsCinematic,
  PREWARM_MAX_VIDEOS_PER_TURN,
} from "./cinematicPrewarm";
import { videoTriggerDefaults } from "./settingsService";

const BASE = "https://video.gumlet.io/c/a/";
const MASTER = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,URI="a_fr_192k.m3u8",GROUP-ID="audio",LANGUAGE="fr",DEFAULT=YES
#EXT-X-STREAM-INF:BANDWIDTH=715286,RESOLUTION=960x540,AUDIO="audio"
a_540p.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1935830,RESOLUTION=1920x1080,AUDIO="audio"
a_1080p.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=467498,RESOLUTION=640x360,AUDIO="audio"
a_360p.m3u8
#EXT-X-I-FRAME-STREAM-INF:BANDWIDTH=149083,URI="a_360p_iframe.m3u8"
`;
const MEDIA = `#EXTM3U
#EXT-X-MAP:URI="a_540p.mp4?token=t",BYTERANGE="900@0"
#EXTINF:2.000,
#EXT-X-BYTERANGE:129848@992
a_540p.mp4?token=t
#EXTINF:2.000,
#EXT-X-BYTERANGE:109127
a_540p.mp4?token=t
#EXTINF:2.000,
#EXT-X-BYTERANGE:90082
a_540p.mp4?token=t
`;

describe("prewarmPlaylists", () => {
  it("keeps the default audio, the start variant and the lightest one, never 1080p nor the trick-play list", () => {
    expect(prewarmPlaylists(MASTER, `${BASE}main.m3u8`)).toEqual([`${BASE}a_fr_192k.m3u8`, `${BASE}a_540p.m3u8`, `${BASE}a_360p.m3u8`]);
  });
  it("warms 720p when the video has it, wherever it is listed", () => {
    const withHd = MASTER.replace("#EXT-X-I-FRAME", "#EXT-X-STREAM-INF:BANDWIDTH=878458,RESOLUTION=1280x720\na_720p.m3u8\n#EXT-X-I-FRAME");
    expect(prewarmPlaylists(withHd, `${BASE}main.m3u8`)).toEqual([`${BASE}a_fr_192k.m3u8`, `${BASE}a_720p.m3u8`, `${BASE}a_360p.m3u8`]);
  });
  it("falls back to the first listed variant when no height is given", () => {
    const bare = MASTER.replace(/,RESOLUTION=\d+x\d+/g, "");
    expect(prewarmPlaylists(bare, `${BASE}main.m3u8`)).toEqual([`${BASE}a_fr_192k.m3u8`, `${BASE}a_540p.m3u8`, `${BASE}a_360p.m3u8`]);
  });
});

describe("prewarmMediaRequests", () => {
  it("asks the init section and the first four seconds of one file as byte ranges", () => {
    const requests = prewarmMediaRequests(MEDIA, `${BASE}a_540p.m3u8`);
    expect(requests).toEqual([
      { url: `${BASE}a_540p.mp4?token=t`, range: { start: 0, end: 899 } },
      { url: `${BASE}a_540p.mp4?token=t`, range: { start: 992, end: 992 + 129848 + 109127 - 1 } },
    ]);
  });
  it("whole segments when the playlist has no byte ranges", () => {
    const plain = "#EXTM3U\n#EXTINF:3,\ns1.ts\n#EXTINF:3,\ns2.ts\n#EXTINF:3,\ns3.ts\n";
    expect(prewarmMediaRequests(plain, `${BASE}v.m3u8`).map((request) => request.url)).toEqual([`${BASE}s1.ts`, `${BASE}s2.ts`]);
  });
});

function fakeFetch() {
  const calls: Array<{ url: string; range: string | null }> = [];
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const fetch = async (url: string, init: { headers?: Record<string, string> }) => {
    calls.push({ url, range: init.headers?.Range ?? null });
    await gate;
    const text = url.endsWith("main.m3u8") ? MASTER : MEDIA;
    return { ok: true, text: async () => text, arrayBuffer: async () => new ArrayBuffer(0) };
  };
  return { calls, fetch, release };
}

describe("createCinematicPrewarmer", () => {
  const video = (id: string) => ({ id, video_url: `https://gumlet.tv/watch/${id.padEnd(24, "0")}` });

  it("never warms more than the turn's budget, and a warmed video is not fetched again", async () => {
    const net = fakeFetch();
    let clock = 1000;
    const prewarmer = createCinematicPrewarmer({ fetch: net.fetch, now: () => clock });
    const started = prewarmer.warm("t1", ["a", "b", "c", "d"].map(video), "candidates");
    expect(started).toHaveLength(PREWARM_MAX_VIDEOS_PER_TURN);
    expect(prewarmer.warm("t1", [video("d")], "candidates")).toEqual([]);
    clock = 1600;
    expect(prewarmer.status("a", clock)).toEqual({ state: "warming", leadMs: 600, phase: "candidates" });
    net.release();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(prewarmer.status("a", clock).state).toBe("warm");
    expect(prewarmer.warm("t2", [video("a")], "memories")).toEqual([]);
    expect(prewarmer.status("zzz", clock)).toEqual({ state: "cold", leadMs: null, phase: null });
    // Every request goes to the stream (lists or byte ranges): nothing is attached to a player.
    expect(net.calls.every((call) => call.url.startsWith("https://video.gumlet.io/"))).toBe(true);
  });

  it("does nothing for a video without a url", () => {
    const net = fakeFetch();
    const prewarmer = createCinematicPrewarmer({ fetch: net.fetch });
    expect(prewarmer.warm("t1", [{ id: "x", video_url: null }], "memories")).toEqual([]);
    expect(net.calls).toHaveLength(0);
  });
});

describe("memoryPrewarmCandidates", () => {
  const videos = [
    { id: "extract", video_url: "u", nature: "extract", memory_refs: ["max:J-3.16"] },
    { id: "regarde", video_url: "u", nature: "transformed", memory_refs: ["max:J-3.16"] },
    { id: "voiture", video_url: "u", nature: "transformed", memory_refs: ["max:J-4.10"] },
    { id: "played", video_url: "u", nature: "transformed", memory_refs: ["max:J-3.16"] },
  ];
  it("cinematics of the given souvenirs, in their order, without extracts or played videos", () => {
    expect(memoryPrewarmCandidates(videos, { ownRefs: ["max:J-4.10", "max:J-3.16"], played: ["played"] }).map((video) => video.id))
      .toEqual(["voiture", "regarde"]);
  });
});

describe("spacingAllowsCinematic", () => {
  it("follows the spacing rules: nothing to warm on a turn kept free", () => {
    expect(spacingAllowsCinematic({ turnIndex: 4, lastVideoTurn: 2, minBetween: 3, minBeforeFirst: 2 })).toBe(false);
    expect(spacingAllowsCinematic({ turnIndex: 5, lastVideoTurn: 2, minBetween: 3, minBeforeFirst: 2 })).toBe(true);
    expect(spacingAllowsCinematic({ turnIndex: 1, lastVideoTurn: null, minBetween: 3, minBeforeFirst: 2 })).toBe(false);
  });
});

describe("PRELOAD setting", () => {
  it("is off by default: the current behaviour stays", () => {
    expect(videoTriggerDefaults.PRELOAD).toBe(false);
  });
});

describe("stopDownloads", () => {
  it("aborts what is downloading, keeps the journal state and lets a later turn warm it again", async () => {
    const signals: AbortSignal[] = [];
    const prewarmer = createCinematicPrewarmer({ now: () => 0, fetch: (_url, init) => {
      signals.push(init.signal);
      return new Promise((_resolve, reject) => { init.signal.addEventListener("abort", () => reject(new Error("aborted"))); });
    } });
    const videos = [{ id: "v", video_url: `${BASE}main.m3u8` }];
    prewarmer.warm("t1", videos, "candidates");
    prewarmer.stopDownloads();
    await Promise.resolve();
    await Promise.resolve();
    expect(signals[0].aborted).toBe(true);
    expect(prewarmer.status("v", 10).state).toBe("warming");
    expect(prewarmer.warm("t2", videos, "candidates")).toEqual(["v"]);
    expect(signals[1].aborted).toBe(false);
  });
});

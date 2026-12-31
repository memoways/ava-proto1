const GUMLET_COLLECTION_ID = "673f29f4a5e1bf70aa645cb7";

export type NativeVideoSource = {
  url: string;
  kind: "hls" | "file";
};

const getGumletAssetId = (url: string) => {
  const match = url.match(/(?:watch|embed)\/([a-f0-9]{24})(?:[/?#]|$)/i);
  return match?.[1] ?? null;
};

/** Convert Gumlet watch/embed pages to direct media URLs controlled by <video>. */
export const resolveNativeVideoSource = (url: string): NativeVideoSource => {
  const assetId = getGumletAssetId(url);
  if (assetId) {
    return {
      url: `https://video.gumlet.io/${GUMLET_COLLECTION_ID}/${assetId}/main.m3u8`,
      kind: "hls",
    };
  }

  return {
    url,
    kind: /\.m3u8(?:$|\?)/i.test(url) ? "hls" : "file",
  };
};

/** Gumlet's default poster frame for a watch/embed URL, or null for other sources. */
export const resolveGumletThumbnailUrl = (url: string | null | undefined): string | null => {
  const assetId = url ? getGumletAssetId(url) : null;
  return assetId ? `https://video.gumlet.io/${GUMLET_COLLECTION_ID}/${assetId}/thumbnail-1-0.png` : null;
};

/**
 * Media buffered ahead before a cinematic starts. Started on its first fragment, the video
 * stalled within seconds (sound cut, stutter), the bandwidth being shared with the live avatar.
 */
export const START_BUFFER_S = 4;
/**
 * Picture height a warmed cinematic is prepared and started at (31 Dec 2026). hls.js measured the bandwidth on the
 * lightest stream and jumped at once to 720p or 1080p, which had not been warmed: the chosen video was still loading
 * when its start deadline passed. Automatic quality stays on after this first segment.
 */
export const PREWARMED_START_HEIGHT = 720;

/**
 * Pure: the stream a warmed cinematic starts on — the tallest one up to `PREWARMED_START_HEIGHT`, else the smallest.
 * -1 when no height is known (the player then keeps its automatic choice).
 */
export function startVariantIndex(heights: readonly number[]): number {
  let best = -1;
  heights.forEach((height, index) => {
    if (!(height > 0)) return;
    const current = best < 0 ? null : heights[best];
    const fits = height <= PREWARMED_START_HEIGHT;
    if (current == null || (fits ? current > PREWARMED_START_HEIGHT || height > current : current > PREWARMED_START_HEIGHT && height < current)) best = index;
  });
  return best;
}
/** Longest wait for that buffer: past it the video starts anyway. */
export const START_BUFFER_MAX_WAIT_MS = 4_000;

/**
 * Pure: the start-buffer wait is over — its own cap reached, or the caller's deadline (a `performance.now()` time).
 * Cinematics-souvenirs lot 5: an overlay cinematic was then dropped 2.5 s after its decision; on 12 Dec 2026 (session
 * 3e99cccb) 5 chosen cinematics out of 7 were dropped while the player still waited for its 4 s buffer.
 */
export function startBufferWaitOver(now: number, since: number, deadline?: number | null): boolean {
  return now - since >= START_BUFFER_MAX_WAIT_MS || (deadline != null && Number.isFinite(deadline) && now >= deadline);
}

/** Seconds of media buffered after the playhead (0 when the playhead is outside every range). */
export function bufferedAheadSeconds(video: Pick<HTMLMediaElement, "buffered" | "currentTime">): number {
  const ranges = video.buffered;
  const at = video.currentTime;
  for (let index = 0; index < ranges.length; index++) {
    if (ranges.start(index) <= at + 0.1 && ranges.end(index) > at) return ranges.end(index) - at;
  }
  return 0;
}

/** Real length of a media element in ms; null while unknown (no metadata, live stream). */
export function mediaDurationMs(video: Pick<HTMLMediaElement, "duration"> | null | undefined): number | null {
  const seconds = video?.duration;
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : null;
}

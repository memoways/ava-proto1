import { resolveNativeVideoSource, START_BUFFER_S, startVariantIndex } from "@/services/videoPlayback";

/**
 * Cinematics-souvenirs lot 4: warm the start of the candidate cinematics while the choice is being made.
 *
 * Measured on 12 Dec 2026 (sandbox-ulrich, MEMORY_LINK on): 3 chosen cinematics out of 6 were dropped after
 * the 2.5 s start deadline with `startMissing: "media"`; a video already seen started in 0.8 to 1.1 s. The
 * first request of a video is a CDN miss. Warming downloads the stream lists and the first seconds of media
 * with plain requests: nothing is attached to the player, nothing plays without a choice, and the single
 * cinematic element (authorised by the « Commencer » gesture) is left untouched.
 */

/** At most this many videos are warmed for one turn (souvenirs first, then the selector's best candidates). */
export const PREWARM_MAX_VIDEOS_PER_TURN = 3;
/** Seconds of media warmed per stream: the player's own start buffer. */
export const PREWARM_SECONDS = START_BUFFER_S;

export interface PrewarmRequest { url: string; range: { start: number; end: number } | null }

interface Segment { uri: string; duration: number; range: { start: number; end: number } | null }

function resolveUrl(uri: string, base: string): string {
  try { return new URL(uri, base).toString(); } catch { return uri; }
}

function attribute(line: string, name: string): string | null {
  const match = line.match(new RegExp(`${name}=("([^"]*)"|[^,]*)`));
  return match ? (match[2] ?? match[1]) : null;
}

/** Pure: the media playlists of a master playlist that the player is likely to open first. */
export function prewarmPlaylists(masterText: string, masterUrl: string): string[] {
  const lines = masterText.split(/\r?\n/).map((line) => line.trim());
  const out: string[] = [];
  const audio = lines.find((line) => line.startsWith("#EXT-X-MEDIA:") && /TYPE=AUDIO/.test(line) && /DEFAULT=YES/.test(line))
    ?? lines.find((line) => line.startsWith("#EXT-X-MEDIA:") && /TYPE=AUDIO/.test(line));
  const audioUri = audio ? attribute(audio, "URI") : null;
  if (audioUri) out.push(resolveUrl(audioUri, masterUrl));
  const variants: Array<{ uri: string; bandwidth: number; height: number }> = [];
  lines.forEach((line, index) => {
    if (!line.startsWith("#EXT-X-STREAM-INF:")) return;
    const uri = lines.slice(index + 1).find((next) => next && !next.startsWith("#"));
    if (uri) variants.push({ uri, bandwidth: Number(attribute(line, "BANDWIDTH")) || 0,
      height: Number(attribute(line, "RESOLUTION")?.split("x")[1]) || 0 });
  });
  // The stream hls.js starts a warmed video on (the first listed one when no height is given), and the lightest one,
  // which automatic quality may fall back to. Native HLS (iPhones before iOS 17.1) picks for itself.
  const start = variants[startVariantIndex(variants.map((variant) => variant.height))] ?? variants[0];
  const lightest = [...variants].sort((a, b) => a.bandwidth - b.bandwidth)[0];
  for (const variant of [start, lightest]) {
    if (variant) out.push(resolveUrl(variant.uri, masterUrl));
  }
  // A media playlist given directly (no variants) is warmed as it is.
  if (!variants.length && !audioUri && lines.some((line) => line.startsWith("#EXTINF"))) out.push(masterUrl);
  return [...new Set(out)];
}

/** Pure: the init section and the first `seconds` of media of a media playlist, merged per file. */
export function prewarmMediaRequests(playlistText: string, playlistUrl: string, seconds = PREWARM_SECONDS): PrewarmRequest[] {
  const lines = playlistText.split(/\r?\n/).map((line) => line.trim());
  const requests: PrewarmRequest[] = [];
  const map = lines.find((line) => line.startsWith("#EXT-X-MAP:"));
  const mapUri = map ? attribute(map, "URI") : null;
  if (map && mapUri) {
    const byterange = attribute(map, "BYTERANGE");
    const [length, offset] = (byterange ?? "").split("@").map(Number);
    requests.push({ url: resolveUrl(mapUri, playlistUrl),
      range: byterange && Number.isFinite(length) ? { start: offset || 0, end: (offset || 0) + length - 1 } : null });
  }
  const segments: Segment[] = [];
  let duration = 0;
  let pendingRange: { length: number; offset: number | null } | null = null;
  let nextOffset = new Map<string, number>();
  for (const line of lines) {
    if (line.startsWith("#EXTINF:")) duration = Number.parseFloat(line.slice(8)) || 0;
    else if (line.startsWith("#EXT-X-BYTERANGE:")) {
      const [length, offset] = line.slice(17).split("@");
      pendingRange = { length: Number(length), offset: offset != null ? Number(offset) : null };
    } else if (line && !line.startsWith("#")) {
      const url = resolveUrl(line, playlistUrl);
      let range: Segment["range"] = null;
      if (pendingRange && Number.isFinite(pendingRange.length)) {
        const start = pendingRange.offset ?? nextOffset.get(url) ?? 0;
        range = { start, end: start + pendingRange.length - 1 };
        nextOffset = new Map(nextOffset).set(url, range.end + 1);
      }
      segments.push({ uri: url, duration, range });
      pendingRange = null;
      duration = 0;
    }
  }
  let covered = 0;
  for (const segment of segments) {
    if (covered >= seconds) break;
    covered += segment.duration || 0;
    const same = requests.find((request) => request.url === segment.uri && request.range && segment.range
      && segment.range.start <= request.range.end + 1);
    if (same?.range && segment.range) same.range = { start: Math.min(same.range.start, segment.range.start), end: Math.max(same.range.end, segment.range.end) };
    else requests.push({ url: segment.uri, range: segment.range });
  }
  return requests;
}

export type PrewarmPhase = "memories" | "candidates";
export type PrewarmState = "warm" | "warming" | "failed" | "cold";

export interface PrewarmStatus {
  state: PrewarmState;
  /** Warming started this long before the decision (null when the video was not warmed). */
  leadMs: number | null;
  phase: PrewarmPhase | null;
}

interface Entry { startedAt: number; phase: PrewarmPhase; state: "warming" | "warm" | "failed"; turnKey: string; stopped?: boolean }

export interface PrewarmVideo { id: string; video_url?: string | null }

export interface CinematicPrewarmer {
  /** Starts warming up to the turn's remaining budget; returns the ids started now. Never plays anything. */
  warm(turnKey: string, videos: readonly PrewarmVideo[], phase: PrewarmPhase): string[];
  status(videoId: string, decidedAt: number): PrewarmStatus;
  /** Abort what is still downloading (a new turn, the end of the call). */
  cancel(): void;
  /**
   * The chosen video is not warmed: give its player the whole bandwidth. The journal still says « warming »; a later
   * turn may warm the same videos again.
   */
  stopDownloads(): void;
}

type FetchLike = (url: string, init: { signal: AbortSignal; headers?: Record<string, string>; credentials: "omit"; mode: "cors" }) =>
  Promise<{ ok: boolean; text(): Promise<string>; arrayBuffer(): Promise<ArrayBuffer> }>;

export function createCinematicPrewarmer(deps: { fetch?: FetchLike; now?: () => number } = {}): CinematicPrewarmer {
  const doFetch: FetchLike = deps.fetch ?? ((url, init) => fetch(url, init));
  const now = deps.now ?? (() => performance.now());
  const entries = new Map<string, Entry>();
  let controller = new AbortController();
  let currentTurn: string | null = null;
  let startedThisTurn = 0;

  const get = async (request: PrewarmRequest, signal: AbortSignal, asText: boolean) => {
    const response = await doFetch(request.url, { signal, credentials: "omit", mode: "cors",
      ...(request.range ? { headers: { Range: `bytes=${request.range.start}-${request.range.end}` } } : {}) });
    if (!response.ok) throw new Error(`prewarm ${response.ok}`);
    return asText ? response.text() : response.arrayBuffer().then(() => "");
  };

  const run = async (url: string, signal: AbortSignal) => {
    const source = resolveNativeVideoSource(url);
    if (source.kind !== "hls") {
      await get({ url: source.url, range: { start: 0, end: 1_048_575 } }, signal, false);
      return;
    }
    const master = await get({ url: source.url, range: null }, signal, true);
    const playlists = prewarmPlaylists(master, source.url);
    await Promise.all(playlists.map(async (playlistUrl) => {
      const text = playlistUrl === source.url ? master : await get({ url: playlistUrl, range: null }, signal, true);
      await Promise.all(prewarmMediaRequests(text, playlistUrl).map((request) => get(request, signal, false)));
    }));
  };

  return {
    warm(turnKey, videos, phase) {
      if (turnKey !== currentTurn) {
        currentTurn = turnKey;
        startedThisTurn = 0;
      }
      const started: string[] = [];
      for (const video of videos) {
        if (startedThisTurn >= PREWARM_MAX_VIDEOS_PER_TURN) break;
        if (!video.video_url) continue;
        const known = entries.get(video.id);
        if (known && known.state !== "failed" && !known.stopped) continue;
        const entry: Entry = { startedAt: now(), phase, state: "warming", turnKey };
        entries.set(video.id, entry);
        startedThisTurn += 1;
        started.push(video.id);
        void run(video.video_url, controller.signal).then(
          () => { entry.state = "warm"; },
          () => { if (!entry.stopped) entry.state = "failed"; },
        );
      }
      return started;
    },
    status(videoId, decidedAt) {
      const entry = entries.get(videoId);
      if (!entry) return { state: "cold", leadMs: null, phase: null };
      return { state: entry.state, leadMs: Math.max(0, Math.round(decidedAt - entry.startedAt)), phase: entry.phase };
    },
    stopDownloads() {
      for (const entry of entries.values()) if (entry.state === "warming") entry.stopped = true;
      controller.abort();
      controller = new AbortController();
    },
    cancel() {
      controller.abort();
      controller = new AbortController();
      for (const [id, entry] of entries) if (entry.state === "warming") entries.delete(id);
    },
  };
}

export interface PrewarmMemoryVideo extends PrewarmVideo {
  memory_refs?: readonly string[] | null;
  nature?: string | null;
  characters?: readonly string[] | null;
}

/**
 * Pure: the cinematics (never film extracts) carrying the souvenirs given to the character this turn, in the
 * souvenirs' order, already played ones left out. The souvenir level of the choice (lot 3) picks among them.
 */
export function memoryPrewarmCandidates<T extends PrewarmMemoryVideo>(videos: readonly T[], input: {
  ownRefs: readonly string[]; played: readonly string[]; limit?: number;
}): T[] {
  const out: T[] = [];
  for (const ref of input.ownRefs) {
    for (const video of videos) {
      if (out.length >= (input.limit ?? PREWARM_MAX_VIDEOS_PER_TURN)) return out;
      if (!video.video_url || video.nature === "extract" || input.played.includes(video.id) || out.includes(video)) continue;
      if ((video.memory_refs ?? []).includes(ref)) out.push(video);
    }
  }
  return out;
}

/** Pure: the spacing rules leave this turn free (no warming then: nothing could play). */
export function spacingAllowsCinematic(input: { turnIndex: number; lastVideoTurn: number | null; minBetween: number; minBeforeFirst: number }): boolean {
  if (input.turnIndex < input.minBeforeFirst) return false;
  return input.lastVideoTurn == null || input.turnIndex - input.lastVideoTurn >= input.minBetween;
}

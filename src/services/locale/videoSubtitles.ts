/**
 * Subtitles of the videos in the session language (multilingual plan, section 3.6, lot M6b).
 *
 * Decision of Ulrich (9 December 2026): subtitle files live in Gumlet, not in the database or the
 * back-office. Gumlet delivers them as subtitle renditions of the HLS stream; the player only picks the
 * one whose language is the session's. French shows none (the films speak French), and a language
 * without its track plays without subtitles.
 *
 * Both playback paths are covered: hls.js (`subtitleTracks`, `subtitleTrack`) and native HLS on
 * Safari/iOS (`video.textTracks`).
 */
import { DEFAULT_LOCALE, type Locale } from "./locales";

export interface SubtitleTrackInfo {
  /** BCP 47 code of the track as written in the manifest (`en`, `en-US`, `de`). */
  lang?: string | null;
  /** Native text tracks only: `subtitles`, `captions`, `metadata`, … */
  kind?: string | null;
}

/** Primary subtag, lower case: `en-US` → `en`. */
function primaryLanguage(code: string | null | undefined): string {
  return (code ?? "").trim().toLowerCase().split(/[-_]/)[0] ?? "";
}

const DISPLAYABLE_KINDS = new Set(["subtitles", "captions"]);

/**
 * Index of the track to show for `locale`, or -1 (none). French never shows a track; otherwise the first
 * subtitle track whose primary language is the session's.
 */
export function pickSubtitleTrackIndex(tracks: readonly SubtitleTrackInfo[], locale: Locale): number {
  if (locale === DEFAULT_LOCALE) return -1;
  const wanted = primaryLanguage(locale);
  return tracks.findIndex((track) =>
    (track.kind == null || DISPLAYABLE_KINDS.has(track.kind)) && primaryLanguage(track.lang) === wanted);
}

/** Minimal shape of hls.js used here (kept structural so tests need no MSE). */
export interface HlsSubtitleControl {
  subtitleTracks: readonly SubtitleTrackInfo[];
  subtitleTrack: number;
  subtitleDisplay: boolean;
}

/**
 * Applies the session language to hls.js. Also forces -1 in French, so a track flagged DEFAULT in the
 * manifest is never shown to a French player.
 */
export function applyHlsSubtitles(hls: HlsSubtitleControl, locale: Locale): number {
  const index = pickSubtitleTrackIndex(hls.subtitleTracks, locale);
  hls.subtitleDisplay = index >= 0;
  if (hls.subtitleTrack !== index) hls.subtitleTrack = index;
  return index;
}

/**
 * Applies the session language to the native text tracks (Safari/iOS HLS): the chosen track `showing`,
 * every other subtitle or caption track `disabled`.
 */
export function applyNativeSubtitles(textTracks: ArrayLike<TextTrack> | null | undefined, locale: Locale): number {
  if (!textTracks) return -1;
  const tracks = Array.from(textTracks);
  const index = pickSubtitleTrackIndex(tracks.map((track) => ({ lang: track.language, kind: track.kind })), locale);
  tracks.forEach((track, position) => {
    if (!DISPLAYABLE_KINDS.has(track.kind)) return;
    const mode: TextTrackMode = position === index ? "showing" : "disabled";
    if (track.mode !== mode) track.mode = mode;
  });
  return index;
}

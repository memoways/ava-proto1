/**
 * « Film pas vu : les extraits d'abord » (`UNSEEN_BALANCE`, off by default; Ulrich, 18 Dec 2026: « trop de cinématiques et
 * pas assez d'extraits […], des cinématiques qui arrivent plus progressivement »).
 *
 * Pure. Two limits on the cinematics of the « film pas vu » path, nothing else moves (choice of the video, extracts, « film
 * vu » path):
 *  1. never more than `UNSEEN_CINEMATICS_AHEAD` cinematics ahead of the extracts already shown (1 = one before the first
 *     extract, then one more for each extract);
 *  2. `UNSEEN_MIN_TURNS_AFTER_VIDEO` turns after any video, extract or cinematic.
 * Without extracts in this environment the first limit would silence the cinematics: the rule then does not apply.
 */
import type { ExperiencePath } from "@/services/experienceFrame";

export const DEFAULT_UNSEEN_CINEMATICS_AHEAD = 1;
export const DEFAULT_UNSEEN_MIN_TURNS_AFTER_VIDEO = 2;

export type UnseenBalanceBlock = "unseen_extracts_first" | "unseen_after_video";

export interface UnseenBalanceSettings {
  UNSEEN_BALANCE?: boolean;
  UNSEEN_CINEMATICS_AHEAD?: number;
  UNSEEN_MIN_TURNS_AFTER_VIDEO?: number;
}

const count = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.round(value)) : fallback;

export function unseenBalanceBlock(settings: UnseenBalanceSettings, input: {
  path: ExperiencePath | null | undefined;
  extractsEnabled: boolean;
  userTurn: number;
  cinematicsShown: number;
  extractsShown: number;
  /** Turn of the last cinematic and of the last extract; null or -Infinity when none. */
  lastCinematicTurn: number | null;
  lastExtractTurn: number | null;
}): UnseenBalanceBlock | null {
  if (settings.UNSEEN_BALANCE !== true || input.path !== "unseen" || !input.extractsEnabled) return null;
  if (input.cinematicsShown >= input.extractsShown + count(settings.UNSEEN_CINEMATICS_AHEAD, DEFAULT_UNSEEN_CINEMATICS_AHEAD)) return "unseen_extracts_first";
  const last = Math.max(input.lastCinematicTurn ?? -Infinity, input.lastExtractTurn ?? -Infinity);
  if (input.userTurn - last < count(settings.UNSEEN_MIN_TURNS_AFTER_VIDEO, DEFAULT_UNSEEN_MIN_TURNS_AFTER_VIDEO)) return "unseen_after_video";
  return null;
}

/** Pure: cinematics and extracts among the videos already shown in the call. */
export function shownByNature(videos: readonly { id: string; nature?: string | null }[], shownIds: readonly string[]): { cinematicsShown: number; extractsShown: number } {
  const shown = new Set(shownIds);
  const extractsShown = videos.filter((video) => shown.has(video.id) && video.nature === "extract").length;
  return { extractsShown, cinematicsShown: shown.size - extractsShown };
}

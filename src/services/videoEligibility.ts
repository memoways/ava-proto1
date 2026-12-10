/**
 * Deterministic video eligibility (selection lot 2).
 *
 * Runs before the Game Master sees the video list and again in the director
 * guard. Missing metadata falls back to the sync defaults (nature empty →
 * transformed, characters empty → all) so untagged videos keep today's behaviour.
 */
import type { VideoTriggerRow } from "@/services/videoTriggerService";

export type EligibilityVideo = Pick<VideoTriggerRow, "id" | "type"> & Partial<Pick<VideoTriggerRow, "nature" | "characters">>;

export interface VideoEligibilityInput {
  currentCharacter: string;
  playedVideoIds: readonly string[];
}

export function videoNature(video: Pick<EligibilityVideo, "nature">): "extract" | "transformed" {
  return video.nature === "extract" ? "extract" : "transformed";
}

export function videoAvailableForCharacter(video: Pick<EligibilityVideo, "characters">, character: string): boolean {
  const characters = (video.characters ?? []).map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (characters.length === 0 || characters.includes("all")) return true;
  return characters.includes(character.trim().toLowerCase());
}

function isIntro(video: Pick<EligibilityVideo, "type">): boolean {
  return (video.type ?? "").trim().toLowerCase() === "intro";
}

/**
 * The cinematic pool. Film extracts are never part of it, whatever the settings (lot 18): their only
 * path is the souvenir the character is telling (`extractSelection`).
 */
export function selectEligibleVideos<T extends EligibilityVideo>(videos: readonly T[], input: VideoEligibilityInput): T[] {
  const played = new Set(input.playedVideoIds);
  return videos.filter((video) =>
    videoNature(video) === "transformed"
    && !isIntro(video)
    && !played.has(video.id)
    && videoAvailableForCharacter(video, input.currentCharacter));
}

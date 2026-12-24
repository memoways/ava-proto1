import { TRANSITION_OPTIONS, TYPE_OPTIONS } from "@/components/admin/video/videoLabels";
import type { FieldOption } from "@/components/adminV2/SettingField";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { extractUsability } from "@/services/extractSelection";
import type { VideoTriggerRow } from "@/services/videoTriggerService";
import { extractTranscriptStatus } from "../../../../supabase/functions/_shared/videoMetadata";

const TYPE_WORDS: Record<string, string> = { intro: "Introduction", interlude: "Interlude", mid_conversation: "Milieu de conversation" };
const TRANSITION_WORDS: Record<string, string> = { fade_black: "Fondu au noir", glitch: "Glitch", screen_share: "Partage d’écran" };
const choices = (values: readonly string[], words: Record<string, string>): FieldOption[] => values.map((value) => ({ value, label: words[value] ?? value }));

export const TYPE_CHOICES = choices(TYPE_OPTIONS, TYPE_WORDS);
export const TRANSITION_CHOICES = choices(TRANSITION_OPTIONS, TRANSITION_WORDS);
/** A value the admin does not know is shown as it is written. */
export const typeWord = (type: string | null) => (type ? TYPE_WORDS[type] ?? type : "Sans type");

export const natureWord = (video: VideoTriggerRow) =>
  video.nature === "extract" ? "Extrait du film" : video.nature === "transformed" ? "Vidéo transformée" : "Nature non renseignée";
export const charactersWord = (video: VideoTriggerRow) =>
  !video.characters?.length ? "Personnages non renseignés" : video.characters.includes("all") ? "Tous les personnages" : video.characters.map(displayNameForCharacter).join(", ");

export const day = (date: string) => new Date(date).toLocaleDateString("fr-CH", { dateStyle: "medium" });
export const moment = (date: string) => new Date(date).toLocaleString("fr-CH", { dateStyle: "medium", timeStyle: "short" });
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;

const blank = (text: string | null | undefined) => !text?.trim();

/** What a video still needs, in words. An extract also needs a souvenir and a transcription. */
export function missingParts(video: VideoTriggerRow): string[] {
  const extract = video.nature === "extract";
  return [
    blank(video.video_url) ? "Média absent" : "",
    video.themes?.length ? "" : "Sans thème",
    blank(video.description) && blank(video.ai_description) ? "Sans description" : "",
    extract && !video.memory_refs?.length ? "Sans souvenir relié" : "",
    extract && !["silent", "spoken_verified"].includes(extractTranscriptStatus(video)) ? "Transcription à traiter" : "",
  ].filter(Boolean);
}

/** « 3 sans thème · 1 média absent », the most frequent first. */
export function missingSummary(videos: readonly VideoTriggerRow[]): Array<{ part: string; count: number }> {
  const counts = new Map<string, number>();
  for (const part of videos.flatMap(missingParts)) counts.set(part, (counts.get(part) ?? 0) + 1);
  return [...counts].map(([part, count]) => ({ part, count })).sort((a, b) => b.count - a.count);
}

/** The rule of the game itself, for a character of the video: without a souvenir, never an extract. */
export const extractCanPlay = (video: VideoTriggerRow, requireVerifiedTranscript: boolean) =>
  Boolean(video.memory_refs?.length)
  && extractUsability(video, { character: video.characters?.[0] ?? "", shownVideoIds: [], requireVerifiedTranscript }) === "usable";

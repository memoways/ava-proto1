import type { VideoTriggerRow } from "@/services/videoTriggerService";
import { extractTranscriptStatus } from "../../supabase/functions/_shared/videoMetadata";

/** View filters of the video catalogue: nothing here is stored or sent anywhere. */
export const CATALOGUE_FILTERS = {
  all: "Toutes les vidéos",
  played: "Déjà jouées",
  never: "Jamais jouées",
  noMedia: "Média absent",
  noTheme: "Sans thème",
  transcript: "Transcription à traiter",
  noMemory: "Sans souvenir relié",
} as const;

export type CatalogueFilter = keyof typeof CATALOGUE_FILTERS;

/** Filters that only mean something for film extracts. */
export const EXTRACT_ONLY_FILTERS: CatalogueFilter[] = ["transcript", "noMemory"];
/** Filters that need the play counts to be readable. */
export const PLAY_FILTERS: CatalogueFilter[] = ["played", "never"];

export interface CatalogueQuery {
  search: string;
  filter: CatalogueFilter;
  /** A character key, or "" for every character. */
  character: string;
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function matchesCatalogueQuery(video: VideoTriggerRow, query: CatalogueQuery, plays: number): boolean {
  const { search, filter, character } = query;
  if (character) {
    const characters = video.characters ?? [];
    if (!characters.includes(character) && !characters.includes("all")) return false;
  }
  if (filter === "played" && plays === 0) return false;
  if (filter === "never" && plays > 0) return false;
  if (filter === "noMedia" && video.video_url) return false;
  if (filter === "noTheme" && (video.themes?.length ?? 0) > 0) return false;
  if (filter === "transcript" && ["silent", "spoken_verified"].includes(extractTranscriptStatus(video))) return false;
  if (filter === "noMemory" && (video.memory_refs?.length ?? 0) > 0) return false;
  const needle = fold(search.trim());
  if (!needle) return true;
  const haystack = [video.title, ...(video.themes ?? []), video.context, video.description, video.ai_description, video.transcription];
  return fold(haystack.filter(Boolean).join("\n")).includes(needle);
}

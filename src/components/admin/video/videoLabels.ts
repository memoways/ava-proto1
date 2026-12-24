import { CUE_ALIGNED_HINT } from "@/components/admin/video/cueHint";
import type { ExtractSettings } from "@/services/settingsService";
import type { ExtractTranscriptStatus } from "../../../../supabase/functions/_shared/videoMetadata";

/** Values and words of the video catalogue, shared by the two admins. */
export const TYPE_OPTIONS = ["intro", "interlude", "mid_conversation"];
export const TRANSITION_OPTIONS = ["fade_black", "glitch", "screen_share"];

export const TRANSCRIPT_STATUS_LABEL: Record<ExtractTranscriptStatus, { label: string; ok: boolean }> = {
  silent: { label: "Sans dialogue", ok: true },
  spoken_verified: { label: "Parlé · transcription vérifiée", ok: true },
  spoken_unverified: { label: "Parlé · transcription à vérifier", ok: false },
  spoken_missing: { label: "Parlé · transcription absente", ok: false },
  unknown: { label: "Dialogue non renseigné", ok: false },
};

export const EXTRACT_PLACEMENT_OPTIONS: ReadonlyArray<{ value: ExtractSettings["PLACEMENT"]; label: string; hint: string }> = [
  { value: "during", label: "Pendant la parole", hint: "L'extrait silencieux se superpose à la voix dès qu'il est choisi : il peut finir avant la phrase qu'il illustre." },
  { value: "after", label: "Après la réplique", hint: "L'extrait silencieux joue quand le personnage a fini de parler, pour montrer ce qu'il vient de raconter. La conversation attend la fin de l'extrait." },
  { value: "cue", label: "À la phrase repère", hint: CUE_ALIGNED_HINT },
];

export const notionPageUrl = (notionId: string) => `https://www.notion.so/${notionId.replace(/-/g, "")}`;

/** « max:J-1.11 » → « Max J-1.11 ». */
export function memoryRefLabel(ref: string): string {
  const [name, id] = ref.split(":");
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${id ?? ""}`.trim();
}

import type { FilterKey, ProviderKey } from "@/components/admin/telemetry/telemetryChoices";
import type { LatencyDimensionKey, LatencyStageKey } from "@/services/latencyAnalytics";

/** « 640 ms », « 1,63 s »: what is not measured is said, never shown as zero. */
export function duration(value: number | null | undefined): string {
  if (value === null || value === undefined) return "non mesuré";
  return value < 1000 ? `${Math.round(value)} ms` : `${(value / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
}
export const rate = (value: number | null | undefined) =>
  value === null || value === undefined ? "non mesuré" : `${(value * 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;
export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("fr-FR")} ${count > 1 ? many : one}`;
export const day = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const STAGE_NAMES: Record<LatencyStageKey, string> = {
  stt: "Écoute (STT)", rag: "Souvenirs (RAG)", llm: "Texte du personnage (LLM)", tts: "Voix (TTS)", video: "Vidéo (voix intégrée)",
  responseReady: "Texte prêt", firstSound: "Premier son", endToEnd: "Bout en bout (End-to-end)", playback: "Lecture audio",
};
export const STAGE_COLORS: Record<LatencyStageKey, string> = {
  stt: "var(--adm2-s1)", llm: "var(--adm2-s2)", rag: "var(--adm2-s3)", tts: "var(--adm2-s4)", firstSound: "var(--adm2-s5)", video: "var(--adm2-s6)",
  responseReady: "var(--adm2-s7)", endToEnd: "var(--adm2-s8)", playback: "var(--adm2-edge)",
};
export const SERIES = [1, 2, 3, 4, 5, 6, 7, 8].map((slot) => `var(--adm2-s${slot})`);

export const DIMENSION_NAMES: Record<LatencyDimensionKey, string> = {
  stt: "Service d’écoute (STT)", model: "Modèle (LLM)", tts: "Service de voix (TTS)", video: "Service vidéo", character: "Personnage", browser: "Navigateur", device: "Appareil",
};
export const FILTER_NAMES: Record<FilterKey, string> = {
  character: "Personnage", model: "Modèle personnage", stt: "STT", tts: "TTS", video: "Service vidéo", browser: "Navigateur", device: "Appareil",
};
export const PROVIDER_NAMES: Record<ProviderKey, string> = {
  models: "Modèles personnage", stt: "Services d’écoute (STT)", tts: "Services de voix (TTS)", video: "Services vidéo", browsers: "Navigateurs", devices: "Appareils", characters: "Personnages",
};

/** `blocker_step` of a turn (`voiceTelemetry.ts`). « unknown » is also what a turn within every budget carries. */
const BLOCKERS: Record<string, string> = {
  stt: STAGE_NAMES.stt, rag: STAGE_NAMES.rag, llm: STAGE_NAMES.llm, max_llm: STAGE_NAMES.llm, tts: STAGE_NAMES.tts, tts_generation: STAGE_NAMES.tts, video: STAGE_NAMES.video,
  knowledge_build: "Préparation des souvenirs", gm_pre: "Game Master avant la réponse", gm_post: "Game Master après la réponse", validator: "Contrôle de la réponse",
  audio_playback: STAGE_NAMES.playback, unknown: "Aucune étape trop longue, ou inconnue",
};
export const blockerName = (key: string | null) => (key ? BLOCKERS[key] ?? key : "—");

/** One point of a chart: `turns` counts its voice turns. */
export interface TimeRow { label: string; turns?: number; values: Record<string, number | null | undefined> }
/** The hook gives flat points: `label`, `turns`, then one figure per series. */
export const rowsOf = (points: ReadonlyArray<{ label: string; turns?: number }>): TimeRow[] =>
  points.map(({ label, turns, ...values }) => ({ label, turns, values: values as TimeRow["values"] }));

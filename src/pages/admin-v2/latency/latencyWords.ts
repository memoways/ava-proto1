import { EVOLUTION_SEGMENTS, WAIT_ORIGIN_LABELS } from "@/components/admin/latencyBlocking/latencyMath";
import type { LatencySegmentKey } from "@/services/latencySegments";
import { adminV2TabPath } from "@/services/adminV2Menu";

/** Names of the steps of a turn, as in the rest of the new admin. */
export const STEP_NAMES: Record<LatencySegmentKey, string> = {
  stt_ms: "Écoute (STT)",
  rag_ms: "Souvenirs (RAG)",
  gm_pre_ms: "Game Master avant réponse",
  max_ms: "Texte du personnage (LLM)",
  validator_ms: "Validateur",
  tts_ms: "Voix (TTS)",
  video_ms: "Vidéo (voix intégrée)",
  gm_post_ms: "Game Master après réponse (hors attente)",
  total_ms: "Attente totale",
};
/** One colour per step. Neighbours of today's turns were checked for colour blindness, in dark and light. */
export const STEP_COLORS: Record<LatencySegmentKey, string> = {
  stt_ms: "var(--adm2-s1)",
  rag_ms: "var(--adm2-s3)",
  gm_pre_ms: "var(--adm2-s5)",
  max_ms: "var(--adm2-s2)",
  validator_ms: "var(--adm2-edge)",
  tts_ms: "var(--adm2-s7)",
  video_ms: "var(--adm2-s6)",
  gm_post_ms: "var(--adm2-edge)",
  total_ms: "var(--adm2-t1)",
};
export const EVOLUTION_KEYS = EVOLUTION_SEGMENTS.map(({ key }) => key);

const SERVICE_COLORS = [1, 2, 3, 7, 6, 5, 4, 8].map((index) => `var(--adm2-s${index})`);
/** A ninth service has no colour of its own: it stays grey, its name tells it apart. */
export const serviceColor = (index: number) => SERVICE_COLORS[index] ?? "var(--adm2-edge)";

const ORIGINS: Record<string, { name: string; color: string }> = {
  transcript_final: { name: WAIT_ORIGIN_LABELS.transcript_final, color: "var(--adm2-s1)" },
  ptt_finalized: { name: WAIT_ORIGIN_LABELS.ptt_finalized, color: "var(--adm2-s7)" },
  text_submitted: { name: WAIT_ORIGIN_LABELS.text_submitted, color: "var(--adm2-s3)" },
  legacy_service_sum: { name: "Estimation (somme des étapes)", color: "var(--adm2-t3)" },
};
export const originOf = (origin: string) => ORIGINS[origin] ?? { name: origin, color: "var(--adm2-s5)" };

export const stepName = (key: string | null | undefined) => (key ? STEP_NAMES[key as LatencySegmentKey] ?? key : "");
export const known = (text: string | undefined) => (text || "Unknown").replace(/Unknown/g, "Inconnu");
export const words = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

const DAY = { day: "2-digit", month: "2-digit", year: "numeric" } as const;
const TIME = { hour: "2-digit", minute: "2-digit" } as const;
const written = (date: string | null | undefined, format: Intl.DateTimeFormatOptions) => (date ? new Date(date).toLocaleString("fr-CH", format) : "Date inconnue");
export const day = (date: string | null | undefined) => written(date, DAY);
export const dayAndTime = (date: string | null | undefined) => written(date, { ...DAY, ...TIME });
export const shortDay = (date: string | null | undefined) => (date ? written(date, { day: "2-digit", month: "2-digit" }) : "?");

/** Traces reads the same `?session=` as this page, and `turn` for one turn. */
export const tracePath = (sessionId: string, turn?: number | null) =>
  `${adminV2TabPath("pipeline")}?session=${encodeURIComponent(sessionId)}${turn ? `&turn=${turn}` : ""}`;

/** Words and figures of « Festival », the same in the current admin and in the new one. */
import type { FestivalUsage, VideoBlock } from "@/services/festivalBudget";

export const BLOCK_TEXT: Record<VideoBlock, string> = {
  voice_everywhere: "Voix partout est actif : les nouveaux appels partent en voix.",
  video_daily_cap: "Plafond vidéo du jour atteint : les nouveaux appels partent en voix jusqu'à minuit.",
  budget_reached: "Enveloppe atteinte : les nouveaux appels partent en voix.",
};

export type NumberKey = "envelopeUsd" | "videoMinutesPerDay" | "fixedUsd" | "videoIncludedMinutes" | "videoUsdPerMinute"
  | "voiceIncludedCredits" | "voiceUsdPer1000Credits" | "transcriptionUsdPerMinute";

export const LIMIT_FIELDS: Array<{ key: NumberKey; label: string; help: string }> = [
  { key: "envelopeUsd", label: "Enveloppe ($)", help: "Alertes à 50, 80 et 100 %. Vide : aucune." },
  { key: "videoMinutesPerDay", label: "Minutes vidéo par jour", help: "Au plafond, la vidéo passe en voix. Vide : aucun." },
];

export const COST_FIELDS: Array<{ key: NumberKey; label: string; help: string }> = [
  { key: "fixedUsd", label: "Abonnements comptés ($)", help: "Forfaits vidéo et voix du mois du festival." },
  { key: "videoIncludedMinutes", label: "Minutes vidéo incluses", help: "Tavus Builder 175, Anam Growth 2 000." },
  { key: "videoUsdPerMinute", label: "Minute vidéo en plus ($)", help: "Tavus Builder 0,35, Anam Growth 0,12." },
  { key: "voiceIncludedCredits", label: "Crédits voix inclus", help: "ElevenLabs Creator 121 000, Pro 600 000." },
  { key: "voiceUsdPer1000Credits", label: "1 000 crédits voix en plus ($)", help: "Estimation 0,18 : prix non publié." },
  { key: "transcriptionUsdPerMinute", label: "Minute de transcription ($)", help: "Deepgram multilingue avec noms propres : 0,0105 (promotion : 0,0071)." },
];

export const COLUMNS: Array<{ label: string; read: (row: FestivalUsage) => string }> = [
  { label: "Conv. vidéo", read: (row) => amount(row.videoConversations) },
  { label: "Conv. voix", read: (row) => amount(row.voiceConversations) },
  { label: "Refus", read: (row) => amount(row.refusals) },
  { label: "Vidéo → voix", read: (row) => amount(row.movedToVoice) },
  { label: "Min. vidéo", read: (row) => amount(row.videoMinutes, 1) },
  { label: "Crédits voix", read: (row) => amount(row.voiceCredits) },
  { label: "Modèle", read: (row) => usd(row.llmUsd) },
  { label: "Min. transcription", read: (row) => amount(row.transcriptionMinutes, 1) },
];

export function amount(value: number, digits = 0): string {
  return value.toLocaleString("fr-CH", { maximumFractionDigits: digits });
}
export function usd(value: number): string {
  return `${value.toLocaleString("fr-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0$`;
}
export function dayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-CH", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

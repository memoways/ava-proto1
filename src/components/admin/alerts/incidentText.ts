import type { Incident } from "@/services/incidentAlerts";

const SUBJECTS: Record<string, string> = {
  llm: "Modèle en panne", llm_side: "Mémoire et images en panne", rate_limit: "Limite de requêtes atteinte", volume: "Volume de demandes anormal", tts: "Voix en panne", stt: "Transcription en panne",
};

export function incidentTitle(incident: Incident): string {
  return incident.kind === "muted" ? "Personnage muet" : incident.kind === "video" ? "Vidéo coupée" : SUBJECTS[incident.subject] ?? incident.subject;
}
export function incidentEnd(incident: Incident): string {
  if (!incident.closedAt) return "en cours";
  if (incident.outcome === "recovered") return "terminé";
  return incident.outcome === "expired" ? "fin inconnue, aucun appel ensuite" : "alertes éteintes";
}
export const moment = (iso: string) => new Date(iso).toLocaleString("fr-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

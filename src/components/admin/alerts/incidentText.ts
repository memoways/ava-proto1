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

export interface IncidentAdvice {
  grave: boolean;
  severity: string;
  /** What the players live through, then what to do. Same rules as the Telegram message (`_shared/incidentDiagnosis.ts`), without its probable cause: this reading does not carry the errors. */
  impact: string;
  action: string;
  /** Tab where the action is done. */
  tab?: { id: string; label: string };
}

const goes = "Gênant, l’appel continue";
const ADVICE: Record<string, IncidentAdvice> = {
  muted: { grave: true, severity: "Grave", impact: "Une ou plusieurs personnes parlent, et le personnage ne leur répond plus.", action: "Demandez-leur de raccrocher et de rappeler. Si c’est encore muet, relisez leur partie.", tab: { id: "sessions", label: "Ouvrir Parties" } },
  video: { grave: false, severity: goes, impact: "L’image du personnage disparaît, la voix continue.", action: "Si cela continue, allumez « Voix partout (coupe-circuit) » dans Festival & places, puis éteignez-le quand la vidéo est revenue.", tab: { id: "festival", label: "Ouvrir Festival" } },
  llm: { grave: true, severity: "Grave", impact: "Le personnage ne peut plus répondre.", action: "Si cela dure plus de cinq minutes, choisissez un autre modèle pour le personnage, enregistrez, puis refaites un appel.", tab: { id: "llm", label: "Changer de modèle" } },
  llm_side: { grave: false, severity: goes, impact: "Le personnage parle toujours, mais sa mémoire, la direction de l’appel ou le choix des images ne suivent plus.", action: "Si cela dure plus de cinq minutes, choisissez un autre modèle pour le Game Master, puis refaites un appel.", tab: { id: "llm", label: "Changer de modèle" } },
  rate_limit: { grave: true, severity: "Grave", impact: "Trop de demandes au modèle : des réponses, des souvenirs ou des images peuvent manquer.", action: "Attendez deux minutes. Si cela continue, choisissez un autre modèle, puis refaites un appel.", tab: { id: "llm", label: "Changer de modèle" } },
  tts: { grave: true, severity: "Grave", impact: "Le personnage a une réponse, mais elle n’est pas dite.", action: "Si cela dure plus de cinq minutes, choisissez un autre service de voix, puis refaites un appel.", tab: { id: "voice", label: "Changer de voix" } },
  stt: { grave: true, severity: "Grave", impact: "Le joueur parle, mais le personnage ne reçoit pas ses paroles.", action: "Si cela dure plus de cinq minutes, choisissez un autre service d’écoute, puis refaites un appel.", tab: { id: "stt", label: "Changer l’écoute" } },
  volume: { grave: false, severity: "À surveiller", impact: "Beaucoup plus de demandes que d’habitude : au-delà de la limite, des demandes sont refusées.", action: "Si vous attendez du monde (salle, test), faites relever la limite. Sinon, faites chercher d’où viennent ces demandes." },
};

export function incidentAdvice(incident: Incident): IncidentAdvice {
  return ADVICE[incident.kind === "service" ? incident.subject : incident.kind]
    ?? { grave: true, severity: "Grave", impact: "Un service du jeu est en panne.", action: "Refaites un appel pour voir si cela dure." };
}

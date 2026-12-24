import { conversationalData, formatNote, type QuestionnaireListRow } from "@/services/questionnaireAdminList";
import { deviceLabel, legacyNote, localeLabel } from "@/components/admin/questionnaires/questionnaireText";
import type { SessionRow } from "@/components/admin/SessionsTab";
import { ENVIRONMENTS } from "@/services/environmentContext";

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;
/** What was not recorded is said in words, never as a dash or a zero. */
export const known = (text: string, missing = "non enregistré") => (text === "—" ? missing : text);
export const deviceName = (device: string | null | undefined) => (device === "desktop" ? "Ordinateur" : known(deviceLabel(device ?? null), "inconnu"));
export const localeName = (locale: string | null) => (locale === "unknown" ? "Langue inconnue" : known(localeLabel(locale), "inconnue"));
export const scoreText = (score: number | null) => (score === null ? "non noté" : `${score}/5`);
export const meanText = (mean: number | null) => (mean === null ? "aucune note" : `${mean.toFixed(1).replace(".", ",")}/5`);

export function environmentName(id: string): string {
  const found = ENVIRONMENTS.find((entry) => entry.id === id);
  return !found ? id : found.type === "production" ? found.label : `Sandbox ${found.label}`;
}

export function noteOf(row: QuestionnaireListRow, session: SessionRow): { text: string; kind: string } {
  if (!conversationalData(session)) return { text: known(legacyNote(session), "non noté"), kind: "ancien questionnaire" };
  if (!row.note) return { text: "non noté", kind: "aucun thème noté" };
  return { text: formatNote(row.note), kind: row.note.kind === "global" ? "note du bilan" : "moyenne des thèmes notés" };
}

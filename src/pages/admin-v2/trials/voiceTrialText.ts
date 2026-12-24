import type { WorkshopComparison } from "@/services/tts/speechWorkshopStore";
import { LOCALE_ADMIN_NAMES, type Locale } from "@/services/locale";
import { showValue } from "@/components/adminV2/settingForm";

/** The shared logic answers with the words of the current admin. */
export const plain = (text: string): string => text
  .replace(/^(Error: )+/, "")
  .replace(/cette sandbox/g, "ce bac à sable")
  .replace(/même sandbox/g, "même bac à sable")
  .replace(/sandbox/g, "bac à sable")
  .replace(/les variantes/g, "les comparaisons");

export const EMOTIONS: Record<string, string> = {
  neutral: "Neutre", tense: "Tendue", angry: "En colère", sad: "Triste", scared: "Effrayée",
  fragile: "Fragile", warm: "Chaleureuse", accusatory: "Accusatrice", sarcastic: "Ironique", urgent: "Pressante",
};
export const DELIVERIES: Record<string, string> = { measured: "Posée", whisper: "À voix basse", rushed: "Précipitée", cutting: "Sèche" };
export const PAUSES: Record<string, string> = { short: "Courtes", normal: "Normales", long: "Longues" };
export const choices = (words: Record<string, string>) => Object.entries(words).map(([value, label]) => ({ value, label }));

export const CONTROLS: Record<string, string> = {
  paddingBonus: "Rythme global", temp: "Variabilité", cfgCoef: "Fidélité à la voix", pauses: "Pauses",
  speed: "Vitesse", emotion: "Émotion", delivery: "Manière de parler", instruction: "Consigne",
};
export const controlValue = (control: string, value: unknown): string =>
  (control === "emotion" ? EMOTIONS : control === "delivery" ? DELIVERIES : {})[String(value)] ?? showValue(value);

export const DECISIONS: Record<WorkshopComparison["decision"], { label: string; tone: string }> = {
  relisten: { label: "À réécouter", tone: "" },
  preferred: { label: "Essai préféré", tone: " adm2-tag-ok" },
  rejected: { label: "Essai rejeté", tone: " adm2-tag-bad" },
};
export const NOTES: ReadonlyArray<{ field: keyof WorkshopComparison["notes"]; id: "mots" | "rythme" | "timbre" | "defauts" }> = [
  { field: "words", id: "mots" }, { field: "rhythm", id: "rythme" }, { field: "timbre", id: "timbre" }, { field: "artifacts", id: "defauts" },
];

export const languageName = (locale: string | undefined): string => (locale ? LOCALE_ADMIN_NAMES[locale as Locale] ?? locale : "Français").toLowerCase();
export const when = (iso: string): string => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "date inconnue" : date.toLocaleString("fr-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
/** What was really asked of the service for one sound. */
export const proof = ({ cached, providerCalls }: { cached: boolean; providerCalls: number }): string =>
  cached ? "rejoué depuis cette séance, sans appel" : `${providerCalls} ${providerCalls > 1 ? "appels au service" : "appel au service"}`;
export const TRANSPORTS: Record<string, string> = { rest: "son reçu en une fois", websocket: "son reçu au fur et à mesure", rest_fallback: "son reçu en une fois, le direct n’a pas répondu" };

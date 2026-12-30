import { DRIVE_LABELS } from "@/components/admin/characters/runtime/characterVideo";
import type { FieldOption } from "@/components/adminV2/SettingField";
import { SHEET_COMPRESSION_LABELS, SHEET_COMPRESSION_LEVELS } from "@/agents/sheetCompression";
import { AVATAR_LABELS } from "@/services/effectiveVoice";
import type { CharacterAutoReadiness } from "@/services/experienceOrchestration";
import { TAVUS_ECHO_EMOTIONS, TAVUS_EMOTIONS, type StreamingAvatarSettings, type TavusEchoEmotion, type TavusEmotion } from "@/services/streamingAvatar/types";
import { TTS_PROVIDER_LIST } from "@/services/tts/registry";
import { NUANCE_DRIVE_MODES, SELECTABLE_STREAMING_AVATAR_PROVIDERS } from "../../../../supabase/functions/_shared/streamingAvatarRequest";

/** « de Max », « d’Emma ». */
export const ofName = (name: string) => (/^[aeiouyéèêh]/i.test(name) ? `d’${name}` : `de ${name}`);

/** The checks of `readiness`, in the words of the new admin. */
const CHECKS: Record<string, string> = {
  "Prompt compilé": "Instructions du personnage",
  "Corpus RAG isolé": "Souvenirs séparés",
  "Phrase d’ouverture": "Phrase d’accueil",
  "Avatar vidéo": "Choix vidéo (« Pas de vidéo » convient)",
  "Voix du fournisseur": "Voix du service",
  "Tests qualitatifs": "Tests de qualité",
  "Isolation des connaissances": "Connaissances séparées",
};
/** Checks whose answer comes from the sheets and the memories. */
export const CONTENT_CHECKS = ["Fiche Notion", "Prompt compilé", "Corpus RAG isolé"];
export const checkName = (label: string) => CHECKS[label] ?? label;

export function checkDetail({ label, ok, hint }: { label: string; ok: boolean; hint: string }, auto: CharacterAutoReadiness | undefined, voiceService: string | null): string {
  if (label === "Fiche Notion" && !auto?.characterId) return "Aucune fiche « En cours » : la synchroniser depuis Notion.";
  if (label === "Prompt compilé") return auto?.hasPrompt ? "Présentes dans les fiches." : "Absentes : lancer la synchronisation Notion.";
  if (label === "Corpus RAG isolé") {
    const count = auto?.ragChunks ?? 0;
    return count > 0 ? `${count.toLocaleString("fr-CH")} ${count > 1 ? "fragments" : "fragment"}` : "Aucun souvenir pour ce personnage.";
  }
  if (label === "Voix du fournisseur") return ok ? "Présente dans Identifiants." : voiceService ? "Pas encore enregistrée dans Identifiants." : "Choisir un service de voix.";
  if (label === "Portrait" && !ok) return "Choisir une image.";
  return hint;
}

export const VOICE_SERVICES: FieldOption[] = [
  { value: null, label: "Aucun service choisi", disabled: true },
  ...TTS_PROVIDER_LIST.map(({ id, label }) => ({ value: id, label })),
];
export const ROUGHNESS: FieldOption[] = [
  { value: 0, label: "0 : neutre" },
  { value: 1, label: "1 : légère, quelques hésitations" },
  { value: 2, label: "2 : marquée, parole souvent troublée" },
  { value: 3, label: "3 : rugueuse, blocages et longs silences" },
];
export const VIDEO_SERVICES: FieldOption[] = [
  { value: null, label: "Suivre le réglage général" },
  { value: "none", label: "Pas de vidéo, voix seule" },
  ...SELECTABLE_STREAMING_AVATAR_PROVIDERS.map((value) => ({ value, label: AVATAR_LABELS[value] })),
];
export const SHEET_LEVELS: FieldOption[] = SHEET_COMPRESSION_LEVELS.map((value) => ({ value, label: SHEET_COMPRESSION_LABELS[value].label }));
export const STEPS: FieldOption[] = [1, 2, 3].map((value) => ({ value, label: value === 1 ? "1 niveau" : `${value} niveaux` }));

const FACES: Record<TavusEmotion, string> = {
  sadness: "Tristesse", fear: "Peur", anger: "Colère", disgust: "Dégoût", contempt: "Mépris", surprise: "Surprise",
  neutral: "Neutre, fermé", happiness: "Joie, il sourit (déconseillé)",
};
const TONES: Record<TavusEchoEmotion, string> = {
  neutral: "Neutre", angry: "En colère", excited: "Excité, il sourit", elated: "Exalté, il sourit", content: "Satisfait, il sourit",
  sad: "Triste", dejected: "Abattu", scared: "Effrayé", contempt: "Mépris", disgusted: "Dégoûté", surprised: "Surpris",
};
const VOICES = { ava: "Voix du personnage", tavus: "Voix réglée chez Tavus" };
const general = (label: string): FieldOption => ({ value: null, label: `Général (${label})` });

export const nuanceTexts = ({ nuance }: StreamingAvatarSettings): FieldOption[] => [
  general(DRIVE_LABELS[nuance.drive]), ...NUANCE_DRIVE_MODES.map((value) => ({ value, label: DRIVE_LABELS[value] })),
];
export const tavusVoices = ({ tavus }: StreamingAvatarSettings): FieldOption[] => [
  general(VOICES[tavus.voiceSource]), ...Object.entries(VOICES).map(([value, label]) => ({ value, label })),
];
export const tavusTones = ({ tavus }: StreamingAvatarSettings): FieldOption[] => [
  general(TONES[tavus.echoEmotion]), ...TAVUS_ECHO_EMOTIONS.map((value) => ({ value, label: TONES[value] })),
];
export const tavusFaces = (current: TavusEmotion): FieldOption[] => [
  general(FACES[current]), ...TAVUS_EMOTIONS.map((value) => ({ value, label: FACES[value] })),
];

/** Words of the choices of « Avatars vidéo », shared by the two admins. */
import type {
  AnamAvatarModel,
  AnamCueTag,
  AnamEmotionCueMode,
  AnamLipSyncMode,
  AnamPerformanceEmotion,
  AnamPresetStyle,
  AnamStyleMode,
  AnamVoiceEngine,
  LemonSliceAspectRatio,
  LemonSliceEditImageMode,
  LemonSliceEditImageVariant,
  LemonSliceModel,
} from "../../../../supabase/functions/_shared/streamingAvatarRequest";
import type {
  HeyGenAvatarSettings,
  HeyGenVoiceSettings,
  NuanceDriveMode,
  NuancePersonaId,
  TavusEchoEmotion,
  TavusEmotion,
  TavusVoiceSource,
} from "@/services/streamingAvatar";

export const ANAM_AVATAR_MODEL_LABELS: Record<AnamAvatarModel, string> = {
  "cara-4.1-express": "Cara 4.1 Express — recommandé (défaut)",
  "cara-4": "Cara 4",
  "cara-4-latest": "Cara 4 latest — instable, déconseillé en production",
  "cara-3": "Cara 3 — sans notes de jeu",
};

export const ANAM_CUE_LABELS: Record<AnamCueTag, string> = {
  none: "Aucune balise",
  sad: "[sad] — triste",
  distressed: "[distressed] — détresse",
  concerned: "[concerned] — inquiet",
  angry: "[angry] — colère",
  surprised: "[surprised] — surpris",
  curious: "[curious] — curieux",
  supportive: "[supportive] — bienveillant",
  warm: "[warm] — chaleureux (déconseillé)",
  playful: "[playful] — joueur (déconseillé)",
  happy: "[happy] — joyeux (déconseillé)",
  laughter: "[laughter] — rire (déconseillé)",
};

export const ANAM_LIP_SYNC_LABELS: Record<AnamLipSyncMode, string> = {
  initial: "Calage initial — Ava corrige avant la première réplique, puis le navigateur (défaut)",
  auto: "Automatique — Ava mesure et corrige entre les répliques",
  browser: "Navigateur seul — aucun tampon ni correction d'Ava",
  manual: "Manuel — décalage fixe réglé ci-dessous",
};

export const ANAM_EMOTION_CUE_MODE_LABELS: Record<AnamEmotionCueMode, string> = {
  evolving: "Évolutive — suit l'intention de jeu (défaut)",
  fixed: "Fixe — une balise toute la session",
};

export const ANAM_EMOTION_LABELS: Record<AnamPerformanceEmotion, string> = {
  neutral: "Neutre",
  tense: "Tendu",
  angry: "En colère",
  accusatory: "Accusateur",
  sad: "Triste",
  fragile: "Fragile",
  scared: "Apeuré",
  urgent: "Pressant",
  warm: "Chaleureux",
  sarcastic: "Sarcastique",
};

export const ANAM_STYLE_MODE_LABELS: Record<AnamStyleMode, string> = {
  custom: "Personnalisé — parler et repos (défaut)",
  preset: "Préréglé",
  default: "Aucun — style de l'avatar",
};

export const ANAM_PRESET_LABELS: Record<AnamPresetStyle, string> = {
  sad: "Triste (sad)",
  distressed: "Détresse (distressed)",
  neutral: "Neutre",
  supportive: "Bienveillant",
  warm: "Chaleureux (déconseillé)",
  playful: "Joueur (déconseillé)",
  happy: "Joyeux (déconseillé)",
  angry: "Colère",
};

export const ANAM_VOICE_ENGINE_LABELS: Record<AnamVoiceEngine, string> = {
  default: "Réglages de la voix dans Anam (défaut)",
  elevenLabs: "ElevenLabs",
  cartesia: "Cartesia Sonic-3",
  fish: "Fish Audio",
};

export const LEMONSLICE_MODEL_LABELS: Record<LemonSliceModel, string> = {
  default: "Modèle phare (défaut)",
  flash: "Flash",
  pro: "Pro",
  "cwm-1": "CWM-1 (actions)",
  "cwm-1-lite": "CWM-1 Lite",
  cartoon: "Cartoon",
};

export const LEMONSLICE_ASPECT_LABELS: Record<LemonSliceAspectRatio, string> = {
  "2x3": "2x3 (défaut)",
  "9x16": "9x16",
  "1x1": "1x1",
};

export const LEMONSLICE_EDIT_LABELS: Record<LemonSliceEditImageMode, string> = {
  default: "Réglage du compte (défaut)",
  on: "Recadrer",
  off: "Ne pas recadrer",
};

export const LEMONSLICE_VARIANT_LABELS: Record<LemonSliceEditImageVariant, string> = {
  bust: "Buste (défaut)",
  portrait: "Portrait",
  standing: "Debout",
  sitting: "Assis",
};

export const NUANCE_PERSONA_LABELS: Record<NuancePersonaId, string> = {
  sam: "Sam (défaut)",
  sonia: "Sonia",
  mira: "Mira",
};

export const NUANCE_DRIVE_LABELS: Record<NuanceDriveMode, string> = {
  verbatim: "Texte d'Ava — consigne de lecture (essai)",
  native: "Conversation Nuance — elle répond elle-même",
};

export const HEYGEN_QUALITY_LABELS: Record<HeyGenAvatarSettings["quality"], string> = {
  very_high: "Très haute",
  high: "Haute (défaut)",
  medium: "Moyenne",
  low: "Basse",
};

export const HEYGEN_VOICE_ENGINE_LABELS: Record<HeyGenVoiceSettings["engine"], string> = {
  default: "Réglages de la voix dans LiveAvatar (défaut)",
  elevenLabs: "ElevenLabs",
  fish: "Fish",
  cartesia: "Cartesia",
};

export const TAVUS_VOICE_SOURCE_LABELS: Record<TavusVoiceSource, string> = {
  ava: "Ava (audio) — voix du personnage (défaut)",
  tavus: "Tavus (PAL) — texte lu par la voix du PAL",
};

export const TAVUS_EMOTION_LABELS: Record<TavusEmotion, string> = {
  sadness: "Tristesse — abattu (défaut)",
  fear: "Peur",
  anger: "Colère",
  disgust: "Dégoût",
  contempt: "Mépris",
  surprise: "Surprise",
  neutral: "Neutre — fermé, impassible",
  happiness: "Joie — sourit (déconseillé)",
};

export const TAVUS_ECHO_EMOTION_LABELS: Record<TavusEchoEmotion, string> = {
  neutral: "neutral — neutre",
  angry: "angry — en colère",
  excited: "excited — excité (sourit)",
  elated: "elated — exalté (sourit)",
  content: "content — satisfait (sourit)",
  sad: "sad — triste",
  dejected: "dejected — abattu (défaut)",
  scared: "scared — effrayé",
  contempt: "contempt — mépris",
  disgusted: "disgusted — dégoûté",
  surprised: "surprised — surpris",
};

export function sameLabels<T extends string>(values: readonly T[]): Record<T, string> {
  return Object.fromEntries(values.map((value) => [value, value as string])) as Record<T, string>;
}

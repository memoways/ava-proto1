/** Which settings each video service has, and where they are shown. Names, help and limits come from the inventory. */
import {
  ANAM_AVATAR_MODEL_LABELS, ANAM_CUE_LABELS, ANAM_EMOTION_CUE_MODE_LABELS, ANAM_LIP_SYNC_LABELS, ANAM_PRESET_LABELS, ANAM_STYLE_MODE_LABELS, ANAM_VOICE_ENGINE_LABELS,
  HEYGEN_QUALITY_LABELS, HEYGEN_VOICE_ENGINE_LABELS,
  LEMONSLICE_ASPECT_LABELS, LEMONSLICE_EDIT_LABELS, LEMONSLICE_MODEL_LABELS, LEMONSLICE_VARIANT_LABELS,
  NUANCE_DRIVE_LABELS, NUANCE_PERSONA_LABELS,
  sameLabels, TAVUS_ECHO_EMOTION_LABELS, TAVUS_EMOTION_LABELS, TAVUS_VOICE_SOURCE_LABELS,
} from "@/components/admin/avatars/avatarLabels";
import type { SettingId } from "@/components/adminV2/facts";
import type { FieldOption } from "@/components/adminV2/SettingField";
import type { VoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { DEVICE_CLASSES, type DeviceClass } from "@/services/deviceClass";
import type { SettingCharacter } from "@/services/characterSettings";
import { getDeviceServices } from "@/services/deviceServices";
import { describeCurrentEffectiveVoice, type EffectiveVoiceOverrides } from "@/services/effectiveVoiceCurrent";
import type { StreamingAvatarProviderId, StreamingAvatarSettings } from "@/services/streamingAvatar";
import {
  ANAM_CARTESIA_EMOTIONS, ANAM_DIRECTOR_NOTES_MODELS, ANAM_ELEVENLABS_MODELS, ANAM_ELEVENLABS_STABILITY_ONLY, ANAM_ELEVENLABS_V4,
  HEYGEN_CARTESIA_MODELS, HEYGEN_ELEVENLABS_MODELS, HEYGEN_ELEVENLABS_STABILITY_ONLY, HEYGEN_FISH_MODELS,
  lemonSliceActionsAllowed, lemonSliceAspectRatioSent, lemonSliceEditImageRead,
} from "../../../../supabase/functions/_shared/streamingAvatarRequest";

type Read<T> = (settings: StreamingAvatarSettings) => T;

export interface AvatarField {
  id: SettingId;
  path: readonly string[];
  options?: readonly FieldOption[];
  /** Has no meaning with the other choices of the page. */
  hidden?: Read<boolean>;
  /** The service would ignore it. */
  blocked?: Read<string | undefined>;
  /** What the choice does now, always readable under the field. */
  hint?: Read<string | undefined>;
  more?: string;
  /** Long text: its limit is shown. */
  prompt?: number;
}
export interface FieldGroup { title: string; help?: string; fields: AvatarField[] }
export interface VoiceEngines { block: "voiceSettings" | "voiceGenerationOptions"; choice: AvatarField; engines: Record<string, { label: string; note?: string; fields: AvatarField[] }> }
export interface ProviderFields {
  /** One short line on its card. */
  about: string;
  help: string;
  essential: AvatarField[];
  fine: FieldGroup[];
  voice?: VoiceEngines;
  test?: AvatarField[];
  expert?: FieldGroup[];
}

const choices = (labels: Record<string, string>): FieldOption[] => Object.entries(labels).map(([value, label]) => ({ value, label }));
const NOT_READ = "Non lu par ce modèle : non envoyé.";

/** `field("heygen", "avatar", "avatarId")`: setting `avatars-streaming-avatar-heygen-avatar`, field `heygen.avatarId`. */
function field(provider: StreamingAvatarProviderId, id: string, path: string, more: Omit<AvatarField, "id" | "path"> = {}): AvatarField {
  return { id: `avatars-streaming-avatar-${provider}-${id}` as SettingId, path: [provider, ...path.split(".")], ...more };
}
const of = (provider: StreamingAvatarProviderId) => (id: string, path: string, more?: Omit<AvatarField, "id" | "path">) => field(provider, id, path, more);
const heygen = of("heygen");
const tavus = of("tavus");
const anam = of("anam");
const lemon = of("lemonslice");
const nuance = of("nuance");

const heygenLimited: Read<string | undefined> = (s) => (HEYGEN_ELEVENLABS_STABILITY_ONLY.includes(s.heygen.voiceSettings.elevenLabs.model) ? NOT_READ : undefined);
const anamModel: Read<string> = (s) => s.anam.voiceGenerationOptions.elevenLabs.model;
const anamStabilityOnly: Read<string | undefined> = (s) => (ANAM_ELEVENLABS_STABILITY_ONLY.includes(anamModel(s)) ? NOT_READ : undefined);
const anamNoStyle: Read<string | undefined> = (s) => (ANAM_ELEVENLABS_V4.includes(anamModel(s)) ? NOT_READ : anamStabilityOnly(s));
const notesUnread: Read<string | undefined> = (s) => (ANAM_DIRECTOR_NOTES_MODELS.includes(s.anam.avatarModel) ? undefined : NOT_READ);

export const GENERAL_FIELDS: AvatarField[] = [
  { id: "avatars-streaming-avatar-general-delai-connexion", path: ["connectionTimeoutMs"] },
  { id: "avatars-streaming-avatar-general-delai-secours", path: ["fallbackTimeoutMs"] },
];

export const PROVIDER_FIELDS: Record<StreamingAvatarProviderId, ProviderFields> = {
  heygen: {
    about: "Lit le texte d’Ava avec sa propre voix.",
    help: "HeyGen LiveAvatar reçoit le texte d’Ava. L’IA de HeyGen n’est pas utilisée. Le visage prend une posture d’écoute pendant que le joueur parle.",
    essential: [heygen("avatar", "avatarId"), heygen("voix", "voiceId")],
    fine: [{
      title: "Image et langue",
      fields: [
        heygen("langue", "language", { more: "Code de langue, par exemple fr." }),
        heygen("qualite", "quality", { options: choices(HEYGEN_QUALITY_LABELS) }),
        heygen("mode-essai", "sandbox", { more: "À garder pendant les essais." }),
      ],
    }],
    voice: {
      block: "voiceSettings",
      choice: heygen("moteur-voix", "voiceSettings.engine", { options: choices(HEYGEN_VOICE_ENGINE_LABELS) }),
      engines: {
        elevenLabs: {
          label: "ElevenLabs",
          fields: [
            heygen("elevenlabs-modele", "voiceSettings.elevenLabs.model", { options: choices(sameLabels(HEYGEN_ELEVENLABS_MODELS)), more: "v3, v3 conversationnel et v4 Turbo ne lisent que la régularité." }),
            heygen("elevenlabs-stabilite", "voiceSettings.elevenLabs.stability"),
            heygen("elevenlabs-vitesse", "voiceSettings.elevenLabs.speed", { blocked: heygenLimited }),
            heygen("elevenlabs-similarite", "voiceSettings.elevenLabs.similarityBoost", { blocked: heygenLimited }),
            heygen("elevenlabs-style", "voiceSettings.elevenLabs.style", { blocked: heygenLimited }),
            heygen("elevenlabs-presence", "voiceSettings.elevenLabs.useSpeakerBoost", { blocked: heygenLimited }),
          ],
        },
        fish: {
          label: "Fish",
          fields: [
            heygen("fish-modele", "voiceSettings.fish.model", { options: choices(sameLabels(HEYGEN_FISH_MODELS)) }),
            heygen("fish-vitesse", "voiceSettings.fish.speed"),
            heygen("fish-latence", "voiceSettings.fish.latencyMode", { options: choices({ balanced: "Équilibrée (défaut)", normal: "Normale", low: "Basse" }) }),
          ],
        },
        cartesia: {
          label: "Cartesia",
          fields: [
            heygen("cartesia-modele", "voiceSettings.cartesia.model", { options: choices(sameLabels(HEYGEN_CARTESIA_MODELS)) }),
            heygen("cartesia-vitesse", "voiceSettings.cartesia.speed"),
          ],
        },
      },
    },
    expert: [{
      title: "Session et image",
      fields: [
        heygen("contexte", "contextId"),
        heygen("encodage", "encoding", { options: choices({ H264: "H264 (défaut)", VP8: "VP8" }) }),
        heygen("duree-max", "maxSessionDurationSeconds"),
      ],
    }],
  },
  tavus: {
    about: "Anime le visage sur la voix du personnage.",
    help: "Par défaut, Ava fabrique la voix du personnage et l’envoie à Tavus, qui anime le visage et les lèvres. L’écoute, la vue et l’IA de Tavus restent coupées. Le profil Tavus (PAL) doit être en mode « echo ».",
    essential: [
      tavus("source-voix", "voiceSource", {
        options: choices(TAVUS_VOICE_SOURCE_LABELS),
        more: "Voix d’Ava : le moteur et les réglages de voix d’Ava, et une expression choisie selon l’intention de jeu de chaque réplique. Voix de Tavus : celle du PAL, dont la diction française est faible.",
      }),
      tavus("visage", "replicaId", { more: "Face ID, autrefois « Replica ID »." }),
      tavus("persona", "personaId", { more: "PAL ID, autrefois « Persona ID »." }),
    ],
    fine: [
      {
        title: "Expression du visage",
        help: "Demande un visage Phoenix-4 ou 4.5. « Tristesse » pendant l’écoute donne un air de chien battu ; « Neutre » reste fermé sans apitoyer.",
        fields: [
          tavus("emotion-parole", "emotion", { options: choices(TAVUS_EMOTION_LABELS) }),
          tavus("emotion-ecoute", "listeningEmotion", { options: choices(TAVUS_EMOTION_LABELS) }),
          tavus("ton-voix", "echoEmotion", {
            options: choices(TAVUS_ECHO_EMOTION_LABELS),
            hint: (s) => (s.tavus.voiceSource === "ava" ? "Sans effet avec la voix d’Ava." : undefined),
          }),
        ],
      },
      { title: "Langues", fields: [tavus("langues", "languages", { more: "Un code par ligne (fr, en…) ; le premier ouvre la conversation." })] },
    ],
    test: [tavus("premiere-phrase", "streamedLlm", { hint: () => "Prototype. Seulement avec la voix d’Ava." })],
    expert: [
      {
        title: "Durées et fermeture",
        fields: [tavus("duree-max", "maxDurationSeconds"), tavus("absence", "participantAbsentTimeoutSeconds"), tavus("depart", "participantLeftTimeoutSeconds")],
      },
      {
        title: "Image et règles",
        fields: [tavus("sous-titres", "enableClosedCaptions"), tavus("fond-vert", "applyGreenscreen"), tavus("regles-ue", "euPolicy")],
      },
    ],
  },
  anam: {
    about: "Lit le texte d’Ava avec sa propre voix.",
    help: "Anam reçoit le texte d’Ava. L’IA d’Anam est coupée et le micro n’est jamais ouvert chez Anam. L’accueil attend que la vidéo soit prête. Le visage et la voix se choisissent dans le Lab Anam.",
    essential: [
      anam("avatar", "avatarId"),
      anam("voix", "voiceId", { more: "La voix d’Ava n’est pas utilisée. Anam conseille une voix Cartesia Sonic 3.6, ou ElevenLabs v3 conversational ou v4." }),
      anam("modele", "avatarModel", { options: choices(ANAM_AVATAR_MODEL_LABELS) }),
    ],
    fine: [
      {
        title: "Langue et image",
        fields: [
          anam("langue", "languageCode", { more: "Code de langue, par exemple fr." }),
          anam("qualite", "sessionOptions.videoQuality", { options: choices({ high: "Haute (défaut)", auto: "Automatique" }) }),
        ],
      },
      {
        title: "Émotion et style de jeu",
        fields: [
          anam("emotion-visage", "emotionCueMode", { options: choices(ANAM_EMOTION_CUE_MODE_LABELS) }),
          anam("balise-parole", "speakingCue", {
            options: choices(ANAM_CUE_LABELS),
            hint: (s) => (s.anam.emotionCueMode === "fixed" ? "Envoyée au visage pour toute la réplique ; la voix ne change pas." : "Seulement pour une réplique sans intention de jeu."),
          }),
          anam("style-jeu", "directorNotes.mode", { options: choices(ANAM_STYLE_MODE_LABELS), hint: notesUnread }),
          anam("style-pret", "directorNotes.presetStyle", { options: choices(ANAM_PRESET_LABELS), hidden: (s) => s.anam.directorNotes.mode !== "preset" }),
          anam("expressivite", "directorNotes.expressivity", { hidden: (s) => s.anam.directorNotes.mode === "default", blocked: notesUnread }),
        ],
      },
      {
        title: "Attitude décrite en mots",
        fields: [
          anam("attitude-parole", "directorNotes.customStylePrompt", { prompt: 2_000, hidden: (s) => s.anam.directorNotes.mode !== "custom", blocked: notesUnread }),
          anam("attitude-ecoute", "directorNotes.customIdlingStylePrompt", { prompt: 2_000, hidden: (s) => s.anam.directorNotes.mode !== "custom", blocked: notesUnread }),
        ],
      },
    ],
    voice: {
      block: "voiceGenerationOptions",
      choice: anam("moteur-voix", "voiceGenerationOptions.engine", { options: choices(ANAM_VOICE_ENGINE_LABELS) }),
      engines: {
        elevenLabs: {
          label: "ElevenLabs",
          fields: [
            anam("elevenlabs-modele", "voiceGenerationOptions.elevenLabs.model", {
              options: choices(sameLabels(ANAM_ELEVENLABS_MODELS)),
              more: "Expressifs : eleven_v3_conversational (régularité seule), eleven_v4 et eleven_v4_turbo (régularité et fidélité).",
            }),
            anam("elevenlabs-stabilite", "voiceGenerationOptions.elevenLabs.stability"),
            anam("elevenlabs-similarite", "voiceGenerationOptions.elevenLabs.similarityBoost", { blocked: anamStabilityOnly }),
            anam("elevenlabs-vitesse", "voiceGenerationOptions.elevenLabs.speed", { blocked: anamNoStyle }),
            anam("elevenlabs-style", "voiceGenerationOptions.elevenLabs.style", { blocked: anamNoStyle }),
            anam("elevenlabs-presence", "voiceGenerationOptions.elevenLabs.useSpeakerBoost", { blocked: anamNoStyle }),
          ],
        },
        cartesia: {
          label: "Cartesia",
          note: "Pour Sonic 3 et Sonic 3.6. Sonic 3.6, le plus expressif, se choisit par la voix, dans le Lab Anam.",
          fields: [
            anam("cartesia-volume", "voiceGenerationOptions.cartesia.volume"),
            anam("cartesia-vitesse", "voiceGenerationOptions.cartesia.speed"),
            anam("cartesia-emotion", "voiceGenerationOptions.cartesia.emotion", { options: choices(sameLabels(ANAM_CARTESIA_EMOTIONS)) }),
          ],
        },
        fish: { label: "Fish", fields: [anam("fish-volume", "voiceGenerationOptions.fish.volume"), anam("fish-vitesse", "voiceGenerationOptions.fish.speed")] },
      },
    },
    test: [anam("premiere-phrase", "streamedLlm", { hint: () => "En mesure. Coupé par défaut." })],
    expert: [
      {
        title: "Lèvres et voix",
        help: "Réglé dans le navigateur, jamais envoyé à Anam. L’écart mesuré de chaque réplique est gardé dans la partie, pour comparer les modes.",
        fields: [
          anam("synchro-levres", "lipSync.mode", { options: choices(ANAM_LIP_SYNC_LABELS) }),
          anam("decalage-manuel", "lipSync.manualShiftMs", { hidden: (s) => s.anam.lipSync.mode !== "manual" }),
        ],
      },
      {
        title: "Durée et région",
        fields: [
          anam("duree-max", "maxSessionLengthSeconds"),
          anam("region", "sessionOptions.region", { options: choices({ auto: "Automatique (défaut)", eu: "Europe", us: "États-Unis" }) }),
          anam("region-stricte", "sessionOptions.regionPolicy", {
            options: choices({ preferred: "Préférée (défaut)", strict: "Stricte" }),
            hint: (s) => (s.anam.sessionOptions.region === "auto" ? "Sans région choisie : non envoyé." : undefined),
          }),
        ],
      },
      { title: "Ce qu’Anam garde", fields: [anam("garder-video", "sessionOptions.keepRecording"), anam("garder-texte", "sessionOptions.keepTranscripts")] },
    ],
  },
  lemonslice: {
    about: "Anime le visage sur la voix du personnage.",
    help: "Ava garde le micro, l’IA et la voix de ses personnages : chaque réplique est envoyée en son au visage. L’image et le son reviennent par une salle Daily privée. Deux secrets sont nécessaires : LEMONSLICE_API_KEY et DAILY_API_KEY.",
    essential: [
      lemon("agent", "agentId", { more: "Créé sur lemonslice.com ; il passe avant l’image." }),
      lemon("image", "agentImageUrl", { more: "Image publique en https, 368×560 conseillé.", hint: (s) => (s.lemonslice.agentId.trim() ? "Ignorée : l’identifiant du visage est utilisé." : undefined) }),
      lemon("modele", "model", { options: choices(LEMONSLICE_MODEL_LABELS), more: "Flash et CWM-1 : offres Ultra et Entreprise." }),
    ],
    fine: [{
      title: "Attitude décrite en mots",
      fields: [lemon("attitude-parole", "agentPrompt", { prompt: 1_000 }), lemon("attitude-ecoute", "agentIdlePrompt", { prompt: 1_000 })],
    }],
    expert: [
      {
        title: "Durées et fermeture",
        fields: [lemon("inactivite", "idleTimeoutSeconds"), lemon("fin-reponse", "responseDoneTimeoutSeconds"), lemon("duree-max", "roomMaxSeconds", { more: "La salle Daily expire ensuite." })],
      },
      {
        title: "Image",
        fields: [
          lemon("format", "aspectRatio", { options: choices(LEMONSLICE_ASPECT_LABELS), hint: (s) => (lemonSliceAspectRatioSent(s.lemonslice) ? undefined : "Ce modèle n’accepte que 2x3 : non envoyé.") }),
          lemon("recadrer", "editImage", { options: choices(LEMONSLICE_EDIT_LABELS), hint: (s) => (lemonSliceEditImageRead(s.lemonslice) ? undefined : "Lu seulement avec une image et le format 2x3 : non envoyé.") }),
          lemon("cadrage", "editImageVariant", {
            options: choices(LEMONSLICE_VARIANT_LABELS),
            hint: (s) => (lemonSliceEditImageRead(s.lemonslice) && s.lemonslice.editImage === "on" ? undefined : "Non envoyé sans recadrage activé."),
          }),
        ],
      },
      {
        title: "Son et gestes",
        fields: [
          lemon("frequence-audio", "audioSampleRate", { options: [{ value: 16_000, label: "16 kHz (défaut)" }, { value: 24_000, label: "24 kHz" }] }),
          lemon("hochement", "listenAction", { hint: (s) => (lemonSliceActionsAllowed(s.lemonslice) ? "Au plus toutes les 4 secondes." : "Modèle CWM-1 seulement : non envoyé.") }),
        ],
      },
    ],
  },
  nuance: {
    about: "Personnages tout faits, en anglais seulement.",
    help: "Le visage et la voix sont ceux du personnage Nuance choisi : aucune voix d’Ava ne peut partir. Le texte d’Ava part comme une consigne, pas comme une réplique imposée ; en français, il peut être refusé.",
    essential: [
      nuance("persona", "personaId", { options: choices(NUANCE_PERSONA_LABELS) }),
      nuance("pilotage", "drive", {
        options: choices(NUANCE_DRIVE_LABELS),
        hint: (s) => (s.nuance.drive === "native"
          ? "Nuance entend le micro et répond avec ses mots. La réplique d’Ava s’affiche et n’est pas envoyée."
          : "Si Nuance refuse, reformule ou improvise, il est coupé et l’appel passe sur la voix d’Ava."),
      }),
    ],
    fine: [{
      title: "Jeu du visage",
      fields: [nuance("expressivite", "expressiveness", { more: "1 : niveau d’origine du personnage." }), nuance("consigne", "systemPrompt", { prompt: 2_000 })],
    }],
  },
};

export const fieldsOf = (groups: readonly FieldGroup[] = []): AvatarField[] => groups.flatMap(({ fields }) => fields);
/** General identifiers the service cannot open without. */
export function missingIds(provider: StreamingAvatarProviderId, { heygen: h, tavus: t, anam: a, lemonslice: l }: StreamingAvatarSettings): string[] {
  const needs: Record<StreamingAvatarProviderId, Array<[string, string]>> = {
    heygen: [["le visage", h.avatarId], ["la voix", h.voiceId]],
    tavus: [["le visage", t.replicaId], ["le profil Tavus", t.personaId]],
    anam: [["le visage", a.avatarId], ["la voix", a.voiceId]],
    lemonslice: [["le visage ou l’image", l.agentId.trim() || l.agentImageUrl]],
    nuance: [],
  };
  return needs[provider].filter(([, value]) => !value.trim()).map(([name]) => name);
}

export const visibleCount = (fields: readonly AvatarField[], settings: StreamingAvatarSettings) => fields.filter((field) => !field.hidden?.(settings)).length;

/** Overrides of the voice reader: as a call on a computer with the video on, with its own service if it has one. */
export const withVideo = (avatar: StreamingAvatarSettings): EffectiveVoiceOverrides => ({
  avatar,
  configuredOutput: "streaming_avatar",
  deviceServices: { ...getDeviceServices().desktop, output: "avatar" },
});

const DEVICE_NAMES: Record<DeviceClass, string> = { smartphone: "smartphone", tablet: "tablette", desktop: "ordinateur" };

export interface CharacterRoute { service: StreamingAvatarProviderId; /** Named only when the devices with video differ. */ devices: string | null }
/** Services of one character once the global switch is on, resolved per device as in the game. Empty: voice only. */
export function routesOf(avatar: StreamingAvatarSettings, character: SettingCharacter, profile: VoiceProfiles["max"]): CharacterRoute[] {
  const devices = new Map<StreamingAvatarProviderId, string[]>();
  for (const device of DEVICE_CLASSES) {
    const service = describeCurrentEffectiveVoice(device, character, profile, { avatar, configuredOutput: "streaming_avatar" }).avatarProvider;
    if (service) devices.set(service, [...(devices.get(service) ?? []), DEVICE_NAMES[device]]);
  }
  return [...devices].map(([service, names]) => ({ service, devices: devices.size > 1 ? names.join(" et ") : null }));
}

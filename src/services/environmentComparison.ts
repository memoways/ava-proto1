/**
 * Environment comparison (structural work S2, lot 1) — pure, read-only.
 *
 * For production and each sandbox, resolves the effective value of every setting that changes what a
 * player sees or hears, says where it comes from (code default, production, the sandbox's own row, or
 * the environment's published orchestration version), and classifies each field: identical everywhere,
 * different, or a decided exception. Fields once left apart by nature (voice/avatar output, device,
 * language, evaluation base) are compared like the others since the S2-2 alignment. The full field by
 * field check against the reference (sandbox-ulrich) is in environmentReference.ts. Nothing here writes anything.
 *
 * Inventory and sources: docs/plan_configuration_commune.md.
 */
import { ENVIRONMENT_IDS, resolveSettingRows, type EnvironmentId } from "@/services/environmentContext";
import { EXPERIENCE_SETTING_KEYS } from "@/services/experienceSettings";
import { DEFAULT_DIRECTOR_CONFIG, normalizeDirectorConfig } from "@/services/experienceOrchestration";
import {
  defaultQuestionnaireQuestionsSettings,
  extractDefaults,
  getDefaultGameplaySettings,
  getDefaultLLMSettings,
  videoTriggerDefaults,
} from "@/services/settingsService";
import { outputDefaults, streamingAvatarDefaults } from "@/services/streamingAvatar/settings";
import { DEFAULT_ACTIVE_TTS_PROVIDER } from "@/services/tts/providerSettings";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";
import { CHARACTER_VOICES_KEY } from "@/services/tts/characterVoices";
import { VIDEO_SERVICE_LABELS } from "@/services/streamingAvatar/characterIds";
import { TTS_PROVIDER_LABELS, deviceServicesDefaults } from "@/services/deviceServices";
import { defaultLocaleSettings } from "@/services/locale/settings";
import { DEFAULT_SHEET_COMPRESSION } from "@/agents/sheetCompression";
import { normalizeSheetCompressionSettings } from "@/services/characterSheetCompression";
import type { ReferenceReport } from "@/services/environmentReference";
import { EMPTY_SPEECH_PERFORMANCE } from "@/services/tts/speechPerformanceSettings";

/** What a field is about; every nature is compared. */
export type ComparisonNature = "experience" | "output" | "device" | "language" | "evaluation";

export type FieldSource =
  /** `shared`: held by production for every environment; a sandbox row is ignored, as the game does. */
  | { kind: "setting"; key: string; path: readonly string[]; shared?: boolean }
  | { kind: "orchestration"; path: readonly string[] };

export interface ComparedFieldDefinition {
  id: string;
  domain: string;
  label: string;
  /** What the player sees or hears differently. */
  effect: string;
  nature: ComparisonNature;
  source: FieldSource;
  defaultValue: unknown;
  format?: (value: unknown) => string;
  /** Each environment keeps its own value by decision of Ulrich (2026-12-08). */
  exception?: boolean;
  /** About a character the game does not offer yet: no player sees a difference, only the new admin lists it. */
  prepared?: boolean;
  /** Reads a stored value the way the app does (e.g. drops a level equal to the default) before comparing. */
  normalize?: (value: unknown) => unknown;
}

export interface SettingRowInput {
  key: string;
  environment_id: string;
  value: unknown;
  updated_at?: string | null;
}

export interface PublishedVersionInput {
  environment_id: string;
  version_number: number;
  config: unknown;
  published_at?: string | null;
}

/**
 * default: code default; production: inherited from the production row; sandbox: the sandbox's own row;
 * published-version: the environment's published orchestration version.
 */
export type Provenance = "default" | "production" | "sandbox" | "published-version";

export interface EnvironmentValue {
  environmentId: EnvironmentId;
  value: unknown;
  display: string;
  provenance: Provenance;
  /** Orchestration fields: number of the published version read (null: none published). */
  versionNumber: number | null;
  /**
   * The call's local copy (`hydrateExperienceSettings`) keeps a sandbox row whole: a field missing from
   * that row reads the code default there, not production. Set only when that differs from `display`.
   */
  callCopyDisplay: string | null;
}

/** exception: differs, and each environment keeps its own value by decision (never an anomaly). */
export type FieldClassification = "identical" | "different" | "exception";

export interface FieldComparison {
  field: ComparedFieldDefinition;
  values: EnvironmentValue[];
  classification: FieldClassification;
  /** Number of distinct effective values among the compared environments. */
  distinctValues: number;
}

export interface EnvironmentReadCoverage {
  environmentId: EnvironmentId;
  settingRows: number;
  publishedVersion: number | null;
}

export interface EnvironmentComparison {
  fields: FieldComparison[];
  coverage: EnvironmentReadCoverage[];
}

export const NATURE_LABELS: Record<ComparisonNature, string> = {
  experience: "expérience",
  output: "sortie voix ou avatar",
  device: "appareil",
  language: "langue",
  evaluation: "base d'évaluation",
};

export const PROVENANCE_LABELS: Record<Provenance, string> = {
  default: "défaut du code",
  production: "hérité de la production",
  sandbox: "propre à la sandbox",
  "published-version": "version publiée",
};

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** JSON with sorted keys: two equal settings always give the same text. */
export function stableStringify(value: unknown): string {
  if (value === undefined) return "undefined";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function formatValue(value: unknown): string {
  if (value === undefined || value === null) return "—";
  if (typeof value === "boolean") return value ? "oui" : "non";
  if (typeof value === "string") return value === "" ? "(vide)" : value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.length === 0 ? "(aucun)" : value.map(formatValue).join(", ");
  return stableStringify(value);
}

const labelled = (labels: Record<string, string>) => (value: unknown): string =>
  typeof value === "string" && labels[value] ? `${labels[value]} (${value})` : formatValue(value);

/** « Gradium …a1b2c3 · ElevenLabs …d4e5f6 »: enough to tell two IDs apart, never the whole one. */
const tail = (id: unknown) => (typeof id === "string" && id.length > 6 ? `…${id.slice(-6)}` : formatValue(id));

function formatVoiceIds(value: unknown): string {
  const entries = isRecord(value) ? Object.entries(value).filter(([, id]) => typeof id === "string" && id) : [];
  if (entries.length === 0) return "aucune";
  return entries.sort(([a], [b]) => a.localeCompare(b)).map(([engine, id]) => `${TTS_PROVIDER_LABELS[engine as keyof typeof TTS_PROVIDER_LABELS] ?? engine} ${tail(id)}`).join(" · ");
}

function formatVideoIds(value: unknown): string {
  const entries = isRecord(value) ? Object.entries(value).filter(([, fields]) => isRecord(fields) && Object.keys(fields).length > 0) : [];
  if (entries.length === 0) return "aucun";
  return entries.sort(([a], [b]) => a.localeCompare(b)).map(([service, fields]) => `${VIDEO_SERVICE_LABELS[service as keyof typeof VIDEO_SERVICE_LABELS] ?? service} ${Object.values(fields as Record<string, unknown>).map(tail).join(" ")}`).join(" · ");
}

/** The voice and video IDs of « Personnages › Identifiants », the same everywhere: four characters. */
function sharedIdentifierFields(): ComparedFieldDefinition[] {
  return AVA_CHARACTER_REGISTRY.entries.flatMap(({ key, displayName, availability }): ComparedFieldDefinition[] => {
    const of = displayName.startsWith("E") || displayName.startsWith("A") ? `d’${displayName}` : `de ${displayName}`;
    const prepared = availability !== "active";
    const common = { domain: "Identifiants communs", nature: "output" as const, defaultValue: null, prepared };
    return [
      { ...common, id: `ids.voice.${key}`, label: `Voix ${of}`, effect: "identifiants de voix saisis en production, lus partout", source: { kind: "setting", key: CHARACTER_VOICES_KEY, path: [key], shared: true }, format: formatVoiceIds },
      { ...common, id: `ids.video.${key}`, label: `Vidéo ${of}`, effect: "identifiants vidéo saisis en production, lus partout", source: { kind: "setting", key: "ava_streaming_avatar_settings", path: ["characterIds", key], shared: true }, format: formatVideoIds },
    ];
  });
}

const ms = (value: unknown) => (typeof value === "number" ? `${value} ms` : formatValue(value));

function formatCharacterProvider(value: unknown): string {
  if (isRecord(value) && value.sort === "latency") return "le plus rapide (latency)";
  return "routage par défaut";
}

function formatCharacterAvatar(value: unknown): string {
  if (value === "none") return "aucun avatar (none)";
  return typeof value === "string" && value ? value : "fournisseur général";
}

function formatPacing(value: unknown): string {
  if (!isRecord(value)) return "défaut";
  return Object.keys(value).sort().map((character) => {
    const pacing = value[character];
    return isRecord(pacing) ? `${character} : éclats ${formatValue(pacing.flares)}` : `${character} : ${formatValue(pacing)}`;
  }).join(" · ");
}

function formatSheetCompression(value: unknown): string {
  if (!isRecord(value) || Object.keys(value).length === 0) return `${DEFAULT_SHEET_COMPRESSION} pour tous (défaut)`;
  return Object.keys(value).sort().map((character) => `${character} : ${formatValue(value[character])}`).join(" · ");
}

function formatComplementaryQuestions(value: unknown): string {
  if (!isRecord(value)) return "aucune";
  const count = Object.values(value).reduce<number>((total, list) => total + (Array.isArray(list) ? list.length : 0), 0);
  return count === 0 ? "aucune" : `${count} question${count > 1 ? "s" : ""} en plus`;
}

function formatEvalDatabase(value: unknown): string {
  return typeof value === "string" && value ? `…${value.slice(-6)}` : "aucune";
}

// ---------------------------------------------------------------------------
// Inventory — see docs/plan_configuration_commune.md (§ Inventaire)
// ---------------------------------------------------------------------------

/** Same key as `EVAL_NOTION_SETTING_KEY` (evalJudgePipeline), kept here to avoid loading the judge pipeline. */
export const EVAL_DATABASE_SETTING_KEY = "ava_eval_notion_database_id";

const setting = (key: string, ...path: string[]): FieldSource => ({ kind: "setting", key, path });
const orchestration = (...path: string[]): FieldSource => ({ kind: "orchestration", path });

export function comparedFields(): ComparedFieldDefinition[] {
  const llm = getDefaultLLMSettings();
  const gameplay = getDefaultGameplaySettings();
  const director = normalizeDirectorConfig(DEFAULT_DIRECTOR_CONFIG);
  const placement = labelled({ during: "Pendant la parole", after: "Après la réplique", cue: "À la phrase repère" });
  const outputMode = labelled({ tts: "Voix seule", streaming_avatar: "Avatar vidéo" });
  const deviceOutput = labelled({ settings: "Réglage général", voice: "Voix seule", avatar: "Avatar vidéo" });
  const localeStatus = labelled({ public: "Public", sandbox: "Sandbox seulement", closed: "Fermée" });
  const locales = defaultLocaleSettings();

  const fields: ComparedFieldDefinition[] = [
    // Sortie
    { id: "output.mode", domain: "Sortie", label: "Sortie de l'appel", effect: "visage animé ou voix seule ; coût vidéo", nature: "output", source: setting("ava_output_settings", "mode"), defaultValue: outputDefaults.mode, format: outputMode },
    { id: "avatar.provider", domain: "Sortie", label: "Fournisseur d'avatar général", effect: "visage et voix de l'avatar", nature: "output", source: setting("ava_streaming_avatar_settings", "activeProvider"), defaultValue: streamingAvatarDefaults.activeProvider },
    { id: "avatar.max", domain: "Sortie", label: "Avatar de Max", effect: "fournisseur propre à Max (sinon le général)", nature: "output", source: setting("ava_streaming_avatar_settings", "characterLinks", "max", "provider"), defaultValue: null, format: formatCharacterAvatar },
    { id: "avatar.emma", domain: "Sortie", label: "Avatar d'Emma", effect: "fournisseur propre à Emma (sinon le général)", nature: "output", source: setting("ava_streaming_avatar_settings", "characterLinks", "emma", "provider"), defaultValue: null, format: formatCharacterAvatar },
    { id: "avatar.ava", domain: "Sortie", label: "Avatar d'Ava", effect: "préparé : pas de visage vidéo pour Ava", nature: "output", source: setting("ava_streaming_avatar_settings", "characterLinks", "ava", "provider"), defaultValue: null, format: formatCharacterAvatar, prepared: true },
    { id: "avatar.leo", domain: "Sortie", label: "Avatar de Léo", effect: "préparé : pas de visage vidéo pour Léo", nature: "output", source: setting("ava_streaming_avatar_settings", "characterLinks", "leo", "provider"), defaultValue: null, format: formatCharacterAvatar, prepared: true },
    { id: "avatar.tavusMaxDuration", domain: "Sortie", label: "Durée maximale Tavus", effect: "l'appel vidéo Tavus s'arrête au-delà", nature: "output", source: setting("ava_streaming_avatar_settings", "tavus", "maxDurationSeconds"), defaultValue: streamingAvatarDefaults.tavus.maxDurationSeconds, format: (v) => (typeof v === "number" ? `${v} s` : formatValue(v)) },
    { id: "tts.provider", domain: "Sortie", label: "Moteur de voix", effect: "timbre et diction en voix seule", nature: "output", source: setting("ava_tts_active_provider", "provider"), defaultValue: DEFAULT_ACTIVE_TTS_PROVIDER },

    // Cadre et Game Master — published orchestration version
    { id: "frame.enabled", domain: "Cadre et Game Master", label: "Cadre bénévole des personnages", effect: "sans lui, le personnage ne reçoit ni le rôle de bénévole, ni film vu / pas vu, ni la posture", nature: "experience", source: orchestration("frame", "enabled"), defaultValue: false },
    { id: "gm.mode", domain: "Cadre et Game Master", label: "Mode du Game Master", effect: "consignes du Game Master au personnage", nature: "experience", source: orchestration("editor", "gmMode"), defaultValue: director.editor.gmMode },
    { id: "gm.timeCues", domain: "Cadre et Game Master", label: "Repères de temps au personnage", effect: "le personnage sait depuis combien de temps l'appel dure", nature: "experience", source: orchestration("editor", "characterTimeCues"), defaultValue: director.editor.characterTimeCues },
    { id: "gm.allowCinematics", domain: "Cadre et Game Master", label: "Cinématiques permises au Game Master", effect: "le Game Master peut lancer une vidéo", nature: "experience", source: orchestration("editor", "allowCinematics"), defaultValue: director.editor.allowCinematics },
    { id: "gm.activeCharacters", domain: "Cadre et Game Master", label: "Personnages joignables", effect: "personnages proposés au joueur", nature: "experience", source: orchestration("activeCharacters"), defaultValue: director.activeCharacters },
    { id: "llm.gmModel", domain: "Cadre et Game Master", label: "Modèle du Game Master", effect: "qualité et délai des consignes", nature: "experience", source: setting("ava_llm_settings", "LLM_MODEL_GM"), defaultValue: llm.LLM_MODEL_GM },

    // Réplique
    { id: "llm.model", domain: "Réplique", label: "Modèle du personnage", effect: "manière de répondre", nature: "experience", source: setting("ava_llm_settings", "LLM_MODEL"), defaultValue: llm.LLM_MODEL },
    { id: "llm.maxTokens", domain: "Réplique", label: "Longueur maximale d'une réplique (jetons)", effect: "une limite basse peut couper un récit développé", nature: "experience", source: setting("ava_llm_settings", "LLM_MAX_TOKENS"), defaultValue: llm.LLM_MAX_TOKENS },
    { id: "llm.temperature", domain: "Réplique", label: "Température du personnage", effect: "variété des répliques", nature: "experience", source: setting("ava_llm_settings", "LLM_TEMPERATURE"), defaultValue: llm.LLM_TEMPERATURE },
    { id: "llm.characterProvider", domain: "Réplique", label: "Fournisseur du modèle du personnage", effect: "délai avant la réponse", nature: "experience", source: setting("ava_llm_settings", "LLM_CHARACTER_PROVIDER"), defaultValue: llm.LLM_CHARACTER_PROVIDER, format: formatCharacterProvider },
    { id: "prompt.variant", domain: "Réplique", label: "Version de la consigne du personnage", effect: "consigne envoyée au modèle", nature: "experience", source: setting("ava_gameplay_settings", "MAX_PROMPT_VARIANT"), defaultValue: gameplay.MAX_PROMPT_VARIANT },
    { id: "prompt.sheetCompression", domain: "Réplique", label: "Fiche envoyée (compression)", effect: "part de la fiche Notion reçue par le personnage", nature: "experience", source: setting("ava_character_sheet_compression", "byCharacter"), defaultValue: {}, format: formatSheetCompression, normalize: (v) => normalizeSheetCompressionSettings({ byCharacter: v }).byCharacter },
    { id: "prompt.referenceLines", domain: "Réplique", label: "Répliques de référence montrées au personnage", effect: "façon de parler, en français", nature: "experience", source: setting("ava_reference_lines", "enabled"), defaultValue: false },
    { id: "speech.performanceEnabled", domain: "Réplique", label: "États de parole (voix)", effect: "la voix suit l'état du personnage", nature: "experience", source: setting("ava_speech_performance", "enabled"), defaultValue: EMPTY_SPEECH_PERFORMANCE.enabled },
    { id: "speech.pacing", domain: "Réplique", label: "Rythme des émotions par personnage", effect: "intensité de la voix", nature: "experience", source: setting("ava_speech_performance", "pacing"), defaultValue: null, format: formatPacing },

    // Souvenirs
    { id: "rag.fusion", domain: "Souvenirs", label: "Recherche fusionnée (question + contexte)", effect: "souvenirs plus justes, un peu plus de délai", nature: "experience", source: setting("ava_gameplay_settings", "RAG_QUERY_FUSION"), defaultValue: gameplay.RAG_QUERY_FUSION },
    { id: "rag.retrieveK", domain: "Souvenirs", label: "Vivier de souvenirs cherchés", effect: "nombre de candidats avant tri", nature: "experience", source: setting("ava_gameplay_settings", "RAG_RETRIEVE_K"), defaultValue: gameplay.RAG_RETRIEVE_K },
    { id: "rag.topK", domain: "Souvenirs", label: "Souvenirs donnés au personnage", effect: "matière disponible pour répondre", nature: "experience", source: setting("ava_gameplay_settings", "RAG_TOP_K"), defaultValue: gameplay.RAG_TOP_K },

    // Extraits du film
    { id: "extracts.enabled", domain: "Extraits du film", label: "Extraits actifs", effect: "le joueur voit des extraits du film", nature: "experience", source: setting("ava_extract_settings", "ENABLED"), defaultValue: extractDefaults.ENABLED },
    { id: "extracts.placement", domain: "Extraits du film", label: "Moment de l'extrait", effect: "« À la phrase repère » évite l'extrait qui précède la phrase qui l'appelle", nature: "experience", source: setting("ava_extract_settings", "PLACEMENT"), defaultValue: extractDefaults.PLACEMENT, format: placement },
    { id: "extracts.between", domain: "Extraits du film", label: "Espacement des extraits (tours)", effect: "fréquence des extraits", nature: "experience", source: setting("ava_extract_settings", "MIN_TURNS_BETWEEN"), defaultValue: extractDefaults.MIN_TURNS_BETWEEN },
    { id: "extracts.beforeFirst", domain: "Extraits du film", label: "Tours avant le premier extrait", effect: "début des extraits", nature: "experience", source: setting("ava_extract_settings", "MIN_TURNS_BEFORE_FIRST"), defaultValue: extractDefaults.MIN_TURNS_BEFORE_FIRST },

    // Cinématiques
    { id: "cinematics.enabled", domain: "Cinématiques", label: "Cinématiques actives", effect: "le joueur voit des cinématiques", nature: "experience", source: setting("ava_video_trigger_settings", "ENABLED"), defaultValue: videoTriggerDefaults.ENABLED },
    { id: "cinematics.presentation", domain: "Cinématiques", label: "Présentation", effect: "« overlay » : pendant la réplique ; « interrupt » : l'appel s'arrête", nature: "experience", source: setting("ava_video_trigger_settings", "PRESENTATION"), defaultValue: videoTriggerDefaults.PRESENTATION },
    { id: "cinematics.cueAligned", domain: "Cinématiques", label: "Calage sur la phrase repère", effect: "la vidéo démarre à la phrase qu'elle illustre", nature: "experience", source: setting("ava_video_trigger_settings", "OVERLAY_CUE_ALIGNED"), defaultValue: videoTriggerDefaults.OVERLAY_CUE_ALIGNED },
    { id: "cinematics.between", domain: "Cinématiques", label: "Espacement des cinématiques (tours)", effect: "fréquence des vidéos", nature: "experience", source: setting("ava_video_trigger_settings", "MIN_TURNS_BETWEEN"), defaultValue: videoTriggerDefaults.MIN_TURNS_BETWEEN },
    { id: "cinematics.beforeFirst", domain: "Cinématiques", label: "Tours avant la première cinématique", effect: "début des vidéos", nature: "experience", source: setting("ava_video_trigger_settings", "MIN_TURNS_BEFORE_FIRST"), defaultValue: videoTriggerDefaults.MIN_TURNS_BEFORE_FIRST },
    { id: "cinematics.muteSmartphone", domain: "Cinématiques", label: "Cinématiques muettes sur téléphone", effect: "son des vidéos au téléphone", nature: "experience", source: setting("ava_video_trigger_settings", "MUTE_CINEMATICS_ON_SMARTPHONE"), defaultValue: videoTriggerDefaults.MUTE_CINEMATICS_ON_SMARTPHONE },
    { id: "cinematics.ambiance", domain: "Cinématiques", label: "Lien d'ambiance (émotion, enjeu)", effect: "plus de vidéos, moins littérales ; sans effet si « Souvenir raconté » ou « L'image suit le moment raconté » est allumé", nature: "experience", source: setting("ava_video_trigger_settings", "AMBIANCE_LINK"), defaultValue: videoTriggerDefaults.AMBIANCE_LINK },
    { id: "cinematics.memoryLink", domain: "Cinématiques", label: "Souvenir raconté, chronologie, ambiance", effect: "la vidéo du souvenir raconté d'abord, jamais plus tard que le récit", nature: "experience", source: setting("ava_video_trigger_settings", "MEMORY_LINK"), defaultValue: videoTriggerDefaults.MEMORY_LINK },
    { id: "cinematics.toldMoment", domain: "Cinématiques", label: "L'image suit le moment raconté", effect: "extrait puis cinématique du moment raconté ; sinon aucune image ; images générales seulement si rien n'est raconté", nature: "experience", source: setting("ava_video_trigger_settings", "TOLD_MOMENT"), defaultValue: videoTriggerDefaults.TOLD_MOMENT },
    { id: "cinematics.toldFallback", domain: "Cinématiques", label: "Moment sans image : repli", effect: "après 3 échanges sans cinématique, une image générale redevient possible pendant un récit (image suit le moment raconté allumé)", nature: "experience", source: setting("ava_video_trigger_settings", "TOLD_MOMENT_FALLBACK"), defaultValue: videoTriggerDefaults.TOLD_MOMENT_FALLBACK },
    { id: "cinematics.recountSpacing", domain: "Cinématiques", label: "Écart plus court pendant un récit", effect: "plus de cinématiques quand le personnage continue le même moment", nature: "experience", source: setting("ava_video_trigger_settings", "RECOUNT_SPACING"), defaultValue: videoTriggerDefaults.RECOUNT_SPACING },
    { id: "cinematics.recountBetween", domain: "Cinématiques", label: "Tours entre deux plans du même récit", effect: "fréquence pendant un récit (écart plus court allumé)", nature: "experience", source: setting("ava_video_trigger_settings", "MIN_TURNS_BETWEEN_RECOUNT"), defaultValue: videoTriggerDefaults.MIN_TURNS_BETWEEN_RECOUNT },
    { id: "cinematics.unseenBalance", domain: "Cinématiques", label: "Film pas vu : les extraits d'abord", effect: "moins de cinématiques, jamais trop d'avance sur les extraits", nature: "experience", source: setting("ava_video_trigger_settings", "UNSEEN_BALANCE"), defaultValue: videoTriggerDefaults.UNSEEN_BALANCE },
    { id: "cinematics.unseenAhead", domain: "Cinématiques", label: "Cinématiques d'avance sur les extraits", effect: "début et nombre des cinématiques, film pas vu (extraits d'abord allumé)", nature: "experience", source: setting("ava_video_trigger_settings", "UNSEEN_CINEMATICS_AHEAD"), defaultValue: videoTriggerDefaults.UNSEEN_CINEMATICS_AHEAD },
    { id: "cinematics.unseenAfterVideo", domain: "Cinématiques", label: "Tours après une vidéo, extrait compris", effect: "espacement des cinématiques, film pas vu (extraits d'abord allumé)", nature: "experience", source: setting("ava_video_trigger_settings", "UNSEEN_MIN_TURNS_AFTER_VIDEO"), defaultValue: videoTriggerDefaults.UNSEEN_MIN_TURNS_AFTER_VIDEO },
    { id: "cinematics.preload", domain: "Cinématiques", label: "Préparer les vidéos pendant le choix", effect: "la vidéo choisie apparaît plus vite", nature: "experience", source: setting("ava_video_trigger_settings", "PRELOAD"), defaultValue: videoTriggerDefaults.PRELOAD },
    { id: "cinematics.liveTestMode", domain: "Cinématiques", label: "Mode test cinématiques", effect: "note 0 à 5 en direct pendant chaque cinématique et chaque extrait, bandeau en jeu", nature: "experience", source: setting("ava_video_trigger_settings", "LIVE_TEST_MODE"), defaultValue: videoTriggerDefaults.LIVE_TEST_MODE },
    { id: "cinematics.smartphoneMode", domain: "Cinématiques", label: "Format des vidéos sur téléphone", effect: "image entière, portrait ou paysage", nature: "experience", source: setting("ava_video_trigger_settings", "SMARTPHONE_VIDEO_MODE"), defaultValue: videoTriggerDefaults.SMARTPHONE_VIDEO_MODE },

    // Parole et écoute
    { id: "voice.endOfSpeech", domain: "Parole et écoute", label: "Fin de parole (mains libres)", effect: "silence avant que le personnage réponde", nature: "experience", source: setting("ava_gameplay_settings", "VOICE_HANDS_FREE", "endOfSpeechMs"), defaultValue: gameplay.VOICE_HANDS_FREE.endOfSpeechMs, format: ms },
    { id: "voice.endOfSpeechFrom", domain: "Parole et écoute", label: "Silence compté depuis", effect: "fin de la voix ou dernier mot reconnu", nature: "experience", source: setting("ava_gameplay_settings", "VOICE_HANDS_FREE", "endOfSpeechFrom"), defaultValue: gameplay.VOICE_HANDS_FREE.endOfSpeechFrom ?? "words" },
    { id: "voice.hesitation", domain: "Parole et écoute", label: "Délai en plus sur une hésitation", effect: "le joueur peut hésiter sans être coupé", nature: "experience", source: setting("ava_gameplay_settings", "VOICE_HANDS_FREE", "hesitationExtraMs"), defaultValue: gameplay.VOICE_HANDS_FREE.hesitationExtraMs, format: ms },
    { id: "voice.streamedLlm", domain: "Parole et écoute", label: "Voix pendant la génération", effect: "voix seule : la voix démarre avant la fin de la réponse", nature: "experience", source: setting("ava_gameplay_settings", "VOICE_STREAMED_LLM"), defaultValue: gameplay.VOICE_STREAMED_LLM },
    { id: "voice.incrementalOutput", domain: "Parole et écoute", label: "Sortie vocale incrémentale", effect: "la voix démarre phrase par phrase", nature: "experience", source: setting("ava_gameplay_settings", "VOICE_INCREMENTAL_OUTPUT"), defaultValue: gameplay.VOICE_INCREMENTAL_OUTPUT },

    // Appel
    { id: "call.duration", domain: "Appel", label: "Durée de l'expérience", effect: "fin automatique", nature: "experience", source: setting("ava_gameplay_settings", "TIMEOUT_SECONDS"), defaultValue: gameplay.TIMEOUT_SECONDS, format: (v) => (typeof v === "number" ? `${v} s` : formatValue(v)) },
    { id: "call.shortcut", domain: "Appel", label: "Échanges avant le raccourci d'appel", effect: "quand le joueur peut appeler l'autre personnage", nature: "experience", source: setting("ava_gameplay_settings", "CALL_SHORTCUT_AFTER_EXCHANGES"), defaultValue: gameplay.CALL_SHORTCUT_AFTER_EXCHANGES },
    { id: "call.whoIsWho", domain: "Appel", label: "Panneau « Qui est qui ? »", effect: "le joueur peut ouvrir la liste des familles", nature: "experience", source: setting("ava_gameplay_settings", "SHOW_WHO_IS_WHO"), defaultValue: gameplay.SHOW_WHO_IS_WHO },

    // Questionnaire
    { id: "questionnaire.show", domain: "Questionnaire", label: "Questionnaire après l'expérience", effect: "le joueur répond à des questions", nature: "experience", source: setting("ava_gameplay_settings", "SHOW_QUESTIONNAIRE"), defaultValue: gameplay.SHOW_QUESTIONNAIRE },
    { id: "questionnaire.mode", domain: "Questionnaire", label: "Forme du questionnaire", effect: "formulaire ou conversation", nature: "experience", source: setting("ava_gameplay_settings", "QUESTIONNAIRE_MODE"), defaultValue: gameplay.QUESTIONNAIRE_MODE },
    { id: "questionnaire.complementary", domain: "Questionnaire", label: "Questions complémentaires", effect: "questions posées en plus", nature: "experience", source: setting("ava_questionnaire_questions", "complementary"), defaultValue: null, format: formatComplementaryQuestions, exception: true },
    { id: "questionnaire.videoQuestions", domain: "Questionnaire", label: "Questions sur les vidéos vues", effect: "nombre au plus, à la place de la relance d'immersion", nature: "experience", source: setting("ava_questionnaire_questions", "videoQuestions"), defaultValue: defaultQuestionnaireQuestionsSettings().videoQuestions, exception: true },

    // Appareils
    ...(["smartphone", "tablet", "desktop"] as const).map((device): ComparedFieldDefinition => ({
      id: `device.${device}`, domain: "Appareils", label: { smartphone: "Téléphone", tablet: "Tablette", desktop: "Ordinateur" }[device],
      effect: "sortie utilisée sur cet appareil", nature: "device", source: setting("ava_device_services", device, "output"),
      defaultValue: deviceServicesDefaults[device].output, format: deviceOutput,
    })),

    // Langues
    ...Object.keys(locales).sort().map((locale): ComparedFieldDefinition => ({
      id: `locale.${locale}`, domain: "Langues", label: `Langue ${locale.toUpperCase()}`, effect: "langue proposée au joueur",
      nature: "language", source: setting("ava_locale_settings", locale), defaultValue: locales[locale as keyof typeof locales], format: localeStatus,
    })),

    ...sharedIdentifierFields(),

    // Évaluation
    { id: "evaluation.database", domain: "Évaluation", label: "Base Notion d'évaluation", effect: "où vont les notes du juge", nature: "evaluation", source: setting(EVAL_DATABASE_SETTING_KEY, "id"), defaultValue: null, format: formatEvalDatabase },
  ];
  return fields;
}

// ---------------------------------------------------------------------------
// Resolution
// ---------------------------------------------------------------------------

function getPath(value: unknown, path: readonly string[]): unknown {
  let current: unknown = value;
  for (const segment of path) {
    if (!isRecord(current)) return undefined;
    current = current[segment];
  }
  return current;
}

function hasTopField(row: SettingRowInput | undefined, field: string): boolean {
  return !!row && isRecord(row.value) && Object.prototype.hasOwnProperty.call(row.value, field);
}

const CALL_COPY_KEYS = new Set<string>(EXPERIENCE_SETTING_KEYS);

function resolveSettingField(
  field: ComparedFieldDefinition,
  source: Extract<FieldSource, { kind: "setting" }>,
  rows: readonly SettingRowInput[],
  environmentId: EnvironmentId,
): Omit<EnvironmentValue, "environmentId"> {
  const format = field.format ?? formatValue;
  const keyRows = rows.filter((row) => row.key === source.key && isRecord(row.value));
  const prodRow = keyRows.find((row) => row.environment_id === "prod");
  const ownRow = environmentId === "prod" || source.shared ? undefined : keyRows.find((row) => row.environment_id === environmentId);
  // Same rule as every admin load: code defaults ← production ← sandbox, top-level field by field.
  const resolved = resolveSettingRows(
    keyRows.filter((row) => row === prodRow || row === ownRow) as Array<{ environment_id: EnvironmentId; value: Record<string, unknown> }>,
    environmentId,
    {} as Record<string, unknown>,
  );
  const top = source.path[0];
  const raw = getPath(resolved, source.path);
  let provenance: Provenance = "default";
  if (raw !== undefined) provenance = hasTopField(ownRow, top) ? "sandbox" : hasTopField(prodRow, top) ? "production" : "default";
  const normalize = field.normalize ?? ((v: unknown) => v);
  const value = normalize(raw === undefined ? field.defaultValue : raw);
  const display = format(value);

  let callCopyDisplay: string | null = null;
  if (CALL_COPY_KEYS.has(source.key) && ownRow && !hasTopField(ownRow, top) && hasTopField(prodRow, top)) {
    const copyDisplay = format(normalize(field.defaultValue));
    if (copyDisplay !== display) callCopyDisplay = copyDisplay;
  }
  return { value, display, provenance, versionNumber: null, callCopyDisplay };
}

function resolveOrchestrationField(
  field: ComparedFieldDefinition,
  source: Extract<FieldSource, { kind: "orchestration" }>,
  version: PublishedVersionInput | undefined,
): Omit<EnvironmentValue, "environmentId"> {
  const format = field.format ?? formatValue;
  const stored = version ? getPath(version.config, source.path) : undefined;
  const normalized = getPath(normalizeDirectorConfig((isRecord(version?.config) ? version?.config : null) as never), source.path);
  const value = normalized === undefined ? field.defaultValue : normalized;
  return {
    value,
    display: format(value),
    provenance: stored === undefined ? "default" : "published-version",
    versionNumber: version?.version_number ?? null,
    callCopyDisplay: null,
  };
}

export function compareEnvironments(
  rows: readonly SettingRowInput[],
  publishedVersions: readonly PublishedVersionInput[],
  options: { fields?: readonly ComparedFieldDefinition[]; environments?: readonly EnvironmentId[] } = {},
): EnvironmentComparison {
  const fields = options.fields ?? comparedFields();
  const environments = options.environments ?? ENVIRONMENT_IDS;
  const versionFor = (environmentId: EnvironmentId) =>
    publishedVersions
      .filter((version) => version.environment_id === environmentId)
      .sort((a, b) => b.version_number - a.version_number)[0];

  const comparisons = fields.map((field): FieldComparison => {
    const values = environments.map((environmentId): EnvironmentValue => ({
      environmentId,
      ...(field.source.kind === "setting"
        ? resolveSettingField(field, field.source, rows, environmentId)
        : resolveOrchestrationField(field, field.source, versionFor(environmentId))),
    }));
    const distinctValues = new Set(values.map((entry) => stableStringify(entry.value))).size;
    const classification: FieldClassification = distinctValues <= 1 ? "identical" : field.exception ? "exception" : "different";
    return { field, values, classification, distinctValues };
  });

  return {
    fields: comparisons,
    coverage: environments.map((environmentId) => ({
      environmentId,
      settingRows: rows.filter((row) => row.environment_id === environmentId).length,
      publishedVersion: versionFor(environmentId)?.version_number ?? null,
    })),
  };
}

const CLASSIFICATION_ORDER: Record<FieldClassification, number> = { different: 0, exception: 1, identical: 2 };

/** Differences first, then decided exceptions, then identical fields; inventory order inside each. */
export function sortForDisplay(comparisons: readonly FieldComparison[]): FieldComparison[] {
  return comparisons
    .map((comparison, index) => ({ comparison, index }))
    .sort((a, b) => CLASSIFICATION_ORDER[a.comparison.classification] - CLASSIFICATION_ORDER[b.comparison.classification] || a.index - b.index)
    .map(({ comparison }) => comparison);
}

/** Environments the read returned nothing for: an RLS-blocked SELECT gives zero rows without an error. */
export function unreadableEnvironments(coverage: readonly EnvironmentReadCoverage[]): EnvironmentId[] {
  return coverage.filter((entry) => entry.settingRows === 0 && entry.publishedVersion === null).map((entry) => entry.environmentId);
}

/** Group and path of a field in the reference report (environmentReference.ts). */
export function referenceLocation(source: FieldSource): [groupId: string, path: string] {
  return source.kind === "setting"
    ? [`setting:${source.key}`, source.path.join(".")]
    : ["orchestration", `config.${source.path.join(".")}`];
}

export interface EnvironmentGaps {
  /** Settings the player sees or hears differently, with both values. */
  visible: Array<{ id: string; label: string; effect: string; wanted: string; actual: string }>;
  /** Every other field off the reference, counted per group. */
  technical: Array<{ title: string; count: number }>;
}

/** What separates an environment from the one to follow. Decided exceptions are left out of both lists. */
export function environmentGaps(
  fields: readonly FieldComparison[],
  report: ReferenceReport,
  environmentId: EnvironmentId,
  referenceId: EnvironmentId,
): EnvironmentGaps {
  const played = fields.filter(({ field }) => !field.prepared);
  const visible = played.filter(({ field }) => !field.exception).flatMap(({ field, values }) => {
    const wanted = values.find((entry) => entry.environmentId === referenceId);
    const actual = values.find((entry) => entry.environmentId === environmentId);
    if (!wanted || !actual || stableStringify(wanted.value) === stableStringify(actual.value)) return [];
    return [{ id: field.id, label: field.label, effect: field.effect, wanted: wanted.display, actual: actual.display }];
  });
  const named = played.map(({ field }) => referenceLocation(field.source));
  const technical = report.groups.flatMap((group) => {
    const count = group.rows.filter((row) => !row.exception
      && row.cells.some((cell) => cell.environmentId === environmentId && cell.status !== "same")
      && !named.some(([groupId, path]) => groupId === group.id && (row.path === path || row.path.startsWith(`${path}.`)))).length;
    return count > 0 ? [{ title: group.title, count }] : [];
  });
  return { visible, technical };
}

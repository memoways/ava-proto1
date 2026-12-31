import type { RuntimeCharacter } from "@/types/conversationMemory";
import { supabase } from "@/integrations/supabase/client";
import { ensureGameAuth } from "@/services/gameAuth";
import type { ExperienceDirectorConfig } from "@/types";
import { getActiveEnvironment } from "@/services/environmentContext";
import { characterVoice, getCharacterVoices } from "@/services/tts/characterVoices";
import type { TTSProviderId } from "@/services/tts/types";
import { normalizeExperienceFrameConfig } from "@/services/experienceFrame";
import { AVA_CHARACTER_REGISTRY, foldCharacterName } from "@/services/characterRegistry";
import { normalizeRugosite } from "@/services/speechRugosity";
import { normalizeGmMode } from "@/services/gmSpeechGuidance";
import { normalizePriorityLevels } from "@/services/gmPriorities";
import { normalizeStateProfile, type CharacterStateProfile } from "@/services/characterState";

/** Personnages activables : ceux marqués actifs dans le registre central. */
export function registryActiveCharacterKeys(): string[] {
  return AVA_CHARACTER_REGISTRY.entries.filter((entry) => entry.availability === "active").map((entry) => entry.key);
}

/** What a version without a list offers. Ava and Léo are only offered by a version that names them. */
const UNLISTED_ACTIVE_CHARACTERS = ["max", "emma"];

export function normalizeActiveCharacters(raw: unknown): string[] {
  const allowed = registryActiveCharacterKeys();
  const picked = Array.isArray(raw) ? allowed.filter((key) => raw.includes(key)) : [];
  return picked.length ? picked : allowed.filter((key) => UNLISTED_ACTIVE_CHARACTERS.includes(key));
}

/**
 * Characters listed by the version of the Game Master a new session would get, for the choice screen before any
 * session exists. Null when it cannot be read: nobody is opened on a guess.
 */
export async function fetchPublishedActiveCharacters(): Promise<string[] | null> {
  try {
    await ensureGameAuth();
    const { data, error } = await supabase.rpc("get_published_active_characters" as never, {
      p_environment_id: getActiveEnvironment(),
    } as never);
    if (error) throw error;
    const list = data as unknown;
    return Array.isArray(list) ? normalizeActiveCharacters(list) : null;
  } catch (error) {
    console.warn("[orchestration] published characters not read", error);
    return null;
  }
}

export type { ExperienceDirectorConfig } from "@/types";

export interface ExperienceOrchestrationVersion {
  id: string;
  version_number: number;
  status: "draft" | "published" | "archived";
  name: string;
  prompt: string;
  config: ExperienceDirectorConfig;
  source_version_id: string | null;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  environment_id: string;
}

export interface CharacterRuntimeProfile {
  id: string;
  character_key: string;
  display_name: string;
  enabled: boolean;
  notion_character_id: string | null;
  opening_line: string | null;
  portrait_url: string | null;
  tts_provider: string | null;
  tts_voice_id: string | null;
  prompt_validated: boolean;
  rag_validated: boolean;
  qualitative_tests_validated: boolean;
  knowledge_isolation_validated: boolean;
  /** Rugosité de parole 0–3 (0 = comportement actuel). */
  rugosite: number;
  /** Lot D — raw `state_profile` jsonb (null before configuration); read it with normalizeStateProfile. */
  state_profile?: unknown;
  updated_at: string;
  environment_id: string;
}

export interface PinnedDirectorRuntime {
  versionId: string | null;
  versionNumber: number | null;
  prompt: string | null;
  config: ExperienceDirectorConfig | null;
}

/** Repris de l'ancienne fiche Notion « Game Master » (archivée), réécrit pour le cadre actuel. */
export const DEFAULT_PROJECT_CONTEXT = `« Où est Ava ? » est une expérience narrative vocale : le joueur appelle, à distance, un membre de la famille Munz : Max, Emma, ou leurs enfants Ava et Léo. Ava s'est perdue hier dans la forêt ; elle a été retrouvée et toute la famille est rentrée chez elle, sauf Mona, l'aînée. Plusieurs personnages peuvent être joignables ; chacun ne sait que ce que sa fiche lui donne.
Le Game Master est invisible : il ne parle jamais au joueur, il oriente le personnage actif au tour suivant.
Le joueur habite une scène, pas une interface : tout reste diégétique, jamais de méta sur l'IA ou la technique.
Principes : une idée et une question à la fois ; ne pas expliquer le monde, le faire vivre ; « oui, et… » plutôt que bloquer ; révéler par petites marches, un mystère à la fois ; laisser des silences.
Le détail du monde narratif vient de la recherche documentaire ; ne pas l'inventer.`;

export const DEFAULT_OPEN_QUESTIONS: string[] = [
  "Le joueur parle du film qu'il a vu : le personnage le connaît-il, et comment y réagit-il ?",
  "Le joueur demande qui il est censé être ou pourquoi il appelle.",
];

export const DEFAULT_DIRECTOR_CONFIG: ExperienceDirectorConfig = {
  schemaVersion: 2,
  directorTimeoutMs: 12_000,
  editor: {
    tone: "balanced",
    guidanceLength: "balanced",
    priorityLevels: { narrative_continuity: 2, player_engagement: 2, safety: 2, pace: 2 },
    allowCinematics: true,
    gmMode: "full",
    characterTimeCues: true,
    customInstructions: "",
    projectContext: DEFAULT_PROJECT_CONTEXT,
    openQuestions: DEFAULT_OPEN_QUESTIONS,
    guardrails: { falseStatusGuidance: true, derailTolerance: "medium", opennessPace: "balanced" },
  },
};

export const PROJECT_CONTEXT_MAX_CHARS = 1500;
export const OPEN_QUESTION_MAX_CHARS = 200;
export const OPEN_QUESTIONS_MAX = 8;

function normalizeGuardrails(raw: unknown): ExperienceDirectorConfig["editor"]["guardrails"] {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    falseStatusGuidance: value.falseStatusGuidance !== false,
    derailTolerance: value.derailTolerance === "low" || value.derailTolerance === "high" ? value.derailTolerance : "medium",
    opennessPace: value.opennessPace === "slow" || value.opennessPace === "fast" ? value.opennessPace : "balanced",
  };
}

function normalizeOpenQuestions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return DEFAULT_OPEN_QUESTIONS;
  // Lignes conservées telles quelles pendant la saisie ; les vides sont ignorées à la construction du prompt.
  return raw.map((item) => String(item).slice(0, OPEN_QUESTION_MAX_CHARS)).slice(0, OPEN_QUESTIONS_MAX);
}

export function normalizeDirectorConfig(value: Partial<ExperienceDirectorConfig> | null | undefined): ExperienceDirectorConfig {
  const editor = value?.editor;
  // Legacy speechGuidance is replaced by gmMode and never written back.
  // Legacy `priorities` (checkbox list) is read into priorityLevels and never written back.
  const { speechGuidance: _legacySpeechGuidance, priorities: legacyPriorities, allowHandoffs: _legacyAllowHandoffs, handoffRules: _legacyHandoffRules, ...editorWithoutLegacy } = (editor ?? {}) as Partial<ExperienceDirectorConfig["editor"]> & { speechGuidance?: unknown; allowHandoffs?: unknown; handoffRules?: unknown; priorities?: unknown };
  // Settings of the removed character passage (and a never-read handoffTarget) stay in old stored versions: dropped on read.
  const {
    handoffTarget: _legacyHandoffTarget, minimumHandoffTurn: _legacyMinimumHandoffTurn,
    maximumHandoffsPerSession: _legacyMaximumHandoffs, minimumTurnsBetweenHandoffs: _legacyHandoffPause, ...rest
  } = (value ?? {}) as Partial<ExperienceDirectorConfig> & {
    handoffTarget?: unknown; minimumHandoffTurn?: unknown; maximumHandoffsPerSession?: unknown; minimumTurnsBetweenHandoffs?: unknown };
  return {
    ...DEFAULT_DIRECTOR_CONFIG,
    ...rest,
    schemaVersion: 2,
    directorTimeoutMs: Math.min(30_000, Math.max(3_000, Math.round(Number(value?.directorTimeoutMs) || DEFAULT_DIRECTOR_CONFIG.directorTimeoutMs))),
    editor: {
      ...DEFAULT_DIRECTOR_CONFIG.editor,
      ...editorWithoutLegacy,
      priorityLevels: normalizePriorityLevels(editor?.priorityLevels, legacyPriorities),
      // gmMode wins; the legacy speechGuidance:false of older versions reads as light.
      gmMode: normalizeGmMode(editor as { gmMode?: unknown; speechGuidance?: unknown } | undefined),
      characterTimeCues: editor?.characterTimeCues !== false,
      customInstructions: editor?.customInstructions?.trim() ?? "",
      projectContext: typeof editor?.projectContext === "string"
        ? editor.projectContext.trim().slice(0, PROJECT_CONTEXT_MAX_CHARS)
        : DEFAULT_PROJECT_CONTEXT,
      openQuestions: editor?.openQuestions === undefined ? DEFAULT_OPEN_QUESTIONS : normalizeOpenQuestions(editor.openQuestions),
      guardrails: normalizeGuardrails(editor?.guardrails),
    },
    frame: normalizeExperienceFrameConfig(value?.frame),
    activeCharacters: normalizeActiveCharacters(value?.activeCharacters),
  };
}

export async function listOrchestrationVersions(): Promise<ExperienceOrchestrationVersion[]> {
  const { data, error } = await supabase
    .from("experience_orchestration_versions" as never)
    .select("*")
    .eq("environment_id", getActiveEnvironment())
    .order("version_number", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as ExperienceOrchestrationVersion[];
}

export async function createOrchestrationDraft(input: {
  name: string;
  prompt: string;
  config?: ExperienceDirectorConfig;
  sourceVersionId?: string | null;
}): Promise<ExperienceOrchestrationVersion> {
  const { data, error } = await supabase
    .from("experience_orchestration_versions" as never)
    .insert({
      name: input.name.trim() || "Orchestration GM",
      prompt: input.prompt,
      config: normalizeDirectorConfig(input.config),
      source_version_id: input.sourceVersionId ?? null,
      status: "draft",
      environment_id: getActiveEnvironment(),
    } as never)
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as ExperienceOrchestrationVersion;
}

export async function updateOrchestrationDraft(
  id: string,
  patch: Pick<ExperienceOrchestrationVersion, "name" | "prompt" | "config">,
): Promise<void> {
  const { error } = await supabase
    .from("experience_orchestration_versions" as never)
    .update({ ...patch, config: normalizeDirectorConfig(patch.config), updated_at: new Date().toISOString() } as never)
    .eq("id", id)
    .eq("status", "draft");
  if (error) throw error;
}

export async function publishOrchestrationVersion(id: string): Promise<void> {
  const { error } = await supabase.rpc("publish_experience_orchestration_version" as never, {
    p_version_id: id,
  } as never);
  if (error) throw error;
}

export async function archiveOrchestrationVersion(id: string): Promise<void> {
  const { error } = await supabase
    .from("experience_orchestration_versions" as never)
    .update({
      status: "archived",
      archived_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", id)
    .neq("status", "published");
  if (error) throw error;
}

export async function listCharacterRuntimeProfiles(): Promise<CharacterRuntimeProfile[]> {
  const { data, error } = await supabase
    .from("character_runtime_profiles" as never)
    .select("*")
    .eq("environment_id", getActiveEnvironment())
    .order("character_key");
  if (error) throw error;
  return (data ?? []) as unknown as CharacterRuntimeProfile[];
}

export async function updateCharacterRuntimeProfile(
  id: string,
  patch: Pick<
    CharacterRuntimeProfile,
    | "notion_character_id"
    | "opening_line"
    | "portrait_url"
    | "tts_provider"
    | "tts_voice_id"
    | "prompt_validated"
    | "rag_validated"
    | "qualitative_tests_validated"
    | "knowledge_isolation_validated"
    | "rugosite"
  > & { state_profile?: unknown },
): Promise<void> {
  const { error } = await supabase
    .from("character_runtime_profiles" as never)
    .update({ ...patch, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) throw error;
}

/** Voice-only sync from Technique → Configuration TTS; other profile fields stay untouched. */
export async function updateCharacterRuntimeVoice(id: string, ttsVoiceId: string): Promise<void> {
  const { error } = await supabase
    .from("character_runtime_profiles" as never)
    .update({ tts_voice_id: ttsVoiceId, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) throw error;
}

export async function updateCharacterRuntimeActivation(id: string, enabled: boolean): Promise<void> {
  const { error } = await supabase
    .from("character_runtime_profiles" as never)
    .update({ enabled, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) throw error;
}

export interface CharacterAutoReadiness {
  characterId: string | null;
  characterName: string | null;
  hasPrompt: boolean;
  ragChunks: number;
}

/**
 * Resolves, per runtime profile, the facts that already live in the database:
 * Notion character row, compiled prompt, and isolated RAG corpus size.
 */
export async function fetchCharacterAutoReadiness(
  displayNames: string[],
): Promise<Record<string, CharacterAutoReadiness>> {
  const result: Record<string, CharacterAutoReadiness> = {};
  for (const name of displayNames) {
    result[name] = { characterId: null, characterName: null, hasPrompt: false, ragChunks: 0 };
  }
  const { data: characters, error } = await supabase.from("characters").select("id, name");
  if (error) throw error;
  const rows = (characters ?? []) as Array<{ id: string; name: string }>;

  for (const name of displayNames) {
    const needle = foldCharacterName(name);
    const match = rows.find((row) => foldCharacterName(row.name ?? "").replace(/^[^a-z]*/, "").startsWith(needle));
    if (!match) continue;
    result[name].characterId = match.id;
    result[name].characterName = match.name;

    const [{ data: promptRow }, { count }] = await Promise.all([
      supabase.from("character_prompts")
        .select("character_id")
        .eq("character_id", match.id)
        .in("environment_id", getActiveEnvironment() === "prod" ? ["prod"] : [getActiveEnvironment(), "prod"])
        .limit(1)
        .maybeSingle(),
      supabase
        .from("embeddings")
        .select("id", { count: "exact", head: true })
        .eq("character_id", match.id),
    ]);
    result[name].hasPrompt = Boolean(promptRow);
    result[name].ragChunks = count ?? 0;
  }
  return result;
}

/** Uploads a portrait to the private admin bucket and returns a long-lived signed URL. */
export async function uploadCharacterPortrait(
  characterKey: string,
  file: File,
): Promise<string> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const path = `${characterKey}/${Date.now()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("character-portraits")
    .upload(path, file, { upsert: true, contentType: file.type || undefined });
  if (uploadError) throw uploadError;
  const { data, error } = await supabase.storage
    .from("character-portraits")
    .createSignedUrl(path, 60 * 60 * 24 * 365);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error("Lien du portrait indisponible");
  return data.signedUrl;
}

const runtimeCache = new Map<string, PinnedDirectorRuntime>();
const runtimeInFlight = new Map<string, Promise<PinnedDirectorRuntime>>();
const runtimeCacheEpoch = new Map<string, number>();

export async function fetchPinnedDirectorRuntime(sessionId: string | null): Promise<PinnedDirectorRuntime> {
  if (!sessionId) return { versionId: null, versionNumber: null, prompt: null, config: null };
  const cached = runtimeCache.get(sessionId);
  if (cached) return cached;
  const pending = runtimeInFlight.get(sessionId);
  if (pending) return pending;
  const requestEpoch = runtimeCacheEpoch.get(sessionId) ?? 0;
  runtimeCacheEpoch.set(sessionId, requestEpoch);
  const request = (async () => {
    await ensureGameAuth();
    const { data: pinned, error: pinError } = await supabase.rpc(
      "pin_current_orchestration_version" as never,
      { p_session_id: sessionId } as never,
    );
    if (pinError) throw pinError;
    if (!pinned) {
      const empty = { versionId: null, versionNumber: null, prompt: null, config: null };
      if (runtimeCacheEpoch.get(sessionId) === requestEpoch) runtimeCache.set(sessionId, empty);
      return empty;
    }
    const { data, error } = await supabase.rpc(
      "get_pinned_orchestration_runtime" as never,
      { p_session_id: sessionId } as never,
    );
    if (error) throw error;
    const rows = (data ?? null) as unknown as Record<string, unknown>[] | null;
    const row = Array.isArray(rows) ? rows[0] : undefined;
    const runtime: PinnedDirectorRuntime = {
      versionId: typeof row?.version_id === "string" ? row.version_id : String(pinned),
      versionNumber: typeof row?.version_number === "number" ? row.version_number : null,
      prompt: typeof row?.prompt === "string" ? row.prompt : null,
      config: row?.config && typeof row.config === "object"
        ? normalizeDirectorConfig(row.config as Partial<ExperienceDirectorConfig>)
        : null,
    };
    if (runtimeCacheEpoch.get(sessionId) === requestEpoch) runtimeCache.set(sessionId, runtime);
    return runtime;
  })();
  runtimeInFlight.set(sessionId, request);
  void request.finally(() => {
    if (runtimeInFlight.get(sessionId) === request) runtimeInFlight.delete(sessionId);
  }).catch(() => {});
  return request;
}

export interface CharacterRuntimeReadiness {
  characterKey: RuntimeCharacter;
  displayName: string;
  enabled: boolean;
  ready: boolean;
  characterId: string | null;
  notionPageId: string | null;
  environmentId: string | null;
  promptUpdatedAt: string | null;
  openingLine: string | null;
  portraitUrl: string | null;
  ttsProvider: string | null;
  ttsVoiceId: string | null;
  situationSummary: string | null;
}

function sharedVoiceOr(character: string, provider: string | null, fallback: string | null): string | null {
  return characterVoice(getCharacterVoices(), character, provider as TTSProviderId | null) ?? fallback;
}

export async function getCharacterRuntimeReadiness(character: RuntimeCharacter): Promise<CharacterRuntimeReadiness | null> {
  const { data, error } = await supabase.rpc("get_character_runtime_readiness_for_environment" as never, {
    p_character_key: character,
    p_environment_id: getActiveEnvironment(),
  } as never);
  if (error) throw error;
  const rows = (data ?? null) as unknown as Record<string, unknown>[] | null;
  const row = Array.isArray(rows) ? rows[0] : undefined;
  if (!row) return null;
  if (row.character_key !== character) throw new Error("Runtime character attribution mismatch");
  return {
    characterKey: character,
    displayName: typeof row.display_name === "string" ? row.display_name : character,
    // Older RPC rows omit `enabled`; treat that as on so Orchestration can
    // actually offer Emma before the full qualitative checklist is ticked.
    enabled: row.enabled !== false,
    ready: row.ready === true,
    characterId: typeof row.character_id === "string" ? row.character_id : null,
    notionPageId: typeof row.notion_page_id === "string" ? row.notion_page_id : null,
    environmentId: typeof row.environment_id === "string" ? row.environment_id : null,
    promptUpdatedAt: typeof row.prompt_updated_at === "string" ? row.prompt_updated_at : null,
    openingLine: typeof row.opening_line === "string" ? row.opening_line : null,
    portraitUrl: typeof row.portrait_url === "string" ? row.portrait_url : null,
    ttsProvider: typeof row.tts_provider === "string" ? row.tts_provider : null,
    // The voice ID of the chosen provider is the shared one (« Identifiants »); the profile's copy is the fallback.
    ttsVoiceId: sharedVoiceOr(
      row.character_key as string,
      typeof row.tts_provider === "string" ? row.tts_provider : null,
      typeof row.tts_voice_id === "string" ? row.tts_voice_id : null,
    ),
    situationSummary: typeof row.situation_summary === "string" ? row.situation_summary : null,
  };
}

export interface CharacterSpeechRuntime {
  rugosite: number;
  settingsVersion: string;
  environmentId: string;
  recentStates: Array<string | null>;
}

/** The server authorizes the environment and persists each session's snapshot. */
export async function fetchCharacterSpeechRuntime(characterKey: string, sessionId: string | null): Promise<CharacterSpeechRuntime> {
  await ensureGameAuth();
  const { data, error } = await supabase.rpc("get_character_speech_runtime", {
    p_character_key: characterKey,
    p_environment_id: getActiveEnvironment(),
    ...(sessionId ? { p_session_id: sessionId } : {}),
  });
  if (error) throw error;
  const row = data?.[0];
  if (!row) throw new Error("Réglage de parole indisponible");
  return {
    rugosite: normalizeRugosite(row.rugosite),
    settingsVersion: row.settings_version,
    environmentId: row.environment_id,
    recentStates: Array.isArray(row.recent_states) ? row.recent_states.slice(0, 2).map(value => typeof value === "string" ? value : null) : [],
  };
}

/**
 * Lot D — state radar profile of a character, frozen on the session at first
 * read (like the rugosity) so a back-office edit never shifts a live call.
 * Null when the character has no profile: no state block, no GM section.
 */
export async function fetchCharacterStateProfile(characterKey: string, sessionId: string | null): Promise<CharacterStateProfile | null> {
  await ensureGameAuth();
  const { data, error } = await supabase.rpc("get_character_state_profile" as never, {
    p_character_key: characterKey,
    p_environment_id: getActiveEnvironment(),
    ...(sessionId ? { p_session_id: sessionId } : {}),
  } as never);
  if (error) throw error;
  return normalizeStateProfile(data);
}

export function clearDirectorRuntimeCache(sessionId?: string): void {
  if (sessionId) {
    runtimeCache.delete(sessionId);
    runtimeInFlight.delete(sessionId);
    runtimeCacheEpoch.set(sessionId, (runtimeCacheEpoch.get(sessionId) ?? 0) + 1);
  } else {
    runtimeCache.clear();
    runtimeInFlight.clear();
    for (const sessionKey of runtimeCacheEpoch.keys()) {
      runtimeCacheEpoch.set(sessionKey, (runtimeCacheEpoch.get(sessionKey) ?? 0) + 1);
    }
  }
}

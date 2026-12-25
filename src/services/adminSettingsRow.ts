/**
 * Single writer of the settings objects for the new admin (docs/plan_admin_v2.md, guard 5).
 *
 * A page sends the fields it changed, never the copy it loaded earlier: the object is read
 * again, the changes are laid on it, and the COMPLETE object is saved by the function that
 * belongs to the key. Two pages of the same object therefore no longer erase each other, and
 * the player, who takes a sandbox row whole, never receives a partial object.
 *
 * - A key without a known save function is refused, like a field the object does not have.
 * - A failed read stops the save: the loaders fall back to this browser's copy or to the code
 *   defaults, which must never be written as if they came from the database.
 * - The database has no lock: a save made by someone else between this read and this write is
 *   still lost, except for `ava_speech_performance` (version checked by its own function).
 *
 * - The save functions write in the ACTIVE environment, and the avatar one writes twice: never
 *   change the environment before `settingsSavesDone()`.
 * - It writes the settings row only. « Identifiants » also copies the voices to the character
 *   profiles (`profilesToSync`, CharacterIdentifiersPanel): its new page must do it too.
 *
 * No screen uses it yet. Never imported by the game.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  getActiveEnvironment,
  resolveSettingRows,
  writeEnvironmentStorage,
  type EnvironmentId,
  type SettingMerge,
} from "./environmentContext";
import { loadReferenceLinesSettings, REFERENCE_LINES_KEY, saveReferenceLinesSettings, type ReferenceLinesSettings } from "./characterReferenceLines";
import { loadSheetCompressionSettings, saveSheetCompressionLevel, SHEET_COMPRESSION_KEY, sheetCompressionFor, type SheetCompressionSettings } from "./characterSheetCompression";
import { normalizeSheetCompressionLevel } from "@/agents/sheetCompression";
import { CONCURRENCY_LIMITS_KEY, loadConcurrencyLimits, saveConcurrencyLimits, type ConcurrencyLimits } from "./conversationSeats";
import { DEVICE_SERVICES_KEY, dropRedundantLegacyVoices, loadDeviceServicesFromDB, saveDeviceServicesToDB, type DeviceServicesSettings } from "./deviceServices";
import { EVAL_NOTION_SETTING_KEY } from "./evalJudgePipeline";
import { EVAL_SCORE_WEIGHTS_KEY, loadScoreWeights, saveScoreWeights, type EvalScoreWeights } from "./evalJudgeScoring";
import { loadEvalNotionDatabaseId, saveEvalNotionDatabaseId } from "./evalJudgeStore";
import { FESTIVAL_BUDGET_KEY, festivalSettingsProblem, loadFestivalReport, saveFestivalSettings, type FestivalSettings } from "./festivalBudget";
import { clampIncidentNumber, INCIDENT_ALERTS_KEY, incidentDefaults, loadIncidentReport, saveIncidentSettings, type IncidentNumberKey, type IncidentSettings } from "./incidentAlerts";
import { loadLocaleServicesFromDB, LOCALE_SERVICES_KEY, saveLocaleServicesToDB, type LocaleServicesSettings } from "./locale/services";
import { loadLocaleSettingsFromDB, LOCALE_SETTINGS_KEY, saveLocaleSettingsToDB, type LocaleSettings } from "./locale/settings";
import { SavedNotReread } from "./savedNotReread";
import { loadServicePlans, saveServicePlan, SERVICE_PLANS_KEY } from "./servicePlanStore";
import { emptyPlan, type SavedServicePlan } from "./servicePlans";
import * as settings from "./settingsService";
import { extractAvatarIdentity } from "./streamingAvatar/avatarIdentity";
import { VIDEO_ID_FIELDS } from "./streamingAvatar/characterIds";
import {
  loadOutputSettingsFromDB,
  loadStreamingAvatarSettingsFromDB,
  normalizeStreamingAvatarSettings,
  OUTPUT_SETTINGS_KEY,
  saveOutputSettingsToDB,
  saveStreamingAvatarSettingsToDB,
  STREAMING_AVATAR_SETTINGS_KEY,
  withAllCharacterIds,
} from "./streamingAvatar/settings";
import type { OutputSettings, StreamingAvatarSettings } from "./streamingAvatar/types";
import { loadDictionaryFromDB, resetSTTDictionaryCache, saveDictionaryToDB, STT_DICTIONARY_KEY, type STTDictionary } from "./stt/dictionary";
import { DEFAULT_STT_PROVIDER_SETTINGS, loadSTTProviderSettingsFromDB, saveSTTProviderSettings, type STTProviderSettingsMap } from "./stt/providerSettings";
import { loadSTTSettingsFromDB, resetSTTSettingsCache, saveSTTSettingsToDB, STT_STORAGE_KEY } from "./stt/settings";
import type { STTProviderId, STTSettings } from "./stt/types";
import { CHARACTER_VOICES_KEY, loadCharacterVoicesFromDB, saveCharacterVoices, type CharacterVoiceCatalogue } from "./tts/characterVoices";
import * as voices from "./tts/providerSettings";
import { readSavedSpeechPerformance, saveSpeechPerformanceSettings, SPEECH_PERFORMANCE_KEY, type SpeechPerformanceSettings } from "./tts/speechPerformanceSettings";
import type { TTSProviderId } from "./tts/types";

/** One changed field. `undefined` removes it (a character link, a voice, an ID). Lists are replaced whole. */
export interface SettingChange {
  path: readonly string[];
  value: unknown;
}

export interface SavedSetting<T = unknown> {
  /** The object read back after the save: what the page must show. */
  value: T;
  /** Fields whose saved value is not the one asked: a limit or a rule of the key applied. Never say « saved » without them. */
  adjusted: Array<{ path: readonly string[]; asked: unknown; saved: unknown }>;
}

type Store = Record<string, unknown>;
type StoredRow = { environment_id: EnvironmentId; value: unknown };

interface SettingRow<T> {
  /** One row shared by every environment, on production; a sandbox row is ignored. */
  shared?: true;
  /** The loader throws on a failed read and never answers from this browser's copy. */
  strict?: true;
  load: (environment: EnvironmentId) => Promise<T>;
  save: (next: T, before: T, changes: readonly SettingChange[], environment: EnvironmentId) => Promise<unknown>;
  /** Fields the object may have although they are absent when never set; `any` = free names (characters). */
  optional?: readonly string[] | "any";
  /** Reason to refuse a change before anything is read or written. */
  refuse?: (changes: readonly SettingChange[], environment: EnvironmentId) => string | null;
  /** Reason to refuse the complete object, just before saving. */
  problem?: (next: T) => string | null;
  /** How this key completes a sandbox with production, when it is not field by field. */
  merge?: SettingMerge<unknown>;
  /** Throws when `value` is not the full reading of `rows`. */
  verify?: (value: T, rows: readonly StoredRow[], environment: EnvironmentId) => void;
  /** Saved value of a field, when the key leaves its default out of the object. */
  readBack?: (value: T, path: readonly string[]) => unknown;
}

const row = <T,>(entry: SettingRow<T>): SettingRow<unknown> => entry as unknown as SettingRow<unknown>;
/** First path segments, once each. */
const heads = (changes: readonly SettingChange[], depth: number) => [...new Set(changes.map(({ path }) => path[depth]))];
const READ_FAILED = "Lecture incomplète des réglages : rien n'a été enregistré. Réessayez.";

/** IDs repeated in the links and the Tavus faces: they are filled from `characterIds` on every read. */
function isRepeatedAvatarId([block, second, third, fourth]: readonly string[]): boolean {
  if (block === "tavus" && second === "characters") return fourth === "faceId";
  return block === "characterLinks" && Object.values(VIDEO_ID_FIELDS).some((fields) => fields.includes(third));
}
/** Every field of a value, as full paths: an ID can hide inside a whole link. */
function leaves(path: readonly string[], value: unknown): Array<readonly string[]> {
  return isRecord(value) ? Object.entries(value).flatMap(([name, field]) => leaves([...path, name], field)) : [path];
}
function withoutRepeatedIds(value: unknown, path: readonly string[] = []): unknown {
  return isRecord(value)
    ? Object.fromEntries(Object.entries(value).filter(([name]) => !isRepeatedAvatarId([...path, name])).map(([name, field]) => [name, withoutRepeatedIds(field, [...path, name])]))
    : value;
}

const ROWS: Record<string, SettingRow<unknown>> = {
  ava_llm_settings: row({ optional: ["LLM_REASONING", "LLM_CHARACTER_PROVIDER"], load: () => settings.loadLLMSettingsFromDB({ readOnly: true }), save: settings.saveLLMSettingsToDB }),
  ava_tts_settings: row({ load: settings.loadTTSSettingsFromDB, save: settings.saveTTSSettingsToDB }),
  ava_tts_settings_inworld: row({ load: voices.loadInworldSettingsFromDB, save: voices.saveInworldSettingsToDB }),
  ava_tts_settings_fish: row({ load: voices.loadFishSettingsFromDB, save: voices.saveFishSettingsToDB }),
  ava_tts_settings_gradium: row({ load: voices.loadGradiumSettingsFromDB, save: voices.saveGradiumSettingsToDB }),
  ava_tts_settings_cartesia: row({ load: voices.loadCartesiaSettingsFromDB, save: voices.saveCartesiaSettingsToDB }),
  ava_tts_active_provider: row<{ provider: TTSProviderId }>({
    load: async () => ({ provider: await voices.loadActiveProviderFromDB() }),
    save: ({ provider }) => voices.setActiveProvider(provider),
  }),
  [CHARACTER_VOICES_KEY]: row<CharacterVoiceCatalogue>({
    shared: true,
    optional: "any",
    load: loadCharacterVoicesFromDB,
    save: saveCharacterVoices,
  }),
  [SPEECH_PERFORMANCE_KEY]: row<SpeechPerformanceSettings>({
    strict: true,
    optional: ["gradiumPausesEnabled", "pacing"],
    refuse: (_changes, environment) => environment === "prod" ? "Le jeu des voix ne se modifie pas en production, seulement dans un bac à sable." : null,
    load: readSavedSpeechPerformance,
    save: (next, before, _changes, environment) => saveSpeechPerformanceSettings(next, before, environment),
  }),
  ava_gameplay_settings: row({ load: settings.loadGameplaySettingsFromDB, save: settings.saveGameplaySettingsToDB }),
  ava_video_trigger_settings: row({ load: settings.loadVideoTriggerSettingsFromDB, save: settings.saveVideoTriggerSettingsToDB }),
  ava_extract_settings: row({ load: settings.loadExtractSettingsFromDB, save: settings.saveExtractSettingsToDB }),
  ava_newsletter_settings: row({ load: settings.loadNewsletterSettingsFromDB, save: settings.saveNewsletterSettingsToDB }),
  ava_questionnaire_questions: row({
    load: settings.loadQuestionnaireQuestionsSettingsFromDB,
    save: settings.saveQuestionnaireQuestionsSettingsToDB,
    merge: (base, own) => settings.mergeQuestionnaireQuestionsSettings(
      settings.mergeQuestionnaireQuestionsSettings(settings.defaultQuestionnaireQuestionsSettings(), base as Partial<settings.QuestionnaireQuestionsSettings>),
      own as Partial<settings.QuestionnaireQuestionsSettings>,
    ),
  }),
  ava_questionnaire_score_settings: row({ load: settings.loadQuestionnaireScoreSettingsFromDB, save: settings.saveQuestionnaireScoreSettingsToDB }),
  ava_anti_hallucination_validator_settings: row({
    load: settings.loadAntiHallucinationValidatorSettingsFromDB,
    save: settings.saveAntiHallucinationValidatorSettingsToDB,
  }),
  // These two loaders answer from a copy kept in memory: drop it to read the database.
  [STT_STORAGE_KEY]: row<STTSettings>({
    load: () => { resetSTTSettingsCache(); return loadSTTSettingsFromDB(); },
    save: saveSTTSettingsToDB,
  }),
  [STT_DICTIONARY_KEY]: row<STTDictionary>({
    load: () => { resetSTTDictionaryCache(); return loadDictionaryFromDB(); },
    save: saveDictionaryToDB,
  }),
  ava_stt_provider_settings: row<STTProviderSettingsMap>({
    refuse: (changes) => changes.every(({ path, value }) => Object.keys(DEFAULT_STT_PROVIDER_SETTINGS).includes(path[0]) && value !== undefined)
      ? null : "Service de transcription inconnu, ou réglage retiré : donnez une valeur.",
    load: loadSTTProviderSettingsFromDB,
    save: async (next, _before, changes, environment) => {
      for (const provider of heads(changes, 0) as STTProviderId[]) {
        sameEnvironment(environment);
        await saveSTTProviderSettings(provider, next[provider]);
      }
    },
  }),
  [OUTPUT_SETTINGS_KEY]: row<OutputSettings>({ load: loadOutputSettingsFromDB, save: saveOutputSettingsToDB }),
  [STREAMING_AVATAR_SETTINGS_KEY]: row<StreamingAvatarSettings>({
    refuse: (changes) => changes.some(({ path, value }) => leaves(path, value).some(isRepeatedAvatarId)) ? "Un identifiant d'avatar se modifie dans `characterIds`, partagé avec la production." : null,
    load: loadStreamingAvatarSettingsFromDB,
    // Identity on production, behaviour in the sandbox: the save function splits them.
    save: (next, _before, changes) => saveStreamingAvatarSettingsToDB(
      heads(changes, 0).includes("characterIds") ? withAllCharacterIds(next, next.characterIds) : next),
    readBack: (value, path) => at(withoutRepeatedIds(value), path),
    // In a sandbox a failed second read leaves the shared IDs blank, and saving would blank them for everyone.
    verify: (value, rows, environment) => {
      const shared = rows.find(({ environment_id }) => environment_id === "prod")?.value as Partial<StreamingAvatarSettings> | undefined;
      if (environment === "prod" || !shared) return;
      if (!same(extractAvatarIdentity(value), extractAvatarIdentity(normalizeStreamingAvatarSettings(shared)))) throw new Error(READ_FAILED);
    },
  }),
  [DEVICE_SERVICES_KEY]: row<DeviceServicesSettings>({
    load: loadDeviceServicesFromDB,
    // As « Appareils » does: a former voice equal to the catalogue is dropped, else it would keep winning after a change there.
    save: async (next, _before, _changes, environment) => {
      const catalogue = await readFresh(CHARACTER_VOICES_KEY, ROWS[CHARACTER_VOICES_KEY], environment) as CharacterVoiceCatalogue;
      await saveDeviceServicesToDB(dropRedundantLegacyVoices(next, catalogue));
    },
  }),
  [LOCALE_SETTINGS_KEY]: row<LocaleSettings>({ load: loadLocaleSettingsFromDB, save: saveLocaleSettingsToDB }),
  [LOCALE_SERVICES_KEY]: row<LocaleServicesSettings>({ load: loadLocaleServicesFromDB, save: saveLocaleServicesToDB }),
  [SHEET_COMPRESSION_KEY]: row<SheetCompressionSettings>({
    refuse: (changes) => changes.every(({ path }) => path[0] === "byCharacter" && path.length === 2) ? null : "La compression se règle personnage par personnage.",
    load: loadSheetCompressionSettings,
    merge: (_base, own) => own,
    save: async (next, _before, changes, environment) => {
      for (const character of heads(changes, 1)) {
        sameEnvironment(environment);
        await saveSheetCompressionLevel(character, normalizeSheetCompressionLevel(next.byCharacter[character]));
      }
    },
    readBack: (value, path) => sheetCompressionFor(value, path[1]),
  }),
  [REFERENCE_LINES_KEY]: row<ReferenceLinesSettings>({ load: loadReferenceLinesSettings, save: saveReferenceLinesSettings }),
  [CONCURRENCY_LIMITS_KEY]: row<ConcurrencyLimits>({ load: loadConcurrencyLimits, save: saveConcurrencyLimits, merge: (_base, own) => own }),
  [FESTIVAL_BUDGET_KEY]: row<FestivalSettings>({
    strict: true,
    load: async (environment) => (await loadFestivalReport(environment)).settings,
    problem: festivalSettingsProblem,
    save: (next, _before, _changes, environment) => saveFestivalSettings(environment, next),
  }),
  [INCIDENT_ALERTS_KEY]: row<IncidentSettings>({
    strict: true,
    load: async (environment) => (await loadIncidentReport(environment)).settings,
    save: (next, _before, _changes, environment) => {
      const bounded = { ...next };
      for (const key of Object.keys(incidentDefaults).filter((name): name is IncidentNumberKey => name !== "enabled")) bounded[key] = clampIncidentNumber(key, next[key]);
      return saveIncidentSettings(environment, bounded);
    },
  }),
  [SERVICE_PLANS_KEY]: row<{ plans: Record<string, SavedServicePlan> }>({
    strict: true,
    refuse: (changes) => changes.every(({ path, value }) => path[0] === "plans" && path.length > 1 && (path.length > 2 || value !== undefined))
      ? null : "Un forfait se modifie service par service et ne se supprime pas.",
    load: async () => ({ plans: await loadServicePlans() }),
    save: async ({ plans }, _before, changes) => {
      for (const service of heads(changes, 1)) await saveServicePlan(service, { ...emptyPlan(), ...plans[service] });
    },
  }),
  [EVAL_NOTION_SETTING_KEY]: row<{ id: string }>({
    load: async () => ({ id: await loadEvalNotionDatabaseId() }),
    save: ({ id }) => saveEvalNotionDatabaseId(id),
  }),
  [EVAL_SCORE_WEIGHTS_KEY]: row<EvalScoreWeights>({ load: loadScoreWeights, save: saveScoreWeights }),
};

/** Keys the new admin may write. Tables, the public password and settings without a screen have their own path. */
export const ADMIN_SETTING_KEYS: readonly string[] = Object.keys(ROWS);

const isRecord = (value: unknown): value is Store => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const stable = (value: unknown): string => JSON.stringify(value ?? null, (_key, item) => isRecord(item)
  ? Object.fromEntries(Object.entries(item).filter(([, field]) => field !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))) : item);
const same = (a: unknown, b: unknown) => stable(a) === stable(b);
/** An emptied text field and an absent one are the same answer. */
const orAbsent = (value: unknown) => (value === "" ? undefined : value);
const at = (value: unknown, path: readonly string[]) => path.reduce<unknown>((current, step) => (isRecord(current) ? current[step] : undefined), value);

/** Whether the object of this key has such a field: a misspelled one would be stored and never read. */
export function isKnownSettingField(key: string, value: unknown, path: readonly string[]): boolean {
  const { optional = [] } = ROWS[key];
  return optional === "any" || optional.includes(path[0]) || (isRecord(value) && Object.keys(value).includes(path[0]));
}

/** `value` with the changed fields laid on it; everything else is kept as read. */
export function applySettingChanges<T>(value: T, changes: readonly SettingChange[]): T {
  const next = structuredClone(value) as unknown;
  if (!isRecord(next)) throw new Error("Réglage illisible : ce n'est pas un objet.");
  for (const { path, value: wanted } of changes) {
    if (path.length === 0 || path.some((step) => !step || step === "__proto__" || step === "constructor" || step === "prototype")) {
      throw new Error("Champ de réglage invalide.");
    }
    let parent: Store = next;
    for (const step of path.slice(0, -1)) {
      const child = parent[step];
      if (child !== undefined && child !== null && !isRecord(child)) throw new Error(`Champ de réglage invalide : ${path.join(".")}`);
      parent = (parent[step] = isRecord(child) ? child : {}) as Store;
    }
    const last = path[path.length - 1];
    if (wanted === undefined) delete parent[last];
    else parent[last] = structuredClone(wanted);
  }
  return next as T;
}

/** The rows as they are in the database. Unlike the loaders, a refused read throws. */
async function readRows(key: string, environments: EnvironmentId[]): Promise<StoredRow[]> {
  const { data, error } = await supabase
    .from("admin_settings" as never)
    .select("environment_id,value")
    .eq("key", key)
    .in("environment_id", environments);
  if (error || !Array.isArray(data)) throw new Error(READ_FAILED);
  return data as StoredRow[];
}

async function readFresh(key: string, entry: SettingRow<unknown>, environment: EnvironmentId): Promise<unknown> {
  if (entry.strict) return entry.load(environment);
  const rows = await readRows(key, entry.shared || environment === "prod" ? ["prod"] : [environment, "prod"]);
  sameEnvironment(environment);
  // The loader reads again. Should that read fail, or no row exist, it takes this browser's copy: make it the fresh one.
  const local = entry.shared
    ? rows[0]?.value ?? {}
    : resolveSettingRows<unknown>(rows, environment, {}, entry.merge ?? ((base, own) => ({ ...(base as object), ...(own as object) })));
  writeEnvironmentStorage(key, JSON.stringify(local), environment);
  const value = await entry.load(environment);
  entry.verify?.(value, rows, environment);
  return value;
}

function sameEnvironment(environment: EnvironmentId): void {
  if (getActiveEnvironment() !== environment) throw new Error("L'environnement a changé pendant l'enregistrement : rien n'a été enregistré.");
}

/** Saves of one key wait for each other: each one starts from the result of the previous one. */
const queues = new Map<string, Promise<unknown>>();

/** Resolves once every save already asked is finished, failed ones included. To await before changing the environment. */
export async function settingsSavesDone(): Promise<void> {
  await Promise.all(queues.values());
}

/** Someone else changed the same fields since they were read: nothing is saved. */
export class SettingMoved extends Error {
  constructor(readonly fields: { path: readonly string[]; now: unknown }[]) {
    super("quelqu’un d’autre a changé le même réglage entre-temps.");
    this.name = "SettingMoved";
  }
}

export { SavedNotReread };

/**
 * Saves the changed fields of one settings object in the active environment and returns the
 * object read back. Throws, with a message for the admin, when nothing was saved or when the
 * save could not be confirmed. With `seen` (what the page showed as saved), also refuses to replace a
 * field someone else changed meanwhile.
 */
export function saveAdminSettingChanges<T = unknown>(key: string, changes: readonly SettingChange[], seen?: (path: readonly string[]) => unknown): Promise<SavedSetting<T>> {
  const environment = getActiveEnvironment();
  const run = async (): Promise<SavedSetting<T>> => {
    if (!ADMIN_SETTING_KEYS.includes(key)) throw new Error(`Réglage inconnu : ${key}. Aucune fonction d'enregistrement ne lui correspond.`);
    const entry = ROWS[key];
    if (changes.length === 0) throw new Error("Aucun champ changé.");
    const refused = entry.refuse?.(changes, environment);
    if (refused) throw new Error(refused);
    sameEnvironment(environment);
    const before = await readFresh(key, entry, environment);
    const unknown = changes.find(({ path }) => !isKnownSettingField(key, before, path));
    if (unknown) throw new Error(`Champ inconnu dans ${key} : ${unknown.path.join(".")}. Rien n'a été enregistré.`);
    const moved = seen ? changes.flatMap(({ path, value }) => {
      const now = entry.readBack ? entry.readBack(before, path) : at(before, path);
      // Never saved: the page shows its own default, and there is no one's value to replace.
      if (now === undefined) return [];
      return same(orAbsent(now), orAbsent(seen(path))) || same(orAbsent(now), orAbsent(value)) ? [] : [{ path, now }];
    }) : [];
    if (moved.length > 0) throw new SettingMoved(moved);
    const next = applySettingChanges(before, changes);
    const problem = entry.problem?.(next);
    if (problem) throw new Error(problem);
    sameEnvironment(environment);
    await entry.save(next, before, changes, environment);
    const value = await readFresh(key, entry, environment).catch(() => {
      throw new SavedNotReread();
    });
    const adjusted = changes
      .map(({ path, value: asked }) => ({ path, asked, saved: entry.readBack ? entry.readBack(value, path) : at(value, path) }))
      // « None » asked and nothing kept say the same thing.
      .filter(({ asked, saved }) => !same(orAbsent(asked) ?? null, orAbsent(saved) ?? null));
    return { value: value as T, adjusted };
  };
  const result = (queues.get(key) ?? Promise.resolve()).then(run, run);
  queues.set(key, result.catch(() => undefined));
  return result;
}

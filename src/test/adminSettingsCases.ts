/**
 * One change per settings key that has a screen, with what the CURRENT admin does to save it
 * (`today`: the same load, the same edit and the same save function as the screen named).
 * Shared by the references (`adminSettings.references.test.ts`) and by the single writer of the
 * new admin (`adminSettingsRow.test.ts`), which must write exactly the same objects.
 * Every identifier is invented.
 */
import * as avatar from "@/services/streamingAvatar/settings";
import * as compression from "@/services/characterSheetCompression";
import * as devices from "@/services/deviceServices";
import * as evalScoring from "@/services/evalJudgeScoring";
import * as evalStore from "@/services/evalJudgeStore";
import * as festival from "@/services/festivalBudget";
import * as incidents from "@/services/incidentAlerts";
import * as localeServices from "@/services/locale/services";
import * as localeSettings from "@/services/locale/settings";
import * as plans from "@/services/servicePlanStore";
import * as providers from "@/services/tts/providerSettings";
import * as references from "@/services/characterReferenceLines";
import * as seats from "@/services/conversationSeats";
import * as settings from "@/services/settingsService";
import * as speech from "@/services/tts/speechPerformanceSettings";
import * as stt from "@/services/stt/settings";
import * as sttDictionary from "@/services/stt/dictionary";
import * as sttProviders from "@/services/stt/providerSettings";
import * as voices from "@/services/tts/characterVoices";
import { getActiveEnvironment } from "@/services/environmentContext";
import { emptyPlan } from "@/services/servicePlans";
import { setFakeReport } from "./fakeAdminSettings";

setFakeReport("admin_festival_report", festival.FESTIVAL_BUDGET_KEY, festival.festivalDefaults);
setFakeReport("admin_incident_alerts", incidents.INCIDENT_ALERTS_KEY, incidents.incidentDefaults);

export interface AdminSettingCase {
  key: string;
  /** Screen of the current admin that saves this key. */
  screen: string;
  /** Production row: some fields only, plus one no screen shows. */
  prod: Record<string, unknown>;
  /** Row of sandbox-ulrich (sandbox-romed has none and inherits). */
  sandbox: Record<string, unknown>;
  changes: Array<{ path: string[]; value: unknown }>;
  /** Other production rows the save depends on. */
  others?: Array<{ key: string; environment_id: "prod"; value: unknown }>;
  today: () => Promise<unknown>;
}

/** Field kept by the screens that save the object as they read it. */
const HIDDEN = { champSansEcran: "gardé" };
const HASH = "a".repeat(64);

const patch = <T extends object>(load: () => Promise<T>, save: (value: T) => Promise<unknown>, change: Partial<T>) =>
  async () => save({ ...(await load()), ...change });

export const ADMIN_SETTING_CASES: AdminSettingCase[] = [
  {
    key: "ava_llm_settings", screen: "LLMConfigTab",
    prod: { LLM_MODEL: "openai/gpt-5.6-luna", LLM_TOP_P: 0.95, LLM_REASONING: { "openai/gpt-5.6-luna": true }, ...HIDDEN },
    sandbox: { LLM_TEMPERATURE: 0.6, LLM_CHARACTER_PROVIDER: { sort: "latency" } },
    changes: [{ path: ["LLM_MAX_TOKENS"], value: 420 }],
    today: patch(() => settings.loadLLMSettingsFromDB({ readOnly: true }), settings.saveLLMSettingsToDB, { LLM_MAX_TOKENS: 420 }),
  },
  {
    key: "ava_tts_settings", screen: "TTSConfigTab",
    prod: { modelId: "eleven_v3", speed: 1.05, ...HIDDEN }, sandbox: { stability: 0.4 },
    changes: [{ path: ["style"], value: 0.3 }],
    today: patch(settings.loadTTSSettingsFromDB, settings.saveTTSSettingsToDB, { style: 0.3 }),
  },
  {
    key: "ava_tts_settings_inworld", screen: "TTSConfigTab",
    prod: { voiceId: "voix-prod", ...HIDDEN }, sandbox: { speakingRate: 0.9 },
    changes: [{ path: ["temperature"], value: 0.5 }],
    today: patch(providers.loadInworldSettingsFromDB, providers.saveInworldSettingsToDB, { temperature: 0.5 }),
  },
  {
    key: "ava_tts_settings_fish", screen: "TTSConfigTab",
    prod: { referenceId: "voix-prod", ...HIDDEN }, sandbox: { volume: 2 },
    changes: [{ path: ["chunkLength"], value: 150 }],
    today: patch(providers.loadFishSettingsFromDB, providers.saveFishSettingsToDB, { chunkLength: 150 }),
  },
  {
    key: "ava_tts_settings_gradium", screen: "TTSConfigTab",
    prod: { voiceId: "voix-prod", outputFormat: "wav", byCharacter: { emma: { temp: 0.9 } }, ...HIDDEN },
    sandbox: { byCharacter: { max: { temp: 0.4 }, emma: { temp: 0.8, cfgCoef: 2.5 } } },
    changes: [{ path: ["temp"], value: 0.55 }],
    today: patch(providers.loadGradiumSettingsFromDB, providers.saveGradiumSettingsToDB, { temp: 0.55 }),
  },
  {
    key: "ava_tts_settings_cartesia", screen: "TTSConfigTab",
    prod: { voiceId: "voix-prod", ...HIDDEN }, sandbox: { modelId: "sonic-3" },
    changes: [{ path: ["language"], value: "en" }],
    today: patch(providers.loadCartesiaSettingsFromDB, providers.saveCartesiaSettingsToDB, { language: "en" }),
  },
  {
    key: "ava_tts_active_provider", screen: "DevicesTab",
    prod: { provider: "elevenlabs" }, sandbox: { provider: "gradium" },
    changes: [{ path: ["provider"], value: "fish" }],
    today: () => providers.setActiveProvider("fish"),
  },
  {
    key: "ava_tts_character_voices", screen: "CharacterIdentifiersPanel",
    prod: { max: { gradium: "voix-max" }, ava: { fish: "voix-ava" } },
    // Ignored: the voices are shared, production holds them.
    sandbox: { max: { gradium: "voix-ignoree" } },
    changes: [{ path: ["emma", "elevenlabs"], value: "voix-emma" }],
    today: async () => voices.saveCharacterVoices({ ...(await voices.loadCharacterVoicesFromDB()), emma: { elevenlabs: "voix-emma" } }),
  },
  {
    key: "ava_speech_performance", screen: "CharacterRuntimeSettingsTab",
    prod: { enabled: true, version: "v-prod", gradiumTagsEnabled: false, byCharacter: {} },
    sandbox: {
      enabled: true, version: "v1", gradiumTagsEnabled: false, gradiumPausesEnabled: true, ...HIDDEN,
      byCharacter: { max: { calme: { emotion: "neutral", delivery: "measured", speed: 1, pauses: "normal", instruction: "Diction claire" } } },
      pacing: { max: { ceiling: 1 } },
    },
    changes: [{ path: ["pacing", "emma"], value: { ceiling: 1, flares: "contained", window: 4, ramp: true } }],
    today: async () => {
      const environment = getActiveEnvironment();
      const saved = await speech.readSavedSpeechPerformance(environment);
      return speech.saveSpeechPerformanceSettings(
        { ...saved, pacing: { ...saved.pacing, emma: { ceiling: 1, flares: "contained", window: 4, ramp: true } } }, saved, environment);
    },
  },
  {
    key: "ava_gameplay_settings", screen: "RAGConfigTab, GameMasterConfigTab",
    prod: { TIMEOUT_SECONDS: 900, VOICE_HANDS_FREE: { enabled: true, endOfSpeechMs: 900 }, ...HIDDEN },
    sandbox: { RAG_TOP_K: 5, SPEECH_PACE: { openWords: 30 } },
    changes: [{ path: ["RAG_RETRIEVE_K"], value: 12 }],
    today: patch(settings.loadGameplaySettingsFromDB, settings.saveGameplaySettingsToDB, { RAG_RETRIEVE_K: 12 }),
  },
  {
    key: "ava_video_trigger_settings", screen: "CinematicRules",
    prod: { ENABLED: true, MAX_PER_SESSION: 4, ...HIDDEN }, sandbox: { LIVE_TEST_MODE: true },
    changes: [{ path: ["MIN_TURNS_BETWEEN"], value: 5 }],
    today: patch(settings.loadVideoTriggerSettingsFromDB, settings.saveVideoTriggerSettingsToDB, { MIN_TURNS_BETWEEN: 5 }),
  },
  {
    key: "ava_extract_settings", screen: "ExtractRules",
    prod: { ENABLED: true, ...HIDDEN }, sandbox: { PLACEMENT: "cue" },
    changes: [{ path: ["MAX_PER_SESSION"], value: 3 }],
    today: patch(settings.loadExtractSettingsFromDB, settings.saveExtractSettingsToDB, { MAX_PER_SESSION: 3 }),
  },
  {
    key: "ava_newsletter_settings", screen: "NewsletterSettingsPanel",
    prod: { ENABLED: false, SUBSCRIBE_URL: "https://exemple.test/inscription" }, sandbox: { ENABLED: false },
    changes: [{ path: ["ENABLED"], value: true }],
    today: patch(settings.loadNewsletterSettingsFromDB, settings.saveNewsletterSettingsToDB, { ENABLED: true }),
  },
  {
    key: "ava_questionnaire_questions", screen: "QuestionnaireQuestionsEditor",
    prod: { questions: { wrap_up: "Question de production ?" }, complementary: { interface: ["Et l'écran ?"] } },
    sandbox: { questions: { interface: "Question du bac à sable ?" }, videoQuestions: 2 },
    changes: [{ path: ["shortAnswerMaxWords"], value: 12 }],
    today: patch(settings.loadQuestionnaireQuestionsSettingsFromDB, settings.saveQuestionnaireQuestionsSettingsToDB, { shortAnswerMaxWords: 12 }),
  },
  {
    key: "ava_questionnaire_score_settings", screen: "QuestionnaireScoreEditor",
    prod: { prompt: "Consigne d'essai", model: "openai/gpt-5.6-luna" }, sandbox: { timeoutMs: 5000 },
    changes: [{ path: ["fallbackModel"], value: "google/gemini-2.5-flash-lite" }],
    today: patch(settings.loadQuestionnaireScoreSettingsFromDB, settings.saveQuestionnaireScoreSettingsToDB, { fallbackModel: "google/gemini-2.5-flash-lite" }),
  },
  {
    key: "ava_anti_hallucination_validator_settings", screen: "AntiHallucinationValidatorTab",
    prod: { authorizedFacts: "Fait d'essai", ...HIDDEN }, sandbox: { blockedAssertionRules: "Règle d'essai" },
    changes: [{ path: ["mode"], value: "observe" }],
    today: patch(settings.loadAntiHallucinationValidatorSettingsFromDB, settings.saveAntiHallucinationValidatorSettingsToDB, { mode: "observe" }),
  },
  {
    key: "ava_stt_settings", screen: "STTConfigTab",
    prod: { activeProvider: "deepgram" }, sandbox: { activeProvider: "gradium" },
    changes: [{ path: ["activeProvider"], value: "assemblyai" }],
    today: patch(stt.loadSTTSettingsFromDB, stt.saveSTTSettingsToDB, { activeProvider: "assemblyai" }),
  },
  {
    key: "ava_stt_dictionary", screen: "STTConfigTab",
    prod: { terms: ["Mot un"] }, sandbox: { terms: ["Mot deux", "Mot trois"] },
    changes: [{ path: ["terms"], value: ["Mot quatre", "mot quatre", " Mot cinq "] }],
    today: () => sttDictionary.saveDictionaryToDB({ terms: ["Mot quatre", "mot quatre", " Mot cinq "] }),
  },
  {
    key: "ava_stt_provider_settings", screen: "ProviderSettingsPanel",
    prod: { deepgram: { model: "nova-2" }, openai_whisper: { temperature: 0.2 } }, sandbox: { deepgram: { model: "nova-3", numerals: false } },
    changes: [{ path: ["deepgram", "endpointing"], value: 300 }],
    today: async () => {
      const all = await sttProviders.loadSTTProviderSettingsFromDB();
      return sttProviders.saveSTTProviderSettings("deepgram", { ...all.deepgram, endpointing: 300 });
    },
  },
  {
    key: "ava_output_settings", screen: "Admin",
    prod: { mode: "tts" }, sandbox: { mode: "tts" },
    changes: [{ path: ["mode"], value: "streaming_avatar" }],
    today: () => avatar.saveOutputSettingsToDB({ mode: "streaming_avatar" }),
  },
  {
    key: "ava_streaming_avatar_settings", screen: "StreamingAvatarConfigTab",
    prod: {
      activeProvider: "tavus", heygen: { avatarId: "avatar-global" }, tavus: { replicaId: "face-global", characters: { max: { echoEmotion: "dejected" } } },
      characterLinks: { max: { provider: "tavus" }, emma: { provider: "heygen" } },
      characterIds: { max: { tavus: { faceId: "face-max" } }, emma: { heygen: { avatarId: "avatar-emma", voiceId: "voix-emma" } } },
    },
    sandbox: { activeProvider: "heygen", heygen: { quality: "low" }, characterLinks: { max: { provider: "none" } } },
    changes: [{ path: ["connectionTimeoutMs"], value: 9000 }],
    today: patch(avatar.loadStreamingAvatarSettingsFromDB, avatar.saveStreamingAvatarSettingsToDB, { connectionTimeoutMs: 9000 }),
  },
  {
    key: "ava_device_services", screen: "DevicesTab",
    prod: { version: 2, smartphone: { output: "voice", characters: { max: { ttsProvider: "gradium", legacyVoiceId: "" } } } },
    sandbox: { tablet: { output: "avatar", avatarProvider: "tavus", ttsProvider: "fish", voiceIds: { emma: "voix-ancienne" } } },
    // Same voice as the one kept in the sandbox: the screen drops the copy.
    others: [{ key: voices.CHARACTER_VOICES_KEY, environment_id: "prod", value: { emma: { fish: "voix-ancienne" } } }],
    changes: [{ path: ["desktop", "output"], value: "voice" }],
    today: async () => {
      const value = await devices.loadDeviceServicesFromDB();
      return devices.saveDeviceServicesToDB(devices.dropRedundantLegacyVoices(
        { ...value, desktop: { ...value.desktop, output: "voice" } }, await voices.loadCharacterVoicesFromDB()));
    },
  },
  {
    key: "ava_locale_settings", screen: "LocalesTab",
    prod: { en: "sandbox" }, sandbox: { de: "sandbox" },
    changes: [{ path: ["en"], value: "public" }],
    today: patch(localeSettings.loadLocaleSettingsFromDB, localeSettings.saveLocaleSettingsToDB, { en: "public" }),
  },
  {
    key: "ava_locale_services", screen: "LocaleServicesPanel",
    prod: { en: { stt: { model: "nova-3", dictionary: ["Word"] }, characters: { max: { engine: "gradium", voices: { gradium: "voix-max-en" } } } } },
    sandbox: { de: { tts: { pronunciations: [{ written: "Mot", spoken: "Mo" }] } } },
    changes: [{ path: ["en", "stt", "languageCode"], value: "en-GB" }],
    today: async () => {
      const value = await localeServices.loadLocaleServicesFromDB();
      return localeServices.saveLocaleServicesToDB({ ...value, en: { ...value.en, stt: { ...value.en.stt, languageCode: "en-GB" } } });
    },
  },
  {
    key: "ava_character_sheet_compression", screen: "CharacterRuntimeSettingsTab",
    prod: { byCharacter: { max: "current" } }, sandbox: { byCharacter: { max: "guidelines" } },
    changes: [{ path: ["byCharacter", "emma"], value: "current" }],
    today: () => compression.saveSheetCompressionLevel("emma", "current"),
  },
  {
    key: "ava_reference_lines", screen: "ReferenceLinesPanel",
    prod: { enabled: false }, sandbox: { enabled: false },
    changes: [{ path: ["enabled"], value: true }],
    today: () => references.saveReferenceLinesSettings({ enabled: true }),
  },
  {
    key: "concurrency_limits", screen: "ConcurrencyLimitsPanel",
    prod: { enabled: true, videoMax: 3, stations: [{ id: "poste-1", label: "Poste 1", codeHash: HASH }] }, sandbox: { voiceMax: 4 },
    changes: [{ path: ["leaseSeconds"], value: 120 }],
    today: patch(seats.loadConcurrencyLimits, seats.saveConcurrencyLimits, { leaseSeconds: 120 }),
  },
  {
    key: "festival_budget", screen: "FestivalTab",
    prod: { startsOn: "2027-01-22", envelopeUsd: 500 }, sandbox: { fixedUsd: 20 },
    changes: [{ path: ["voiceEverywhere"], value: true }],
    today: async () => {
      const environment = getActiveEnvironment();
      const report = await festival.loadFestivalReport(environment);
      return festival.saveFestivalSettings(environment, { ...report.settings, voiceEverywhere: true });
    },
  },
  {
    key: "incident_alerts", screen: "IncidentAlertsPanel",
    prod: { enabled: true, serviceErrors: 4 }, sandbox: { mutedReplies: 5 },
    changes: [{ path: ["videoCalls"], value: 3 }],
    today: async () => {
      const environment = getActiveEnvironment();
      const report = await incidents.loadIncidentReport(environment);
      return incidents.saveIncidentSettings(environment, { ...report.settings, videoCalls: 3 });
    },
  },
  {
    key: "billing.service_plans", screen: "ServicePlanBoard",
    prod: { plans: { elevenlabs: { ...emptyPlan(), monthlyFeeUsd: 99 }, tavus: { ...emptyPlan(), included: 100 } } },
    // Ignored: the plans are those of the account, production holds them.
    sandbox: { plans: {} },
    changes: [{ path: ["plans", "tavus", "monthlyFeeUsd"], value: 59 }],
    today: async () => plans.saveServicePlan("tavus", { ...(await plans.loadServicePlans()).tavus, monthlyFeeUsd: 59 }),
  },
  {
    key: "ava_eval_notion_database_id", screen: "EvalJudgeTab",
    prod: { id: "11111111111111111111111111111111" }, sandbox: { id: "22222222222222222222222222222222" },
    changes: [{ path: ["id"], value: "33333333-3333-3333-3333-333333333333" }],
    today: () => evalStore.saveEvalNotionDatabaseId("33333333-3333-3333-3333-333333333333"),
  },
  {
    key: "ava_eval_score_weights", screen: "EvalJudgeTab",
    prod: { tone: 2 }, sandbox: { must_not: 4 },
    changes: [{ path: ["length"], value: 0.5 }],
    today: patch(evalScoring.loadScoreWeights, evalScoring.saveScoreWeights, { length: 0.5 }),
  },
];

/** Both rows of a case, and the rows it depends on. */
export function caseRows({ key, prod, sandbox, others = [] }: AdminSettingCase) {
  return [
    { key, environment_id: "prod" as const, value: prod as unknown },
    { key, environment_id: "sandbox-ulrich" as const, value: sandbox as unknown },
    ...others,
  ];
}

/** What a page does when it opens: no copy kept from a previous page or environment. */
export function resetSettingCaches(): void {
  localStorage.clear();
  stt.resetSTTSettingsCache();
  sttDictionary.resetSTTDictionaryCache();
  sttProviders.resetSTTProviderSettingsCache();
  localeSettings.resetLocaleSettingsCacheForTests();
  localeServices.resetLocaleServicesCacheForTests();
  devices.primeDeviceServicesFromLocal();
}

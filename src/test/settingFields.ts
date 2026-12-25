/** Reads the fields of the typed settings objects of src/services, so that none is forgotten by the inventory. */
import ts from "typescript";

/** Type of the object saved under each key. */
const SETTING_TYPES: Record<string, [file: string, type: string]> = {
  ava_llm_settings: ["settingsService", "LLMSettings"],
  ava_tts_settings: ["settingsService", "TTSSettings"],
  ava_questionnaire_followup_settings: ["settingsService", "QuestionnaireFollowUpSettings"],
  ava_questionnaire_questions: ["settingsService", "QuestionnaireQuestionsSettings"],
  ava_questionnaire_score_settings: ["settingsService", "QuestionnaireScoreSettings"],
  ava_gameplay_settings: ["settingsService", "GameplaySettings"],
  ava_video_trigger_settings: ["settingsService", "VideoTriggerSettings"],
  ava_newsletter_settings: ["settingsService", "NewsletterSettings"],
  ava_extract_settings: ["settingsService", "ExtractSettings"],
  ava_max_prompt_control_settings: ["settingsService", "MaxPromptControlSettings"],
  ava_anti_hallucination_validator_settings: ["settingsService", "AntiHallucinationValidatorSettings"],
  ava_tts_settings_inworld: ["tts/providerSettings", "InworldSettings"],
  ava_tts_settings_fish: ["tts/providerSettings", "FishSettings"],
  ava_tts_settings_gradium: ["tts/providerSettings", "GradiumSettings"],
  ava_tts_settings_cartesia: ["tts/providerSettings", "CartesiaSettings"],
  ava_tts_character_voices: ["tts/characterVoices", "CharacterVoiceCatalogue"],
  ava_speech_performance: ["tts/speechPerformanceSettings", "SpeechPerformanceSettings"],
  ava_stt_settings: ["stt/types", "STTSettings"],
  ava_stt_dictionary: ["stt/dictionary", "STTDictionary"],
  ava_stt_provider_settings: ["stt/providerSettings", "STTProviderSettingsMap"],
  ava_output_settings: ["streamingAvatar/types", "OutputSettings"],
  ava_streaming_avatar_settings: ["streamingAvatar/types", "StreamingAvatarSettings"],
  ava_device_services: ["deviceServices", "DeviceServicesSettings"],
  ava_locale_settings: ["locale/settings", "LocaleSettings"],
  ava_locale_services: ["locale/services", "LocaleServicesSettings"],
  ava_character_sheet_compression: ["characterSheetCompression", "SheetCompressionSettings"],
  ava_reference_lines: ["characterReferenceLines", "ReferenceLinesSettings"],
  concurrency_limits: ["conversationSeats", "ConcurrencyLimits"],
  festival_budget: ["festivalBudget", "FestivalSettings"],
  incident_alerts: ["incidentAlerts", "IncidentSettings"],
  ava_eval_score_weights: ["evalJudgeScoring", "EvalScoreWeights"],
};
/** `plans.<service>.x`: the row holds one of these per service. */
const PLAN: [string, string] = ["servicePlans", "SavedServicePlan"];

export const TYPED_SETTING_KEYS = [...Object.keys(SETTING_TYPES), "billing.service_plans"];

/** « a.b.c » of every field, `*` for a name that varies (record with free names). */
export function typedSettingFields(): Map<string, string[]> {
  const { config } = ts.readConfigFile("tsconfig.app.json", ts.sys.readFile);
  const { options } = ts.convertCompilerOptionsFromJson(config.compilerOptions, ".");
  const entries = [...Object.entries(SETTING_TYPES), ["billing.service_plans", PLAN] as [string, [string, string]]];
  const program = ts.createProgram([...new Set(entries.map(([, [file]]) => `src/services/${file}.ts`))], { ...options, noEmit: true });
  const checker = program.getTypeChecker();

  const fieldsOf = (type: ts.Type, path: string[], open: ts.Type[]): string[] => {
    const object = checker.getNonNullableType(type);
    if (checker.isArrayType(object)) {
      const [item] = checker.getTypeArguments(object as ts.TypeReference);
      return item.flags & ts.TypeFlags.Object ? fieldsOf(item, path, [...open, object]) : [path.join(".")];
    }
    const parts = object.isUnion() ? object.types : [object];
    const plain = parts.every((part) => !(part.flags & ts.TypeFlags.Object) || checker.isTupleType(part) || part.getCallSignatures().length > 0);
    if (plain || open.includes(object)) return [path.join(".")];
    return parts.flatMap((part) => {
      const free = part.getStringIndexType();
      return [
        ...(free ? fieldsOf(free, [...path, "*"], [...open, object]) : []),
        ...part.getProperties().flatMap((property) => fieldsOf(checker.getTypeOfSymbol(property), [...path, property.getName()], [...open, object])),
      ];
    });
  };

  return new Map(entries.map(([key, [file, name]]) => {
    const source = program.getSourceFile(`src/services/${file}.ts`);
    const symbol = source && checker.getSymbolAtLocation(source);
    const found = symbol && checker.getExportsOfModule(symbol).find((item) => item.getName() === name);
    if (!found) throw new Error(`Type introuvable : ${name} dans src/services/${file}.ts`);
    const resolved = found.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(found) : found;
    const root = key === "billing.service_plans" ? ["plans", "*"] : [];
    return [key, [...new Set(fieldsOf(checker.getDeclaredTypeOfSymbol(resolved), root, []))]];
  }));
}

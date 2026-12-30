/**
 * Reads what the publication gate (lot M10b) compares, for the active environment:
 * the French texts of each scope, as the panels of Diffusion › Langues list them,
 * and their translations in `translations_global`. Read only; a scope that cannot
 * be read is `null` (the gate then says « illisible », never « conforme »).
 */
import { hasScriptedLines, scriptedCharacterSources } from "@/services/characterConversationContinuity";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";
import { getCharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import { getQuestionnaireQuestionsSettings, loadQuestionnaireQuestionsSettingsFromDB } from "@/services/settingsService";
import { listVideoTriggers } from "@/services/videoTriggerService";
import {
  CHARACTER_LINE_SCOPE,
  QUESTIONNAIRE_LINE_ENTITY,
  QUESTIONNAIRE_LINE_SCOPE,
  VIDEO_TEXT_FIELD_LABELS,
  VIDEO_TEXT_SCOPE,
  characterLineField,
  loadTranslationRowsForAdmin,
  questionnaireLineField,
  questionnaireLineSources,
  videoTextEntity,
  videoTextField,
  videoTextSources,
  type GateScope,
  type GateSource,
  type PublicationGateInputs,
  type ScopeGateInput,
  type TranslationRow,
} from "@/services/locale";

/** Every character with written lines. A character not open yet is named as such; this scope never blocks a language. */
async function characterSources(): Promise<GateSource[]> {
  const characters = AVA_CHARACTER_REGISTRY.entries.filter(({ key }) => hasScriptedLines(key));
  const readiness = await Promise.all(characters.map(({ key }) => getCharacterRuntimeReadiness(key).catch(() => null)));
  return characters.flatMap(({ key, displayName, availability }, index) => scriptedCharacterSources(key, readiness[index]?.openingLine ?? null)
    .map((french): GateSource => ({ scope: "character", entity_id: key, field: characterLineField(french), french,
      label: `${displayName}${availability === "active" ? "" : " (inactif)"} — « ${french} »` })));
}

async function questionnaireSources(): Promise<GateSource[]> {
  const settings = await loadQuestionnaireQuestionsSettingsFromDB().catch(() => getQuestionnaireQuestionsSettings());
  return questionnaireLineSources(settings).map((french): GateSource => ({
    scope: "questionnaire", entity_id: QUESTIONNAIRE_LINE_ENTITY, field: questionnaireLineField(french), french, label: `« ${french} »`,
  }));
}

async function videoSources(): Promise<GateSource[]> {
  const videos = await listVideoTriggers();
  return videos.flatMap((video) => videoTextSources(video).map(({ field, french }): GateSource => ({
    scope: "video", entity_id: videoTextEntity(video), field: videoTextField(field, french), french,
    label: `${video.title} — ${VIDEO_TEXT_FIELD_LABELS[field]}`,
  })));
}

const SCOPE_TABLE: Record<GateScope, TranslationRow["scope"]> = {
  ui: "ui",
  character: CHARACTER_LINE_SCOPE,
  questionnaire: QUESTIONNAIRE_LINE_SCOPE,
  video: VIDEO_TEXT_SCOPE,
};

async function scopeInput(scope: GateScope, sources: () => Promise<GateSource[]>): Promise<ScopeGateInput | null> {
  try {
    const [list, rows] = await Promise.all([sources(), loadTranslationRowsForAdmin(SCOPE_TABLE[scope])]);
    return { sources: list, rows };
  } catch (error) {
    console.warn(`[traductions] Porte de publication : portée « ${scope} » illisible`, error);
    return null;
  }
}

/** Screen sources live in the code (catalogue): only their translations are read. */
export async function loadPublicationGateInputs(): Promise<PublicationGateInputs> {
  const [ui, character, questionnaire, video] = await Promise.all([
    scopeInput("ui", async () => []),
    scopeInput("character", characterSources),
    scopeInput("questionnaire", questionnaireSources),
    scopeInput("video", videoSources),
  ]);
  return { ui, character, questionnaire, video };
}

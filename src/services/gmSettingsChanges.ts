import { normalizeExperienceFrameConfig } from "@/services/experienceFrame";
import { PRIORITY_KEYS } from "@/services/gmPriorities";
import type { ExperienceDirectorConfig } from "@/types";

/** The sections of the GM settings screen, with the settings each one shows. */
export type GmSettingSection = "essential" | "behaviour" | "texts" | "expert";

const FIELDS: Record<GmSettingSection, Array<(config: ExperienceDirectorConfig) => unknown>> = {
  essential: [
    (config) => config.editor.gmMode ?? "full",
    (config) => [...(config.activeCharacters ?? [])].sort(),
    (config) => normalizeExperienceFrameConfig(config.frame).enabled,
    (config) => normalizeExperienceFrameConfig(config.frame).posture,
    (config) => config.editor.allowCinematics,
  ],
  behaviour: [
    (config) => config.editor.guardrails.opennessPace,
    (config) => config.editor.guardrails.derailTolerance,
    (config) => config.editor.guardrails.falseStatusGuidance,
    (config) => config.editor.characterTimeCues !== false,
  ],
  texts: [
    (config) => normalizeExperienceFrameConfig(config.frame).frameText,
    (config) => normalizeExperienceFrameConfig(config.frame).callPresentText,
    (config) => normalizeExperienceFrameConfig(config.frame).exposureSeen,
    (config) => normalizeExperienceFrameConfig(config.frame).exposureUnseen,
    (config) => normalizeExperienceFrameConfig(config.frame).postureNotes,
    (config) => config.editor.projectContext,
    (config) => config.editor.openQuestions,
    (config) => config.editor.customInstructions,
  ],
  expert: [
    (config) => config.editor.tone,
    (config) => config.editor.guidanceLength,
    ...PRIORITY_KEYS.map((key) => (config: ExperienceDirectorConfig) => config.editor.priorityLevels[key]),
    (config) => config.directorTimeoutMs,
  ],
};

/** Display only: how many settings of each section differ between two normalized configs. */
export function countGmChanges(config: ExperienceDirectorConfig, reference: ExperienceDirectorConfig): Record<GmSettingSection, number> {
  const count = (section: GmSettingSection) =>
    FIELDS[section].filter((read) => JSON.stringify(read(config)) !== JSON.stringify(read(reference))).length;
  return { essential: count("essential"), behaviour: count("behaviour"), texts: count("texts"), expert: count("expert") };
}

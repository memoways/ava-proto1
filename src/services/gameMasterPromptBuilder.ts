import type { ExperienceDirectorConfig, ExperienceDirectorGuardrails } from "@/types";
import {
  cinematicsFragment,
  customInstructionsFragment,
  derailFragment,
  falseStatusFragment,
  GUIDANCE_LABELS,
  guidanceLengthFragment,
  OFF_WORLD_GUIDANCE_RULE,
  openQuestionsFragment,
  opennessFragment,
  prioritiesFragment,
  projectContextFragment,
  TONE_LABELS,
  toneFragment,
} from "./gmSettingsRegistry";

/** Header of the settings block; the compiled block runs from the optional project sections to the footer. */
export const GM_SETTINGS_BLOCK_HEADER = "## RÉGLAGES ADMINISTRATEUR ACTIFS";
const GM_SETTINGS_BLOCK_FOOTER = "Ces réglages complètent les règles de format JSON ci-dessus sans les remplacer.";
const GM_SETTINGS_LEADING_SECTIONS = ["## CONTEXTE DU PROJET", "## QUESTIONS OUVERTES"];

export function buildGuardrailsBlock(guardrails: ExperienceDirectorGuardrails): string {
  return `Garde-fous de conversation :
${opennessFragment(guardrails)}
${derailFragment(guardrails)}
- ${OFF_WORLD_GUIDANCE_RULE}
${falseStatusFragment(guardrails)}`;
}

/** Settings block exactly as appended after the base prompt (leading newline included). */
function renderSettingsBlock(config: ExperienceDirectorConfig): string {
  const projectContext = projectContextFragment(config);
  const openQuestions = openQuestionsFragment(config);
  return `${projectContext ? `\n${projectContext}\n` : ""}${openQuestions ? `\n${openQuestions}\n` : ""}
${GM_SETTINGS_BLOCK_HEADER}

${toneFragment(config)}
${guidanceLengthFragment(config)}

${prioritiesFragment(config)}

Actions autorisées :
${cinematicsFragment(config)}

${config.editor.guardrails ? buildGuardrailsBlock(config.editor.guardrails) : ""}

${customInstructionsFragment(config)}

${GM_SETTINGS_BLOCK_FOOTER}`;
}

/** Settings block compiled from the registry fragments ("Voir ce que reçoit le GM"). */
export function compileGmSettingsBlock(config: ExperienceDirectorConfig): string {
  return renderSettingsBlock(config).trim();
}

/**
 * Removes every compiled settings block frozen in a stored prompt so the
 * runtime can append the one compiled from the pinned config, never two.
 * A prompt without the settings header is returned trimmed, untouched.
 */
export function stripCompiledSettingsBlock(prompt: string): string {
  let text = prompt;
  for (;;) {
    const header = text.indexOf(`\n${GM_SETTINGS_BLOCK_HEADER}`);
    if (header < 0) return text.trim();
    let start = header;
    for (const section of GM_SETTINGS_LEADING_SECTIONS) {
      const index = text.lastIndexOf(`\n${section}`, header);
      if (index >= 0 && index < start) start = index;
    }
    const footer = text.indexOf(GM_SETTINGS_BLOCK_FOOTER, header);
    const tail = footer >= 0 ? text.slice(footer + GM_SETTINGS_BLOCK_FOOTER.length).trim() : "";
    text = [text.slice(0, start).trim(), tail].filter(Boolean).join("\n\n");
  }
}

export function buildExperienceDirectorPrompt(basePrompt: string, config: ExperienceDirectorConfig): string {
  return `${stripCompiledSettingsBlock(basePrompt)}\n${renderSettingsBlock(config)}`;
}

export { OFF_WORLD_GUIDANCE_RULE };

export const GM_TONE_OPTIONS = [
  { value: "discreet", label: "Discret", description: TONE_LABELS.discreet },
  { value: "balanced", label: "Équilibré", description: TONE_LABELS.balanced },
  { value: "directive", label: "Directif", description: TONE_LABELS.directive },
] as const;

export const GM_GUIDANCE_OPTIONS = [
  { value: "short", label: "Très courte", description: GUIDANCE_LABELS.short },
  { value: "balanced", label: "Équilibrée", description: GUIDANCE_LABELS.balanced },
  { value: "detailed", label: "Détaillée", description: GUIDANCE_LABELS.detailed },
] as const;


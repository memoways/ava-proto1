/**
 * The published Game Master in the bench, as it is or less restrained, in memory only (26 Dec 2026).
 *
 * Without a session the live chain has no published version: the Game Master then plays the prompt of the code without
 * its settings, and the call the default frame. An arm with `gm=…` hands the version over, as a real call pins it.
 */
import type { PinnedDirectorRuntime } from "@/services/experienceOrchestration";

/** `published`: as it is. `fast`: « Ouverture du personnage : rapide ». `fast-nosteps`: also without the principle below. */
export const GM_TRIALS = ["published", "fast", "fast-nosteps"] as const;
export type GmTrial = typeof GM_TRIALS[number];
const SMALL_STEPS = " révéler par petites marches, un mystère à la fois ;";

/** Throws when there is nothing to change: a silent miss would compare today's Game Master with itself. */
export function gameMasterRuntime(published: PinnedDirectorRuntime, trial: GmTrial): PinnedDirectorRuntime {
  if (!published.prompt?.trim() || !published.config) throw new Error("Version publiée du Game Master incomplète.");
  if (trial === "published") return published;
  const { editor } = published.config;
  if (!editor.guardrails || editor.guardrails.opennessPace === "fast") throw new Error("L'ouverture publiée est absente ou déjà « rapide ».");
  const parts = (editor.projectContext ?? "").split(SMALL_STEPS);
  if (trial === "fast-nosteps" && parts.length !== 2) throw new Error(`Principe des petites marches trouvé ${parts.length - 1} fois.`);
  return { ...published, config: { ...published.config, editor: {
    ...editor,
    guardrails: { ...editor.guardrails, opennessPace: "fast" },
    ...(trial === "fast-nosteps" ? { projectContext: parts.join("") } : {}),
  } } };
}

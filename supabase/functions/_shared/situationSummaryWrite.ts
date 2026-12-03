/**
 * What `sync-notion` may write to `character_prompts.situation_summary`.
 *
 * A character cannot answer without its PRÉSENT: an empty generation (model
 * refused, retired, silent) must never replace the stored text. On 3 December 2026
 * a resync did exactly that and every reply of Max and Emma became a fallback line.
 */

export type SituationSummaryGeneration = { text: string; failure: string | null };

export function situationSummaryWrite(
  name: string,
  generation: SituationSummaryGeneration,
): { columns: { situation_summary?: string }; error: string | null } {
  const text = generation.text.trim();
  if (text) return { columns: { situation_summary: text }, error: null };
  return {
    columns: {},
    error: `${name}: situation actuelle non régénérée (${generation.failure ?? "réponse vide du modèle"}) — le texte précédent est conservé ; s'il n'y en a aucun, le personnage ne peut pas répondre`,
  };
}

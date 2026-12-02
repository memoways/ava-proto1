/**
 * Reads failed model calls of `llm_usage` (written by proxy-llm for every app call, with its
 * `error_message`) so Admin › Alertes shows them even when `voice_error_events` is missing.
 * A retired model answers 404 « no longer available »: those are counted apart.
 */

export interface LlmFailureRow {
  feature_key: string | null;
  model: string | null;
  error_message: string | null;
}

export interface LlmFailureGroup {
  feature: string;
  model: string;
  count: number;
  retiredModel: boolean;
  lastMessage: string;
}

/** OpenRouter answers 404 « … is no longer available » for a retired id. */
export function isRetiredModelError(message: string | null | undefined): boolean {
  return /\b404\b|no longer available|not a valid model|no endpoints found/i.test(message ?? "");
}

export function summarizeLlmFailures(rows: readonly LlmFailureRow[]): { retired: number; other: number; groups: LlmFailureGroup[] } {
  const byKey = new Map<string, LlmFailureGroup>();
  for (const row of rows) {
    const feature = row.feature_key || "inconnu";
    const model = row.model || "inconnu";
    const retiredModel = isRetiredModelError(row.error_message);
    const key = `${feature}|${model}|${retiredModel}`;
    const group = byKey.get(key) ?? { feature, model, count: 0, retiredModel, lastMessage: "" };
    group.count += 1;
    group.lastMessage = (row.error_message ?? "").replace(/\s+/g, " ").slice(0, 140);
    byKey.set(key, group);
  }
  const groups = [...byKey.values()].sort((a, b) => Number(b.retiredModel) - Number(a.retiredModel) || b.count - a.count);
  return {
    retired: groups.filter((g) => g.retiredModel).reduce((sum, g) => sum + g.count, 0),
    other: groups.filter((g) => !g.retiredModel).reduce((sum, g) => sum + g.count, 0),
    groups,
  };
}

import type { GameplaySettings } from "@/services/settingsService";
import type { RagEmbeddingProfileId } from "@/services/ragIndexService";
import { maxRagFormatOptionsForVariant } from "@/services/maxRagVariant";
import { MAX_MAX_RAG_CONTEXT_CHARS, MAX_MAX_RAG_ITEM_CHARS, MAX_MAX_RAG_ITEMS } from "@/services/ragService";

export const SELECTABLE_PROFILES: RagEmbeddingProfileId[] = [
  "voyage-4-realtime",
  "voyage-context-4-quality",
  "voyage-3-legacy",
  "openai-legacy",
];

export function formatDate(value: string | null | undefined): string {
  if (!value) return "jamais";
  return new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

/** Room of the memories in the instructions, for one version of them. */
export function memoryBudget(variant: GameplaySettings["MAX_PROMPT_VARIANT"]) {
  const ragFormat = maxRagFormatOptionsForVariant(variant);
  return {
    effectiveMaxItems: ragFormat.maxItems ?? MAX_MAX_RAG_ITEMS,
    effectiveItemChars: ragFormat.itemChars ?? MAX_MAX_RAG_ITEM_CHARS,
    effectiveTotalChars: ragFormat.totalChars ?? MAX_MAX_RAG_CONTEXT_CHARS,
  };
}

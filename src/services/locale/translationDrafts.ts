/**
 * LLM drafts of interface translations (multilingual plan, section 3.7, lot
 * M3a). Called from the back-office only, through proxy-llm (key on the
 * server). A draft is never shown to players: it must be reviewed, then
 * validated.
 *
 * Spending rule: the estimate is shown before any call, and a request above
 * `MAX_DRAFT_COST_USD` or `MAX_DRAFT_TEXTS` is refused (larger batches need
 * Ulrich's agreement with the amount, plan section 7).
 */
import { callLLM } from "../openRouterLLM";
import { LOCALE_ADMIN_NAMES } from "./locales";
import { UI_CATALOG, frenchUiText, type UiTextKey } from "./catalog";
import { samePlaceholders, type TranslatableLocale } from "./translations";

export const TRANSLATION_DRAFT_MODEL = "openai/gpt-5.6-luna";
/** USD per million tokens, OpenRouter catalogue read on 26 November 2026 (llmLatencyBench). */
export const TRANSLATION_DRAFT_PRICE = { input: 0.2, output: 1.2 } as const;
export const MAX_DRAFT_TEXTS = 60;
export const MAX_DRAFT_COST_USD = 0.05;

const PROMPT_OVERHEAD_CHARS = 1200;
const CHARS_PER_TOKEN = 3.5;
/** Output is JSON of the same texts; a translation is rarely longer than 1.3× the French. */
const OUTPUT_RATIO = 1.5;

export interface DraftEstimate {
  texts: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  allowed: boolean;
  reason: string | null;
}

export function estimateTranslationDrafts(keys: readonly UiTextKey[]): DraftEstimate {
  const frenchChars = keys.reduce((sum, key) => sum + frenchUiText(key).length + key.length + 8, 0);
  const inputTokens = Math.ceil((PROMPT_OVERHEAD_CHARS + frenchChars) / CHARS_PER_TOKEN);
  const outputTokens = Math.ceil((frenchChars * OUTPUT_RATIO) / CHARS_PER_TOKEN);
  // Doubled: a failed first call may be retried once by hand.
  const costUsd = 2 * ((inputTokens * TRANSLATION_DRAFT_PRICE.input + outputTokens * TRANSLATION_DRAFT_PRICE.output) / 1e6);
  const reason = keys.length === 0
    ? "Aucun texte à traduire."
    : keys.length > MAX_DRAFT_TEXTS
      ? `Plus de ${MAX_DRAFT_TEXTS} textes : réduire la sélection.`
      : costUsd > MAX_DRAFT_COST_USD
        ? `Coût estimé au-delà de ${MAX_DRAFT_COST_USD} $ : accord d'Ulrich avec le montant nécessaire.`
        : null;
  return { texts: keys.length, inputTokens, outputTokens, costUsd, allowed: reason === null, reason };
}

export function formatUsd(value: number): string {
  return value < 0.01 ? `< 0,01 $` : `${value.toFixed(2).replace(".", ",")} $`;
}

const LANGUAGE_NAMES_EN: Record<TranslatableLocale, string> = { en: "English", de: "German", es: "Spanish" };

export function buildDraftMessages(keys: readonly UiTextKey[], locale: TranslatableLocale) {
  const texts = Object.fromEntries(keys.map((key) => {
    const entry: { fr: string; screen: string; note?: string } = UI_CATALOG[key];
    return [key, { fr: entry.fr, screen: entry.screen, ...(entry.note ? { note: entry.note } : {}) }];
  }));
  const system = [
    `You translate the French player interface of "Où est Ava ?", an interactive film experience in which players phone the film's characters, into ${LANGUAGE_NAMES_EN[locale]}.`,
    "Keep the tone: short, warm, informal (French « tu » becomes the informal register of the target language when it has one).",
    "Keep the film title « Où est Ava ? » untranslated. Keep every {marker} exactly as written. Keep typographic ellipses (…).",
    "Return only JSON: an object mapping each key to its translation, with exactly the keys given.",
  ].join("\n");
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: JSON.stringify(texts) },
  ];
}

export function draftResponseFormat(keys: readonly UiTextKey[]) {
  return {
    type: "json_schema",
    json_schema: {
      name: "ui_translations",
      strict: true,
      schema: {
        type: "object",
        properties: Object.fromEntries(keys.map((key) => [key, { type: "string" }])),
        required: [...keys],
        additionalProperties: false,
      },
    },
  } as const;
}

export interface DraftResult {
  drafts: Partial<Record<UiTextKey, string>>;
  /** Keys whose answer was missing, empty or lost a {marker}: left untranslated. */
  rejected: UiTextKey[];
}

/** Keeps only usable answers: a non-empty string that keeps the French markers. */
export function parseDraftAnswer(raw: string, keys: readonly UiTextKey[]): DraftResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, ""));
  } catch {
    return { drafts: {}, rejected: [...keys] };
  }
  const object = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  const drafts: Partial<Record<UiTextKey, string>> = {};
  const rejected: UiTextKey[] = [];
  for (const key of keys) {
    const value = object[key];
    if (typeof value === "string" && value.trim() && samePlaceholders(frenchUiText(key), value)) drafts[key] = value.trim();
    else rejected.push(key);
  }
  return { drafts, rejected };
}

export async function generateTranslationDrafts(
  keys: readonly UiTextKey[],
  locale: TranslatableLocale,
  llm: typeof callLLM = callLLM,
): Promise<DraftResult> {
  const estimate = estimateTranslationDrafts(keys);
  if (!estimate.allowed) throw new Error(estimate.reason ?? "Brouillons refusés.");
  const raw = await llm(buildDraftMessages(keys, locale), {
    model: TRANSLATION_DRAFT_MODEL,
    temperature: 0.2,
    max_tokens: Math.max(400, estimate.outputTokens * 2),
    timeoutMs: 60_000,
    reasoning: false,
    response_format: draftResponseFormat(keys),
    feature_key: "translation_draft",
  });
  return parseDraftAnswer(raw, keys);
}

/** Back-office label for the language, used in the confirmation. */
export function draftLanguageLabel(locale: TranslatableLocale): string {
  return LOCALE_ADMIN_NAMES[locale].toLowerCase();
}

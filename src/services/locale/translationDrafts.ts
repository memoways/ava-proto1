/**
 * LLM drafts of interface translations (multilingual plan, section 3.7, lot
 * M3a). Called from the back-office only, through proxy-llm (key on the
 * server). A draft is never shown to players: it must be reviewed, then
 * validated.
 *
 * Spending rule: the estimate is shown before any call, and a request above
 * `MAX_DRAFT_COST_USD` or `MAX_DRAFT_TEXTS` is refused (larger requests need
 * Ulrich's agreement with the amount, plan section 7).
 *
 * Lot M3b: the catalogue grew to every player text (about 170). A request is
 * sent in calls of at most `DRAFT_BATCH_SIZE` texts, one after the other; the
 * estimate and the limit cover the whole request. Each call also stays within
 * proxy-llm's own bounds (`max_tokens` at most 4000, response schema at most
 * 4000 characters), so a batch closes early when its texts are long.
 */
import { callLLM } from "../openRouterLLM";
import { LOCALE_ADMIN_NAMES } from "./locales";
import { UI_CATALOG, frenchUiText, type UiTextKey } from "./catalog";
import { samePlaceholders, type TranslatableLocale } from "./translations";

export const TRANSLATION_DRAFT_MODEL = "openai/gpt-5.6-luna";
/** USD per million tokens, OpenRouter catalogue read on 26 November 2026 (llmLatencyBench). */
export const TRANSLATION_DRAFT_PRICE = { input: 0.2, output: 1.2 } as const;
/** Texts per model call (one strict JSON answer stays short). */
export const DRAFT_BATCH_SIZE = 60;
/** Texts per request, all calls together. */
export const MAX_DRAFT_TEXTS = 400;
export const MAX_DRAFT_COST_USD = 0.05;
/** proxy-llm refuses `max_tokens` above 4000 (supabase/functions/proxy-llm/index.ts). */
export const MAX_DRAFT_CALL_TOKENS = 4000;
/** proxy-llm drops a response schema longer than this (supabase/functions/proxy-llm/payload.ts). */
export const MAX_DRAFT_SCHEMA_CHARS = 4000;

export function draftBatches<T>(keys: readonly T[], size = DRAFT_BATCH_SIZE): T[][] {
  const batches: T[][] = [];
  for (let start = 0; start < keys.length; start += size) batches.push(keys.slice(start, start + size));
  return batches;
}

const PROMPT_OVERHEAD_CHARS = 1200;
const CHARS_PER_TOKEN = 3.5;
/** Output is JSON of the same texts; a translation is rarely longer than 1.3× the French. */
const OUTPUT_RATIO = 1.5;

function textChars(key: UiTextKey): number {
  return frenchUiText(key).length + key.length + 8;
}

function outputTokensFor(chars: number): number {
  return Math.ceil((chars * OUTPUT_RATIO) / CHARS_PER_TOKEN);
}

/** Tokens asked for one call: twice the expected answer, within proxy-llm's bound. */
export function draftCallMaxTokens(keys: readonly UiTextKey[]): number {
  const chars = keys.reduce((sum, key) => sum + textChars(key), 0);
  return Math.min(MAX_DRAFT_CALL_TOKENS, Math.max(400, outputTokensFor(chars) * 2));
}

/**
 * Splits the keys into model calls: at most `DRAFT_BATCH_SIZE` texts, an
 * answer that fits `MAX_DRAFT_CALL_TOKENS` with room to spare and a schema
 * proxy-llm keeps.
 */
export function draftKeyBatches(keys: readonly UiTextKey[]): UiTextKey[][] {
  const batches: UiTextKey[][] = [];
  let current: UiTextKey[] = [];
  let chars = 0;
  for (const key of keys) {
    const nextChars = chars + textChars(key);
    const next = [...current, key];
    const fits = next.length <= DRAFT_BATCH_SIZE
      && outputTokensFor(nextChars) * 2 <= MAX_DRAFT_CALL_TOKENS
      && JSON.stringify(draftResponseFormat(next).json_schema.schema).length <= MAX_DRAFT_SCHEMA_CHARS;
    if (current.length > 0 && !fits) {
      batches.push(current);
      current = [key];
      chars = textChars(key);
    } else {
      current = next;
      chars = nextChars;
    }
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

export interface DraftEstimate {
  texts: number;
  /** Model calls the request needs. */
  calls: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  allowed: boolean;
  reason: string | null;
}

export function estimateTranslationDrafts(keys: readonly UiTextKey[]): DraftEstimate {
  const frenchChars = keys.reduce((sum, key) => sum + textChars(key), 0);
  const calls = draftKeyBatches(keys).length;
  const inputTokens = Math.ceil((PROMPT_OVERHEAD_CHARS * Math.max(1, calls) + frenchChars) / CHARS_PER_TOKEN);
  const outputTokens = outputTokensFor(frenchChars);
  // Doubled: a failed first call may be retried once by hand.
  const costUsd = 2 * ((inputTokens * TRANSLATION_DRAFT_PRICE.input + outputTokens * TRANSLATION_DRAFT_PRICE.output) / 1e6);
  const reason = keys.length === 0
    ? "Aucun texte à traduire."
    : keys.length > MAX_DRAFT_TEXTS
      ? `Plus de ${MAX_DRAFT_TEXTS} textes : réduire la sélection.`
      : costUsd > MAX_DRAFT_COST_USD
        ? `Coût estimé au-delà de ${MAX_DRAFT_COST_USD} $ : accord d'Ulrich avec le montant nécessaire.`
        : null;
  return { texts: keys.length, calls, inputTokens, outputTokens, costUsd, allowed: reason === null, reason };
}

export function formatUsd(value: number): string {
  return value < 0.01 ? `< 0,01 $` : `${value.toFixed(2).replace(".", ",")} $`;
}

const LANGUAGE_NAMES_EN: Record<TranslatableLocale, string> = { en: "English", de: "German", es: "Spanish" };

/**
 * Register chosen by Ulrich per target language (lot M9a, 9 December 2026: German « follows the French »).
 * The journey screens say « tu » and the spoken questionnaire says « vous »: each text keeps its own register.
 * Languages absent here keep the prompts used so far (English unchanged).
 */
export const REGISTER_RULES: Partial<Record<TranslatableLocale, string>> = {
  de: "Register: follow the French of each text. French « tu » becomes « du » (with its verb forms and « dein »); French « vous » addressing one person becomes formal « Sie » (capitalised, with « Ihr », « Ihnen » and matching verb forms); a text that addresses no one stays neutral. Never switch a text from « du » to « Sie » or back.",
};

export function registerRule(locale: TranslatableLocale): string | null {
  return REGISTER_RULES[locale] ?? null;
}

export function buildDraftMessages(keys: readonly UiTextKey[], locale: TranslatableLocale) {
  const texts = Object.fromEntries(keys.map((key) => {
    const entry: { fr: string; screen: string; note?: string } = UI_CATALOG[key];
    return [key, { fr: entry.fr, screen: entry.screen, ...(entry.note ? { note: entry.note } : {}) }];
  }));
  const system = [
    `You translate the French player interface of "Où est Ava ?", an interactive film experience in which players phone the film's characters, into ${LANGUAGE_NAMES_EN[locale]}.`,
    registerRule(locale)
      ? `Keep the tone: short and warm. ${registerRule(locale)}`
      : "Keep the tone: short, warm, informal (French « tu » becomes the informal register of the target language when it has one).",
    "Translate faithfully, sentence by sentence: never rewrite, shorten, explain or add anything (the player's role and the briefing are fixed texts).",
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
  const result: DraftResult = { drafts: {}, rejected: [] };
  for (const batch of draftKeyBatches(keys)) {
    const raw = await llm(buildDraftMessages(batch, locale), {
      model: TRANSLATION_DRAFT_MODEL,
      temperature: 0.2,
      max_tokens: draftCallMaxTokens(batch),
      timeoutMs: 60_000,
      reasoning: false,
      response_format: draftResponseFormat(batch),
      feature_key: "translation_draft",
    });
    const answer = parseDraftAnswer(raw, batch);
    Object.assign(result.drafts, answer.drafts);
    result.rejected.push(...answer.rejected);
  }
  return result;
}

// ── Scripted lines of a character (lot M4) ─────────────────────────────────

export function estimateLineDrafts(lines: readonly string[]): DraftEstimate {
  const chars = lines.reduce((sum, line) => sum + line.length + 8, 0);
  const inputTokens = Math.ceil((PROMPT_OVERHEAD_CHARS + chars) / CHARS_PER_TOKEN);
  const outputTokens = outputTokensFor(chars);
  const costUsd = 2 * ((inputTokens * TRANSLATION_DRAFT_PRICE.input + outputTokens * TRANSLATION_DRAFT_PRICE.output) / 1e6);
  const reason = lines.length === 0
    ? "Aucun texte à traduire."
    : lines.length > DRAFT_BATCH_SIZE
      ? `Plus de ${DRAFT_BATCH_SIZE} répliques : réduire la sélection.`
      : costUsd > MAX_DRAFT_COST_USD ? `Coût estimé au-delà de ${MAX_DRAFT_COST_USD} $ : accord d'Ulrich avec le montant nécessaire.` : null;
  return { texts: lines.length, calls: lines.length ? 1 : 0, inputTokens, outputTokens, costUsd, allowed: reason === null, reason };
}

/**
 * Lines grouped for successive calls (lot M10c): at most `DRAFT_BATCH_SIZE` lines and about
 * `maxChars` of French per call, so the JSON answer stays within proxy-llm's token bound.
 * A longer line goes alone.
 */
export function lineDraftBatches(lines: readonly string[], maxChars = 3500): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let chars = 0;
  for (const line of lines) {
    const size = line.length + 8;
    if (current.length > 0 && (chars + size > maxChars || current.length >= DRAFT_BATCH_SIZE)) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(line);
    chars += size;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

export function buildLineDraftMessages(lines: readonly string[], character: string, locale: TranslatableLocale) {
  const system = [
    `You translate into ${LANGUAGE_NAMES_EN[locale]} short lines that ${character}, a character of the film "Où est Ava ?", says aloud on the phone.`,
    "Each line must sound like a native speaker on a call: natural, short, same hesitation and same level of politeness as the French. No calque, no added information.",
    ...(registerRule(locale) ? [registerRule(locale)!] : []),
    "Keep proper names unchanged and keep typographic ellipses (…).",
    "Return only JSON: an object mapping each number to its translation.",
  ].join("\n");
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: JSON.stringify(Object.fromEntries(lines.map((line, index) => [String(index + 1), line]))) },
  ];
}

/** Drafts keyed by French line; an unusable answer leaves the line untranslated. */
export async function generateLineDrafts(
  lines: readonly string[],
  character: string,
  locale: TranslatableLocale,
  llm: typeof callLLM = callLLM,
  buildMessages: typeof buildLineDraftMessages = buildLineDraftMessages,
): Promise<Map<string, string>> {
  const estimate = estimateLineDrafts(lines);
  if (!estimate.allowed) throw new Error(estimate.reason ?? "Brouillons refusés.");
  const keys = lines.map((_, index) => String(index + 1));
  const raw = await llm(buildMessages(lines, character, locale), {
    model: TRANSLATION_DRAFT_MODEL,
    temperature: 0.2,
    max_tokens: Math.min(MAX_DRAFT_CALL_TOKENS, Math.max(400, estimate.outputTokens * 2)),
    timeoutMs: 60_000,
    reasoning: false,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "character_lines",
        strict: true,
        schema: { type: "object", properties: Object.fromEntries(keys.map((key) => [key, { type: "string" }])), required: keys, additionalProperties: false },
      },
    },
    feature_key: "translation_draft",
  });
  let answer: Record<string, unknown> = {};
  try {
    answer = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, ""));
  } catch {
    // Every line stays untranslated.
  }
  return new Map(lines.flatMap((line, index) => {
    const value = answer?.[String(index + 1)];
    return typeof value === "string" && value.trim() ? [[line, value.trim()] as const] : [];
  }));
}

// ── Questions of the spoken questionnaire (lot M8) ──────────────────────────

export function buildQuestionnaireDraftMessages(lines: readonly string[], _unused: string, locale: TranslatableLocale) {
  const system = [
    `You translate into ${LANGUAGE_NAMES_EN[locale]} questions that a short feedback form asks aloud and in writing after an interactive fiction, "Où est Ava ?".`,
    "Each question must read naturally to a native speaker, polite and short, with the same meaning as the French. No calque, no added information, no answer suggested.",
    ...(registerRule(locale) ? [registerRule(locale)!] : []),
    "Keep proper names unchanged. Return only JSON: an object mapping each number to its translation.",
  ].join("\n");
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: JSON.stringify(Object.fromEntries(lines.map((line, index) => [String(index + 1), line]))) },
  ];
}

/** Drafts of the back-office questions, keyed by French text. Same limits and same estimate as the scripted lines. */
export function generateQuestionnaireDrafts(
  lines: readonly string[],
  locale: TranslatableLocale,
  llm: typeof callLLM = callLLM,
): Promise<Map<string, string>> {
  return generateLineDrafts(lines, "", locale, llm, buildQuestionnaireDraftMessages);
}

/** Back-office label for the language, used in the confirmation. */
export function draftLanguageLabel(locale: TranslatableLocale): string {
  return LOCALE_ADMIN_NAMES[locale].toLowerCase();
}

// ── Texts of the videos (lot M6) ─────────────────────────────────────────────

export function buildVideoTextDraftMessages(lines: readonly string[], _unused: string, locale: TranslatableLocale) {
  const system = [
    `You translate into ${LANGUAGE_NAMES_EN[locale]} the texts that describe short videos of the film "Où est Ava ?": titles, editorial context, descriptions of what the image shows, transcriptions of what is said.`,
    "A program reads them to find the video that shows what a character is saying: keep every concrete element (places, objects, actions, people, times), in the words a native speaker would use. No calque, nothing added, nothing summarised.",
    "Keep proper names unchanged. Return only JSON: an object mapping each number to its translation.",
  ].join("\n");
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: JSON.stringify(Object.fromEntries(lines.map((line, index) => [String(index + 1), line]))) },
  ];
}

/** Drafts of one video's texts, keyed by French text. Same limits and same estimate as the scripted lines. */
export function generateVideoTextDrafts(
  lines: readonly string[],
  locale: TranslatableLocale,
  llm: typeof callLLM = callLLM,
): Promise<Map<string, string>> {
  return generateLineDrafts(lines, "", locale, llm, buildVideoTextDraftMessages);
}

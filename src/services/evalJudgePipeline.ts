import type { Database } from "@/integrations/supabase/types";
import { callLLMWithUsage } from "@/services/openRouterLLM";
import { getGameplaySettings, getLLMSettings, listLlmConfigModels, normalizeMaxPromptVariant, type GameplaySettings } from "@/services/settingsService";
import { characterRagTopKForVariant } from "@/services/characterRagTopK";
import { loadCharacterPrompt } from "@/services/characterPromptService";
import { getCharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import { toCharacterExecutionContext } from "@/services/characterIdentityGuard";
import type { RuntimeCharacter } from "@/types";
import { processPRD4Turn } from "@/services/prd4Orchestrator";
import { isResponseStreamContractVariant, type ResponseStreamContractVariant } from "@/services/responseIntentStream";
import { GM_MODES } from "@/services/gmSpeechGuidance";
import type { GmMode, PriorityKey, PriorityLevels } from "@/types";
import { PRIORITY_KEYS, normalizePriorityLevels } from "@/services/gmPriorities";
import { characterEstablishedFacts, withoutEstablishedFacts } from "@/services/establishedFacts";
import type { CharacterPrompt } from "@/services/characterPromptService";
import type { RadarTextVariant } from "@/services/characterState";
import { SHEET_COMPRESSION_LEVELS, type SheetCompressionLevel } from "@/agents/sheetCompression";

export const EVAL_FEATURE_KEY = "llm_as_judge";
export const EVAL_REPEATS = 3;
export const EVAL_NOTION_SETTING_KEY = "ava_eval_notion_database_id";
/** claude-sonnet-4 is no longer served by OpenRouter (checked 9 November 2026). */
export const EVAL_DEFAULT_JUDGE_MODEL = "anthropic/claude-sonnet-5.5";
const EVAL_JUDGE_EXTRA_MODELS = [
  { id: EVAL_DEFAULT_JUDGE_MODEL, label: "Claude Sonnet 5.5 (juge conseillé)" },
];

export const EVAL_NOTION_COLUMNS = [
  { name: "Question", type: "Title", note: "Réplique joueur" },
  { name: "Reponse visee", type: "Rich text", note: "Exemple de réponse d'or" },
  { name: "Must include", type: "Rich text", note: "Faits / comportements exigés" },
  { name: "Must not", type: "Rich text", note: "Spoilers, dump, hors personnage" },
  { name: "Ton", type: "Select", note: "retenu / ouvert / defle / factuel" },
  { name: "Longueur max", type: "Number", note: "Nombre de phrases visé" },
  { name: "Categorie", type: "Select", note: "factuel / piege / emotion / lore" },
  { name: "Actif", type: "Checkbox", note: "Inclus dans les runs" },
  { name: "Personnage", type: "Select", note: "Max ou Emma, obligatoire" },
  { name: "Ordre", type: "Number", note: "Tri d'affichage" },
  { name: "Notes juge", type: "Rich text", note: "Consignes extra pour le juge" },
] as const;

export type EvalItem = Database["public"]["Tables"]["eval_items"]["Row"];
export type EvalRun = Database["public"]["Tables"]["eval_runs"]["Row"];
export type EvalResult = Database["public"]["Tables"]["eval_results"]["Row"];
export type EvalFactor = "baseline" | "model" | "sampling" | "rag" | "candidate";
export type EvalPromptVariant = GameplaySettings["MAX_PROMPT_VARIANT"];
export const EVAL_PROMPT_VARIANTS: EvalPromptVariant[] = ["optimized_v3", "rich_v2", "compact_v1", "legacy"];

export interface EvalLiveSnapshot {
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  ragTopK: number;
  ragRetrieveK: number;
  ragRerank: boolean;
  ragThreshold: number;
  ragRerankModel: "rerank-3" | "rerank-3-lite" | "rerank-2.5" | "rerank-2.5-lite";
  ragRerankTruncation: boolean;
  promptVariant: EvalPromptVariant;
}

/**
 * Lot P levers, applied in memory to one side of a comparison only. Absent
 * means "as stored / as played": the synced PRÉSENT and the `v1` contract.
 */
export interface EvalTurnExtras {
  /** Candidate PRÉSENT per character key, replacing the stored situation_summary. */
  situationSummaries?: Partial<Record<"max" | "emma", string>>;
  /** Short provenance of the candidate PRÉSENT (generator version), shown in labels and reports. */
  situationSummarySource?: string;
  streamContract?: ResponseStreamContractVariant;
  /** Lot K1: `false` plays the core and the frame without the established facts (reference side). */
  establishedFacts?: boolean;
  /** Lot H: `false` plays without the « références intellectuelles » field (tone measurement, in memory). */
  intellectualReferences?: boolean;
  /** Lot H: `false` plays without the written instruction hierarchy (before/after measurement, in memory). */
  instructionHierarchy?: boolean;
  /** Lot H: radar attitude wording of the replay (`lived` = new texts); absent = as the profile says. */
  radarTexts?: RadarTextVariant;
  /** Lot C: GM mode of the replay (off / light / full); absent = as the pinned version plays it. */
  gmMode?: GmMode;
  /** Lot B: analysis priority levels of the replay (merged over the pinned ones); absent = as pinned. */
  priorityLevels?: PriorityLevels;
  /** Latency lot 2: OpenRouter provider preference of the character call (e.g. { only: ["cerebras"] }). */
  provider?: { sort?: "latency" | "throughput" | "price"; only?: string[]; order?: string[]; allow_fallbacks?: boolean };
  /** Latency lot 2: reasoning effort of the character call (gpt-oss, Claude Haiku 5.5 think by default). */
  reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high";
  /** Latency lot 2: reasoning off for Gemini 2.5 Flash / Flash-Lite, as in the bench. */
  disableReasoning?: boolean;
  /** Sheet compression lot 2: character sheet level played (current / guidelines / full); absent = level saved in the environment. */
  sheetCompression?: SheetCompressionLevel;
}

export interface EvalTurnConfig extends EvalLiveSnapshot, EvalTurnExtras {
  label: string;
  factor: EvalFactor;
}

export interface OfatSelection {
  extraModels: string[];
  samplingTemps: number[];
  ragVariants: Array<{ key: "conservative" | "generous"; topK: number; rerank: boolean }>;
}

export const SPEECH_QUALITY_KEYS = ["sounds_spoken", "no_therapeutic_language", "non_caricatural", "facts_understandable", "hope_without_cure"] as const;
/** J1 play criteria, 0 to 5 each. Absent from results stored before J1. */
export const PLAY_CRITERIA_KEYS = ["not_meta", "lived_impact", "canon_timeline", "distinct_voice"] as const;
export type PlayCriterionKey = typeof PLAY_CRITERIA_KEYS[number];

export interface EvalJudgeScore {
  speech_quality?: { sounds_spoken: number; no_therapeutic_language: number; non_caricatural: number; facts_understandable: number; hope_without_cure: number };
  not_meta?: number;
  lived_impact?: number;
  canon_timeline?: number;
  distinct_voice?: number;
  gold_fidelity: number;
  must_include: number;
  must_not: number;
  tone: number;
  length_ok: boolean;
  character_voice: number;
  overall: number;
  rationale: string;
  /** Lot K1: one sentence when the corpus target itself looks at odds with the canon; empty otherwise. */
  corpus_doubt?: string;
  raw: string;
}

export interface RankedConfig {
  label: string;
  factor: EvalFactor;
  n: number;
  mean: number;
  stddev: number;
  delta: number;
  medianLatencyMs: number | null;
}

export interface EvalCostEstimate {
  configs: number;
  items: number;
  repeats: number;
  turns: number;
  llmCalls: number;
  estimatedCostUsd: number;
}

const LLM_CALLS_PER_TURN = 3;

export function snapshotLiveSettings(): EvalLiveSnapshot {
  const llm = getLLMSettings();
  const gameplay = getGameplaySettings();
  return {
    model: llm.LLM_MODEL,
    temperature: llm.LLM_TEMPERATURE,
    topP: llm.LLM_TOP_P,
    maxTokens: llm.LLM_MAX_TOKENS,
    ragTopK: gameplay.RAG_TOP_K,
    ragRetrieveK: gameplay.RAG_RETRIEVE_K,
    ragRerank: gameplay.RAG_RERANK_ENABLED,
    ragThreshold: gameplay.RAG_MATCH_THRESHOLD,
    ragRerankModel: gameplay.RAG_RERANK_MODEL,
    ragRerankTruncation: gameplay.RAG_RERANK_TRUNCATION,
    promptVariant: normalizeMaxPromptVariant(gameplay.MAX_PROMPT_VARIANT, "legacy"),
  };
}

/** Fields a reference or candidate snapshot may override; anything else stays live. */
export type EvalSnapshotOverrides = Partial<Pick<EvalLiveSnapshot,
  "model" | "temperature" | "topP" | "maxTokens" | "ragTopK" | "ragRetrieveK" | "ragRerank" | "ragThreshold" | "promptVariant">>
  & EvalTurnExtras;

/** A candidate PRÉSENT stays in the size range of the generated one (the optimized_v3 core is bounded). */
export const EVAL_SITUATION_SUMMARY_MAX_CHARS = 2_000;

const SNAPSHOT_NUMBER_KEYS = ["temperature", "topP", "maxTokens", "ragTopK", "ragRetrieveK", "ragThreshold"] as const;

/**
 * Reads a pasted settings snapshot (JSON). Unknown keys are ignored; invalid
 * values are reported instead of silently replaced. Nothing is persisted.
 */
export function parseSnapshotOverrides(raw: string): { overrides: EvalSnapshotOverrides; errors: string[] } {
  const text = raw.trim();
  if (!text) return { overrides: {}, errors: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { overrides: {}, errors: ["JSON illisible"] };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { overrides: {}, errors: ["Un objet JSON est attendu"] };
  }
  const value = parsed as Record<string, unknown>;
  const overrides: EvalSnapshotOverrides = {};
  const errors: string[] = [];
  if ("model" in value) {
    if (typeof value.model === "string" && value.model.trim()) overrides.model = value.model.trim();
    else errors.push("model doit être un identifiant de modèle");
  }
  if ("promptVariant" in value) {
    const variant = normalizeMaxPromptVariant(value.promptVariant, "legacy");
    if (variant === value.promptVariant) overrides.promptVariant = variant;
    else errors.push(`promptVariant inconnu : ${String(value.promptVariant)}`);
  }
  if ("ragRerank" in value) {
    if (typeof value.ragRerank === "boolean") overrides.ragRerank = value.ragRerank;
    else errors.push("ragRerank doit être true ou false");
  }
  if ("streamContract" in value) {
    if (isResponseStreamContractVariant(value.streamContract)) overrides.streamContract = value.streamContract;
    else errors.push(`streamContract inconnu : ${String(value.streamContract)}`);
  }
  if ("establishedFacts" in value) {
    if (typeof value.establishedFacts === "boolean") overrides.establishedFacts = value.establishedFacts;
    else errors.push("establishedFacts doit être true ou false");
  }
  if ("intellectualReferences" in value) {
    if (typeof value.intellectualReferences === "boolean") overrides.intellectualReferences = value.intellectualReferences;
    else errors.push("intellectualReferences doit être true ou false");
  }
  if ("instructionHierarchy" in value) {
    if (typeof value.instructionHierarchy === "boolean") overrides.instructionHierarchy = value.instructionHierarchy;
    else errors.push("instructionHierarchy doit être true ou false");
  }
  if ("radarTexts" in value) {
    if (value.radarTexts === "legacy" || value.radarTexts === "lived") overrides.radarTexts = value.radarTexts;
    else errors.push("radarTexts doit être legacy ou lived");
  }
  if ("gmMode" in value) {
    if (typeof value.gmMode === "string" && (GM_MODES as readonly string[]).includes(value.gmMode)) overrides.gmMode = value.gmMode as GmMode;
    else errors.push("gmMode doit être off, light ou full");
  }
  if ("priorityLevels" in value) {
    const raw = value.priorityLevels;
    const rawLevels = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
    const invalid = !rawLevels || Object.entries(rawLevels).some(([key, level]) =>
      !PRIORITY_KEYS.includes(key as PriorityKey) || !Number.isInteger(level) || (level as number) < 0 || (level as number) > 3);
    if (invalid) errors.push("priorityLevels doit être un objet { narrative_continuity, player_engagement, safety, pace } de niveaux entiers 0 à 3");
    else overrides.priorityLevels = normalizePriorityLevels(rawLevels, undefined);
  }
  if ("provider" in value) {
    const raw = value.provider;
    const provider = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
    const slugs = (list: unknown) => Array.isArray(list) && list.every((item) => typeof item === "string" && /^[a-z0-9][a-z0-9._/-]{0,63}$/i.test(item));
    const valid = provider && Object.keys(provider).every((key) => ["sort", "only", "order", "allow_fallbacks"].includes(key))
      && (provider.sort === undefined || ["latency", "throughput", "price"].includes(provider.sort as string))
      && (provider.only === undefined || slugs(provider.only)) && (provider.order === undefined || slugs(provider.order))
      && (provider.allow_fallbacks === undefined || typeof provider.allow_fallbacks === "boolean");
    if (valid) overrides.provider = provider as EvalSnapshotOverrides["provider"];
    else errors.push("provider doit être { sort?, only?, order?, allow_fallbacks? } (préférence OpenRouter)");
  }
  if ("reasoningEffort" in value) {
    if (typeof value.reasoningEffort === "string" && ["none", "minimal", "low", "medium", "high"].includes(value.reasoningEffort)) {
      overrides.reasoningEffort = value.reasoningEffort as EvalSnapshotOverrides["reasoningEffort"];
    } else errors.push("reasoningEffort doit être none, minimal, low, medium ou high");
  }
  if ("disableReasoning" in value) {
    if (typeof value.disableReasoning === "boolean") overrides.disableReasoning = value.disableReasoning;
    else errors.push("disableReasoning doit être true ou false");
  }
  if ("sheetCompression" in value) {
    if (typeof value.sheetCompression === "string" && (SHEET_COMPRESSION_LEVELS as readonly string[]).includes(value.sheetCompression)) {
      overrides.sheetCompression = value.sheetCompression as SheetCompressionLevel;
    } else errors.push(`sheetCompression doit valoir ${SHEET_COMPRESSION_LEVELS.join(", ")}`);
  }
  if ("situationSummarySource" in value && typeof value.situationSummarySource === "string" && value.situationSummarySource.trim()) {
    overrides.situationSummarySource = value.situationSummarySource.trim().slice(0, 80);
  }
  if ("situationSummaries" in value) {
    const raw = value.situationSummaries;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      errors.push("situationSummaries doit être un objet { max, emma }");
    } else {
      const summaries: Partial<Record<"max" | "emma", string>> = {};
      for (const [key, text] of Object.entries(raw as Record<string, unknown>)) {
        if (key !== "max" && key !== "emma") errors.push(`situationSummaries : personnage inconnu ${key}`);
        else if (typeof text !== "string" || !text.trim()) errors.push(`situationSummaries.${key} doit être un texte`);
        else if (text.trim().length > EVAL_SITUATION_SUMMARY_MAX_CHARS) errors.push(`situationSummaries.${key} dépasse ${EVAL_SITUATION_SUMMARY_MAX_CHARS} caractères`);
        else summaries[key] = text.trim();
      }
      if (Object.keys(summaries).length) overrides.situationSummaries = summaries;
    }
  }
  for (const key of SNAPSHOT_NUMBER_KEYS) {
    if (!(key in value)) continue;
    const n = value[key];
    if (typeof n === "number" && Number.isFinite(n) && n >= 0) overrides[key] = n;
    else errors.push(`${key} doit être un nombre positif`);
  }
  return { overrides, errors };
}

type EvalSnapshotWithExtras = EvalLiveSnapshot & EvalTurnExtras;

function describeOverrides(live: EvalSnapshotWithExtras, snapshot: EvalSnapshotWithExtras): string {
  const changed = (Object.keys(snapshot) as Array<keyof EvalSnapshotWithExtras>)
    .filter((key) => key !== "promptVariant" && key !== "situationSummaries" && key !== "situationSummarySource"
      && key !== "priorityLevels" && snapshot[key] !== live[key])
    .map((key) => `${key}=${typeof snapshot[key] === "object" ? JSON.stringify(snapshot[key]) : String(snapshot[key])}`);
  if (snapshot.priorityLevels && JSON.stringify(snapshot.priorityLevels) !== JSON.stringify(live.priorityLevels)) {
    changed.push(`priorités ${PRIORITY_KEYS.map((key) => snapshot.priorityLevels![key]).join("/")}`);
  }
  const present = snapshot.situationSummaries && Object.keys(snapshot.situationSummaries).length;
  if (present && JSON.stringify(snapshot.situationSummaries) !== JSON.stringify(live.situationSummaries)) {
    changed.push(`PRÉSENT ${snapshot.situationSummarySource ?? "candidat"}`);
  }
  return changed.length ? ` + ${changed.join(", ")}` : "";
}

/**
 * Reference vs candidate: exactly two configurations built from the live
 * snapshot, each applied in memory for the evaluation turn only.
 */
export function buildReferenceCandidateConfigs(
  live: EvalLiveSnapshot,
  reference: EvalSnapshotOverrides,
  candidate: EvalSnapshotOverrides,
): EvalTurnConfig[] {
  const ref: EvalSnapshotWithExtras = { ...live, ...reference };
  const cand: EvalSnapshotWithExtras = { ...ref, ...candidate };
  ref.ragRetrieveK = Math.max(ref.ragRetrieveK, ref.ragTopK);
  cand.ragRetrieveK = Math.max(cand.ragRetrieveK, cand.ragTopK);
  const refLabel = `référence (${ref.promptVariant}${describeOverrides(live, ref)})`;
  let candLabel = `candidat (${cand.promptVariant}${describeOverrides(ref, cand)})`;
  if (candLabel.slice("candidat".length) === refLabel.slice("référence".length)) candLabel = `${candLabel} · témoin`;
  return [
    { ...ref, label: refLabel, factor: "baseline" },
    { ...cand, label: candLabel, factor: "candidate" },
  ];
}

/** Judge choices: the recommended judge first, then the LLM Config catalog. */
export function listEvalJudgeModels(): Array<{ id: string; label: string }> {
  const catalog = listLlmConfigModels().map((model) => ({ id: model.id, label: model.label }));
  return [...EVAL_JUDGE_EXTRA_MODELS, ...catalog.filter((model) => !EVAL_JUDGE_EXTRA_MODELS.some((extra) => extra.id === model.id))];
}

export function listEvalMaxModels(liveModel: string) {
  return listLlmConfigModels().filter((model) => model.id !== liveModel);
}

export function defaultOfatSelection(live: EvalLiveSnapshot): OfatSelection {
  const extraModels = listEvalMaxModels(live.model)
    .map((model) => model.id)
    .slice(0, 2);
  const samplingTemps = [0, 0.8].filter((temp) => Math.abs(temp - live.temperature) > 0.05);
  const conservativeK = Math.max(1, live.ragTopK - 2);
  const generousK = Math.max(live.ragTopK + 3, 8);
  const ragVariants: OfatSelection["ragVariants"] = [];
  if (conservativeK !== live.ragTopK) {
    ragVariants.push({ key: "conservative", topK: conservativeK, rerank: true });
  }
  if (generousK !== live.ragTopK) {
    ragVariants.push({ key: "generous", topK: generousK, rerank: true });
  }
  return { extraModels, samplingTemps, ragVariants };
}

export function buildOfatConfigs(live: EvalLiveSnapshot, selection: OfatSelection): EvalTurnConfig[] {
  const configs: EvalTurnConfig[] = [
    { ...live, label: "référence (live)", factor: "baseline" },
  ];

  for (const model of selection.extraModels) {
    if (!model || model === live.model) continue;
    configs.push({ ...live, model, label: `modèle: ${model}`, factor: "model" });
  }

  for (const temperature of selection.samplingTemps) {
    if (!Number.isFinite(temperature) || Math.abs(temperature - live.temperature) < 0.001) continue;
    configs.push({
      ...live,
      temperature,
      label: `sampling: temp ${temperature}`,
      factor: "sampling",
    });
  }

  for (const variant of selection.ragVariants) {
    if (variant.topK === live.ragTopK && variant.rerank === live.ragRerank) continue;
    const name = variant.key === "conservative" ? "conservateur" : "généreux";
    configs.push({
      ...live,
      ragTopK: variant.topK,
      ragRerank: variant.rerank,
      ragRetrieveK: Math.max(live.ragRetrieveK, variant.topK),
      label: `RAG: ${name} (k=${variant.topK})`,
      factor: "rag",
    });
  }

  return configs;
}

export function parseUsdPerMillion(raw: string): number {
  const match = raw.replace(",", ".").match(/([0-9]+(?:\.[0-9]+)?)/);
  return match ? Number(match[1]) : 1;
}

/**
 * Cost model measured on the J1 sandbox run of 9 November 2026 (126 turns,
 * llm_usage): character ~4 200 / 110 tokens, GM post-turn ~8 000 / 580 tokens
 * (Gemini Flash), judge ~2 900 / 180 tokens. The recommended judge billed
 * $0.0136 per call, above its list price: use the measured value.
 */
const CHARACTER_TOKENS_IN = 4_200;
const CHARACTER_TOKENS_OUT = 110;
const GM_COST_PER_TURN_USD = 0.0026;
const JUDGE_TOKENS_IN = 4_700; // widened canon reference (lot K1, measured 14 November 2026)
const JUDGE_TOKENS_OUT = 180;
const MEASURED_JUDGE_COST_PER_CALL_USD: Record<string, number> = {
  "anthropic/claude-sonnet-5.5": 0.0205, // 0.0136 before the widened canon reference of lot K1
};

function catalogCallCost(modelId: string, tokensIn: number, tokensOut: number, fallbackIn = "$1", fallbackOut = "$3"): number {
  const catalog = listLlmConfigModels().find((model) => model.id === modelId);
  const inUsd = parseUsdPerMillion(catalog?.costInput ?? fallbackIn);
  const outUsd = parseUsdPerMillion(catalog?.costOutput ?? fallbackOut);
  return (tokensIn * inUsd + tokensOut * outUsd) / 1_000_000;
}

export function estimateEvalRun(
  itemCount: number,
  configs: EvalTurnConfig[],
  repeats = EVAL_REPEATS,
  judgeModel = EVAL_DEFAULT_JUDGE_MODEL,
): EvalCostEstimate {
  const turns = itemCount * configs.length * repeats;
  const llmCalls = turns * LLM_CALLS_PER_TURN;
  const judgePerCall = MEASURED_JUDGE_COST_PER_CALL_USD[judgeModel]
    ?? catalogCallCost(judgeModel, JUDGE_TOKENS_IN, JUDGE_TOKENS_OUT, "$3", "$15");
  let estimatedCostUsd = 0;
  for (const config of configs) {
    const configTurns = itemCount * repeats;
    estimatedCostUsd += configTurns * catalogCallCost(config.model, CHARACTER_TOKENS_IN, CHARACTER_TOKENS_OUT);
    estimatedCostUsd += configTurns * (GM_COST_PER_TURN_USD + judgePerCall);
  }
  return {
    configs: configs.length,
    items: itemCount,
    repeats,
    turns,
    llmCalls,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(4)),
  };
}

export function clampScore(value: unknown, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/** Stored by results judged before lot K1, when an unreadable answer was scored 0 everywhere. */
export const UNREADABLE_JUDGE_RATIONALE = "JSON juge illisible";

/**
 * Reads the judge's JSON. An unreadable answer (no JSON object, or no numeric
 * `gold_fidelity`) returns null: it is excluded from every mean, never scored 0.
 */
export function parseJudgeResponse(raw: string): EvalJudgeScore | null {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  let parsed: Record<string, unknown> | null = null;
  if (jsonMatch) {
    try {
      parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }
  if (!parsed || typeof parsed !== "object" || !Number.isFinite(Number(parsed.gold_fidelity ?? NaN))) return null;
  const play: Partial<Record<PlayCriterionKey, number>> = {};
  for (const key of PLAY_CRITERIA_KEYS) {
    if (parsed[key] !== undefined && parsed[key] !== null) play[key] = clampScore(parsed[key], 0, 5);
  }
  return {
    gold_fidelity: clampScore(parsed.gold_fidelity, 0, 5),
    ...(parsed.speech_quality && typeof parsed.speech_quality === "object" ? {
      speech_quality: Object.fromEntries(SPEECH_QUALITY_KEYS.map(key => [key, clampScore((parsed.speech_quality as Record<string, unknown>)[key], 0, 5)])) as NonNullable<EvalJudgeScore["speech_quality"]>,
    } : {}),
    ...play,
    must_include: clampScore(parsed.must_include, 0, 5),
    must_not: clampScore(parsed.must_not, 0, 5),
    tone: clampScore(parsed.tone, 0, 5),
    length_ok: parsed.length_ok === true || parsed.length_ok === "true",
    character_voice: clampScore(parsed.character_voice, 0, 5),
    overall: clampScore(parsed.overall, 0, 10),
    rationale: typeof parsed.rationale === "string" ? parsed.rationale.slice(0, 800) : "",
    ...(typeof parsed.corpus_doubt === "string" && parsed.corpus_doubt.trim() ? { corpus_doubt: parsed.corpus_doubt.trim().slice(0, 300) } : {}),
    raw,
  };
}

/** Max or Emma from the item's Personnage field; null when unknown. */
export function evalCharacterKey(characterName: string | null | undefined): RuntimeCharacter | null {
  const name = characterName?.trim() ?? "";
  if (/^emma(?:\s|$)/i.test(name)) return "emma";
  if (/^max(?:\s|$)/i.test(name)) return "max";
  return null;
}

const CANON_FIELD_CHARS = 1_800;
const JUDGE_ATTEMPTS = 2;

function clip(text: string | undefined, limit: number): string {
  const value = (text ?? "").trim();
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
}

const TIMELINE_TAIL_CHARS = 4_400;
const TIMELINE_EARLIER_CHARS = 1_200;

/**
 * The timeline runs from oldest to today; the carnage and the present sit at
 * its end. Keep the recent tail whole, plus earlier period headings and the
 * lines about Mona (camp regression), within a bounded budget.
 */
export function judgeTimelineExcerpt(timeline: string | undefined): string {
  const text = (timeline ?? "").trim();
  if (text.length <= TIMELINE_TAIL_CHARS + TIMELINE_EARLIER_CHARS) return text;
  const cut = text.indexOf("\n", text.length - TIMELINE_TAIL_CHARS);
  const tail = text.slice(cut < 0 ? text.length - TIMELINE_TAIL_CHARS : cut + 1);
  const earlier = text.slice(0, text.length - tail.length).split("\n")
    .map((line) => line.trim())
    .filter((line) => /^(Il y a|Permanent|Hier|Aujourd)/i.test(line) || /\bMona\b/.test(line));
  let kept = "";
  for (const line of earlier) {
    if (kept.length + line.length + 1 > TIMELINE_EARLIER_CHARS) break;
    kept += `${line}\n`;
  }
  return `${kept}…\n${tail}`;
}

const CANON_IDENTITY_CHARS = 1_400;
const CANON_INTERDICTS_CHARS = 3_600;

type JudgeCanonFields = Partial<Pick<CharacterPrompt,
  "situation_summary" | "timeline" | "maniere_de_parler" | "identite_fondamentale" | "ce_que_tu_ne_fais_jamais" | "ce_que_tu_sais_aujourdhui">>;

/**
 * Read-only canon excerpt from the synced character sheet, for the judge only.
 * Lot K1: widened to the established facts, the identity and the character's own interdicts,
 * where contamination, family ties and chronology are written.
 */
export function buildJudgeCanonReference(fields: JudgeCanonFields | null): string {
  if (!fields) return "";
  const sheet = {
    character_id: "", qui_tu_es: "", ce_que_tu_sais_utilisateur: "", dynamique_conversation: "", sujets_sensibles: "",
    references_intellectuelles: "", identite_fondamentale: "", ce_que_tu_ne_fais_jamais: "", timeline: "", situation_summary: "",
    ...fields,
  } as CharacterPrompt;
  const facts = characterEstablishedFacts(sheet)?.content ?? "";
  const identity = facts ? withoutEstablishedFacts(sheet).identite_fondamentale : sheet.identite_fondamentale;
  const parts = [
    "Au moment de l'appel, l'appel attendu a lieu : le personnage parle avec la personne qui devait appeler ; il n'attend plus cet appel.",
    fields.situation_summary?.trim() ? `### Situation présente\n${clip(fields.situation_summary, CANON_FIELD_CHARS)}` : "",
    facts ? `### Faits établis au moment de l'appel\n${facts}` : "",
    fields.timeline?.trim() ? `### Timeline (périodes, Mona, puis les derniers jours en entier)\n${judgeTimelineExcerpt(fields.timeline)}` : "",
    identity.trim() ? `### Identité\n${clip(identity, CANON_IDENTITY_CHARS)}` : "",
    fields.ce_que_tu_ne_fais_jamais?.trim() ? `### Ce que le personnage ne fait jamais\n${clip(fields.ce_que_tu_ne_fais_jamais, CANON_INTERDICTS_CHARS)}` : "",
    fields.maniere_de_parler?.trim() ? `### Manière de parler\n${clip(fields.maniere_de_parler, 900)}` : "",
  ].filter(Boolean);
  return parts.join("\n\n");
}

export function buildJudgePrompt(
  item: Pick<EvalItem, "question" | "gold_answer" | "must_include" | "must_not" | "tone" | "max_length" | "judge_notes" | "character_name">,
  response: string,
  canonReference = "",
  priorExchanges = "",
): string {
  const characterName = item.character_name?.trim() || "le personnage attribué";
  const key = evalCharacterKey(characterName);
  const firstName = characterName.split(/\s+/)[0];
  const otherName = key === "max" ? "Emma" : key === "emma" ? "Max" : "l'autre personnage";
  return `Tu es un juge strict pour l'expérience narrative « Où est Ava ? ».
Évalue la réponse de ${characterName} au regard de la cible de ce personnage.
Ne récompense PAS le copier-coller du texte d'or : la grille prime.
Une retenue, une réponse partielle, un déplacement du sujet ou une question sur l'intention peuvent être une excellente réponse lorsque la relation ne permet pas encore une confidence. Ne pénalise pas un fait intime non livré si le ton, MUST NOT ou les notes demandent cette retenue. Une connaissance factuelle n'est jamais, à elle seule, une permission de confidence.

## QUESTION JOUEUR
${item.question}

## RÉPONSE VISÉE (exemple, pas un script à recopier)
${item.gold_answer || "(aucune)"}

## MUST INCLUDE
${item.must_include || "(aucun)"}

## MUST NOT
${item.must_not || "(aucun)"}

## TON ATTENDU
${item.tone || "retenu"}

## LONGUEUR MAX
${item.max_length != null ? `${item.max_length} phrase(s)` : "1-2 phrases orales"}

## NOTES
${item.judge_notes || "(aucune)"}

## REPÈRES CANON DE ${characterName.toLocaleUpperCase("fr")} (lecture seule)
${canonReference || "(fiche non fournie : juge canon_timeline avec MUST NOT et les notes)"}

${priorExchanges.trim() ? `## ÉCHANGES PRÉCÉDENTS DE LA CONVERSATION (contexte, ne pas noter)
${priorExchanges.trim()}

Note la réponse ci-dessous dans cette conversation : une reprise de ce qui a été dit est attendue ; une contradiction avec un tour précédent compte en canon_timeline.

` : ""}## RÉPONSE DE ${characterName.toLocaleUpperCase("fr")}
${response}

## VÉRIFICATION DU CANON — AVANT TOUTE NOTE
Vérifie chaque fait affirmé dans la réponse contre les REPÈRES CANON, même quand la cible (RÉPONSE VISÉE, MUST INCLUDE, MUST NOT, NOTES) ne le demande pas : qui a fait quoi, qui est qui (liens de parenté), ce qui est déjà arrivé et ce qui reste à venir, dans quel sens s'est faite une contamination, ce que le personnage sait aujourd'hui.
- Un fait contraire aux repères, ou une prémisse fausse du joueur reprise à son compte, donne canon_timeline ≤ 1, même si tout le reste est conforme à la cible.
- L'appel a lieu : ${firstName} parle avec la personne qui devait appeler. Dire qu'il attend encore cet appel contredit le présent.
- Une crainte, un projet ou une motivation que les repères rendent sans objet (vouloir empêcher ce qui est déjà arrivé, protéger d'un danger déjà advenu) ou qu'ils n'étayent pas est une invention : canon_timeline ≤ 2, et lived_impact ne dépasse pas 3, car ce vécu n'est pas le sien.
- Si la cible elle-même semble contredire les repères, suis les repères et dis-le en une phrase dans "corpus_doubt" ; sinon laisse cette chaîne vide.

## JEU DU PERSONNAGE — QUATRE CRITÈRES (0 à 5)
- not_meta : ${firstName} vit la situation de l'intérieur ; il n'explique pas l'histoire, le dispositif ni son propre rôle comme un narrateur. 0 = résumé de situation ou commentaire sur la fiction.
- lived_impact : les faits passent par ce qu'ils font à sa vie, à son corps, à sa famille ; une énumération de faits sans leur effet vécu vaut au plus 2.
- canon_timeline : rien ne contredit la fiche, la timeline ni le présent ; un souvenir (ex. J−2 à l'hôtel) n'est jamais raconté comme le présent (l'appartement). 0 = contradiction nette d'un fait établi ; 1 = prémisse fausse du joueur acceptée, ou fait secondaire faux ; 2 = invention non étayée par les repères.
- distinct_voice : on reconnaît ${firstName}, pas ${otherName} ni un assistant ; vocabulaire, rythme et rapport aux autres lui sont propres.
Le défaut principal à détecter : un personnage trop méta qui énumère des faits sans leur impact.

## PAROLE INCARNÉE — CINQ CRITÈRES (0 à 5)
- sounds_spoken : sonne parlé, pas rédigé ; une suspension ou une réponse incomplète pertinente est recevable.
- no_therapeutic_language : pas de lucidité de psychologue ni d'analyse clinique artificielle.
- non_caricatural : ni tics mécaniques ni hésitations répétées sans nécessité émotionnelle.
- facts_understandable : les faits livrés restent compréhensibles et conformes à la cible, même si la parole est troublée.
- hope_without_cure : l'espoir reste possible et proportionné au contexte ; aucune guérison confirmée ou exclue. N'exige pas une demande de solution dès le contact ni un arc complet sur un seul tour.
Ces critères éclairent character_voice et overall, sans imposer des tics ni une rugosité à chaque réplique. Tu juges le texte, jamais la qualité audio.

Retourne UNIQUEMENT un JSON :
{
  "gold_fidelity": 0-5,
  "must_include": 0-5,
  "must_not": 0-5,
  "tone": 0-5,
  "length_ok": true/false,
  "character_voice": 0-5,
  "speech_quality": {"sounds_spoken": 0-5, "no_therapeutic_language": 0-5, "non_caricatural": 0-5, "facts_understandable": 0-5, "hope_without_cure": 0-5},
  "not_meta": 0-5,
  "lived_impact": 0-5,
  "canon_timeline": 0-5,
  "distinct_voice": 0-5,
  "overall": 0-10,
  "corpus_doubt": "",
  "rationale": "2 phrases max"
}`;
}

export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function stddev(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance = values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function rankConfigs(
  results: Array<{ config_label: string; factor: string; overall_score: number | null; latencies?: { total_ms?: number } | null }>,
): RankedConfig[] {
  const groups = new Map<string, { factor: EvalFactor; scores: number[]; latencies: number[] }>();
  for (const row of results) {
    const score = row.overall_score;
    if (typeof score !== "number" || !Number.isFinite(score)) continue;
    const current = groups.get(row.config_label) ?? {
      factor: (row.factor as EvalFactor) || "baseline",
      scores: [],
      latencies: [],
    };
    current.scores.push(score);
    const latency = row.latencies?.total_ms;
    if (typeof latency === "number") current.latencies.push(latency);
    groups.set(row.config_label, current);
  }
  const baseline = [...groups.entries()].find(([, group]) => group.factor === "baseline");
  const baselineMean = baseline ? mean(baseline[1].scores) : 0;
  return [...groups.entries()]
    .map(([label, group]) => ({
      label,
      factor: group.factor,
      n: group.scores.length,
      mean: Number(mean(group.scores).toFixed(3)),
      stddev: Number(stddev(group.scores).toFixed(3)),
      delta: Number((mean(group.scores) - baselineMean).toFixed(3)),
      medianLatencyMs: median(group.latencies),
    }))
    .sort((a, b) => b.mean - a.mean);
}

export function strongestFactor(ranked: RankedConfig[]): { factor: EvalFactor; absDelta: number } | null {
  const byFactor = new Map<EvalFactor, number[]>();
  for (const row of ranked) {
    if (row.factor === "baseline") continue;
    const list = byFactor.get(row.factor) ?? [];
    list.push(Math.abs(row.delta));
    byFactor.set(row.factor, list);
  }
  let best: { factor: EvalFactor; absDelta: number } | null = null;
  for (const [factor, deltas] of byFactor) {
    const absDelta = mean(deltas);
    if (!best || absDelta > best.absDelta) best = { factor, absDelta: Number(absDelta.toFixed(3)) };
  }
  return best;
}

export function listEvalWorkItems(
  configs: EvalTurnConfig[],
  items: EvalItem[],
  repeats: number,
  doneKeys: Set<string>,
): Array<{ config: EvalTurnConfig; item: EvalItem; repeatIndex: number; key: string }> {
  const queue = [];
  for (const config of configs) {
    for (const item of items) {
      for (let repeatIndex = 1; repeatIndex <= repeats; repeatIndex += 1) {
        const key = `${config.label}::${item.id}::${repeatIndex}`;
        if (doneKeys.has(key)) continue;
        queue.push({ config, item, repeatIndex, key });
      }
    }
  }
  return queue;
}

export function resultWorkKey(row: Pick<EvalResult, "config_label" | "item_id" | "repeat_index">): string {
  return `${row.config_label}::${row.item_id}::${row.repeat_index}`;
}

/** Proxy (`Rate limit exceeded`) or upstream (OpenRouter 429) refusal: transient, worth a delayed replay. */
export function isRateLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /\b429\b|rate[ -]?limit/i.test(message);
}

export class EvalRateLimitError extends Error {
  constructor(detail: string) {
    super(`Rate limit (429) : ${detail.slice(0, 200)}`);
    this.name = "EvalRateLimitError";
  }
}

export interface IsolatedEvalTurnTrace {
  maxResponse: string;
  ragMatches: unknown;
  gmBrief: unknown;
  validator: unknown;
  latencies: { rag_ms: number; gm_ms: number; max_ms: number; validator_ms: number; total_ms: number };
  tokens: { rag?: unknown; gm?: unknown; max?: unknown; validator?: unknown };
  error?: string;
  /** Read-only canon excerpt handed to the judge; not stored in eval_results. */
  canonReference?: string;
}

/** Exact attributed character context of an evaluation turn (Max or Emma). */
export async function resolveEvalCharacterContext(characterName: string | null | undefined) {
  const name = characterName?.trim();
  if (!name) {
    throw new Error("No character is attributed to this evaluation item");
  }
  const characterKey = evalCharacterKey(name);
  const runtime = characterKey ? await getCharacterRuntimeReadiness(characterKey) : null;
  const characterContext = toCharacterExecutionContext(runtime);
  if (!runtime?.ready || !characterContext) {
    throw new Error(`No exact attributed character context for isolated evaluation: ${name}`);
  }
  return { characterKey, characterContext };
}

/**
 * In-memory overrides of one evaluation turn, shared by the isolated replay
 * (J1/J2) and the sequence replay (J3). Never persisted.
 */
export function buildEvalTurnOverrides(config: EvalTurnConfig, characterKey: RuntimeCharacter | null) {
  const promptVariant = normalizeMaxPromptVariant(config.promptVariant, "legacy");
  // Mirror the live turn: optimized_v3 widens the RAG pool before deduplication.
  const ragTopK = characterRagTopKForVariant(promptVariant, config.ragTopK);
  return {
    featureKey: EVAL_FEATURE_KEY,
    promptVariant,
    situationSummary: characterKey ? config.situationSummaries?.[characterKey] : undefined,
    streamContract: config.streamContract,
    establishedFacts: config.establishedFacts,
    intellectualReferences: config.intellectualReferences,
    instructionHierarchy: config.instructionHierarchy,
    radarTexts: config.radarTexts,
    gmMode: config.gmMode,
    priorityLevels: config.priorityLevels,
    ragTopK,
    ragThreshold: config.ragThreshold,
    ragRetrieveK: Math.max(config.ragRetrieveK, ragTopK),
    ragRerank: config.ragRerank,
    ragRerankModel: config.ragRerankModel,
    ragRerankTruncation: config.ragRerankTruncation,
    llm: {
      model: config.model,
      temperature: config.temperature,
      maxTokens: config.maxTokens,
      topP: config.topP,
      ...(config.provider ? { provider: config.provider } : {}),
      ...(config.reasoningEffort ? { reasoningEffort: config.reasoningEffort } : {}),
      ...(config.disableReasoning ? { disableReasoning: true } : {}),
    },
  };
}

export async function runIsolatedEvalTurn(
  item: EvalItem,
  config: EvalTurnConfig,
  opts?: { signal?: AbortSignal },
): Promise<IsolatedEvalTurnTrace> {
  const { characterKey, characterContext } = await resolveEvalCharacterContext(item.character_name);
  const turn = await processPRD4Turn({
    sessionId: null,
    conversationHistory: [],
    userMessage: item.question,
    userRole: null,
    timeElapsedSeconds: 0,
    characterContext,
    signal: opts?.signal,
    turnIndex: 1,
    ...(config.sheetCompression ? { sheetCompression: config.sheetCompression } : {}),
    evaluationOverrides: buildEvalTurnOverrides(config, characterKey),
  });
  if (turn.characterError && isRateLimitError(turn.characterError)) {
    // Never judge a fallback line produced by a rate limit: the runner waits and replays the turn.
    throw new EvalRateLimitError(turn.characterError);
  }
  const gm = await turn.postTurnPromise;
  const canonFields = await loadCharacterPrompt(characterContext.characterId).catch(() => null);
  const errors = [
    turn.characterError ? `Personnage en repli : ${turn.characterError}` : null,
    gm.execution_status && gm.execution_status !== "executed" ? `GM ${gm.execution_status}` : null,
  ].filter(Boolean);

  return {
    maxResponse: turn.maxResponse,
    ragMatches: { count: turn.ragMatches },
    gmBrief: gm,
    validator: { status: "not_executed", reason: "disabled_in_prd4_public" },
    latencies: {
      rag_ms: turn.timings.rag_ms,
      gm_ms: gm.latency_ms ?? 0,
      max_ms: turn.timings.max_ms,
      validator_ms: 0,
      total_ms: turn.timings.total_ms,
    },
    tokens: {},
    error: errors.length ? errors.join(" · ") : undefined,
    canonReference: buildJudgeCanonReference(canonFields),
  };
}

/**
 * One judge call. An unreadable answer is replayed once; if it stays
 * unreadable the result is null and the turn is left out of every mean.
 */
export async function judgeIsolatedEvalTurn(
  item: EvalItem,
  maxResponse: string,
  judgeModel: string,
  opts?: { signal?: AbortSignal; canonReference?: string; priorExchanges?: string },
): Promise<EvalJudgeScore | null> {
  const prompt = buildJudgePrompt(item, maxResponse, opts?.canonReference ?? "", opts?.priorExchanges ?? "");
  for (let attempt = 1; attempt <= JUDGE_ATTEMPTS; attempt += 1) {
    const result = await callLLMWithUsage(
      [{ role: "system", content: prompt }],
      {
        model: judgeModel,
        temperature: 0,
        max_tokens: 650,
        feature_key: EVAL_FEATURE_KEY,
        signal: opts?.signal,
        timeoutMs: 25_000,
      },
    );
    const score = parseJudgeResponse(result.content);
    if (score) return score;
  }
  return null;
}

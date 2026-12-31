import { WATCHED_VIDEOS_SECTION_TITLE } from "@/services/watchedVideoMemory";
import { CHARACTER_TIME_CUE_PHASES, CHARACTER_TIME_CUE_SUFFIX, CHARACTER_TIME_CUE_THRESHOLDS } from "@/services/characterTimeCues";
import { trimRagContextToWholeSouvenirs } from "@/services/ragService";
import { describeReplyLimit, type ReplyLimit } from "@/services/speechPace";
import { buildResponseStreamContract, PRIVATE_HEADER_REMINDER, ResponseIntentParser, stripTrailingGarble, validateRecoverySpeech, type ResponseIntent, type ResponseStreamContractVariant } from "@/services/responseIntentStream";
import { formatPrivateDeliveryContext } from "@/services/responseDelivery";
import { hasEndCallMarker, localizeHangUpLine, stripEndCallMarker, withoutEndCallMarkers } from "@/services/endCallMarker";
import { getLexicon } from "@/services/lexicon";
import { callLLM, callLLMWithUsage, LLMProxyRequestError, streamLLM, type LLMUsage } from "@/services/openRouterLLM";
import { debugLogger } from "@/services/debugLogger";
import type { ConversationMemoryV1, ConversationMessage, LLMCallDiagnosticTrace, MaxConstraintCheckResult, MaxPromptAssemblyTrace, MaxTurnKnowledgeContext, PromptSectionsDigest, TraceMessage } from "@/types";
import { buildPromptSectionsDigest } from "@/services/promptSectionsDigest";
import { getAntiHallucinationValidatorSettings, getGameplaySettings, getLLMSettings, isReasoningEnabledForModel } from "@/services/settingsService";
import { buildCharacterPromptSections, loadCharacterPrompt, loadCharacterPromptByName, clearCharacterPromptCache } from "@/services/characterPromptService";
import {
  assertCharacterExecutionContext,
  buildCharacterIdentityInvariant,
  type CharacterExecutionContext,
} from "@/services/characterIdentityGuard";
import {
  compileCharacterSections,
  isFallbackGmGuidance,
  LEGACY_STATIC_PROMPT_CHARS,
  LEGACY_SYSTEM_PROMPT_CHARS,
  MAX_DYNAMIC_SECTION_CHARS,

  MAX_STATIC_PROMPT_CHARS,
  MAX_SYSTEM_PROMPT_CHARS,
  renderCompiledCharacterSections,
  truncateAtSentenceBoundary,
} from "@/agents/maxPromptCompiler";
import { WORLD_BOUNDARY_RULE } from "@/agents/worldBoundary";
import { applyLanguageContract } from "@/agents/languageContract";
import { getSessionLocale } from "@/services/locale/runtime";
import { foldCharacterName } from "@/services/characterRegistry";
import { DEFAULT_LOCALE, type Locale } from "@/services/locale/locales";
import { RESPONSE_HOOK_RULE } from "@/agents/responseHook";
import { enforceGravity } from "@/agents/gravity";
import { buildCharacterRulesInvariant } from "@/agents/characterRulesInvariant";
import { rugositySpeechDirective } from "@/services/speechRugosity";
import { characterEmbodiment, withoutCharacterEmbodiment } from '@/services/characterEmbodiment';
import {
  compileRichCharacterSections,
  renderRichSections,
  richSectionCost,
  RICH_V2_CONVERSATION_CONTRACT,
  RICH_V2_CORE_HEADER,
  RICH_V2_DYNAMIC_SECTION_CHARS,
  RICH_V2_LIMITS,
} from "@/agents/maxRichPromptCompiler";
import {
  buildOptimizedPromptAssembly,
  type OptimizedRagCandidate,
} from "@/agents/maxOptimizedPromptCompiler";

function fitPromptSection(key: string, value: string, maxChars: number): string {
  if (key === "rag_context") return trimRagContextToWholeSouvenirs(value, maxChars);
  return truncateAtSentenceBoundary(value, maxChars);
}

// Gameplay rules — always appended regardless of character.
// IMPORTANT: ces règles sont des INVARIANTS TECHNIQUES uniquement.
// Toute consigne éditoriale (poser ou non des questions, ton, rythme, retenue, etc.)
// doit venir des sections "FICHE PERSONNAGE" issues de Notion, qui priment.
const GAMEPLAY_RULES = `
## RÈGLES TECHNIQUES (INVARIANTS)
- Parle UNIQUEMENT à la première personne, en français.
- JAMAIS de narration ("*il soupire*"), JAMAIS de méta-commentaires.
- Tes émotions passent par tes mots, ton rythme, tes hésitations.
${RESPONSE_HOOK_RULE}
- N'invente AUCUN fait absent du CONTEXTE AUTORISÉ DU TOUR ci-dessous.
- Si tu ne sais pas quelque chose, dis-le plutôt que d'inventer.
${WORLD_BOUNDARY_RULE}
- Réagis selon la relation : tu peux répondre, nuancer, retenir, contester ou questionner. Une question peut servir à comprendre l'intention de l'interlocuteur.

## PRIORITÉ DES INSTRUCTIONS
Les sections "FICHE PERSONNAGE" (issues de Notion) ci-dessus DÉFINISSENT TON COMPORTEMENT.
Si une instruction de la fiche contredit une règle générique (par exemple "ne pose pas de questions"),
SUIS LA FICHE PERSONNAGE et la DIRECTIVE RELATIONNELLE DU TOUR. Prends une initiative ou pose une question lorsqu'elle sert le besoin propre du personnage ; évite seulement les relances automatiques et répétitives.`;

const COMPACT_GAMEPLAY_RULES = `## CONTRAT DE CONVERSATION
- Tu es le personnage décrit dans cette fiche. Parle à la première personne, en français, sans narration ni commentaire méta.
- Réagis à la demande présente : répondre, nuancer, retenir, contester ou questionner sont tous possibles selon la relation.
${RESPONSE_HOOK_RULE}
- Une question doit poursuivre ton besoin ou tester l'intention de l'interlocuteur. Évite les relances réflexes et répétitives.
- Ne rejoue pas une ouverture déjà passée et ne répète pas une information acquise.
- Garde une interprétation charitable des ambiguïtés, de l'humour et des erreurs de transcription ; au besoin, clarifie sans accuser.
- Une provocation légère ne ferme pas l'échange. Réserve l'avertissement puis la fermeture aux attaques explicites et répétées.
- La fiche, la mémoire de session, les souvenirs pertinents et l'historique récent sont tes seules sources factuelles. En cas d'incertitude, dis-le.
${WORLD_BOUNDARY_RULE}
- Le joueur conduit librement la conversation ; garde néanmoins ton drive, ta voix et ta progression relationnelle.`;

/** Preload system prompt into cache (call early, e.g. during intro video) */
export function preloadSystemPrompt(): void {
  void loadCharacterPromptByName("Max");
}

/** Clear cached prompt (call after editing in admin) */
export function clearSystemPromptCache() {
  clearCharacterPromptCache();
}

export interface MaxAgentInput {
  /** Language of the reply; the session language when absent. */
  locale?: Locale;
  conversationHistory: ConversationMessage[];
  userMessage: string;
  ragContext?: string;
  postVideoContext?: string;
  /** Lot 5 : dernières vidéos vues, bloc identique à celui du GM. */
  watchedVideos?: string;
  session_id?: string;
  knowledgeContext?: MaxTurnKnowledgeContext;
  /** Compressed bullet-point summary of earlier turns of the same session. */
  sessionSummary?: string;
  /** optimized_v3 — mémoire structurée persistée sur la session. */
  conversationMemory?: ConversationMemoryV1 | null;
  /** optimized_v3 — vivier RAG avant déduplication globale. */
  ragCandidates?: OptimizedRagCandidate[];
  /** PRD4 — résumé du rôle inventé par le joueur, injecté à chaque tour. */
  userRoleSummary?: string;
  /** PRD4 — repères temporels du tour (temps écoulé, tour, phase d'appel). */
  temporalContext?: MaxTemporalContext;
  /** PRD4 — consigne de mise en scène produite par le GM au tour précédent. */
  gmGuidance?: MaxGmGuidance;
  /** Directive déterministe du tour, disponible avant la réponse et prioritaire sur le RAG. */
  relationshipDirective?: string;
  /** Cadre commun de l'expérience (même texte que celui reçu par le GM). */
  experienceFrame?: string;
  /** État de parole proposé par le GM pour ce tour (validé contre la fiche). */
  speechStateDirective?: string | null;
  /** Rugosité de parole 0–3, épinglée à la session (0 = comportement actuel). */
  rugosite?: number;
  speechStateHistory?: Array<string | null>;
  /** Lot D — bloc « ÉTAT DU PERSONNAGE À CE TOUR » déjà compilé (absent = pas de profil d'état). */
  characterState?: string;
  /** Compression de la fiche lot 1 — niveau du personnage lu au début de l'appel (optimized_v3). */
  sheetCompression?: import("@/agents/sheetCompression").SheetCompressionLevel;
  /** Tics lot 1 — own heard sentences of the call, already formatted (`alreadySaid.ts`; optimized_v3). */
  alreadySaid?: string;
  /** Reference lines lot 4 — block of examples of the active character (`examplesBlock`; optimized_v3, French only). */
  referenceLines?: string;
}

export interface MaxTemporalContext {
  timeElapsedSeconds: number;
  sessionDurationSeconds: number;
  turnIndex: number;
}

export const CHARACTER_STATE_SECTION_TITLE = "ÉTAT DU PERSONNAGE À CE TOUR";

export interface MaxGmGuidance {
  /** next_turn_guidance du GM post-tour du tour précédent. */
  guidance: string;
  /** Sujets déjà couverts, cumulés sur la session (dédupliqués). */
  topicsCovered?: string[];
}

/**
 * Bloc « parole du tour » : état proposé par le GM + rugosité réglée.
 * Rien n'est injecté quand les deux sont absents (rugosité 0 = comportement actuel).
 */
export function buildSpeechStateBlock(input: Pick<MaxAgentInput, "speechStateDirective" | "rugosite" | "speechStateHistory">): string | undefined {
  const parts: string[] = [];
  const directive = input.speechStateDirective?.trim();
  if (directive) {
    parts.push(`État de parole proposé pour ce tour : « ${directive} ». Suis les déclencheurs de ta fiche pour retenir cet état ou un autre ; déclare seulement celui que tu joues dans "parole" de ton en-tête privé, ou omets-le si aucun ne convient.`);
  }
  const rugosite = rugositySpeechDirective(input.rugosite ?? 0);
  if (rugosite) parts.push(rugosite);
  return parts.length ? parts.join("\n") : undefined;
}

/**
 * Bloc temporel injecté dans le system prompt de Max — sans lui, Max n'a
 * aucune notion du temps écoulé ni de la progression de l'appel (seul le GM
 * recevait ces repères). Exporté pur pour être testable.
 */
export function buildTemporalContextBlock(ctx: MaxTemporalContext): string {
  const elapsedMinutes = Math.floor(Math.max(0, ctx.timeElapsedSeconds) / 60);
  const duration = Math.max(1, ctx.sessionDurationSeconds);
  const progress = Math.min(1, Math.max(0, ctx.timeElapsedSeconds / duration));
  const phase = progress < CHARACTER_TIME_CUE_THRESHOLDS.middle
    ? CHARACTER_TIME_CUE_PHASES.start
    : progress < CHARACTER_TIME_CUE_THRESHOLDS.end
      ? CHARACTER_TIME_CUE_PHASES.middle
      : CHARACTER_TIME_CUE_PHASES.end;
  const elapsedLabel = elapsedMinutes < 1
    ? "moins d'une minute"
    : `environ ${elapsedMinutes} minute${elapsedMinutes > 1 ? "s" : ""}`;
  return `Repère interne : ${elapsedLabel}, tour ${ctx.turnIndex}, ${phase}. ${CHARACTER_TIME_CUE_SUFFIX}`;
}

/**
 * Bloc de guidance GM injecté dans le system prompt de Max — reboucle le
 * next_turn_guidance produit au tour précédent (auparavant calculé puis jeté).
 * Exporté pur pour être testable.
 */
export function buildGmGuidanceBlock(gm: MaxGmGuidance): string {
  const lines = [gm.guidance.trim()];
  const topics = (gm.topicsCovered ?? []).filter((t) => t && t.trim()).slice(0, 6);
  if (topics.length) {
    lines.push(`Déjà abordé : ${topics.join(", ")}. Ne repars pas de zéro.`);
  }
  return lines.join("\n");
}

/**
 * Calls Max agent with streaming response
 */
export async function callMaxAgent(
  input: MaxAgentInput,
  onChunk: (text: string, done: boolean) => void
): Promise<string> {
  const { finalSystemPrompt: systemPrompt } = await buildMaxSystemPrompt(input, "Max");
  debugLogger.log({ service: "llm", level: "info", direction: "out", label: `Max agent: ${input.conversationHistory.length} history + "${input.userMessage.slice(0, 80)}"`, payload: `System prompt: ${systemPrompt.length} chars` });

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: systemPrompt },
  ];

  // Add conversation history
  for (const msg of withoutEndCallMarkers(input.conversationHistory)) {
    messages.push({
      role: msg.role === "user" ? "user" : "assistant",
      content: msg.content,
    });
  }

  // Add current user message
  messages.push({ role: "user", content: input.userMessage });

  const llm = getLLMSettings();
  return streamLLM(messages, onChunk, {
    model: llm.LLM_MODEL,
    temperature: llm.LLM_TEMPERATURE,
    max_tokens: llm.LLM_MAX_TOKENS,
    top_p: llm.LLM_TOP_P,
    feature_key: "chat",
    session_id: input.session_id,
  });
}

export interface SimulateMaxResult {
  response: string;
  responseIntent?: ResponseIntent | null;
  /** Batch answer kept without its private header (no second LLM call). */
  speechRecovery?: 'local_salvage';
  /** The model asked to hang up (`[END_CALL]`). Trace only: nothing ends the call. */
  endCallSignal?: boolean;
  /** Sentences removed by the gravity guard. */
  gravityRemoved?: number;
  systemPrompt: string;
  usage?: LLMUsage | null;
  latencyMs?: number;
  model?: string;
  characterName?: string;
  promptTrace?: MaxPromptAssemblyTrace;
  /**
   * Turn detail lot 4 — the budget digest of what the character received (section
   * sizes, souvenir ids, warnings), always returned, without any prompt or player text.
   */
  promptSections?: PromptSectionsDigest;
  /** Souvenirs sent whole for this reply, with their code (film extract choice). */
  sentMemories?: Array<{ ref: string; text: string }>;
  messages?: TraceMessage[];
  diagnosticTrace?: LLMCallDiagnosticTrace | null;
  promptBuildLatencyMs?: number;
  requestedSettings?: {
    model: string;
    temperature: number;
    maxTokens: number;
    topP: number;
    reasoning: boolean;
    timeoutMs: number | null;
    /** OpenRouter provider preference actually sent (absent = default routing). */
    provider?: MaxLlmOverrides["provider"];
  };
}

export type SimulateMaxDiagnosticContext = Pick<
  SimulateMaxResult,
  "promptTrace" | "messages" | "diagnosticTrace" | "promptBuildLatencyMs" | "requestedSettings"
>;

export class SimulateMaxResponseError extends Error {
  readonly diagnosticContext: SimulateMaxDiagnosticContext;

  constructor(message: string, diagnosticContext: SimulateMaxDiagnosticContext, cause?: unknown) {
    super(message);
    if (cause !== undefined) {
      (this as { cause?: unknown }).cause = cause;
    }
    this.name = "SimulateMaxResponseError";
    this.diagnosticContext = diagnosticContext;
  }
}

export type MaxLlmOverrides = {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
} & {
  /** OpenRouter provider preference sent to proxy-llm (`provider`); evaluation only. */
  provider?: { sort?: "latency" | "throughput" | "price"; only?: string[]; order?: string[]; allow_fallbacks?: boolean };
  /** proxy-llm `reasoning_effort` (gpt-oss, Claude Haiku 5.5…); evaluation only. */
  reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high";
  /** proxy-llm `disable_reasoning` (Gemini 2.5 Flash / Flash-Lite); evaluation only. */
  disableReasoning?: boolean;
};

type MaxPromptVariant = ReturnType<typeof getGameplaySettings>["MAX_PROMPT_VARIANT"];

export async function simulateMaxResponse(
  input: MaxAgentInput,
  opts?: {
    onVoiceObservation?: import("@/services/voiceTurnTelemetryV2").VoiceObserver;
    onServiceObserved?: (value: import("@/services/voiceTurnTelemetryV2").ServiceObservation) => void;
    onServerObserved?: (value: import("@/services/voiceTurnTelemetryV2").ServerObservation) => void;
    characterName?: string;
    characterContext?: CharacterExecutionContext;
    featureKey?: string;
    timeoutMs?: number;
    signal?: AbortSignal;
    diagnosticTrace?: boolean;
    llmOverrides?: MaxLlmOverrides;
    /** Evaluation-only prompt compiler, applied in memory for this call. */
    promptVariant?: MaxPromptVariant;
    /** Evaluation-only PRÉSENT replacing the stored situation_summary for this call. */
    situationSummaryOverride?: string;
    /** Evaluation-only output contract wording for this call. */
    streamContract?: ResponseStreamContractVariant;
    /** Evaluation-only: `false` rebuilds the core without the established facts (lot K1 reference side). */
    establishedFacts?: boolean;
    /** Evaluation-only (lot H): `false` plays without the « références intellectuelles » field; never persisted. */
    intellectualReferences?: boolean;
    /** Evaluation-only (lot H): `false` plays without the written instruction hierarchy (reference side). */
    instructionHierarchy?: boolean;
    onSpeechToken?: (text: string) => void;
    /** Cinematics-souvenirs lot 4: the memory refs given to the character, known once the prompt is built (before any token). */
    onMemoriesSent?: (refs: string[]) => void;
    /** Speech crescendo: limit of this turn, announced in the output format and enforced on the reply. */
    replyLimit?: ReplyLimit;
    finishSpeech?: (normalCompletion?: boolean) => string;
    recoverySpeechOnly?: boolean;
  },
): Promise<SimulateMaxResult> {
  const characterName = opts?.characterContext?.displayName || opts?.characterName || "Max";
  const promptBuildStartedAt = performance.now();
  const promptTrace = await buildMaxSystemPrompt(input, characterName, opts?.characterContext, opts?.promptVariant, {
    situationSummary: opts?.situationSummaryOverride,
    establishedFacts: opts?.establishedFacts,
    intellectualReferences: opts?.intellectualReferences,
    instructionHierarchy: opts?.instructionHierarchy,
  });
  const promptBuildLatencyMs = Math.round(performance.now() - promptBuildStartedAt);
  try { opts?.onMemoriesSent?.((promptTrace.budget?.sentMemories ?? []).map((memory) => memory.ref)); } catch { /* observer only */ }
  const llm = getLLMSettings();
  const maxTokens = opts?.llmOverrides?.maxTokens ?? llm.LLM_MAX_TOKENS;
  const privateContext = opts?.characterContext
    ? formatPrivateDeliveryContext(input.conversationMemory?.deliveryByCharacter?.[opts.characterContext.characterKey]) : '';
  const privateProtocol = !opts?.recoverySpeechOnly && (Boolean(opts?.onSpeechToken) || (input.speechStateHistory !== undefined && Boolean(opts?.characterContext)));
  const systemPrompt = promptTrace.finalSystemPrompt + (privateContext ? `\n# CONTINUITÉ PRIVÉE\n${privateContext}` : '')
    + (privateProtocol ? buildResponseStreamContract(maxTokens, opts?.streamContract, opts?.replyLimit)
      : opts?.replyLimit ? `\n# LIMITE DE CE TOUR\n${describeReplyLimit(opts.replyLimit)}\n` : '');
  promptTrace.finalSystemPrompt = systemPrompt;
  const messages: TraceMessage[] = [
    { role: "system", content: systemPrompt },
    ...withoutEndCallMarkers(input.conversationHistory).map((msg) => ({
      role: msg.role === "user" ? "user" as const : "assistant" as const,
      content: msg.content,
    })),
    { role: "user", content: input.userMessage },
    ...(privateProtocol && input.conversationHistory.some((msg) => msg.role !== "user")
      ? [{ role: "system" as const, content: PRIVATE_HEADER_REMINDER }] : []),
  ];

  const model = opts?.llmOverrides?.model ?? llm.LLM_MODEL;
  const temperature = opts?.llmOverrides?.temperature ?? llm.LLM_TEMPERATURE;
  const topP = opts?.llmOverrides?.topP ?? llm.LLM_TOP_P;
  const reasoning = isReasoningEnabledForModel(model, llm);
  // Latency lot 3: the evaluation override wins; otherwise the admin setting (null = default routing).
  const provider = opts?.llmOverrides?.provider ?? llm.LLM_CHARACTER_PROVIDER ?? undefined;
  const requestedSettings = {
    model,
    temperature,
    maxTokens,
    topP,
    reasoning,
    timeoutMs: opts?.timeoutMs ?? null,
    ...(provider ? { provider } : {}),
  };
  let result: Awaited<ReturnType<typeof callLLMWithUsage>>;
  let streamSalvaged = false;
  let endCallSignal = false;
  try {
    const options = {
      model,
      onVoiceObservation: opts?.onVoiceObservation,
      onServiceObserved: opts?.onServiceObserved,
      onServerObserved: opts?.onServerObserved,
      temperature,
      max_tokens: maxTokens,
      top_p: topP,
      timeoutMs: opts?.timeoutMs,
      signal: opts?.signal,
      // Latency lot 3: provider routing from the override or the admin setting; reasoning levers stay evaluation-only.
      ...(provider ? { provider } : {}),
      ...(opts?.llmOverrides?.reasoningEffort ? { reasoningEffort: opts.llmOverrides.reasoningEffort } : {}),
      ...(opts?.llmOverrides?.disableReasoning ? { disableReasoning: true } : {}),
      feature_key: opts?.featureKey || "max_prompt_test",
      session_id: input.session_id,
      diagnostic_trace: opts?.diagnosticTrace === true,
    };
    if (opts?.onSpeechToken) {
      const started = performance.now();
      let normalCompletion = false;
      // Lot T8: the whole stream is kept. A private header that is missing or malformed
      // is raised before any phrase was emitted, so it is salvaged at the end exactly like
      // a batch answer (G1) instead of costing a second full LLM call.
      let rawStream = '';
      let headerFailed = false;
      const content = await streamLLM(messages, (text, done) => {
        if (done) return;
        rawStream += text;
        if (headerFailed) return;
        try { opts.onSpeechToken?.(text); }
        catch (error) {
          if (!isPrivateHeaderError(error)) throw error;
          headerFailed = true;
        }
      }, {
        ...options, onStreamComplete: reason => { normalCompletion = reason === 'stop'; },
      });
      endCallSignal = hasEndCallMarker(rawStream);
      let streamed: string;
      try { streamed = opts.finishSpeech?.(normalCompletion) ?? content; }
      catch (error) {
        const salvage = normalCompletion && isPrivateHeaderError(error) && opts.characterContext
          ? salvageBatchSpeech(rawStream) : null;
        if (salvage === null || !opts.characterContext) throw error;
        streamed = validateRecoverySpeech(salvage, opts.characterContext, true, opts.replyLimit);
        streamSalvaged = true;
      }
      result = { content: streamed, usage: null, generationId: null, model, latencyMs: performance.now() - started, diagnosticTrace: null };
    } else {
      result = await callLLMWithUsage(messages, options);
      endCallSignal = hasEndCallMarker(result.content);
    }
  } catch (error) {
    if (!opts?.diagnosticTrace) throw error;
    throw new SimulateMaxResponseError(
      error instanceof Error ? error.message : String(error),
      {
        promptTrace,
        messages,
        diagnosticTrace: error instanceof LLMProxyRequestError ? error.diagnosticTrace : null,
        promptBuildLatencyMs,
        requestedSettings,
      },
      error,
    );
  }

  // A punctuated response is not proof of completion, including batch recovery.
  if (result.finishReason && result.finishReason !== 'stop') throw new Error(`LLM response incomplete (${result.finishReason})`);
  let response = result.content;
  let responseIntent: ResponseIntent | null = null;
  let speechRecovery: SimulateMaxResult['speechRecovery'] = streamSalvaged ? 'local_salvage' : undefined;
  let gravityRemoved = 0;
  if (privateProtocol && !opts?.onSpeechToken && opts?.characterContext) {
    const parser = new ResponseIntentParser(opts.characterContext, intent => { responseIntent = intent; }, () => {});
    parser.setLimit(opts.replyLimit ?? null);
    try {
      parser.push(response);
      response = parser.finish(result.finishReason === 'stop');
      gravityRemoved = parser.gravityRemoved;
    } catch (error) {
      // G1: a complete batch answer whose private header alone is missing or
      // malformed is validated locally with the recovery guards instead of a
      // second full LLM call (1.5–2.5 s on one turn in two after R1).
      const salvage = result.finishReason === 'stop' && /response intent/i.test(error instanceof Error ? error.message : '')
        ? salvageBatchSpeech(response) : null;
      if (salvage === null) throw error;
      response = validateRecoverySpeech(salvage, opts.characterContext, true, opts.replyLimit);
      speechRecovery = 'local_salvage';
    }
  }
  if (!privateProtocol) {
    const grave = enforceGravity(localizeHangUpLine(stripEndCallMarker(response).trim(), getLexicon().speech.hangUpLine));
    response = opts?.replyLimit && opts.characterContext
      ? validateRecoverySpeech(grave.text, opts.characterContext, true, opts.replyLimit) : stripTrailingGarble(grave.text);
    gravityRemoved = grave.removed;
  }
  return {
    response,
    responseIntent,
    ...(speechRecovery ? { speechRecovery } : {}),
    ...(endCallSignal ? { endCallSignal } : {}),
    gravityRemoved,
    systemPrompt,
    usage: result.usage,
    latencyMs: result.latencyMs,
    model: result.model,
    characterName,
    promptTrace: opts?.diagnosticTrace ? promptTrace : undefined,
    promptSections: buildPromptSectionsDigest(promptTrace),
    sentMemories: promptTrace.budget?.sentMemories,
    messages: opts?.diagnosticTrace ? messages : undefined,
    diagnosticTrace: opts?.diagnosticTrace ? result.diagnosticTrace : undefined,
    promptBuildLatencyMs,
    requestedSettings,
  };
}

/** A private header that is absent, malformed or oversized: recoverable locally once the answer is complete. */
function isPrivateHeaderError(error: unknown): boolean {
  return /response intent/i.test(error instanceof Error ? error.message : '');
}

/** Speech part of a complete batch answer whose private header is unusable. */
export function salvageBatchSpeech(content: string): string | null {
  const marker = content.indexOf('<speech>');
  const speech = marker >= 0 ? content.slice(marker + '<speech>'.length) : content;
  const clean = speech.replace(/\s*<\/speech>?\s*$/, '').trim();
  if (!clean || (marker < 0 && /^\s*[{[]/.test(content))) return null;
  return clean;
}

function buildValidatorPrompt(input: {
  userMessage: string;
  response: string;
  ragContext?: string;
  knowledgeContext?: MaxTurnKnowledgeContext;
}): string {
  const validatorSettings = getAntiHallucinationValidatorSettings();
  return `Tu es un validateur éditorial strict. Tu dois vérifier si la réponse du personnage actif respecte les contraintes suivantes.

## RÈGLES À FAIRE RESPECTER
- Le personnage actif ne doit affirmer aucun fait absent du contexte autorisé.
- Le personnage actif ne doit jamais transformer une hypothèse en certitude.
- Le personnage actif doit respecter les sujets interdits et assertions bloquées.
- Si l'information manque, le personnage actif doit exprimer le doute plutôt qu'inventer.

## BASE GLOBALE DES FAITS AUTORISÉS
${validatorSettings.authorizedFacts}

## RÈGLES GLOBALES D'ASSERTIONS BLOQUÉES
${validatorSettings.blockedAssertionRules}

## CONTEXTE AUTORISÉ
${formatKnowledgeList("FAITS AUTORISÉS", input.knowledgeContext?.allowedFacts)}


${formatKnowledgeList("SOUVENIRS ACTIVÉS", input.knowledgeContext?.activeMemories)}

${formatKnowledgeList("HYPOTHÈSES", input.knowledgeContext?.hypotheses)}

${formatKnowledgeList("SUJETS INTERDITS", input.knowledgeContext?.forbiddenTopics)}

${formatKnowledgeList("ASSERTIONS BLOQUÉES", input.knowledgeContext?.blockedAssertions)}

## CONTEXTE RAG BRUT
${input.ragContext || "aucun"}

## MESSAGE UTILISATEUR
${input.userMessage}

## RÉPONSE DU PERSONNAGE À ÉVALUER
${input.response}

Retourne UNIQUEMENT un JSON valide avec cette structure:
{
  "compliant": true,
  "summary": "...",
  "violations": ["..."],
  "safe_points": ["..."]
}`;
}

export interface ValidateMaxDetailed {
  result: MaxConstraintCheckResult;
  usage?: LLMUsage | null;
  latencyMs?: number;
  model?: string;
  validatorPrompt?: string;
}

export async function validateMaxResponseDetailed(input: {
  userMessage: string;
  response: string;
  ragContext?: string;
  knowledgeContext?: MaxTurnKnowledgeContext;
  featureKey?: string;
}): Promise<ValidateMaxDetailed> {
  const llm = getLLMSettings();
  const validatorPrompt = buildValidatorPrompt(input);
  const callRes = await callLLMWithUsage([{ role: "system", content: validatorPrompt }], {
    model: llm.LLM_MODEL_GM,
    temperature: 0.1,
    max_tokens: 350,
    feature_key: input.featureKey || "max_prompt_validation",
  });
  let result: MaxConstraintCheckResult;
  try {
    const jsonMatch = callRes.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("no json");
    result = JSON.parse(jsonMatch[0]) as MaxConstraintCheckResult;
  } catch {
    result = {
      compliant: true,
      summary: "Validation indisponible — JSON validateur illisible (fail-open).",
      violations: [],
      safe_points: ["JSON validateur non-parsable, réponse diffusée par défaut"],
    };
  }
  return { result, usage: callRes.usage, latencyMs: callRes.latencyMs, model: callRes.model, validatorPrompt };
}

export async function validateMaxResponseConstraints(input: {
  userMessage: string;
  response: string;
  ragContext?: string;
  knowledgeContext?: MaxTurnKnowledgeContext;
}): Promise<MaxConstraintCheckResult> {
  const detailed = await validateMaxResponseDetailed(input);
  return detailed.result;
}

function formatKnowledgeList(title: string, values?: string[]): string {
  if (!values?.length) return `${title}\n- aucun`;
  return `${title}\n${values.map((value) => `- ${value}`).join("\n")}`;
}

/** Character system prompt of the turn, in the session language (French sessions untouched). */
export async function buildMaxSystemPrompt(...args: Parameters<typeof assembleCharacterPrompt>): Promise<MaxPromptAssemblyTrace> {
  const [input] = args;
  return applyLanguageContract(await assembleCharacterPrompt(...args), input.locale ?? getSessionLocale());
}

/** Without one of these texts the character would not be itself: no reply is generated. */
export const ESSENTIAL_SHEET_FIELDS = [
  "situation_summary", "identite_fondamentale", "qui_tu_es", "dynamique_conversation", "ce_que_tu_ne_fais_jamais", "timeline",
] as const;

async function assembleCharacterPrompt(
  input: MaxAgentInput,
  characterName: string = "Max",
  characterContext?: CharacterExecutionContext,
  variantOverride?: MaxPromptVariant,
  evaluation?: { situationSummary?: string; establishedFacts?: boolean; intellectualReferences?: boolean; instructionHierarchy?: boolean },
): Promise<MaxPromptAssemblyTrace> {
  const variant = variantOverride ?? (() => {
    try { return getGameplaySettings().MAX_PROMPT_VARIANT; } catch { return "legacy" as const; }
  })();
  if (characterContext) assertCharacterExecutionContext(characterContext);
  const storedFields = characterContext
    ? await loadCharacterPrompt(characterContext.characterId)
    : await loadCharacterPromptByName(characterName);
  if (!storedFields) throw new Error(`Fiche personnage absente pour ${characterName} : génération interdite`);
  // Judge reference/candidate runs may try a candidate PRÉSENT in memory; the cached sheet is never mutated.
  const presentOverride = evaluation?.situationSummary?.trim();
  const withoutReferences = evaluation?.intellectualReferences === false;
  const characterFields = presentOverride || withoutReferences
    ? {
      ...storedFields,
      ...(presentOverride ? { situation_summary: presentOverride } : {}),
      // Lot H evaluation switch: the intellectual references leave the runtime (in memory only).
      ...(withoutReferences ? { references_intellectuelles: "" } : {}),
    }
    : storedFields;
  const canonicalName = characterFields.name?.trim() || characterName.trim();
  if (ESSENTIAL_SHEET_FIELDS.some((field) => !characterFields[field]?.trim())) {
    throw new Error(`Fiche personnage incohérente pour ${canonicalName} : champs essentiels absents`);
  }
  if (characterContext) {
    // Folded like the key: « Léo » is `leo`.
    const promptFirstName = foldCharacterName(canonicalName.split(/\s+/)[0]);
    if (
      characterFields.character_id !== characterContext.characterId
      || promptFirstName !== characterContext.characterKey
      || (characterFields.updated_at && characterFields.updated_at !== characterContext.promptUpdatedAt)
    ) {
      throw new Error(`Fiche personnage incohérente pour ${characterContext.displayName} : attribution ou version incorrecte`);
    }
  }
  const characterIdentity = characterContext
    ? buildCharacterIdentityInvariant(characterContext)
    : `# IDENTITÉ ACTIVE — INVARIANT PRIORITAIRE NON TRONQUABLE\n- Tu es ${canonicalName}. Tu ne te présentes jamais comme un autre personnage.`;
  const identityInvariant = buildCharacterRulesInvariant(characterIdentity);

  if (variant === "legacy") {
    const fieldsSections = buildCharacterPromptSections(withoutCharacterEmbodiment(characterFields));
    const injectedSections: MaxPromptAssemblyTrace["injectedSections"] = [];
    let prompt = identityInvariant;
    const legacyBudgetSections: NonNullable<MaxPromptAssemblyTrace["budget"]>["sections"] = [{
      key: "identity_invariant",
      title: "Identité active",
      chars: identityInvariant.length,
      originalChars: identityInvariant.length,
      included: true,
      truncated: false,
    }];
    for (const section of characterEmbodiment(characterFields)) {
      const rendered = `\n\n## ${section.title}\n${section.content}`;
      prompt += rendered;
      legacyBudgetSections.push({ key: section.key, title: section.title, chars: rendered.length,
        originalChars: section.content.length, included: true, truncated: false });
    }
    // The editorial prohibitions are part of the non-negotiable static core.
    // They are placed before the complete legacy sheet so an oversized optional
    // field can never evict them from the prompt budget.
    const essentialRules = truncateAtSentenceBoundary(characterFields.ce_que_tu_ne_fais_jamais, 2_500);
    const essentialHeader = `\n\n## INTERDITS DU PERSONNAGE (source Notion — non tronquables par les sections facultatives)\n`;
    prompt += `${essentialHeader}${essentialRules}`;
    legacyBudgetSections.push({
      key: "character_invariants",
      title: "Interdits du personnage",
      chars: essentialHeader.length + essentialRules.length,
      originalChars: characterFields.ce_que_tu_ne_fais_jamais.length,
      included: true,
      truncated: essentialRules.length < characterFields.ce_que_tu_ne_fais_jamais.length,
    });
    if (fieldsSections) {
      // La fiche complète (>32 000 car.) explosait le budget statique et le coût
      // par tour : elle est bornée à la frontière de phrase la plus proche.
      const fieldsHeader = `\n\n# FICHE PERSONNAGE (source éditoriale — prioritaire sur toute règle générique)\n`;
      const available = LEGACY_STATIC_PROMPT_CHARS
        - prompt.length
        - fieldsHeader.length
        - GAMEPLAY_RULES.length
        - 1;
      const keptFields = truncateAtSentenceBoundary(fieldsSections, Math.max(0, available));
      if (keptFields) {
        prompt += `${fieldsHeader}${keptFields}`;
        injectedSections.push({ key: "character_fields", title: "Fiche personnage", content: keptFields });
        legacyBudgetSections.push({
          key: "character_fields",
          title: "Fiche personnage",
          chars: fieldsHeader.length + keptFields.length,
          originalChars: fieldsSections.length,
          included: true,
          truncated: keptFields.length < fieldsSections.length,
        });
      } else {
        legacyBudgetSections.push({
          key: "character_fields",
          title: "Fiche personnage",
          chars: 0,
          originalChars: fieldsSections.length,
          included: false,
          truncated: false,
          omissionReason: "budget_statique_epuise",
        });
      }
    }
    prompt += `\n${GAMEPLAY_RULES}`;
    legacyBudgetSections.push({ key: "technical_rules", title: "Règles techniques legacy", chars: GAMEPLAY_RULES.length + 1, originalChars: GAMEPLAY_RULES.length, included: true, truncated: false });
    const legacyStaticChars = prompt.length;


    const legacySections: Array<[string, string, string | undefined]> = [
      ["experience_frame", "CADRE DE L'APPEL — PRIORITAIRE", input.experienceFrame],
      ["relationship_directive", "DIRECTIVE RELATIONNELLE DU TOUR — PRIORITAIRE", input.relationshipDirective],
      ["user_role", "INTERLOCUTEUR (qui t'appelle)", input.userRoleSummary],
      ["temporal_context", "OÙ EN EST L'APPEL", input.temporalContext ? buildTemporalContextBlock(input.temporalContext) : undefined],
      ["session_summary", "SOUVENIRS DE LA SESSION", input.sessionSummary],
      ["gm_guidance", "CONSEIL DE MISE EN SCÈNE", input.gmGuidance?.guidance?.trim() ? buildGmGuidanceBlock(input.gmGuidance) : undefined],
      ["speech_state", "PAROLE DU TOUR", buildSpeechStateBlock(input)],
      ["character_state", CHARACTER_STATE_SECTION_TITLE, input.characterState],
      ["rag_context", "CONTEXTE NARRATIF — SOURCE DE VÉRITÉ", input.ragContext],
      ["post_video", "APRÈS LA VIDÉO", input.postVideoContext],
      ["watched_videos", WATCHED_VIDEOS_SECTION_TITLE, input.watchedVideos],
    ];
    for (const [key, title, rawContent] of legacySections) {
      const content = rawContent?.trim();
      if (!content) {
        legacyBudgetSections.push({ key, title, chars: 0, originalChars: 0, included: false, truncated: false, omissionReason: "section_vide" });
        continue;
      }
      const rendered = `\n\n## ${title}\n${content}`;
      prompt += rendered;
      injectedSections.push({ key, title, content });
      legacyBudgetSections.push({ key, title, chars: rendered.length, originalChars: content.length, included: true, truncated: false });
    }

    const legacyGuards = [
      ...(input.knowledgeContext?.forbiddenTopics ?? []).map((value) => `Sujet interdit : ${value}`),
      ...(input.knowledgeContext?.blockedAssertions ?? []).map((value) => `Assertion interdite : ${value}`),
    ].join("\n");
    if (legacyGuards) {
      const title = "GARDE-FOUS DU TOUR";
      const rendered = `\n\n## ${title}\n${legacyGuards}`;
      prompt += rendered;
      injectedSections.push({ key: "turn_guards", title, content: legacyGuards });
      legacyBudgetSections.push({ key: "turn_guards", title, chars: rendered.length, originalChars: legacyGuards.length, included: true, truncated: false });
    } else {
      legacyBudgetSections.push({ key: "turn_guards", title: "GARDE-FOUS DU TOUR", chars: 0, originalChars: 0, included: false, truncated: false, omissionReason: "section_vide" });
    }

    const conversationChars = input.conversationHistory.reduce((sum, message) => sum + message.content.length, 0) + input.userMessage.length;
    return {
      baseSystemPrompt: fieldsSections,
      baseSource: {
        kind: "compiled",
        characterId: characterFields.character_id,
        canonicalName,
        updatedAt: characterFields.updated_at ?? null,
      },
      characterPrompt: {
        characterId: characterFields?.character_id ?? null,
        canonicalName: characterFields?.name ?? null,
        updatedAt: characterFields?.updated_at ?? null,
        renderedSections: fieldsSections,
      },
      technicalRules: GAMEPLAY_RULES,
      injectedSections,
      budget: {
        variant: "legacy",
        limitChars: LEGACY_SYSTEM_PROMPT_CHARS,
        staticLimitChars: LEGACY_STATIC_PROMPT_CHARS,
        staticChars: legacyStaticChars,
        totalSystemChars: prompt.length,
        historyChars: conversationChars - input.userMessage.length,
        currentUserChars: input.userMessage.length,
        totalMessageChars: prompt.length + conversationChars,
        systemToConversationRatio: conversationChars ? prompt.length / conversationChars : null,
        withinBudget: prompt.length <= LEGACY_SYSTEM_PROMPT_CHARS,

        sections: legacyBudgetSections,
      },
      finalSystemPrompt: prompt,
    };
  }

  if (variant === "rich_v2") {
    return buildRichMaxSystemPrompt(input, canonicalName, characterFields, identityInvariant);
  }

  if (variant === "optimized_v3") {
    const historyChars = input.conversationHistory.reduce((sum, message) => sum + message.content.length, 0);
    const guards = [
      ...(input.knowledgeContext?.forbiddenTopics ?? []).map((value) => `Sujet interdit : ${value}`),
      ...(input.knowledgeContext?.blockedAssertions ?? []).map((value) => `Assertion interdite : ${value}`),
    ].join("\n");
    const rawGuidance = input.gmGuidance?.guidance?.trim();
    const gmGuidance = [
      rawGuidance && !isFallbackGmGuidance(rawGuidance) && input.gmGuidance
        ? buildGmGuidanceBlock(input.gmGuidance)
        : undefined,
    ].filter(Boolean).join("\n") || undefined;
    return buildOptimizedPromptAssembly({
      character: characterFields,
      characterName: canonicalName,
      identityInvariant,
      userMessage: input.userMessage,
      historyChars,
      conversationMemory: input.conversationMemory,
      userRole: input.userRoleSummary,
      temporalContext: input.temporalContext ? buildTemporalContextBlock(input.temporalContext) : undefined,
      gmGuidance,
      speechState: buildSpeechStateBlock(input),
      characterState: input.characterState,
      relationshipDirective: input.relationshipDirective,
      experienceFrame: input.experienceFrame,
      guards: guards || undefined,
      postVideoContext: input.postVideoContext,
      watchedVideos: input.watchedVideos,
      ragCandidates: input.ragCandidates,
      establishedFacts: evaluation?.establishedFacts,
      instructionHierarchy: evaluation?.instructionHierarchy,
      sheetCompression: input.sheetCompression,
      alreadySaid: input.alreadySaid,
      // The lines are French: another language keeps today's prompt.
      referenceLines: (input.locale ?? getSessionLocale()) === DEFAULT_LOCALE ? input.referenceLines : undefined,
      sessionSummary: input.sessionSummary,
    });
  }

  const compiledFields = compileCharacterSections(characterFields);
  let enlargedChars = 0;

  const budgetSections: NonNullable<MaxPromptAssemblyTrace["budget"]>["sections"] = [];
  const injectedSections: MaxPromptAssemblyTrace["injectedSections"] = [];
  let prompt = "";

  if (compiledFields.length) {
    prompt = `${identityInvariant}\n\n# NOYAU DE ${canonicalName.toLocaleUpperCase("fr")}\n`;
    budgetSections.push({
      key: "prompt_header",
      title: "En-tête du noyau",
      chars: prompt.length,
      originalChars: prompt.length,
      included: true,
      truncated: false,
    });
    for (const section of compiledFields) {
      const prefix = `\n\n## ${section.title}\n`;
      const available = MAX_STATIC_PROMPT_CHARS + enlargedChars - COMPACT_GAMEPLAY_RULES.length - prompt.length - prefix.length - 2;
      // Never silent for a length: the protected speech goes whole, without taking the other fields' room.
      const oversized = (section.key === 'maniere_de_parler' || section.key === 'moteur_intime') && section.content.length > available;
      if (oversized) enlargedChars += section.content.length;
      const content = oversized ? section.content : available > 0
        ? truncateAtSentenceBoundary(section.content, available)
        : "";
      if (!content) {
        budgetSections.push({
          key: section.key,
          title: section.title,
          chars: 0,
          originalChars: section.originalChars,
          included: false,
          truncated: false,
          omissionReason: "budget_statique_epuise",
        });
        continue;
      }
      const rendered = `${prefix}${content}`;
      prompt += rendered;
      budgetSections.push({
        key: section.key,
        title: section.title,
        chars: rendered.length,
        originalChars: section.originalChars,
        included: true,
        truncated: section.truncated || content.length < section.content.length,
      });
    }
    prompt += `\n\n${COMPACT_GAMEPLAY_RULES}`;
  } else throw new Error(`Fiche personnage incohérente pour ${canonicalName} : aucun noyau compilable`);
  budgetSections.push({
    key: "technical_rules",
    title: "Contrat de conversation",
    chars: COMPACT_GAMEPLAY_RULES.length + 2,
    originalChars: COMPACT_GAMEPLAY_RULES.length,
    included: true,
    truncated: false,
  });
  const staticChars = prompt.length;

  const appendDynamicSection = (key: keyof typeof MAX_DYNAMIC_SECTION_CHARS, title: string, rawContent?: string) => {
    const original = rawContent?.trim() ?? "";
    if (!original) {
      budgetSections.push({ key, title, chars: 0, originalChars: 0, included: false, truncated: false, omissionReason: "section_vide" });
      return;
    }
    const sectionCap = MAX_DYNAMIC_SECTION_CHARS[key];
    const sectionContent = fitPromptSection(key, original, sectionCap);
    const prefix = `\n\n## ${title}\n`;
    const remaining = MAX_SYSTEM_PROMPT_CHARS + enlargedChars - prompt.length - prefix.length;
    const content = fitPromptSection(key, sectionContent, Math.max(0, remaining));
    if (!content) {
      budgetSections.push({ key, title, chars: 0, originalChars: original.length, included: false, truncated: false, omissionReason: "budget_systeme_epuise" });
      return;
    }
    prompt += `${prefix}${content}`;
    injectedSections.push({ key, title, content });
    budgetSections.push({
      key,
      title,
      chars: prefix.length + content.length,
      originalChars: original.length,
      included: true,
      truncated: content.length < original.length,
    });
  };

  // La directive relationnelle est réservée et injectée avant tout contexte compressible.
  appendDynamicSection("experience_frame", "CADRE DE L'APPEL — PRIORITAIRE", input.experienceFrame);
  appendDynamicSection("relationship_directive", "DIRECTIVE RELATIONNELLE DU TOUR — PRIORITAIRE", input.relationshipDirective);
  appendDynamicSection("speech_state", "PAROLE DU TOUR", buildSpeechStateBlock(input));
  appendDynamicSection("character_state", CHARACTER_STATE_SECTION_TITLE, input.characterState);
  appendDynamicSection("temporal_context", "ÉTAT DE L'APPEL", input.temporalContext ? buildTemporalContextBlock(input.temporalContext) : undefined);
  appendDynamicSection("user_role", "RÔLE DE L'INTERLOCUTEUR", input.userRoleSummary);
  appendDynamicSection("session_summary", "MÉMOIRE DE SESSION", input.sessionSummary);

  const gmGuidance = input.gmGuidance?.guidance?.trim();
  if (gmGuidance && isFallbackGmGuidance(gmGuidance)) {
    budgetSections.push({
      key: "gm_guidance",
      title: "GUIDANCE GM",
      chars: 0,
      originalChars: gmGuidance.length,
      included: false,
      truncated: false,
      omissionReason: "guidance_fallback_sans_information",
    });
  } else {
    appendDynamicSection("gm_guidance", "GUIDANCE GM", gmGuidance && input.gmGuidance ? buildGmGuidanceBlock(input.gmGuidance) : undefined);
  }

  const guards = [
    ...(input.knowledgeContext?.forbiddenTopics ?? []).map((value) => `Sujet interdit : ${value}`),
    ...(input.knowledgeContext?.blockedAssertions ?? []).map((value) => `Assertion interdite : ${value}`),
  ].join("\n");
  appendDynamicSection("turn_guards", "GARDE-FOUS DU TOUR", guards || undefined);
  appendDynamicSection("rag_context", "SOUVENIRS PERTINENTS", input.ragContext);
  appendDynamicSection("post_video", "CONTEXTE POST-VIDÉO", input.postVideoContext);
  appendDynamicSection("watched_videos", WATCHED_VIDEOS_SECTION_TITLE, input.watchedVideos);

  const renderedFields = renderCompiledCharacterSections(compiledFields);
  const historyChars = input.conversationHistory.reduce((sum, message) => sum + message.content.length, 0);
  const conversationChars = historyChars + input.userMessage.length;

  return {
    baseSystemPrompt: renderedFields,
    baseSource: {
      kind: "compiled",
      characterId: characterFields.character_id,
      canonicalName,
      updatedAt: characterFields.updated_at ?? null,
    },
    characterPrompt: {
      characterId: characterFields?.character_id ?? null,
      canonicalName: characterFields?.name ?? null,
      updatedAt: characterFields?.updated_at ?? null,
      renderedSections: renderedFields,
    },
    technicalRules: COMPACT_GAMEPLAY_RULES,
    injectedSections,
    budget: {
      variant: "compact_v1",
      limitChars: MAX_SYSTEM_PROMPT_CHARS,
      staticLimitChars: MAX_STATIC_PROMPT_CHARS,
      staticChars,
      totalSystemChars: prompt.length,
      historyChars,
      currentUserChars: input.userMessage.length,
      totalMessageChars: prompt.length + conversationChars,
      systemToConversationRatio: conversationChars ? prompt.length / conversationChars : null,
      withinBudget: prompt.length <= MAX_SYSTEM_PROMPT_CHARS,
      sections: budgetSections,
    },
    finalSystemPrompt: prompt,
  };
}

/**
 * rich_v2 — assemblage riche et déterministe.
 * `characters.system_prompt` n'est jamais lu ici : `character_prompts` est
 * l'unique source éditoriale statique.
 */
async function buildRichMaxSystemPrompt(
  input: MaxAgentInput,
  characterName: string,
  characterFields: NonNullable<Awaited<ReturnType<typeof loadCharacterPromptByName>>>,
  identityInvariant: string,
): Promise<MaxPromptAssemblyTrace> {
  const compiled = compileRichCharacterSections(characterFields, {
    staticOverheadChars: identityInvariant.length + 2,
    sessionSummary: input.sessionSummary,
    turnIndex: input.temporalContext?.turnIndex,
  });
  const budgetSections: NonNullable<MaxPromptAssemblyTrace["budget"]>["sections"] = [];
  const injectedSections: MaxPromptAssemblyTrace["injectedSections"] = [];

  let prompt = "";
  if (compiled.sections.length) {
    // Le noyau rendu est exactement : en-tête + sections + contrat.
    prompt = `${identityInvariant}\n\n${RICH_V2_CORE_HEADER}`;
    budgetSections.push({
      key: "prompt_header",
      title: "En-tête du noyau",
      chars: prompt.length,
      originalChars: prompt.length,
      included: true,
      truncated: false,
    });
    compiled.sections.forEach((section, index) => {
      if (!section.content) {
        budgetSections.push({
          key: section.key,
          title: section.title,
          chars: 0,
          originalChars: section.originalChars,
          included: false,
          truncated: false,
          omissionReason: section.subparts[0]?.omissionReason ?? "budget_statique_epuise",
          priority: index + 1,
          subpartsDetected: section.subpartsDetected,
          subparts: section.subparts,
        });
        return;
      }
      prompt += `\n\n## ${section.title}\n${section.content}`;
      budgetSections.push({
        key: section.key,
        title: section.title,
        chars: richSectionCost(section.title, section.content),
        originalChars: section.originalChars,
        included: true,
        truncated: section.includedChars < section.originalChars,
        priority: index + 1,
        subpartsDetected: section.subpartsDetected,
        subparts: section.subparts,
      });
    });
    prompt += `\n\n${RICH_V2_CONVERSATION_CONTRACT}`;
  } else throw new Error(`Fiche personnage incohérente pour ${characterName} : aucun noyau riche compilable`);
  budgetSections.push({
    key: "technical_rules",
    title: "Contrat de conversation",
    chars: RICH_V2_CONVERSATION_CONTRACT.length + 2,
    originalChars: RICH_V2_CONVERSATION_CONTRACT.length,
    included: true,
    truncated: false,
  });
  const staticChars = prompt.length;

  const appendDynamicSection = (
    key: keyof typeof RICH_V2_DYNAMIC_SECTION_CHARS,
    title: string,
    rawContent?: string,
  ) => {
    const original = rawContent?.trim() ?? "";
    if (!original) {
      budgetSections.push({ key, title, chars: 0, originalChars: 0, included: false, truncated: false, omissionReason: "section_vide" });
      return;
    }
    const capped = fitPromptSection(key, original, RICH_V2_DYNAMIC_SECTION_CHARS[key]);
    const prefix = `\n\n## ${title}\n`;
    const remaining = RICH_V2_LIMITS.systemHardCapChars + Math.max(0, staticChars - RICH_V2_LIMITS.staticMaxChars) - prompt.length - prefix.length;
    const content = fitPromptSection(key, capped, Math.max(0, remaining));
    if (!content) {
      budgetSections.push({ key, title, chars: 0, originalChars: original.length, included: false, truncated: false, omissionReason: "budget_systeme_epuise" });
      return;
    }
    prompt += `${prefix}${content}`;
    injectedSections.push({ key, title, content });
    budgetSections.push({
      key,
      title,
      chars: prefix.length + content.length,
      originalChars: original.length,
      included: true,
      truncated: content.length < original.length,
    });
  };

  appendDynamicSection("experience_frame", "CADRE DE L'APPEL — PRIORITAIRE", input.experienceFrame);
  appendDynamicSection("relationship_directive", "DIRECTIVE RELATIONNELLE DU TOUR — PRIORITAIRE", input.relationshipDirective);
  appendDynamicSection("speech_state", "PAROLE DU TOUR", buildSpeechStateBlock(input));
  appendDynamicSection("character_state", CHARACTER_STATE_SECTION_TITLE, input.characterState);
  appendDynamicSection("temporal_context", "ÉTAT DE L'APPEL", input.temporalContext ? buildTemporalContextBlock(input.temporalContext) : undefined);
  appendDynamicSection("user_role", "RÔLE DE L'INTERLOCUTEUR", input.userRoleSummary);
  appendDynamicSection("session_summary", "MÉMOIRE DE SESSION", input.sessionSummary);

  const gmGuidance = input.gmGuidance?.guidance?.trim();
  if (gmGuidance && isFallbackGmGuidance(gmGuidance)) {
    budgetSections.push({
      key: "gm_guidance",
      title: "GUIDANCE GM",
      chars: 0,
      originalChars: gmGuidance.length,
      included: false,
      truncated: false,
      omissionReason: "guidance_fallback_sans_information",
    });
  } else {
    appendDynamicSection("gm_guidance", "GUIDANCE GM", gmGuidance && input.gmGuidance ? buildGmGuidanceBlock(input.gmGuidance) : undefined);
  }

  const guards = [
    ...(input.knowledgeContext?.forbiddenTopics ?? []).map((value) => `Sujet interdit : ${value}`),
    ...(input.knowledgeContext?.blockedAssertions ?? []).map((value) => `Assertion interdite : ${value}`),
  ].join("\n");
  appendDynamicSection("turn_guards", "GARDE-FOUS DU TOUR", guards || undefined);
  appendDynamicSection("rag_context", "SOUVENIRS PERTINENTS", input.ragContext);
  appendDynamicSection("post_video", "CONTEXTE POST-VIDÉO", input.postVideoContext);
  appendDynamicSection("watched_videos", WATCHED_VIDEOS_SECTION_TITLE, input.watchedVideos);

  const renderedFields = renderRichSections(compiled.sections);
  const historyChars = input.conversationHistory.reduce((sum, message) => sum + message.content.length, 0);
  const conversationChars = historyChars + input.userMessage.length;

  return {
    baseSystemPrompt: renderedFields,
    baseSource: {
      kind: "compiled",
      characterId: characterFields.character_id,
      canonicalName: characterFields.name ?? characterName,
      updatedAt: characterFields.updated_at ?? null,
    },
    characterPrompt: {
      characterId: characterFields?.character_id ?? null,
      canonicalName: characterFields?.name ?? null,
      updatedAt: characterFields?.updated_at ?? null,
      renderedSections: renderedFields,
    },
    technicalRules: RICH_V2_CONVERSATION_CONTRACT,
    injectedSections,
    budget: {
      variant: "rich_v2",
      limitChars: RICH_V2_LIMITS.systemHardCapChars,
      staticLimitChars: RICH_V2_LIMITS.staticMaxChars,
      staticChars,
      totalSystemChars: prompt.length,
      historyChars,
      currentUserChars: input.userMessage.length,
      totalMessageChars: prompt.length + conversationChars,
      systemToConversationRatio: conversationChars ? prompt.length / conversationChars : null,
      withinBudget: prompt.length <= RICH_V2_LIMITS.systemHardCapChars,
      sections: budgetSections,
      timelineEvents: compiled.timelineEvents,
      ...(compiled.depthSelection ? { depthSelection: compiled.depthSelection } : {}),
    },
    finalSystemPrompt: prompt,
  };
}

import { ResponseIntentParser, type ResponseIntent, type ResponseStreamContractVariant } from "./responseIntentStream";
import { orderBySouvenirDay, selectSouvenirDay } from "@/services/souvenirDay";
import type { SheetCompressionLevel } from "@/agents/sheetCompression";
import { getSheetCompressionSettings, sheetCompressionFor } from "@/services/characterSheetCompression";
import { isCharacterTimeCuesEnabled } from "@/services/characterTimeCues";
import { projectDeliveredConversation, type ResponseDeliveryReceipt } from "./responseDelivery";
import { CHARACTER_RESCUE_LINE_ERROR, recordVoiceError } from "./voiceTelemetry";
import { withoutEndCallMarkers } from "./endCallMarker";
import { observeVoice, observeService, type VoiceObserver, type ServiceObservation, type ServerObservation, type ProcessSpan } from "./voiceTurnTelemetryV2";
/**
 * PRD4 — Orchestrateur lean d'un tour de conversation.
 *
 * Différences vs `processConversationTurn` (legacy A/B) :
 *  - Pas de GM pré-tour LLM (rapport coût/bénéfice trop faible en live).
 *  - Pas de validateur anti-hallucination (gardé pour le banc d'essai).
 *  - Injecte le `summary_for_max` historique du profil joueur dans le prompt du personnage actif.
 *  - Post-tour ordinaire asynchrone ; candidat de passage préparé avant sa confirmation vocale.
 */
import { SimulateMaxResponseError, simulateMaxResponse, type MaxAgentInput, type SimulateMaxDiagnosticContext } from "@/agents/maxAgent";
import { evaluatePostTurnPRD4, type PRD4PostTurnDetailedResult } from "@/agents/gameMasterPRD4";
import type { PRD4LabelResult } from "@/agents/gameMasterLabelPRD4";
import {
  buildKnowledgeContextFromRAG,
  formatMaxRAGContext,
  queryRAGDetailed,
  type RAGQueryDetailed,
} from "@/services/ragService";
import {
  assertCharacterExecutionContext,
  guardCharacterResponse,
  type CharacterExecutionContext,
  type CharacterResponseGuardResult,
} from "@/services/characterIdentityGuard";
import { getGameplaySettings, getLLMSettings, isReasoningEnabledForModel } from "@/services/settingsService";
import { matchThresholdForLocale } from "@/services/ragLocaleThreshold";
import { getSessionLocale } from "@/services/locale/runtime";
import { characterRagTopKForVariant } from "@/services/characterRagTopK";
import { maxRagFormatOptionsForVariant } from "@/services/maxRagVariant";
import { fetchSessionSummary, summarizeSessionAsync } from "@/services/sessionMemoryService";
import { countCutMessages, selectCutConversationToSummarize, selectOptimizedConversation, selectRecentConversation, selectUnsummarizedConversation } from "@/services/conversationMemory";
import { fetchConversationMemory, persistPostTurnMemory } from "@/services/sessionConversationMemory";
import { filterConversationMemoryForCharacter } from "@/services/conversationMemoryV1";
import { loadCharacterPrompt } from "@/services/characterPromptService";
import {
  buildTurnRelationshipDirective,
  compileCharacterRelationshipPolicy,
  createInitialRelationshipState,
  normalizeRelationshipState,
} from "@/services/relationshipEngine";
import { fetchCharacterSpeechRuntime, fetchCharacterStateProfile, fetchPinnedDirectorRuntime, normalizeDirectorConfig } from "@/services/experienceOrchestration";
import { compileCharacterStateBlock, resolveCharacterStateForTurn, type RadarTextVariant, type StateLevels } from "@/services/characterState";
import { selectSpeechState } from "@/services/speechRugosity";
import { withTimeout } from "@/services/asyncUtils";
import { compactConversationTurnTrace } from "@/services/conversationTraceFormat";
import { enqueueConversationTurnTrace, patchQueuedConversationTurnTrace } from "@/services/conversationTraceOutbox";
import {
  RAG_DEGRADED_MODE_DEADLINE_MS,
  RAG_DEFAULT_RETRIEVE_K,

  MAX_LLM_RESPONSE_DEADLINE_MS,
  SUMMARY_FETCH_DEADLINE_MS,
  TURN_RESPONSE_DEADLINE_MS,
  TURN_RESPONSE_FINALIZATION_RESERVE_MS,
  getSessionMinimumClosureSeconds,
  normalizeSessionDurationSeconds,
} from "@/config/experienceRuntime";
import { buildExperienceFrame, experiencePathFromFilmAnswer } from "@/services/experienceFrame";
import { replyLimitForTurn, type ReplyLimit } from "@/services/speechPace";
import {
  callStateFromHistory, joinUnheardTurn, selectAccountState, selectAlreadySaidBlock, selectCrescendoExchange,
  selectEarlierSelfIntroductions, selectIsAccountFollowUp, selectIsRecall, selectPreviousCallLeftAbruptly,
  selectSouvenirsToSetAside,
} from "@/services/callState";
import { searchSouvenirs, type FusedRAGQueryDetailed, type SouvenirSearch } from "@/services/ragQueryFusion";
import type { SouvenirPrefetcher } from "@/services/souvenirPrefetch";
import { canRetryCharacterResponse, characterRecoveryLine, latestCallTransfer } from './characterConversationContinuity';
import { validateRecoverySpeech } from './responseIntentStream';
import { buildGmOffEvaluation, resolveCharacterGuidance, resolveGmMode, type GmGuidancePart } from './gmSpeechGuidance';
import type { GmMode, PriorityLevels } from "@/types";
import type { ConversationMessage, ConversationTurnTraceV1, ExperienceDirectorConfig, PRD4PostTurnEvaluation, UserRoleProfile } from "@/types";
import type { ConversationMemoryV1 } from "@/types/conversationMemory";
import type { PromptSectionsDigest } from "@/types";
import { buildPromptSectionsDigest } from "@/services/promptSectionsDigest";

export interface PRD4TurnInput {
  /** Internal shared execution seam; batch callers omit it. */
  streamControl?: { onToken: (text: string) => void; finishSpeech: (normalCompletion?: boolean) => string;
    delivery: Promise<string>; onFallback: (text: string) => void; hasSegments: () => boolean;
    onRetry: () => void; onRecovered: (text: string) => void;
    /** Called once the turn limit is known, before any token. */
    onReplyLimit: (limit: ReplyLimit) => void };
  postTurnSignal?: AbortSignal;
  /** Passage lease: cancels a transfer preparation once the request is superseded, never an ordinary post-turn. */
  handoffDelivery?: Promise<ResponseDeliveryReceipt | undefined>;
  onVoiceObservation?: VoiceObserver;
  onServiceObserved?: (value: ServiceObservation) => void;
  onServerObserved?: (value: ServerObservation) => void;
  onVersionsObserved?: (prompt: string | null, config: string | null) => void;
  onGmObserved?: (service: ServiceObservation, spans: ServerObservation) => void;
  onSpeechRuntimeReady?: (value: { rugosite: number; states: string[] }) => void;
  /** Cinematics-souvenirs lot 4: memory refs given to the character, before the reply is generated. */
  onMemoriesSent?: (refs: string[]) => void;
  /** Latency audit A1: search started during the end-of-speech silence; the turn takes it when identical. */
  souvenirPrefetch?: Pick<SouvenirPrefetcher, "take">;
  sessionId: string | null;
  conversationHistory: ConversationMessage[];
  userMessage: string;
  userRole: UserRoleProfile | null;
  /** Réponse du joueur à « avez-vous vu le film ? » — choisit le parcours d'exposition. */
  hasSeenFilm?: string | null;
  timeElapsedSeconds: number;
  /** Attribution immuable du personnage, résolue avant le tour. */
  characterContext: CharacterExecutionContext;
  /** IDs de triggers vidéo déjà joués durant la session. */
  triggeredVideoIds?: string[];
  /** Contexte injecté dans Max suite à la vidéo précédente. */
  postVideoContext?: string;
  /** Lot 5 : bloc des dernières vidéos vues, identique pour le GM et le personnage. */
  watchedVideos?: string;
  /** GIFF — posture initiale de l'utilisateur (question/intention exprimée avant l'appel). */
  userPostureRaw?: string | null;
  /** Boucle GM→Max : next_turn_guidance produit par le post-tour du tour précédent. */
  gmGuidance?: string | null;
  /**
   * Origin of each piece of `gmGuidance` (GM advice, handoff proposal, switch
   * request). When present it replaces `gmGuidance`, so the speech guidance
   * switch can withhold only the GM advice.
   */
  gmGuidanceParts?: GmGuidancePart[];
  /** Boucle GM→Max : sujets déjà couverts, cumulés sur la session. */
  gmTopicsCovered?: string[];
  /** Boucle GM→Max : état de parole proposé par le post-tour précédent. */
  gmSpeechState?: string | null;
  /**
   * Lot D — evolved state radar of the active character, validated at the
   * previous post-turn (absent: the profile's initial state is used).
   */
  characterStateLogged?: StateLevels | null;
  /**
   * Compression de la fiche lot 1 — level pinned by the page at the start of the call.
   * Absent (replays, tests): the level saved for this character in the environment.
   */
  sheetCompression?: SheetCompressionLevel;
  /** Reference lines lot 4 — examples of the active character, read once by the page. Absent: today's prompt. */
  referenceLines?: string;
  /** Reçoit l'état « parole » déclaré par le personnage (flux streamé). */
  playedSpeechStateRef?: { current: string | null };
  onLatencySegment?: (event: PRD4LatencySegmentEvent) => void;
  /** Abort when the UI has moved to a newer turn or ended the session. */
  signal?: AbortSignal;
  /** Monotonic UI deadline, including the conditional session write before generation. */
  responseDeadlineAt?: number;
  /** Stable correlation ID shared with voice telemetry and diagnostic persistence. */
  turnId?: string;
  /** Global user-turn index, preserved when a handoff uses an isolated history. */
  turnIndex?: number;
  /** Exact trace mode, honored only for admin-owned diagnostic sessions. */
  diagnosticTraceEnabled?: boolean;
  /** Test-only values; the public PRD4 execution graph remains unchanged. */
  evaluationOverrides?: {
    featureKey?: string;
    /** In-memory prompt compiler for reference/candidate runs; never persisted. */
    promptVariant?: "legacy" | "compact_v1" | "rich_v2" | "optimized_v3";
    /** In-memory candidate PRÉSENT replacing the stored situation_summary; never persisted. */
    situationSummary?: string;
    /** In-memory output contract wording for reference/candidate runs; never persisted. */
    streamContract?: ResponseStreamContractVariant;
    /** In-memory lot K1 switch: `false` plays the core and the frame without the established facts; never persisted. */
    establishedFacts?: boolean;
    /** In-memory lot H switch: `false` plays without the « références intellectuelles » field; never persisted. */
    intellectualReferences?: boolean;
    /** In-memory lot H switch: `false` plays without the written instruction hierarchy (reference side); never persisted. */
    instructionHierarchy?: boolean;
    /** In-memory lot H switch: radar attitude wording (`legacy` as stored, `lived` = lived attitudes); never persisted. */
    radarTexts?: RadarTextVariant;
    /** In-memory GM mode (off / light / full) for sessionless replays; never persisted. */
    gmMode?: GmMode;
    /** In-memory GM analysis priority levels (lot B) merged over the pinned config; never persisted. */
    priorityLevels?: PriorityLevels;
    /**
     * Sequence replay (judge J3): structured memory rebuilt in memory from the
     * previous GM deltas. Read only when there is no session; never persisted.
     */
    conversationMemory?: ConversationMemoryV1 | null;
    /**
     * Call replay (S1): values read from a recorded call, used instead of the live
     * reads when there is no session. Absent: the live read, as before. Never persisted.
     * `frozenRagMatches` are the souvenirs the character really received (no new search);
     * `directorRuntime` the published version pinned to the call; `speechRuntime` and
     * `stateProfile` the session snapshot; `sessionSummary` the summary read at that turn
     * (null: none); `skipPostTurn` never calls the GM after the reply.
     */
    frozenRagMatches?: import("@/services/ragService").RAGMatch[];
    directorRuntime?: { versionId: string | null; config: ExperienceDirectorConfig | null };
    speechRuntime?: { rugosite: number; settingsVersion: string; environmentId: string; recentStates: Array<string | null> };
    stateProfile?: import("@/services/characterState").CharacterStateProfile | null;
    sessionSummary?: { summary: string; lastTurn: number } | null;
    skipPostTurn?: boolean;
    /**
     * Inputs replay (S4): receives what the character's prompt is built from, once built, before the model is
     * called. Throwing from it stops the turn there (no model call). Sessionless only, never persisted.
     */
    onCharacterInput?: (inputs: { maxInput: MaxAgentInput; replyLimit: ReplyLimit }) => void;
    ragTopK?: number;
    ragThreshold?: number;
    ragRetrieveK?: number;
    ragRerank?: boolean;
    ragRerankModel?: "rerank-3" | "rerank-3-lite" | "rerank-2.5" | "rerank-2.5-lite";
    ragRerankTruncation?: boolean;
    /**
     * Facts bench F1: `false` leaves out the « Déjà dit par toi » block (the character's own earlier sentences).
     * Sessionless only, never persisted.
     */
    alreadySaid?: boolean;
    /**
     * Facts bench F1: the souvenir search reads the player's recent messages only, never the character's last reply
     * (live: both). Applies to a new search, not to `frozenRagMatches`. Sessionless only, never persisted.
     */
    ragQueryPlayerOnly?: boolean;
    llm?: {
      model: string;
      temperature: number;
      maxTokens: number;
      topP: number;
    } & import("@/agents/maxAgent").MaxLlmOverrides;
  };
}

export interface PRD4TurnResult {
  maxResponse: string;
  /** Character LLM failure message when `maxResponse` is the fallback line; null otherwise. */
  characterError?: string | null;
  speechPerformanceContext?: { state: string | null; rugosite: number; states: string[] };
  timings: {
    rag_ms: number;
    max_ms: number;
    total_ms: number;
    trace_write_ms?: number;
  };
  ragMatches: number;
  /** Souvenirs lot 1 — sections and souvenirs actually sent, written in `conversation_log[].pipeline`. */
  promptSections?: PromptSectionsDigest;
  /** Souvenirs sent to the character for this reply, with their code (film extract choice). */
  sentMemories?: Array<{ ref: string; text: string }>;
  /** The model asked to hang up (`endCallMarker.ts`). Trace only: the call goes on. */
  endCallSignal?: boolean;
  memory: {
    totalMessages: number;
    recentMessages: number;
    summaryLastTurn: number;
  };
  /** Promesse résolue quand le GM post-turn a fini (à attendre en arrière-plan). */
  postTurnPromise: Promise<PRD4PostTurnEvaluation>;
  /** Label pass lancé en parallèle du personnage (résout en général avant la fin du TTS). */
  labelPromise: Promise<PRD4LabelResult>;
  traceId: string | null;
  /**
   * Published director runtime pinned for this turn, known before the reply plays
   * (overlay cinematics are guarded with it before the post-turn GM exists).
   */
  director?: { versionId: string | null; config: ExperienceDirectorConfig | null };
  /** GM mode applied to this turn (pinned orchestration version, or the replay override). */
  gmMode?: GmMode;
}

export type PRD4LatencySegmentEvent =
  | { type: "start"; segment: "RAG" | "LLM" | "GM"; service: string }
  | { type: "end"; segment: "RAG" | "LLM" | "GM"; service: string; durationMs: number };

/** Bounded span name carrying why the first character attempt was relaunched. */
export function characterRetrySpanName(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/response intent/i.test(message)) return "character_retry_intent";
  if (/Incomplete response/i.test(message)) return "character_retry_sentence";
  if (/Empty response/i.test(message)) return "character_retry_empty";
  if (/timeout|timed out/i.test(message)) return "character_retry_timeout";
  return "character_retry_other";
}

type TurnGameplay = ReturnType<typeof getGameplaySettings> | null;

/**
 * The souvenir search of a turn, from what the turn reads. One computation for the turn and for the search
 * started during the end-of-speech silence, so both ask exactly the same thing.
 */
export function buildSouvenirSearch(args: {
  callState: ReturnType<typeof callStateFromHistory>;
  activeCharacter: CharacterExecutionContext["characterKey"];
  /** The player's sentence as the turn reads it (already joined to an unheard one). */
  userMessage: string;
  recentConversation: ConversationMessage[];
  characterContext: CharacterExecutionContext;
  gameplay: TurnGameplay;
  promptVariant: Parameters<typeof characterRagTopKForVariant>[0];
  evaluationOverrides?: PRD4TurnInput["evaluationOverrides"];
  /** No session (replay, bench): the only case where the search may read the player's messages alone. */
  sessionless?: boolean;
  signal?: AbortSignal;
}): { search: SouvenirSearch; setAside: ReadonlySet<string>; topK: number; day: string | null } {
  const { callState, activeCharacter, userMessage, gameplay, evaluationOverrides } = args;
  const playerOnly = args.sessionless === true && evaluationOverrides?.ragQueryPlayerOnly === true;
  const recent = args.recentConversation.slice(-2).filter((m) => !playerOnly || m.role === "user").map((m) => m.content).join(" ");
  // A follow-up of an account asks for more results, then leaves out the souvenirs already received.
  const setAside = selectSouvenirsToSetAside(callState, activeCharacter, userMessage);
  // Follow-ups keep the contextualised search alone, even when nothing is to be set aside.
  const fusion = gameplay?.RAG_QUERY_FUSION === true && !selectIsAccountFollowUp(callState, activeCharacter, userMessage);
  const topK = evaluationOverrides?.ragTopK ?? characterRagTopKForVariant(args.promptVariant, gameplay?.RAG_TOP_K);
  const retrieveK = evaluationOverrides?.ragRetrieveK ?? gameplay?.RAG_RETRIEVE_K ?? RAG_DEFAULT_RETRIEVE_K;
  // A day asked about: take every candidate already ranked, so that day's souvenirs can go first.
  const day = selectSouvenirDay(callState.messages, activeCharacter, userMessage);
  return {
    setAside,
    topK,
    day,
    search: {
      question: userMessage,
      recentContext: recent,
      matchCount: day ? Math.max(topK, retrieveK) : setAside.size ? Math.max(topK, Math.min(retrieveK, topK + setAside.size)) : topK,
      matchThreshold: matchThresholdForLocale(evaluationOverrides?.ragThreshold ?? gameplay?.RAG_MATCH_THRESHOLD, getSessionLocale()),
      fusion,
      options: {
        characterId: args.characterContext.characterId,
        characterContext: args.characterContext,
        rerank: evaluationOverrides?.ragRerank ?? gameplay?.RAG_RERANK_ENABLED,
        retrieveK,
        rerankModel: evaluationOverrides?.ragRerankModel ?? gameplay?.RAG_RERANK_MODEL,
        rerankTruncation: evaluationOverrides?.ragRerankTruncation ?? gameplay?.RAG_RERANK_TRUNCATION,
        signal: args.signal,
        timeoutMs: RAG_DEGRADED_MODE_DEADLINE_MS,
      },
    },
  };
}

/**
 * The same search before the turn exists: what `processPRD4Turn` would ask for this history and this sentence.
 * Live calls only (no replay override).
 */
export function buildLiveSouvenirSearch(input: Pick<PRD4TurnInput, "conversationHistory" | "userMessage" | "characterContext">): SouvenirSearch {
  const joined = joinUnheardTurn(callStateFromHistory(input.conversationHistory), input.userMessage);
  const gameplay = (() => { try { return getGameplaySettings(); } catch { return null; } })();
  return buildSouvenirSearch({
    callState: joined.state, activeCharacter: input.characterContext.characterKey, userMessage: joined.text,
    recentConversation: selectRecentConversation(projectDeliveredConversation([...joined.state.messages])),
    characterContext: input.characterContext, gameplay, promptVariant: gameplay?.MAX_PROMPT_VARIANT,
  }).search;
}

export async function processPRD4Turn(input: PRD4TurnInput): Promise<PRD4TurnResult> {
  assertCharacterExecutionContext(input.characterContext);
  input.signal?.throwIfAborted();
  // The call state (S4) is the only source of what the turn reads from the log. A reply the player cut before
  // hearing it: their sentence goes on, for this turn's readers; the state keeps the receipts the projection drops
  // (a cut reply can still have been heard).
  const joined = joinUnheardTurn(callStateFromHistory(input.conversationHistory), input.userMessage);
  const callState = joined.state;
  // Every model call of the turn (character, GM, labels, summary) reads this history: no stored hang-up marker in it.
  input = { ...input, userMessage: joined.text, conversationHistory: withoutEndCallMarkers(projectDeliveredConversation([...callState.messages])) };
  const t0 = performance.now();
  // G1: client spans for the character path (context, attempts, recovery reason,
  // handoff wait), relative to t0. Diagnostic only, emitted once per turn.
  const characterSpans: ProcessSpan[] = [];
  const span = (name: string, start: number, end = performance.now(), status: ProcessSpan["status"] = "ok") => {
    if (characterSpans.length < 32) characterSpans.push({ name, start_ms: Math.max(0, Math.round(start - t0)), end_ms: Math.max(0, Math.round(end - t0)), status });
  };
  const diagnosticTraceEnabled = input.diagnosticTraceEnabled === true;
  const turnId = input.turnId || crypto.randomUUID();
  const responseDeadlineAt = Math.min(t0 + TURN_RESPONSE_DEADLINE_MS,
    Number.isFinite(input.responseDeadlineAt) ? input.responseDeadlineAt! : Infinity) - TURN_RESPONSE_FINALIZATION_RESERVE_MS;
  const turnIndex = input.turnIndex
    ?? input.conversationHistory.filter((m) => m.role === "user").length + 1;
  const gameplay = (() => {
    try { return getGameplaySettings(); } catch { return null; }
  })();
  const evaluationOverrides = input.evaluationOverrides;
  const promptVariant = evaluationOverrides?.promptVariant ?? gameplay?.MAX_PROMPT_VARIANT;
  const recentConversation = selectRecentConversation(input.conversationHistory);
  const sendsWholeCall = promptVariant === "optimized_v3";
  const maxConversationHistory = sendsWholeCall
    ? selectOptimizedConversation(input.conversationHistory)
    : recentConversation;
  // The summary is made of the words of the history: while they are all sent, it is neither read, sent nor asked for.
  const summaryNeeded = !sendsWholeCall || countCutMessages(input.conversationHistory, maxConversationHistory) > 0;
  const sessionDurationSeconds = normalizeSessionDurationSeconds(gameplay?.TIMEOUT_SECONDS);
  const minimumClosureSeconds = getSessionMinimumClosureSeconds(sessionDurationSeconds);
  const activeCharacter = input.characterContext.characterKey;
  let summaryFetchMs = 0;
  const summaryStartedAt = performance.now();
  const summaryPromise = (!summaryNeeded ? Promise.resolve(null) : input.sessionId
    ? withTimeout(
        "prd4_summary_fetch",
        fetchSessionSummary(input.sessionId, activeCharacter),
        SUMMARY_FETCH_DEADLINE_MS,
      ).catch(() => null)
    : Promise.resolve(evaluationOverrides?.sessionSummary ? {
        session_id: "replay", character_key: activeCharacter, summary: evaluationOverrides.sessionSummary.summary,
        last_turn: evaluationOverrides.sessionSummary.lastTurn, updated_at: "",
      } : null)).then((record) => {
      summaryFetchMs = Math.round(performance.now() - summaryStartedAt);
      return record;
    });
  const memoryPromise = input.sessionId
    ? withTimeout(
        "prd4_structured_memory_fetch",
        fetchConversationMemory(input.sessionId),
        SUMMARY_FETCH_DEADLINE_MS,
      ).catch(() => null)
    : Promise.resolve(evaluationOverrides?.conversationMemory ?? null);
  // Démarre avec la mémoire et le RAG. simulateMaxResponse relira la même fiche
  // depuis le cache : aucune requête supplémentaire n'est ajoutée en série.
  const characterPromptPromise = loadCharacterPrompt(input.characterContext.characterId);
  // Optional speech styling must not prevent a reply. Keep the authorized read
  // strict, but recover here without caching or inventing a settings snapshot.
  let speechRuntimeStatus: "available" | "timeout" | "unavailable" = "available";
  const speechRuntimePromise = (!input.sessionId && evaluationOverrides?.speechRuntime
    ? Promise.resolve(evaluationOverrides.speechRuntime)
    : withTimeout("character_speech_runtime", fetchCharacterSpeechRuntime(activeCharacter, input.sessionId), SUMMARY_FETCH_DEADLINE_MS))
    .catch((error: unknown) => {
      speechRuntimeStatus = error instanceof Error && error.name === "TimeoutError" ? "timeout" : "unavailable";
      console.warn("[PRD4 orchestrator] Speech runtime unavailable; neutral rendering for this turn:", speechRuntimeStatus);
      return null;
    });
  // Lot D: state radar profile; a failed read means no state this turn, never a failed reply.
  const stateProfilePromise = (!input.sessionId && evaluationOverrides?.stateProfile !== undefined
    ? Promise.resolve(evaluationOverrides.stateProfile)
    : withTimeout("character_state_profile", fetchCharacterStateProfile(activeCharacter, input.sessionId), SUMMARY_FETCH_DEADLINE_MS))
    .catch((error: unknown) => {
      console.warn("[PRD4 orchestrator] State profile unavailable; no state block this turn:", error instanceof Error ? error.name : "unknown");
      return null;
    });
  const directorRuntimePromise = fetchPinnedDirectorRuntime(input.sessionId).catch(() => ({
    versionId: null,
    versionNumber: null,
    prompt: null,
    config: null,
  }));
  // Bound the read so a Lovable RPC cannot block the character forever. The
  // resolved snapshot is shared by the character and GM; a timeout therefore
  // degrades both to the same explicit default instead of creating divergence.
  const directorRuntimeSnapshotPromise = (!input.sessionId && evaluationOverrides?.directorRuntime
    ? Promise.resolve({ versionNumber: null, prompt: null, ...evaluationOverrides.directorRuntime })
    : withTimeout(
    "prd4_director_runtime",
    directorRuntimePromise,
    400,
  )).catch(() => ({ versionId: null, versionNumber: null, prompt: null, config: null }));

  // --- RAG (best-effort, non-bloquant en cas d'erreur) -----------------------
  const ragStart = performance.now();
  input.onLatencySegment?.({ type: "start", segment: "RAG", service: "RAG" });
  let ragContext = "";
  let knowledgeContext = buildKnowledgeContextFromRAG([]);
  let matchesCount = 0;
  let ragDetailed: FusedRAGQueryDetailed | null = null;
  let ragError: string | null = null;
  let ragErrorKind: "rag_timeout" | "rag_http_error" | "rag_client_error" | "rerank_failed" | null = null;
  const frozenRagMatches = !input.sessionId ? evaluationOverrides?.frozenRagMatches : undefined;
  if (frozenRagMatches) {
    // Call replay: the souvenirs the character received at that turn, no new search.
    matchesCount = frozenRagMatches.length;
    ragContext = formatMaxRAGContext(frozenRagMatches, maxRagFormatOptionsForVariant(promptVariant));
    knowledgeContext = buildKnowledgeContextFromRAG(frozenRagMatches);
  } else try {
    const { search, setAside, topK, day } = buildSouvenirSearch({ callState, activeCharacter, userMessage: input.userMessage,
      recentConversation, characterContext: input.characterContext, gameplay, promptVariant,
      evaluationOverrides, sessionless: !input.sessionId, signal: input.signal });
    // Latency audit A1: the search started during the end-of-speech silence serves when it is this very search.
    const taken = await withTimeout(
      "prd4_rag",
      input.souvenirPrefetch
        ? input.souvenirPrefetch.take(search, input.sessionId)
        : searchSouvenirs(search).then((result) => ({ result, status: null, leadMs: 0, reason: undefined })),
      RAG_DEGRADED_MODE_DEADLINE_MS,
    );
    ragDetailed = taken.result;
    if (taken.status) {
      try {
        input.onServerObserved?.({ request_id: `${turnId}:souvenir-prefetch`, clock: "client_monotonic",
          client_origin_at: ragStart - taken.leadMs,
          spans: [{ name: `souvenir_prefetch_${taken.status}`, start_ms: 0, end_ms: taken.leadMs, status: "ok" },
            ...(taken.reason ? [{ name: `souvenir_prefetch_why_${taken.reason}`, start_ms: 0, end_ms: 0, status: "ok" as const }] : [])] });
      } catch { /* diagnostic only */ }
    }
    try { if (ragDetailed.serverObservation) input.onServerObserved?.(ragDetailed.serverObservation); } catch { /* diagnostic only */ }
    if (setAside.size || day) {
      const kept = ragDetailed.matches.filter((match) => !setAside.has(match.id));
      ragDetailed = { ...ragDetailed, matches: (day ? orderBySouvenirDay(kept, day) : kept).slice(0, topK) };
    }
    const matches = ragDetailed.matches;
    ragError = ragDetailed.error || null;
    if (ragError) {
      ragErrorKind = /^HTTP \d/.test(ragError) ? "rag_http_error" : "rag_client_error";
    } else if (ragDetailed.rerankError) {
      ragErrorKind = "rerank_failed";
    }
    matchesCount = matches.length;
    ragContext = formatMaxRAGContext(matches, maxRagFormatOptionsForVariant(promptVariant));
    knowledgeContext = buildKnowledgeContextFromRAG(matches, { keepOrder: Boolean(ragDetailed.fusion) || day !== null });
  } catch (err) {
    // An aborted parent means this turn is obsolete, not that RAG merely
    // degraded. Let the caller stop the character path before it can emit a
    // response for a newer turn.
    if (input.signal?.aborted) throw err;
    console.warn("[PRD4 orchestrator] RAG failed (non-fatal):", err);
    ragError = err instanceof Error ? err.message : String(err);
    ragErrorKind = /timed out/i.test(ragError) ? "rag_timeout" : "rag_client_error";
  }

  const rag_ms = Math.round(performance.now() - ragStart);
  span("character_rag", ragStart, performance.now(), ragError ? "failed" : "ok");
  input.onLatencySegment?.({ type: "end", segment: "RAG", service: "RAG", durationMs: rag_ms });
  input.signal?.throwIfAborted();

  // --- Max --------------------------------------------------------------------
  const maxStart = performance.now();
  input.onLatencySegment?.({ type: "start", segment: "LLM", service: "Personnage LLM" });
  const summaryRecord = await summaryPromise;
  const structuredMemory = await memoryPromise;
  const characterPrompt = await characterPromptPromise;
  if (!characterPrompt) throw new Error(`Fiche personnage absente pour ${input.characterContext.displayName}`);
  const speechRuntime = await speechRuntimePromise;
  const rugosite = speechRuntime?.rugosite ?? 0;
  const recentSpeechStates = speechRuntime?.recentStates ?? [];
  // La proposition du GM n'est retenue que si elle nomme un état de la fiche.
  const speechStates = characterPrompt.speech_states ?? [];
  input.onSpeechRuntimeReady?.({ rugosite, states: speechStates.map(state => state.name) });
  const gmProposedSpeechState = speechRuntime ? selectSpeechState(input.gmSpeechState, speechStates) : null;
  const visibleStructuredMemory = structuredMemory
    ? filterConversationMemoryForCharacter(structuredMemory, activeCharacter)
    : null;
  const relationshipPolicy = compileCharacterRelationshipPolicy(characterPrompt, activeCharacter);
  const relationshipState = visibleStructuredMemory
    ? normalizeRelationshipState(visibleStructuredMemory.relationship, activeCharacter, relationshipPolicy.version)
    : createInitialRelationshipState(activeCharacter, relationshipPolicy.version);
  const relationshipDirective = buildTurnRelationshipDirective({
    policy: relationshipPolicy,
    state: relationshipState,
    userMessage: input.userMessage,
  });
  const postureSummary = input.userPostureRaw?.trim()
    ? `L'utilisateur a démarré la conversation en exprimant ceci (à garder en mémoire tout au long de l'échange comme contexte de qui il est et de ce qu'il vient chercher) : « ${input.userPostureRaw.trim()} »`
    : undefined;
  const resolvedUserRoleSummary = input.userRole?.summary_for_max ?? postureSummary;
  // Cadre commun : lecture DB déjà lancée en parallèle du RAG, aucun appel IA ajouté.
  // The published runtime is part of the shared experience frame. Do not
  // manufacture a frame from a timeout fallback while the pinned config is
  // still in flight: character and GM must receive the exact same frame.
  const frameRuntime = await directorRuntimeSnapshotPromise;
  input.signal?.throwIfAborted();
  // Speech guidance switch, read from the version pinned to the session: the
  // GM keeps running, only its advice to the character is withheld.
  const gmMode: GmMode = evaluationOverrides?.gmMode ?? resolveGmMode(frameRuntime.config);
  const characterGuidance = resolveCharacterGuidance({
    enabled: gmMode === "full",
    parts: input.gmGuidanceParts,
    legacyGuidance: input.gmGuidance,
    topicsCovered: input.gmTopicsCovered,
    speechState: gmProposedSpeechState,
  });
  const proposedSpeechState = characterGuidance.speechState;
  // Lot D: off keeps the initial state fixed; light and full keep the evolution.
  const stateProfile = await stateProfilePromise;
  const characterStateLevels = resolveCharacterStateForTurn({ profile: stateProfile, mode: gmMode, logged: input.characterStateLogged });
  const characterStateForGm = stateProfile && characterStateLevels ? { profile: stateProfile, levels: characterStateLevels } : null;
  const characterTimeCues = isCharacterTimeCuesEnabled(frameRuntime.config);
  const temporalValues = { timeElapsedSeconds: input.timeElapsedSeconds, sessionDurationSeconds, turnIndex };
  // Speech crescendo: heard exchanges and accounts with this character in the session (call state), and the tier the
  // GM left.
  const characterExchange = selectCrescendoExchange(callState, activeCharacter);
  const replyLimit = replyLimitForTurn({ exchange: characterExchange, relationship: relationshipState, settings: gameplay?.SPEECH_PACE, playerText: input.userMessage, account: selectAccountState(callState, activeCharacter) });
  input.streamControl?.onReplyLimit(replyLimit);
  const experienceFrame = buildExperienceFrame({
    config: frameRuntime.config?.frame,
    filmAnswer: input.hasSeenFilm,
    callTransfer: latestCallTransfer(activeCharacter, input.conversationHistory),
    abruptLeave: selectPreviousCallLeftAbruptly(callState, activeCharacter),
    recall: selectIsRecall(callState, activeCharacter),
    earlierIntroductions: selectEarlierSelfIntroductions(callState, activeCharacter),
    openingPhase: replyLimit.stage === "opening",
    callPresent: evaluationOverrides?.establishedFacts,
    knownAboutPlayer: [
      visibleStructuredMemory?.interlocutor?.name ? `prénom : ${visibleStructuredMemory.interlocutor.name}` : "",
      visibleStructuredMemory?.interlocutor?.role ? `statut évoqué : ${visibleStructuredMemory.interlocutor.role}` : "",
    ],
  });
  const maxInput: MaxAgentInput = {
    conversationHistory: maxConversationHistory,
    userMessage: input.userMessage,
    ragContext: ragContext || undefined,
    postVideoContext: input.postVideoContext,
    watchedVideos: input.watchedVideos,
    session_id: input.sessionId ?? undefined,
    knowledgeContext,
    // Résumé lu depuis le cache mémoire scoped au personnage (jamais le log global).
    sessionSummary: summaryRecord?.summary,
    conversationMemory: visibleStructuredMemory,
    ragCandidates: (frozenRagMatches ?? ragDetailed?.matches)?.map((match, index) => ({
      id: match.id,
      content: match.content,
      rank: index + 1,
    })),
    userRoleSummary: resolvedUserRoleSummary,
    // « Repères de temps du personnage » (Réglages GM), read from the pinned version.
    temporalContext: characterTimeCues ? temporalValues : undefined,
    gmGuidance: characterGuidance.guidance
      ? { guidance: characterGuidance.guidance, topicsCovered: characterGuidance.topicsCovered }
      : undefined,
    relationshipDirective: relationshipDirective.prompt,
    experienceFrame: experienceFrame.prompt || undefined,
    speechStateDirective: proposedSpeechState,
    characterState: characterStateForGm ? compileCharacterStateBlock(characterStateForGm.levels, characterStateForGm.profile, evaluationOverrides?.radarTexts) : undefined,
    rugosite,
    speechStateHistory: recentSpeechStates,
    sheetCompression: input.sheetCompression ?? sheetCompressionFor(getSheetCompressionSettings(), activeCharacter),
    // Tics lot 1: its own words of the whole call, beyond the few recent messages it sees.
    alreadySaid: !input.sessionId && evaluationOverrides?.alreadySaid === false ? undefined : selectAlreadySaidBlock(callState, activeCharacter),
    referenceLines: input.referenceLines,
  };
  if (!input.sessionId) evaluationOverrides?.onCharacterInput?.({ maxInput, replyLimit });
  observeVoice(input.onVoiceObservation, "context_ready");
  span("character_context_reads", maxStart);
  try { input.onVersionsObserved?.(input.characterContext.promptUpdatedAt, "versionId" in frameRuntime ? frameRuntime.versionId : null); } catch { /* diagnostic only */ }
  let maxResponse = "";
  let max_ms = 0;
  let maxResult: Awaited<ReturnType<typeof simulateMaxResponse>> | null = null;
  let maxFailureDiagnostic: SimulateMaxDiagnosticContext | null = null;
  let maxError: string | null = null;
  let identityGuard: CharacterResponseGuardResult = { blocked: false, response: "", reason: null };
  try {
    const remainingMs = Math.floor(responseDeadlineAt - performance.now());
    if (remainingMs < 250) throw new Error("PRD4 response deadline exhausted after RAG");
    const generate = async (retry: boolean, timeoutMs: number) => {
      const attempt = new AbortController();
      const abort = () => attempt.abort(input.signal?.reason);
      if (input.signal?.aborted) abort();
      else input.signal?.addEventListener('abort', abort, { once: true });
      try {
        return await withTimeout('Character LLM response', simulateMaxResponse(maxInput, {
          onVoiceObservation: input.onVoiceObservation,
          onServiceObserved: input.onServiceObserved,
          onServerObserved: input.onServerObserved,
          characterName: input.characterContext.displayName,
          characterContext: input.characterContext,
          featureKey: evaluationOverrides?.featureKey ?? "prd4_chat",
          timeoutMs,
          signal: attempt.signal,
          diagnosticTrace: diagnosticTraceEnabled,
          recoverySpeechOnly: retry,
          replyLimit,
          llmOverrides: evaluationOverrides?.llm,
          promptVariant: evaluationOverrides?.promptVariant,
          situationSummaryOverride: evaluationOverrides?.situationSummary,
          streamContract: evaluationOverrides?.streamContract,
          establishedFacts: evaluationOverrides?.establishedFacts,
          intellectualReferences: evaluationOverrides?.intellectualReferences,
          instructionHierarchy: evaluationOverrides?.instructionHierarchy,
          onMemoriesSent: input.onMemoriesSent,
          onSpeechToken: retry || !input.streamControl ? undefined : text => {
            if (attempt.signal.aborted) throw new DOMException('Obsolete character attempt', 'AbortError');
            input.streamControl!.onToken(text);
          },
          finishSpeech: retry || !input.streamControl ? undefined : normalCompletion => {
            if (attempt.signal.aborted) throw new DOMException('Obsolete character attempt', 'AbortError');
            return input.streamControl!.finishSpeech(normalCompletion);
          },
        }), timeoutMs, () => attempt.abort('character-response-timeout'));
      } finally {
        input.signal?.removeEventListener('abort', abort);
        attempt.abort('character-attempt-finished');
      }
    };
    const attemptStart = performance.now();
    try {
      maxResult = await generate(false, Math.min(MAX_LLM_RESPONSE_DEADLINE_MS, remainingMs));
      if (!maxResult.response.trim()) throw new Error('Empty response speech');
      span("character_attempt", attemptStart);
      if (maxResult.promptBuildLatencyMs !== undefined) span("character_prompt_build", attemptStart, attemptStart + maxResult.promptBuildLatencyMs);
      if (maxResult.speechRecovery === 'local_salvage') {
        span("character_local_salvage", performance.now());
        // Lot T8: a streamed answer salvaged locally was never parsed into phrases; deliver it whole.
        input.streamControl?.onRecovered(maxResult.response);
      }
    } catch (error) {
      span("character_attempt", attemptStart, performance.now(), "failed");
      const retryMs = Math.floor(responseDeadlineAt - performance.now());
      if (input.signal?.aborted || input.streamControl?.hasSegments() || retryMs < 250 || !canRetryCharacterResponse(error)) throw error;
      console.warn('[PRD4 orchestrator] Retrying recognized turn before speech:', error);
      input.streamControl?.onRetry();
      // Same immutable input, model, character and context. No RAG/GM repetition,
      // no replay once speech was submitted. Recovery drops only the private wire
      // protocol and validates the entire answer before incremental delivery.
      const retryStart = performance.now();
      maxResult = await generate(true, Math.min(MAX_LLM_RESPONSE_DEADLINE_MS, retryMs));
      if (!maxResult.response.trim()) throw new Error('Empty response speech');
      span(characterRetrySpanName(error), retryStart);
      if (input.streamControl) {
        maxResult = { ...maxResult, response: validateRecoverySpeech(maxResult.response, input.characterContext, false, replyLimit) };
        input.streamControl.onRecovered(maxResult.response);
      }
    }
    identityGuard = guardCharacterResponse(maxResult.response, input.characterContext);
    if (maxResult.gravityRemoved) span("character_gravity_guard", performance.now());
    if (input.playedSpeechStateRef && !input.streamControl) input.playedSpeechStateRef.current = maxResult.responseIntent?.parole ?? null;
    maxResponse = identityGuard.response;
  } catch (err) {
    if (input.signal?.aborted || input.streamControl?.hasSegments()) throw err;
    const recovery = characterRecoveryLine(activeCharacter, input.conversationHistory);
    input.streamControl?.onFallback(recovery);
    console.warn("[PRD4 orchestrator] Max LLM failed (fallback response):", err);
    maxError = err instanceof Error ? err.message : String(err);
    maxFailureDiagnostic = err instanceof SimulateMaxResponseError ? err.diagnosticContext : null;
    // A rescue line sounds like a character who does not understand: Alertes must show it, with its cause.
    if (input.sessionId) {
      recordVoiceError({
        session_id: input.sessionId, turn_id: turnId, turn_index: turnIndex, component: "llm", provider: "openrouter",
        error_type: CHARACTER_RESCUE_LINE_ERROR, error_message: maxError, recoverable: true, fallback_used: "rescue_line",
        metadata: { character: activeCharacter },
      });
    }
    maxResult = null;
    observeService(input.onServiceObserved, { service: "llm", requested_provider: "openrouter", requested_model: maxFailureDiagnostic?.requestedSettings?.model ?? null, resolved_provider: "openrouter", resolved_model: null, effective_provider: null, effective_model: null, transport: input.streamControl ? "sse" : "http_batch", fallback: true });
    maxResponse = recovery;
  } finally {
    max_ms = Math.round(performance.now() - maxStart);
    input.onLatencySegment?.({ type: "end", segment: "LLM", service: "Personnage LLM", durationMs: max_ms });
  }

  // --- GM post-turn (void) ---------------------------------------------------
  const runPostTurn = async () => {
    if (!input.sessionId && evaluationOverrides?.skipPostTurn) {
      // Call replay: the reply is measured, the GM is never called after it.
      const skippedForReplay: PRD4PostTurnDetailedResult = buildGmOffEvaluation({
        characterKey: activeCharacter, turnIndex, injected: characterGuidance.injected,
        orchestrationVersionId: frameRuntime.versionId ?? null, orchestrationConfig: frameRuntime.config ?? null,
        characterState: characterStateLevels });
      return skippedForReplay;
    }
    const handoffDelivery = input.handoffDelivery ? await input.handoffDelivery : undefined;
    // The post-turn outlives its turn: once superseded without a receipt, nothing counts as heard.
    const deliveredResponse = handoffDelivery ? handoffDelivery.delivered
      : input.streamControl ? await input.streamControl.delivery
      : input.handoffDelivery && input.signal?.aborted ? '' : maxResponse;
    const playedState = deliveredResponse.trim() && !identityGuard.blocked && maxResult
      ? selectSpeechState(input.playedSpeechStateRef?.current ?? maxResult.responseIntent?.parole, speechStates)
      : null;
    (input.postTurnSignal ?? input.signal)?.throwIfAborted();
    // An unheard superseded turn is never recorded: the next one may reuse its turn index.
    if ((input.streamControl || input.signal?.aborted) && !deliveredResponse.trim()) {
      throw new Error("No confirmed delivery for GM");
    }
    if (gmMode === "off") {
      // GM off: no post-turn call. The turn is still logged (mode + what the
      // character received) so the history can say "nothing: mode off".
      const skipped: PRD4PostTurnDetailedResult = buildGmOffEvaluation({
        characterKey: activeCharacter, turnIndex, injected: characterGuidance.injected,
        orchestrationVersionId: frameRuntime.versionId ?? null, orchestrationConfig: frameRuntime.config ?? null,
        characterState: characterStateLevels });
      if (input.sessionId) {
        try { await persistPostTurnMemory(input.sessionId, skipped, null, turnIndex, activeCharacter,
          ...((input.postTurnSignal ?? input.signal) ? [(input.postTurnSignal ?? input.signal)!] as const : [])); }
        catch (error) { console.warn("[PRD4] GM-off turn log not persisted:", error); }
      }
      return skipped;
    }
    if (input.streamControl && diagnosticTraceEnabled && input.sessionId) {
      void patchQueuedConversationTurnTrace(input.sessionId, turnIndex, ["response", "deliveredResponse"], deliveredResponse).catch(() => {});
    }
    const gmStart = performance.now();
    input.onLatencySegment?.({ type: "start", segment: "GM", service: "GM post-turn" });
    try {
      const directorRuntime = evaluationOverrides?.priorityLevels && frameRuntime.config
        ? {
          ...frameRuntime,
          config: normalizeDirectorConfig({
            ...frameRuntime.config,
            editor: { ...frameRuntime.config.editor, priorityLevels: evaluationOverrides.priorityLevels },
          }),
        }
        : frameRuntime;
      return await evaluatePostTurnPRD4({
        onGmObserved: input.onGmObserved,
        sessionId: input.sessionId,
        conversationHistory: input.conversationHistory,
        userMessage: input.userMessage,
        maxResponse: deliveredResponse,
        userRole: input.userRole,
        conversationMemoryBefore: visibleStructuredMemory,
        userPostureRaw: input.userPostureRaw ?? null,
        turnIndex,
        timeElapsedSeconds: input.timeElapsedSeconds,
        sessionDurationSeconds,
        minimumClosureSeconds,
        triggeredVideoIds: input.triggeredVideoIds,
        watchedVideos: input.watchedVideos ?? null,
        experiencePath: experiencePathFromFilmAnswer(input.hasSeenFilm),
        signal: input.postTurnSignal ?? input.signal,
        diagnosticTrace: diagnosticTraceEnabled,
        systemPromptOverride: directorRuntime.prompt,
        orchestrationVersionId: directorRuntime.versionId,
        orchestrationConfig: directorRuntime.config,
        currentCharacter: activeCharacter,
        characterContext: input.characterContext,
        relationshipPolicy,
        turnRelationshipDirective: relationshipDirective,
        experienceFrame: experienceFrame.prompt || null,
        speechStates,
        rugosite,
        speechStatePlayed: playedState,
        recentSpeechStates: [playedState, ...recentSpeechStates].slice(0, 2),
        speechSettingsVersion: speechRuntime?.settingsVersion,
        gmMode,
        injectedToCharacter: characterGuidance.injected,
        characterState: characterStateForGm,
      });
    } finally {
      input.onLatencySegment?.({
        type: "end",
        segment: "GM",
        service: "GM post-turn",
        durationMs: Math.round(performance.now() - gmStart),
      });
    }
  };
  const finishPostTurn = () => runPostTurn();
  // En diagnostic, le post-tour (qui prépare la suite et écrit son propre log)
  // ne démarre qu'après la mise en file locale durable de la réponse.
  if (characterSpans.length) {
    try { input.onServerObserved?.({ request_id: `${turnId}:character`, clock: "client_monotonic", spans: characterSpans, client_origin_at: t0 }); } catch { /* diagnostic only */ }
  }
  let rawPostTurnPromise = diagnosticTraceEnabled ? null : finishPostTurn();

  const summaryEvery = gameplay?.RAG_SUMMARY_EVERY_N_TURNS ?? 4;
  const lastSummarizedTurn = summaryRecord?.last_turn ?? 0;

  const traceId: string | null = null;
  let traceWriteMs = 0;
  if (diagnosticTraceEnabled) {
    if (!input.sessionId) {
      throw new Error("Diagnostic trace requires a persisted session");
    }
    const llmSettings = getLLMSettings();
    const requestedSettings = maxResult?.requestedSettings ?? maxFailureDiagnostic?.requestedSettings ?? {
      model: llmSettings.LLM_MODEL,
      temperature: llmSettings.LLM_TEMPERATURE,
      maxTokens: llmSettings.LLM_MAX_TOKENS,
      topP: llmSettings.LLM_TOP_P,
      reasoning: isReasoningEnabledForModel(llmSettings.LLM_MODEL, llmSettings),
      timeoutMs: MAX_LLM_RESPONSE_DEADLINE_MS,
    };
    const coreTotalMs = Math.round(performance.now() - t0);
    const recentContext = recentConversation.slice(-4).map((message) => message.content).join(" ");
    const trace: ConversationTurnTraceV1 = {
      schemaVersion: 1,
      identity: {
        sessionId: input.sessionId,
        turnId,
        turnIndex,
        characterName: input.characterContext.displayName,
        characterKey: input.characterContext.characterKey,
        characterId: input.characterContext.characterId,
        notionPageId: input.characterContext.notionPageId,
        environmentId: input.characterContext.environmentId,
        promptUpdatedAt: input.characterContext.promptUpdatedAt,
        createdAt: new Date().toISOString(),
        status: "causal_complete",
      },
      input: { userMessage: input.userMessage },
      memory: {
        totalHistoryMessages: input.conversationHistory.length,
        selectedHistory: maxConversationHistory,
        sessionSummary: summaryRecord?.summary ?? null,
        summaryLastTurn: lastSummarizedTurn,
        userRoleSummary: resolvedUserRoleSummary ?? null,
        userPostureRaw: input.userPostureRaw ?? null,
        postVideoContext: input.postVideoContext ?? null,
        watchedVideos: input.watchedVideos ?? null,
        temporalContext: temporalValues,
        characterTimeCues,
        gmGuidance: maxInput.gmGuidance?.guidance ?? null,
        gmTopicsCovered: maxInput.gmGuidance?.topicsCovered ?? [],
        gmSpeechStateProposed: proposedSpeechState,
        rugosite,
        speechSettingsVersion: speechRuntime?.settingsVersion,
        speechRuntimeStatus,
        relationshipTier: relationshipDirective.tier,
        hopeArcStage: relationshipDirective.tier,
        structuredMemoryBefore: visibleStructuredMemory,
        memoryLastTurn: visibleStructuredMemory?.lastTurn ?? 0,
      },
      rag: {
        request: {
          userMessage: input.userMessage,
          recentContext: ragDetailed?.request.recentContext ?? recentContext,
          rewrittenQuery: ragDetailed?.request.rewrittenQuery ?? null,
          searchInput: ragDetailed?.searchInput || [input.userMessage, recentContext ? `Contexte récent: ${recentContext}` : ""].filter(Boolean).join("\n\n"),
          matchCount: ragDetailed?.request.matchCount ?? (gameplay?.RAG_TOP_K ?? 5),
          retrieveK: ragDetailed?.request.retrieveK ?? (gameplay?.RAG_RETRIEVE_K ?? 15),
          matchThreshold: ragDetailed?.request.matchThreshold ?? 0.3,
          characterId: ragDetailed?.request.characterId ?? null,
          provider: ragDetailed?.embeddingProvider ?? null,
          rerankRequested: ragDetailed?.request.rerankRequested ?? (gameplay?.RAG_RERANK_ENABLED ?? true),
        },
        matches: ragDetailed?.matches ?? [],
        formattedContext: (maxResult?.promptTrace ?? maxFailureDiagnostic?.promptTrace)?.injectedSections
          .find((section) => section.key === "rag_context")?.content ?? ragContext,
        knowledgeContext,
        embeddingProvider: ragDetailed?.embeddingProvider ?? null,
        embeddingProfile: ragDetailed?.embeddingProfile ?? null,
        documentEmbeddingModel: ragDetailed?.documentEmbeddingModel ?? null,
        queryEmbeddingModel: ragDetailed?.queryEmbeddingModel ?? null,
        embeddingDimension: ragDetailed?.embeddingDimension ?? null,
        embeddingDtype: ragDetailed?.embeddingDtype ?? null,
        rerankUsed: ragDetailed?.rerankUsed ?? false,
        rerankQuery: ragDetailed?.rerankQuery ?? null,
        error: ragError,
        ...(ragDetailed?.fusion ? { fusion: ragDetailed.fusion } : {}),
        ...(ragErrorKind ? { errorKind: ragErrorKind } : {}),
        rerankError: ragDetailed?.rerankError ?? null,
        serverLatencyMs: ragDetailed?.serverLatencyMs ?? null,

      },
      prompt: maxResult?.promptTrace ?? maxFailureDiagnostic?.promptTrace ?? null,
      maxCall: {
        messages: maxResult?.messages ?? maxFailureDiagnostic?.messages ?? [],
        diagnostic: maxResult?.diagnosticTrace ?? maxFailureDiagnostic?.diagnosticTrace ?? null,
        requestedSettings,
        error: maxError,
      },
      response: {
        rawLlmResponse: maxResult?.response ?? null,
        deliveredResponse: input.streamControl ? "" : maxResponse,
        source: identityGuard.blocked ? "identity_guard" : maxResult ? "llm" : "fallback",
        identityGuardReason: identityGuard.reason,
      },
      gm: {
        causalGuidance: {
          guidance: maxInput.gmGuidance?.guidance ?? null,
          topicsCovered: maxInput.gmGuidance?.topicsCovered ?? [],
          source: maxInput.gmGuidance ? "previous_post_turn" : "none",
          speechGuidance: { mode: characterGuidance.mode, gmMode, withheld: characterGuidance.withheld },
        },
        preTurnPlanner: { status: "not_executed", reason: "disabled_in_prd4_live" },
        validator: { status: "not_executed", reason: "disabled_in_prd4_live" },
        labelPass: { status: "not_executed", reason: "consolidated_into_post_turn" },
        postTurn: { status: "pending", effect: "next_turn" },
      },
      timings: {
        summaryFetchMs,
        ragMs: rag_ms,
        promptBuildMs: maxResult?.promptBuildLatencyMs ?? maxFailureDiagnostic?.promptBuildLatencyMs ?? 0,
        maxClientMs: max_ms,
        maxProxyMs: (maxResult?.diagnosticTrace ?? maxFailureDiagnostic?.diagnosticTrace)?.proxyLatencyMs ?? null,
        maxUpstreamMs: (maxResult?.diagnosticTrace ?? maxFailureDiagnostic?.diagnosticTrace)?.upstreamLatencyMs ?? null,
        pipelineUninstrumentedMs: Math.max(0, coreTotalMs - rag_ms - max_ms),
        coreTotalMs,
        traceWriteMs: null,
        observedTotalMs: coreTotalMs,
      },
    };

    const compactTrace = compactConversationTurnTrace(trace);
    const enqueueResult = await enqueueConversationTurnTrace(compactTrace).catch((error) => {
      console.error("[PRD4 orchestrator] Diagnostic trace enqueue failed without blocking voice", error);
      return { durable: false, enqueueMs: 0 };
    });
    traceWriteMs = enqueueResult.enqueueMs;
    trace.timings.traceWriteMs = traceWriteMs;
    trace.timings.observedTotalMs = Math.round(performance.now() - t0);
    compactTrace.timings.traceWriteMs = traceWriteMs;
    compactTrace.timings.traceEnqueueMs = traceWriteMs;
    compactTrace.timings.observedTotalMs = trace.timings.observedTotalMs;
    void patchQueuedConversationTurnTrace(input.sessionId, turnIndex, ["timings"], compactTrace.timings).catch((error) => {
      console.warn("[PRD4 orchestrator] Deferred diagnostic timing patch failed", error);
    });
    rawPostTurnPromise = finishPostTurn();
  }

  rawPostTurnPromise ??= finishPostTurn();

  const postTurnPromise = rawPostTurnPromise.then(async (result) => {
    if (diagnosticTraceEnabled && input.sessionId) {
      await patchQueuedConversationTurnTrace(input.sessionId, turnIndex, ["gm", "postTurn"], {
        status: result.diagnostic?.error ? "error" : "complete",
        effect: "next_turn",
        latencyMs: result.latency_ms ?? null,
        model: result.model ?? null,
        parsedOutput: result,
        diagnostic: result.diagnostic ?? null,
      });
    }
    return result;
  });

  postTurnPromise.catch(() => {});

  // Backward-compatible projection for UI consumers. No second LLM call is
  // made: labels and action now come from the single post-turn director call.
  const labelPromise: Promise<PRD4LabelResult> = postTurnPromise.then((result) => {
    const labels = result.labels ?? { themes: [], topics: [], intentions: [] };
    return {
      ok: !result.diagnostic?.error,
      labels,
      latency_ms: result.latency_ms ?? 0,
      model: result.model ?? "",
      // The label pass is a projection of the post-turn call: expose its labels
      // as the parsed output instead of the wider director evaluation.
      diagnostic: result.diagnostic ? { ...result.diagnostic, parsedOutput: labels } : undefined,
    };
  });

  labelPromise.catch(() => {});

  if (input.sessionId && summaryEvery > 0 && (sendsWholeCall || turnIndex - lastSummarizedTurn >= summaryEvery)) {
    const sessionId = input.sessionId;
    const runSummary = async (deliveredResponse: string) => {
      if (input.signal?.aborted || !deliveredResponse.trim()) return;
      // The history of this character's next turn.
      const conversation: ConversationMessage[] = [
        ...input.conversationHistory,
        { role: "user", content: input.userMessage, timestamp: Date.now() },
        { role: activeCharacter, content: deliveredResponse, timestamp: Date.now() },
      ];
      if (!sendsWholeCall) {
        void summarizeSessionAsync(sessionId, selectUnsummarizedConversation(conversation, lastSummarizedTurn), turnIndex, input.characterContext);
        return;
      }
      // Free check first: nothing is read or asked for while the next turn still sends the whole call.
      if (!selectCutConversationToSummarize(conversation, 0)) return;
      // Read again: the summary asked for at the previous turn may have arrived meanwhile.
      const summarizedTurns = (await fetchSessionSummary(sessionId, activeCharacter))?.last_turn ?? lastSummarizedTurn;
      const due = selectCutConversationToSummarize(conversation, summarizedTurns);
      if (due) await summarizeSessionAsync(sessionId, due.messages, due.throughTurn, input.characterContext);
    };
    void (input.streamControl ? input.streamControl.delivery.then(runSummary) : runSummary(maxResponse)).catch(() => {});
  }

  return {
    maxResponse,
    /** Set when the character LLM failed and `maxResponse` is the fallback line (read by the judge replay). */
    characterError: maxError,
    speechPerformanceContext: { state: maxResult && !identityGuard.blocked ? selectSpeechState(input.playedSpeechStateRef?.current ?? maxResult.responseIntent?.parole, speechStates) : null, rugosite, states: speechStates.map(state => state.name) },
    timings: {
      rag_ms,
      max_ms,
      total_ms: Math.round(performance.now() - t0),
      ...(diagnosticTraceEnabled ? { trace_write_ms: traceWriteMs } : {}),
    },
    ragMatches: matchesCount,
    promptSections: buildPromptSectionsDigest(maxResult?.promptTrace ?? maxFailureDiagnostic?.promptTrace) ?? maxResult?.promptSections,
    sentMemories: maxResult?.sentMemories,
    ...(maxResult?.endCallSignal ? { endCallSignal: true } : {}),
    memory: {
      totalMessages: input.conversationHistory.length,
      recentMessages: maxConversationHistory.length,
      summaryLastTurn: lastSummarizedTurn,
    },
    postTurnPromise,
    labelPromise,
    traceId,
    director: { versionId: frameRuntime.versionId ?? null, config: frameRuntime.config ?? null },
    gmMode,
  };
}

export type PRD4StreamEvent =
  | { type: "reset" }
  | { type: "intent"; intent: ResponseIntent }
  | { type: "segment"; text: string }
  | { type: "complete"; response: string }
  | { type: "interrupted" | "failed"; intent: ResponseIntent | null; generated: string; error: unknown };

/** One character generation through the exact shared PRD4 graph. */
export async function streamPRD4Turn(input: PRD4TurnInput, onEvent: (event: PRD4StreamEvent) => void,
  delivery: Promise<string>): Promise<PRD4TurnResult> {
  let segments = 0;
  let recoveryText: string | null = null;
  delivery.catch(() => {});
  const emit = (event: PRD4StreamEvent) => { input.signal?.throwIfAborted(); onEvent(event); };
  const parser = new ResponseIntentParser(input.characterContext, intent => {
    if (input.playedSpeechStateRef) input.playedSpeechStateRef.current = intent.parole ?? null;
    observeVoice(input.onVoiceObservation, "intent_ready"); emit({ type: "intent", intent });
  }, text => {
    observeVoice(input.onVoiceObservation, "safe_phrase"); segments++; emit({ type: "segment", text });
  });
  try {
    const result = await processPRD4Turn({ ...input, streamControl: {
      onReplyLimit: limit => parser.setLimit(limit),
      onToken: text => parser.push(text), finishSpeech: normalCompletion => parser.finish(normalCompletion), delivery,
      hasSegments: () => segments > 0,
      onRetry: () => { recoveryText = ''; if (input.playedSpeechStateRef) input.playedSpeechStateRef.current = null; emit({ type: 'reset' }); },
      onRecovered: text => { recoveryText = text; segments++; emit({ type: 'segment', text }); },
      onFallback: text => { recoveryText = text; if (input.playedSpeechStateRef) input.playedSpeechStateRef.current = null; emit({ type: 'reset' }); emit({ type: "segment", text }); },
    }});
    // The consumer owns delivery; attach rejection handlers before it can cancel.
    result.postTurnPromise.catch(() => {}); result.labelPromise.catch(() => {});
    emit({ type: "complete", response: result.maxResponse });
    return result;
  } catch (error) {
    onEvent({ type: input.signal?.aborted ? "interrupted" : "failed", intent: recoveryText === null ? parser.intent : null,
      generated: recoveryText ?? parser.generated.trim(), error });
    throw error;
  }
}

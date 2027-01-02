import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/agents/maxAgent", async (importOriginal) => ({
  ...await importOriginal<typeof import('@/agents/maxAgent')>(), simulateMaxResponse: vi.fn(),
}));
vi.mock("@/services/voiceTelemetry", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/services/voiceTelemetry")>(), recordVoiceError: vi.fn(),
}));
vi.mock("@/agents/gameMasterPRD4", () => ({ evaluatePostTurnPRD4: vi.fn() }));
vi.mock("@/services/experienceOrchestration", () => ({
  fetchPinnedDirectorRuntime: vi.fn(async () => ({ versionId: "gm-v1", versionNumber: 1, prompt: "DIRECTOR", config: null })),
  fetchCharacterSpeechRuntime: vi.fn(async () => ({ rugosite: 0, settingsVersion: "test-v1", environmentId: "sandbox-ulrich", recentStates: [] })),
  fetchCharacterStateProfile: vi.fn(async () => null),
}));
vi.mock("@/services/ragService", () => ({
  queryRAGDetailed: vi.fn(),
  formatRAGContext: vi.fn(() => ""),
  formatMaxRAGContext: vi.fn(() => ""),
  buildKnowledgeContextFromRAG: vi.fn(() => ({
    allowedFacts: [],
    activeMemories: [],
    hypotheses: [],
    forbiddenTopics: [],
    blockedAssertions: [],
  })),
}));
vi.mock("@/services/conversationTraceOutbox", () => ({
  enqueueConversationTurnTrace: vi.fn(),
  patchQueuedConversationTurnTrace: vi.fn(),
}));
vi.mock("@/services/settingsService", () => ({
  getGameplaySettings: vi.fn(() => ({
    TIMEOUT_SECONDS: 930,
    RAG_TOP_K: 5,
    RAG_RERANK_ENABLED: true,
    RAG_RETRIEVE_K: 15,
    RAG_EMBEDDING_PROVIDER: "voyage",
    RAG_SUMMARY_EVERY_N_TURNS: 4,
  })),
  getLLMSettings: vi.fn(() => ({
    LLM_MODEL: "openai/gpt-4.1-mini",
    LLM_TEMPERATURE: 0.7,
    LLM_MAX_TOKENS: 120,
    LLM_TOP_P: 0.9,
  })),
  isReasoningEnabledForModel: vi.fn(() => false),
}));
vi.mock("@/services/sessionMemoryService", () => ({
  fetchSessionSummary: vi.fn(),
  summarizeSessionAsync: vi.fn(),
}));
vi.mock("@/services/sessionConversationMemory", () => ({
  fetchConversationMemory: vi.fn(),
  persistPostTurnMemory: vi.fn(async () => ({})),
}));
vi.mock("@/services/characterPromptService", () => ({
  loadCharacterPrompt: vi.fn(async (characterId: string) => ({
    character_id: characterId,
    name: characterId === "22222222-2222-4222-8222-222222222222" ? "Emma Munz" : "Max Lorenzo",
    identite_fondamentale: "Identité de test attribuée.",
    qui_tu_es: "Voix de test.",
    ce_que_tu_ne_fais_jamais: "Ne jamais changer d'identité.",
    ce_que_tu_sais_utilisateur: "Un inconnu appelle.",
    dynamique_conversation: "Comprendre l'intention de l'appel.",
    sujets_sensibles: "Le fusil :: confiance :: après une relation construite",
    references_intellectuelles: "",
    timeline: "Aujourd'hui.",
    situation_summary: "Lausanne, aujourd'hui.",
    updated_at: "2026-09-11T00:00:00Z",
  })),
}));

import { simulateMaxResponse } from "@/agents/maxAgent";
import { evaluatePostTurnPRD4 } from "@/agents/gameMasterPRD4";
import { recordVoiceError } from "@/services/voiceTelemetry";
import { persistPostTurnMemory } from "@/services/sessionConversationMemory";
import type { ResponseDeliveryReceipt } from "@/services/responseDelivery";
import { queryRAGDetailed } from "@/services/ragService";
import { enqueueConversationTurnTrace, patchQueuedConversationTurnTrace } from "@/services/conversationTraceOutbox";
import { materializeConversationTurnTrace } from "@/services/conversationTraceFormat";
import { fetchSessionSummary, summarizeSessionAsync } from "@/services/sessionMemoryService";
import { fetchConversationMemory } from "@/services/sessionConversationMemory";
import { fetchCharacterStateProfile, fetchCharacterSpeechRuntime, fetchPinnedDirectorRuntime } from "@/services/experienceOrchestration";
import { loadCharacterPrompt } from '@/services/characterPromptService';
import speechSheets from '@/agents/__fixtures__/speechSandbox20261025.json';
import { getGameplaySettings } from "@/services/settingsService";
import { buildLiveSouvenirSearch, streamPRD4Turn, processPRD4Turn as processPRD4TurnImpl, type PRD4TurnInput } from "@/services/prd4Orchestrator";
import { createSouvenirPrefetcher } from "@/services/souvenirPrefetch";
import { createStreamedOutputSink } from "@/services/streamedOutputSink";
import { cutStreamedReceipt } from "@/services/cutStreamedReply";
import {
  MAX_LLM_RESPONSE_DEADLINE_MS,
  RAG_DEGRADED_MODE_DEADLINE_MS,
  SUMMARY_FETCH_DEADLINE_MS,
  TURN_RESPONSE_DEADLINE_MS,
  TURN_RESPONSE_FINALIZATION_RESERVE_MS,
} from "@/config/experienceRuntime";
import type { ConversationMessage, PRD4PostTurnEvaluation } from "@/types";

const MAX_CONTEXT = {
  characterKey: "max" as const,
  displayName: "Max Lorenzo",
  characterId: "11111111-1111-4111-8111-111111111111",
  notionPageId: "30362322e5958011ad7bffb1ed6772bc",
  environmentId: "prod",
  promptUpdatedAt: "2026-08-21T00:00:00.000Z",
};
const EMMA_CONTEXT = {
  characterKey: "emma" as const,
  displayName: "Emma Munz",
  characterId: "22222222-2222-4222-8222-222222222222",
  notionPageId: "881122c973c943409daed13b3113b00e",
  environmentId: "prod",
  promptUpdatedAt: "2026-08-21T00:00:00.000Z",
};

function processPRD4Turn(input: Omit<PRD4TurnInput, "characterContext"> & Partial<Pick<PRD4TurnInput, "characterContext">>) {
  return processPRD4TurnImpl({ ...input, characterContext: input.characterContext ?? MAX_CONTEXT });
}

function makeConversation(turns: number): ConversationMessage[] {
  return Array.from({ length: turns }, (_, index) => index + 1).flatMap((turn) => [
    { role: "user" as const, content: `question-${turn}`, timestamp: turn * 2 },
    { role: "max" as const, content: `response-${turn}`, timestamp: turn * 2 + 1 },
  ]);
}

// jsdom 20 predates this browser API; preserve its real cancellation semantics.
function cancellableTurn() {
  const controller = new AbortController();
  Object.defineProperty(controller.signal, 'throwIfAborted', { value: () => {
    if (controller.signal.aborted) throw controller.signal.reason;
  } });
  return controller;
}

const postTurnResult: PRD4PostTurnEvaluation = {
  engagement_delta: 0,
  confusion_detected: false,
  role_usage_quality: "medium",
  topics_covered: [],
  transition_recommended: false,
  cinematic_hint: null,
  next_speech_state: null, next_turn_guidance: "Continuer.",
  end_recommended: false,
  moderation_flag: false,
  notes: "test",
  trigger_video_id: null,
  labels: { themes: [], topics: [], intentions: [] },
};

describe("processPRD4Turn — Phase 2 endurance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(queryRAGDetailed).mockResolvedValue({
      matches: [],
      retrievalMatches: [],
      latencyMs: 1,
      embeddingProvider: "voyage",
      rerankUsed: true,
      serverLatencyMs: 1,
      searchInput: "question",
      request: {
        userMessage: "question",
        recentContext: "",
        rewrittenQuery: null,
        matchCount: 5,
        matchThreshold: 0.3,
        characterId: MAX_CONTEXT.characterId,
        rerankRequested: true,
        retrieveK: 15,
        rerankModel: "rerank-2.5",
        rerankTruncation: true,
      },
    });
    vi.mocked(fetchSessionSummary).mockResolvedValue({
      session_id: "session-soak",
      character_key: "max",
      summary: "- L'utilisateur cherche Ava.",
      last_turn: 32,
      updated_at: new Date().toISOString(),
    });
    vi.mocked(fetchConversationMemory).mockResolvedValue({
      version: 1,
      lastTurn: 0,
      interlocutor: { name: null, role: null, traits: [] },
      userFacts: [],
      maxDisclosures: [],
      commitments: [],
      openThreads: [],
      topics: [],
      relationship: {
        depth: "surface",
        trust: "neutre",
        emotionalState: null,
        tier: "contact",
        topicOpenness: {},
        justification: "Premier contact",
        evidence: [],
        characterKey: "max",
        policyVersion: "unversioned",
        sourceTurn: 0,
      },
      lastExchange: null,
    });
    vi.mocked(simulateMaxResponse).mockResolvedValue({ response: "Je vous écoute.", systemPrompt: "system" });
    vi.mocked(evaluatePostTurnPRD4).mockResolvedValue(postTurnResult);
    vi.mocked(summarizeSessionAsync).mockResolvedValue();
    vi.mocked(enqueueConversationTurnTrace).mockResolvedValue({ durable: true, enqueueMs: 3 });
    vi.mocked(patchQueuedConversationTurnTrace).mockResolvedValue();
  });

  it.each([MAX_CONTEXT, EMMA_CONTEXT])("$characterKey answers a request for the other character like any other turn", async characterContext => {
    const response = 'Pourquoi voulez-vous parler avec Emma ? Je voudrais comprendre.';
    vi.mocked(simulateMaxResponse).mockResolvedValueOnce({ response, systemPrompt: 'system' });
    const result = await processPRD4Turn({ sessionId: 'session', characterContext,
      conversationHistory: [], userMessage: 'Je peux parler avec Emma ?', userRole: null, timeElapsedSeconds: 10 });
    expect(result.maxResponse).toBe(response);
    expect(result).not.toHaveProperty('handoffPreparationBlocked');
    expect(evaluatePostTurnPRD4).toHaveBeenCalledOnce();
    await result.postTurnPromise;
  });

  it("call replay (S1): plays the recorded inputs without a new search, live reads or a GM call", async () => {
    const souvenir = { id: "souvenir-1", source_table: "characters", source_id: "max", content: "J-1.14 Le fusil.", similarity: 1 };
    const result = await processPRD4Turn({ sessionId: null, conversationHistory: [], userMessage: "Et après ?", userRole: null,
      timeElapsedSeconds: 40, turnIndex: 3,
      gmGuidanceParts: [{ kind: "gm_advice", text: "Reste sur le chalet." }], gmTopicsCovered: ["chalet"], gmSpeechState: null,
      evaluationOverrides: {
        frozenRagMatches: [souvenir],
        directorRuntime: { versionId: "recorded-v", config: null },
        speechRuntime: { rugosite: 3, settingsVersion: "recorded", environmentId: "sandbox-ulrich", recentStates: ["Bloqué"] },
        stateProfile: null,
        sessionSummary: { summary: "- Le joueur demande le chalet.", lastTurn: 2 },
        skipPostTurn: true,
      } });
    expect(queryRAGDetailed).not.toHaveBeenCalled();
    expect(fetchCharacterSpeechRuntime).not.toHaveBeenCalled();
    expect(fetchCharacterStateProfile).not.toHaveBeenCalled();
    const input = vi.mocked(simulateMaxResponse).mock.calls[0][0];
    expect(input.ragCandidates?.map((candidate) => candidate.id)).toEqual(["souvenir-1"]);
    expect(input.sessionSummary).toBe("- Le joueur demande le chalet.");
    expect(input.rugosite).toBe(3);
    expect(input.speechStateHistory).toEqual(["Bloqué"]);
    const post = await result.postTurnPromise;
    expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
    expect(persistPostTurnMemory).not.toHaveBeenCalled();
    expect(post.injected).toEqual({ text: "Reste sur le chalet.", speechState: null, topicsCovered: ["chalet"] });
    expect(post.orchestration_version_id).toBe("recorded-v");
  });

  it("facts bench F1: sessionless switches drop « Déjà dit » and keep the character's reply out of the search", async () => {
    const history = [
      { role: "user" as const, content: "Mona était avec vous ?", timestamp: 1 },
      { role: "max" as const, content: "Oui, tous les cinq, avec Mona.", timestamp: 2 },
    ];
    vi.mocked(queryRAGDetailed).mockResolvedValueOnce({ matches: [], error: null } as never);
    const result = await processPRD4Turn({ sessionId: null, conversationHistory: history, userMessage: "Elle est venue ?", userRole: null,
      timeElapsedSeconds: 40, evaluationOverrides: { alreadySaid: false, ragQueryPlayerOnly: true, skipPostTurn: true } });
    await result.postTurnPromise;
    expect(vi.mocked(queryRAGDetailed).mock.calls[0][1]).toBe("Mona était avec vous ?");
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].alreadySaid).toBeUndefined();
  });

  it("facts bench F1 switches are ignored when a session exists", async () => {
    const history = [
      { role: "user" as const, content: "Mona était avec vous ?", timestamp: 1 },
      { role: "max" as const, content: "Oui, tous les cinq, avec Mona.", timestamp: 2 },
    ];
    const result = await processPRD4Turn({ sessionId: "session-live", conversationHistory: history, userMessage: "Elle est venue ?",
      userRole: null, timeElapsedSeconds: 40, evaluationOverrides: { alreadySaid: false, ragQueryPlayerOnly: true } });
    await result.postTurnPromise;
    expect(vi.mocked(queryRAGDetailed).mock.calls[0][1]).toContain("tous les cinq");
  });

  it("call replay overrides are ignored when a session exists (live path unchanged)", async () => {
    const result = await processPRD4Turn({ sessionId: "session-live", conversationHistory: [], userMessage: "Bonjour", userRole: null,
      timeElapsedSeconds: 10, evaluationOverrides: { frozenRagMatches: [], skipPostTurn: true,
        speechRuntime: { rugosite: 5, settingsVersion: "x", environmentId: "x", recentStates: [] } } });
    await result.postTurnPromise;
    expect(queryRAGDetailed).toHaveBeenCalledOnce();
    expect(fetchCharacterSpeechRuntime).toHaveBeenCalledOnce();
    expect(fetchPinnedDirectorRuntime).toHaveBeenCalledWith("session-live");
    expect(evaluatePostTurnPRD4).toHaveBeenCalledOnce();
  });

  it("streams with the shared Emma frame and waits for delivered text before GM", async () => {
    let deliver!: (text: string) => void;
    const delivery = new Promise<string>(resolve => { deliver = resolve; });
    const events: string[] = [];
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
      opts?.onSpeechToken?.('{"goal":"Écouter","points":[]}\n<speech>\nBonjour. Une confidence privée. ');
      return { response: opts?.finishSpeech?.() ?? '', systemPrompt: 'system' };
    });
    const result = await streamPRD4Turn({ sessionId: 'session-stream', characterContext: EMMA_CONTEXT,
      conversationHistory: [], userMessage: 'Bonjour', userRole: null, hasSeenFilm: 'pas_vu', timeElapsedSeconds: 30 },
      event => events.push(event.type), delivery);
    expect(simulateMaxResponse).toHaveBeenCalledTimes(1);
    expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
    expect(events).toEqual(['intent','segment','complete']);
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].experienceFrame).toBeTruthy();
    deliver('Bonjour.'); await result.postTurnPromise;
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0]).toMatchObject({maxResponse:'Bonjour.',currentCharacter:'emma'});
  });

  it("does not evaluate an unheard response and preserves the batch call graph", async () => {
    const delivery = Promise.resolve('');
    const result = await streamPRD4Turn({ sessionId: null, characterContext: MAX_CONTEXT,
      conversationHistory: [], userMessage: 'Bonjour', userRole: null, timeElapsedSeconds: 30 }, ()=>{}, delivery);
    await expect(result.postTurnPromise).rejects.toThrow('No confirmed delivery');
    expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
  });

  it("runs the post-turn on its own call signal once the next turn has superseded a heard reply", async () => {
    const turn = cancellableTurn();
    const call = cancellableTurn();
    let deliver!: (receipt: ResponseDeliveryReceipt) => void;
    const handoffDelivery = new Promise<ResponseDeliveryReceipt>(resolve => { deliver = resolve; });
    vi.mocked(evaluatePostTurnPRD4).mockClear();
    const result = await processPRD4Turn({ sessionId: null, characterContext: MAX_CONTEXT, conversationHistory: [],
      userMessage: 'Et Emma ?', userRole: null, timeElapsedSeconds: 30, turnId: 's:1', turnIndex: 1,
      signal: turn.signal, postTurnSignal: call.signal, handoffDelivery });
    turn.abort('superseded-turn');
    deliver({ turnId: 's:1', turnIndex: 1, character: 'max', generated: result.maxResponse, delivered: result.maxResponse,
      uncertain: '', privateContinuation: '', status: 'completed', intent: null, scheduledSamples: null,
      playedSamples: null, sampleRate: null });
    await result.postTurnPromise;
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0].signal).toBe(call.signal);
    expect(call.signal.aborted).toBe(false);
  });

  it("never records a superseded reply that was not heard", async () => {
    const turn = cancellableTurn();
    vi.mocked(evaluatePostTurnPRD4).mockClear();
    let deliver!: (receipt: undefined) => void;
    const handoffDelivery = new Promise<undefined>(resolve => { deliver = resolve; });
    const result = await processPRD4Turn({ sessionId: null, characterContext: MAX_CONTEXT, conversationHistory: [],
      userMessage: 'Bonjour', userRole: null, timeElapsedSeconds: 30, turnId: 's:1', turnIndex: 1,
      signal: turn.signal, postTurnSignal: cancellableTurn().signal, handoffDelivery });
    turn.abort('player-barge-in'); deliver(undefined);
    await expect(result.postTurnPromise).rejects.toThrow('No confirmed delivery');
    expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
  });

  // Lot 1 ter (session 8cd27ab0, turns 7 and 9): generation is over, playback is cut by the next turn.
  it("feed voice: a reply interrupted during playback is not credited to the GM or the summary", async () => {
    const turn = cancellableTurn();
    const call = cancellableTurn();
    const response = 'Je vais te dire une chose. Le fusil était chargé.';
    // Same wiring as IndexPRD4: the abort listener settles the receipt before the output returns one.
    let resolveReceipt!: (receipt: ResponseDeliveryReceipt | undefined) => void;
    const handoffDelivery = new Promise<ResponseDeliveryReceipt | undefined>(resolve => { resolveReceipt = resolve; });
    turn.signal.addEventListener('abort', () => resolveReceipt(undefined), { once: true });
    const sink = createStreamedOutputSink(() => new Promise(() => {}), undefined, turn.signal);
    vi.mocked(simulateMaxResponse).mockResolvedValueOnce({ response, systemPrompt: 'system' });
    vi.mocked(evaluatePostTurnPRD4).mockClear();
    vi.mocked(summarizeSessionAsync).mockClear();
    vi.mocked(fetchSessionSummary).mockResolvedValueOnce(null); // The summary is due on this turn.
    const result = await streamPRD4Turn({ sessionId: 'session-cut', characterContext: MAX_CONTEXT,
      conversationHistory: makeConversation(3), userMessage: 'Raconte.', userRole: null, timeElapsedSeconds: 30,
      turnId: 's:4', turnIndex: 4, signal: turn.signal, postTurnSignal: call.signal, handoffDelivery },
      event => sink.onEvent(event), sink.delivery);
    turn.abort('player-barge-in'); // Generation is over, nothing was confirmed by the output.
    await expect(result.postTurnPromise).rejects.toThrow('No confirmed audio delivery');
    await Promise.resolve();
    const unheard = (texts: string[]) => texts.filter(text => text.includes('fusil'));
    expect.soft(unheard(vi.mocked(evaluatePostTurnPRD4).mock.calls.map(([input]) => input.maxResponse)), 'GM').toEqual([]);
    expect.soft(unheard(vi.mocked(summarizeSessionAsync).mock.calls
      .flatMap(([, messages]) => messages.map(message => message.content))), 'summary').toEqual([]);
  });

  it("feed voice: a reply confirmed as heard reaches the GM and the summary", async () => {
    const response = 'Je vais te dire une chose.';
    const sink = createStreamedOutputSink(() => new Promise(() => {}));
    vi.mocked(simulateMaxResponse).mockResolvedValueOnce({ response, systemPrompt: 'system' });
    vi.mocked(evaluatePostTurnPRD4).mockClear();
    vi.mocked(summarizeSessionAsync).mockClear();
    vi.mocked(fetchSessionSummary).mockResolvedValueOnce(null);
    const result = await streamPRD4Turn({ sessionId: 'session-heard', characterContext: MAX_CONTEXT,
      conversationHistory: makeConversation(3), userMessage: 'Raconte.', userRole: null, timeElapsedSeconds: 30,
      turnIndex: 4 }, event => sink.onEvent(event), sink.delivery);
    sink.confirmHeard(response);
    await result.postTurnPromise;
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0].maxResponse).toBe(response);
    expect(summarizeSessionAsync).toHaveBeenCalledOnce();
  });

  it.each([MAX_CONTEXT, EMMA_CONTEXT])('$characterKey logs only the declared, validated and delivered state, never the GM suggestion', async context => {
    const sheet = speechSheets.find(sheet => sheet.name.startsWith(context.displayName))!;
    for (const declaration of [sheet.speech_states[0].name, 'ÉTAT INCONNU', undefined]) {
      vi.mocked(fetchCharacterSpeechRuntime).mockResolvedValueOnce({ rugosite: context.characterKey === 'max' ? 3 : 2,
        settingsVersion: 'snapshot-a1', environmentId: 'sandbox-ulrich', recentStates: [sheet.speech_states[1].name, sheet.speech_states[1].name] });
      vi.mocked(loadCharacterPrompt).mockResolvedValueOnce(sheet as never);
      const intent = { goal: 'Écouter', points: [], ...(declaration ? { parole: declaration } : {}) };
      vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
        opts?.onSpeechToken?.(JSON.stringify(intent) + '\n<speech>\nJe… je sais pas. ');
        return { response: opts?.finishSpeech?.() ?? '', responseIntent: intent, systemPrompt: 'system' };
      });
      let deliver!: (text: string) => void;
      const delivery = new Promise<string>(resolve => { deliver = resolve; });
      const count = vi.mocked(evaluatePostTurnPRD4).mock.calls.length;
      const result = await streamPRD4Turn({ sessionId: 'speech-delivery', characterContext: context,
        conversationHistory: [], userMessage: 'Et demain ?', userRole: null, timeElapsedSeconds: 30,
        gmSpeechState: sheet.speech_states[1].name }, () => {}, delivery);
      expect(evaluatePostTurnPRD4).toHaveBeenCalledTimes(count);
      expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].speechStateDirective).toBe(sheet.speech_states[1].name);
      deliver('Je… je sais pas.'); await result.postTurnPromise;
      expect(vi.mocked(evaluatePostTurnPRD4).mock.calls.at(-1)![0]).toMatchObject({
        speechStatePlayed: declaration === sheet.speech_states[0].name ? declaration : null,
        currentCharacter: context.characterKey,
      });
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([MAX_CONTEXT, EMMA_CONTEXT])("continues $characterKey batch replies when speech settings are unavailable", async (characterContext) => {
    vi.mocked(fetchCharacterSpeechRuntime).mockRejectedValueOnce(new Error("Speech profile unavailable"));
    const result = await processPRD4Turn({ sessionId: "session-speech-error", characterContext,
      conversationHistory: [], userMessage: "Bonjour", userRole: null, timeElapsedSeconds: 0,
      diagnosticTraceEnabled: true, gmSpeechState: "Bloqué" });
    expect(result.maxResponse).toBe("Je vous écoute.");
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0]).toMatchObject({ rugosite: 0, speechStateHistory: [], speechStateDirective: null });
    await result.postTurnPromise;
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0]).toMatchObject({ currentCharacter: characterContext.characterKey, rugosite: 0, speechSettingsVersion: undefined });
    expect(vi.mocked(enqueueConversationTurnTrace).mock.calls[0][0].memory).toMatchObject({ speechRuntimeStatus: "unavailable", rugosite: 0, speechSettingsVersion: undefined });
  });

  it.each([MAX_CONTEXT, EMMA_CONTEXT])("streams $characterKey after the 600ms speech deadline without using late settings", async (characterContext) => {
    vi.useFakeTimers();
    let resolveRuntime: ((value: Awaited<ReturnType<typeof fetchCharacterSpeechRuntime>>) => void) | undefined;
    vi.mocked(fetchCharacterSpeechRuntime).mockImplementationOnce(() => new Promise(resolve => { resolveRuntime = resolve; }));
    const events: string[] = [];
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
      opts?.onSpeechToken?.('{"goal":"Écouter","points":[]}\n<speech>\nJe vous écoute. ');
      return { response: opts?.finishSpeech?.() ?? "", systemPrompt: "system" };
    });
    const pending = streamPRD4Turn({ sessionId: "session-speech-slow", characterContext,
      conversationHistory: [], userMessage: "Bonjour", userRole: null, timeElapsedSeconds: 0,
      diagnosticTraceEnabled: true }, event => events.push(event.type), Promise.resolve("Je vous écoute."));
    await vi.advanceTimersByTimeAsync(SUMMARY_FETCH_DEADLINE_MS - 1);
    expect(simulateMaxResponse).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    const result = await pending;
    expect(events).toEqual(["intent", "segment", "complete"]);
    expect(result.maxResponse).toBe("Je vous écoute.");
    resolveRuntime?.({ rugosite: 3, settingsVersion: "late", environmentId: "sandbox-ulrich", recentStates: ["Bloqué"] });
    await result.postTurnPromise;
    expect(result.speechPerformanceContext?.rugosite).toBe(0);
    expect(vi.mocked(enqueueConversationTurnTrace).mock.calls[0][0].memory).toMatchObject({ speechRuntimeStatus: "timeout", speechSettingsVersion: undefined });
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0]).toMatchObject({ maxResponse: "Je vous écoute.", rugosite: 0, speechSettingsVersion: undefined });
  });

  it("preserves the authorized speech snapshot when available on the next turn", async () => {
    vi.mocked(fetchCharacterSpeechRuntime).mockRejectedValueOnce(new Error("denied"));
    const input = { sessionId: "session-speech-retry", conversationHistory: [], userMessage: "Bonjour", userRole: null, timeElapsedSeconds: 0 };
    await processPRD4Turn(input);
    vi.mocked(fetchCharacterSpeechRuntime).mockResolvedValueOnce({ rugosite: 3, settingsVersion: "saved-v3", environmentId: "sandbox-ulrich", recentStates: ["Bloqué", null] });
    const result = await processPRD4Turn(input);
    await result.postTurnPromise;
    expect(vi.mocked(simulateMaxResponse).mock.calls[1][0]).toMatchObject({ rugosite: 3, speechStateHistory: ["Bloqué", null] });
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[1][0]).toMatchObject({ rugosite: 3, speechSettingsVersion: "saved-v3" });
    expect(fetchCharacterSpeechRuntime).toHaveBeenCalledTimes(2);
  });

  it.each(["vu", "pas_vu"])("transmits the initial %s answer identically to the GM and character without a published frame", async (hasSeenFilm) => {
    const result = await processPRD4Turn({
      sessionId: "session-film-choice",
      conversationHistory: [],
      userMessage: "Bonjour",
      userRole: null,
      hasSeenFilm,
      timeElapsedSeconds: 0,
    });
    await result.postTurnPromise;
    const characterFrame = vi.mocked(simulateMaxResponse).mock.calls[0]?.[0].experienceFrame;
    const gmFrame = vi.mocked(evaluatePostTurnPRD4).mock.calls[0]?.[0].experienceFrame;
    expect(characterFrame).toBeTruthy();
    expect(characterFrame).toContain(hasSeenFilm);
    expect(gmFrame).toBe(characterFrame);
  });

  it.each([[undefined, true], [false, false]] as const)("lot A — character time cues %s → sent %s", async (characterTimeCues, sent) => {
    vi.mocked(fetchPinnedDirectorRuntime).mockResolvedValueOnce({ versionId: "gm-v1", versionNumber: 1, prompt: "DIRECTOR",
      config: { editor: characterTimeCues === undefined ? {} : { characterTimeCues } } as never });
    const result = await processPRD4Turn({ sessionId: "session-time-cues", conversationHistory: [], userMessage: "Bonjour",
      userRole: null, timeElapsedSeconds: 120 });
    await result.postTurnPromise;
    const maxInput = vi.mocked(simulateMaxResponse).mock.calls[0][0];
    expect(Boolean(maxInput.temporalContext)).toBe(sent);
  });

  it("keeps a 36th turn bounded and refreshes only unsummarized memory", async () => {
    const history = makeConversation(35);
    const result = await processPRD4Turn({
      sessionId: "session-soak",
      conversationHistory: history,
      userMessage: "question-36",
      userRole: null,
      timeElapsedSeconds: 14 * 60,
    });

    expect(result.memory).toEqual({ totalMessages: 70, recentMessages: 10, summaryLastTurn: 32 });
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0]).toMatchObject({
      conversationHistory: history.slice(-10),
      sessionSummary: "- L'utilisateur cherche Ava.",
    });
    expect(vi.mocked(queryRAGDetailed).mock.calls[0][0]).toBe("question-36");
    expect(vi.mocked(queryRAGDetailed).mock.calls[0][1]).toBe("question-35 response-35");
    expect(vi.mocked(summarizeSessionAsync).mock.calls[0][1]).toHaveLength(8);
    expect(vi.mocked(summarizeSessionAsync).mock.calls[0][1][0].content).toBe("question-33");
    expect(vi.mocked(summarizeSessionAsync).mock.calls[0][1].at(-1)?.content).toBe("Je vous écoute.");
    expect(vi.mocked(summarizeSessionAsync).mock.calls[0][3]).toMatchObject({ characterKey: "max" });
    expect(fetchSessionSummary).toHaveBeenCalledWith("session-soak", "max");
    await result.labelPromise;
    await result.postTurnPromise;
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0]).toMatchObject({
      conversationHistory: expect.any(Array),
      sessionDurationSeconds: 930,
      minimumClosureSeconds: 744,
    });
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0].conversationHistory).toHaveLength(70);
  });

  describe("optimized_v3 — the session summary only stands in for words the history lost", () => {
    beforeEach(() => {
      vi.mocked(getGameplaySettings).mockReturnValue({
        TIMEOUT_SECONDS: 900, RAG_TOP_K: 3, RAG_SUMMARY_EVERY_N_TURNS: 4, MAX_PROMPT_VARIANT: "optimized_v3",
      } as ReturnType<typeof getGameplaySettings>);
      vi.mocked(fetchSessionSummary).mockClear();
      vi.mocked(summarizeSessionAsync).mockClear();
    });

    /** A call of `turns` exchanges; `chars` pads every message. */
    const callOf = (turns: number, chars: number, role: "max" | "emma" = "max"): ConversationMessage[] =>
      makeConversation(turns).map((message) => ({ ...message, role: message.role === "user" ? "user" : role,
        content: `${role}:${message.content}${" mot".repeat(Math.ceil(chars / 4))}` }));

    /** The summaries as the server keeps them: one per character, what each really read, and the refusals asked for. */
    const fakeSummaries = (refuse: (request: number) => boolean = () => false) => {
      const kept = new Map<string, { lastTurn: number; read: Set<string> }>();
      const requests: Array<{ character: string; messages: number; turn: number }> = [];
      vi.mocked(fetchSessionSummary).mockImplementation(async (_session, character) => {
        const record = kept.get(character);
        return record ? { session_id: "s", character_key: character, summary: `- Résumé ${character}.`, last_turn: record.lastTurn, updated_at: "" } : null;
      });
      vi.mocked(summarizeSessionAsync).mockImplementation(async (_session, messages, turn, context) => {
        const character = typeof context === "string" ? context : context.characterKey;
        requests.push({ character, messages: messages.length, turn });
        if (refuse(requests.length)) return;
        kept.set(character, { lastTurn: turn, read: new Set([...(kept.get(character)?.read ?? []), ...messages.map((message) => message.content)]) });
      });
      return { kept, requests };
    };

    /** Plays the turns of `call` (one character's conversation), `offset` turns into the whole call. */
    const play = async (call: ConversationMessage[], options: { from?: number; offset?: number; context?: typeof MAX_CONTEXT | typeof EMMA_CONTEXT;
      kept: ReturnType<typeof fakeSummaries>["kept"] }) => {
      const lost: Array<{ turn: number; count: number }> = [];
      let firstCut: number | null = null;
      const context = options.context ?? MAX_CONTEXT;
      for (let turn = options.from ?? 1; turn <= call.length / 2; turn += 1) {
        const history = call.slice(0, (turn - 1) * 2);
        const read = new Set(options.kept.get(context.characterKey)?.read);
        const summarized = options.kept.has(context.characterKey);
        vi.mocked(simulateMaxResponse).mockClear();
        vi.mocked(simulateMaxResponse).mockResolvedValue({ response: call[(turn - 1) * 2 + 1].content, systemPrompt: "system" });
        const result = await processPRD4Turn({ sessionId: "s", conversationHistory: history, userMessage: call[(turn - 1) * 2].content,
          userRole: null, timeElapsedSeconds: turn * 18, turnIndex: turn + (options.offset ?? 0), characterContext: context });
        await result.postTurnPromise;
        await new Promise((resolve) => setTimeout(resolve, 0));
        const input = vi.mocked(simulateMaxResponse).mock.calls[0][0];
        const cut = input.conversationHistory!.length < history.length;
        if (cut) firstCut ??= turn;
        // The summary goes with a cut history, and only with one.
        expect(input.sessionSummary, `turn ${turn}`).toBe(cut && summarized ? `- Résumé ${context.characterKey}.` : undefined);
        const sent = new Set(input.conversationHistory!.map((message) => message.content));
        const count = history.filter((message) => !sent.has(message.content) && !read.has(message.content)).length;
        if (count) lost.push({ turn, count });
      }
      return { lost, firstCut };
    };

    it("short call: neither read, sent nor asked for, even when a summary exists", async () => {
      const { requests } = fakeSummaries();
      const { lost, firstCut } = await play(callOf(6, 120), { kept: new Map() });
      expect({ lost, firstCut, requests }).toEqual({ lost: [], firstCut: null, requests: [] });
      expect(fetchSessionSummary).not.toHaveBeenCalled();
    });

    it("48 exchanges: every word of the call is sent at every turn, and no summary is asked for", async () => {
      // Real calls of more than 20 exchanges hold up to 13 000 characters.
      const { kept, requests } = fakeSummaries();
      const { lost, firstCut } = await play(callOf(48, 160), { kept });
      expect({ lost, firstCut, requests }).toEqual({ lost: [], firstCut: null, requests: [] });
      expect(fetchSessionSummary).not.toHaveBeenCalled();
    });

    it("beyond 24 000 characters: the summary comes back and has read every word the history lost, in few requests", async () => {
      const { kept, requests } = fakeSummaries();
      const { lost, firstCut } = await play(callOf(60, 500), { kept });
      expect(firstCut).toBe(25);
      expect(lost).toEqual([]);
      // Oldest exchanges first, twelve at a time.
      expect(requests).toEqual([12, 24, 36, 48].map((turn) => ({ character: "max", messages: 24, turn })).slice(0, requests.length));
      expect(requests.length).toBeGreaterThanOrEqual(3);
    });

    it("beyond 24 000 characters: refused requests are asked again before the cut reaches unread words", async () => {
      const { kept, requests } = fakeSummaries((request) => request === 2 || request === 3);
      const { lost } = await play(callOf(60, 500), { kept });
      expect(lost).toEqual([]);
      expect(requests.slice(0, 4).map((request) => request.turn)).toEqual([12, 24, 24, 24]);
    });

    it("first request refused: the oldest exchange is missing for one turn, then read", async () => {
      const { kept } = fakeSummaries((request) => request === 1);
      const { lost } = await play(callOf(40, 500), { kept });
      expect(lost).toEqual([{ turn: 25, count: 2 }]);
    });

    it("feed voice: asks for the cut words once the reply is heard, never for a reply cut by the player", async () => {
      const call = callOf(24, 500);
      const turn = { sessionId: "s", characterContext: MAX_CONTEXT, conversationHistory: call.slice(0, 46), userMessage: call[46].content,
        userRole: null, timeElapsedSeconds: 400, turnIndex: 24 };
      const { requests } = fakeSummaries();
      vi.mocked(simulateMaxResponse).mockResolvedValue({ response: `${call[47].content} Et voilà, c'est tout.`, systemPrompt: "system" });
      const cut = cancellableTurn();
      const silent = await streamPRD4Turn({ ...turn, signal: cut.signal }, () => {}, new Promise<string>((resolve) => { cut.signal.addEventListener("abort", () => resolve("Ne compte pas.".repeat(99))); }));
      cut.abort("player-barge-in");
      await silent.postTurnPromise.catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(requests).toEqual([]);

      const heard = await streamPRD4Turn(turn, () => {}, Promise.resolve(`${call[47].content} Et voilà, c'est tout.`));
      await heard.postTurnPromise;
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(requests).toEqual([{ character: "max", messages: 24, turn: 12 }]);
    });

    it("a summary that arrives during the turn is not asked for twice", async () => {
      const call = callOf(26, 500);
      const { kept, requests } = fakeSummaries();
      vi.mocked(simulateMaxResponse).mockImplementationOnce(async () => {
        kept.set("max", { lastTurn: 12, read: new Set() });
        return { response: call[51].content, systemPrompt: "system" };
      });
      const result = await processPRD4Turn({ sessionId: "s", conversationHistory: call.slice(0, 50), userMessage: call[50].content, userRole: null, timeElapsedSeconds: 450 });
      await result.postTurnPromise;
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(requests).toEqual([]);
    });

    it("two characters: the second one's summary covers its own lost words, whatever the turn of the whole call", async () => {
      const { kept, requests } = fakeSummaries();
      const max = await play(callOf(20, 160), { kept });
      const emma = await play(callOf(60, 500, "emma"), { kept, offset: 20, context: EMMA_CONTEXT });
      expect(max).toEqual({ lost: [], firstCut: null });
      expect(emma).toEqual({ lost: [], firstCut: 25 });
      expect(new Set(requests.map((request) => request.character))).toEqual(new Set(["emma"]));
      expect([...kept.get("emma")!.read].every((content) => content.startsWith("emma:"))).toBe(true);
      // Back to Max: his own words still all fit, nothing of Emma's summary reaches him.
      const back = await play(callOf(24, 160), { kept, from: 21, offset: 60 });
      expect(back).toEqual({ lost: [], firstCut: null });
    });
  });

  it("injecte la mémoire structurée, tout l'appel en cours et récupère un vivier RAG", async () => {
    vi.mocked(getGameplaySettings).mockReturnValue({
      TIMEOUT_SECONDS: 930,
      RAG_TOP_K: 3,
      RAG_RERANK_ENABLED: true,
      RAG_RETRIEVE_K: 15,
      RAG_SUMMARY_EVERY_N_TURNS: 4,
      MAX_PROMPT_VARIANT: "optimized_v3",
    } as ReturnType<typeof getGameplaySettings>);
    const structuredMemory = {
      version: 2 as const,
      lastTurn: 5,
      interlocutor: { name: "Alice", role: "médecin", traits: [] },
      userFacts: [],
      maxDisclosures: [],
      commitments: [],
      openThreads: [],
      topics: [],
      relationship: {
        depth: "fissure" as const,
        trust: "ouverte" as const,
        emotionalState: null,
        tier: "trust" as const,
        topicOpenness: {},
        justification: "Relation déjà ouverte",
        evidence: ["honesty" as const],
        characterKey: "max",
        policyVersion: "unversioned",
        sourceTurn: 5,
      },
      lastExchange: "Alice a confronté Max.",
      characterItems: [],
      characterStates: {},
    };
    vi.mocked(fetchConversationMemory).mockResolvedValue(structuredMemory);
    const matches = Array.from({ length: 6 }, (_, index) => ({
      id: `rag-${index + 1}`,
      source_table: "storyworld",
      source_id: `source-${index + 1}`,
      content: `souvenir-${index + 1}`,
      similarity: 0.9 - index * 0.01,
    }));
    vi.mocked(queryRAGDetailed).mockResolvedValue({
      matches,
      retrievalMatches: matches,
      latencyMs: 1,
      embeddingProvider: "voyage",
      rerankUsed: true,
      serverLatencyMs: 1,
      searchInput: "question",
      request: {
        userMessage: "question-9",
        recentContext: "",
        rewrittenQuery: null,
        matchCount: 6,
        matchThreshold: 0.3,
        characterId: MAX_CONTEXT.characterId,
        rerankRequested: true,
        retrieveK: 15,
        rerankModel: "rerank-2.5",
        rerankTruncation: true,
      },
    });

    const history = makeConversation(8);
    const result = await processPRD4Turn({
      sessionId: "session-optimized",
      conversationHistory: history,
      userMessage: "question-9",
      userRole: null,
      timeElapsedSeconds: 300,
    });
    const maxInput = vi.mocked(simulateMaxResponse).mock.calls[0][0];
    expect(vi.mocked(queryRAGDetailed).mock.calls[0][2]).toBe(6);
    expect(maxInput.conversationMemory).toMatchObject({ ...structuredMemory, version: 4 });
    expect(maxInput.conversationHistory).toEqual(history);
    expect(maxInput.ragCandidates).toHaveLength(6);
    await result.postTurnPromise;
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0].conversationMemoryBefore)
      .toMatchObject({ ...structuredMemory, version: 4 });
  });

  it("à une suite de récit, demande plus de résultats et écarte les souvenirs déjà reçus", async () => {
    const matches = ["rag-1", "rag-2", "rag-3"].map((id) => ({ id, source_table: "storyworld", source_id: id, content: id, similarity: 0.9 }));
    vi.mocked(queryRAGDetailed).mockResolvedValue({
      matches, retrievalMatches: matches, latencyMs: 1, embeddingProvider: "voyage", rerankUsed: true, serverLatencyMs: 1, searchInput: "Et après.",
      request: { userMessage: "Et après.", recentContext: "", rewrittenQuery: null, matchCount: 8, matchThreshold: 0.3,
        characterId: MAX_CONTEXT.characterId, rerankRequested: true, retrieveK: 15, rerankModel: "rerank-2.5", rerankTruncation: true },
    });
    const history = makeConversation(1);
    history[history.length - 1] = { ...history[history.length - 1],
      pipeline: { prompt: { variant: "optimized_v3", systemChars: 0, limitChars: 0, sections: [], souvenirs: ["rag-1", "rag-2"] } } };
    await processPRD4Turn({ sessionId: null, conversationHistory: history, userMessage: "Et après.", userRole: null, timeElapsedSeconds: 90 });
    const call = vi.mocked(queryRAGDetailed).mock.calls[0];
    expect(call[2]).toBeGreaterThan(2);
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].ragCandidates).toHaveLength(1);
  });

  it("un jour demandé : demande tout le vivier et met les souvenirs de ce jour en tête", async () => {
    const matches = ["J-3.08", "J-2.08", "J-1.06"].map((code, index) => ({ id: code, source_table: "characters",
      source_id: MAX_CONTEXT.characterId, content: `### SOUVENIR MAX ${code} / devant le chalet / jour`, similarity: 0.9 - index / 10 }));
    vi.mocked(queryRAGDetailed).mockResolvedValue({ matches, retrievalMatches: matches, latencyMs: 1, searchInput: "",
      request: {} as never });
    await processPRD4Turn({ sessionId: null, conversationHistory: [], userMessage: "Raconte-moi ce qui s'est passé hier.",
      userRole: null, timeElapsedSeconds: 90 });
    expect(vi.mocked(queryRAGDetailed).mock.calls[0][2]).toBe(15);
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].ragCandidates?.map((match) => match.id))
      .toEqual(["J-1.06", "J-3.08", "J-2.08"]);
  });

  it("recherche fusionnée activée : deux recherches sur une phrase ordinaire, une seule sur une relance", async () => {
    const base = getGameplaySettings();
    vi.mocked(getGameplaySettings).mockReturnValue({ ...base, RAG_QUERY_FUSION: true });
    try {
      await processPRD4Turn({ sessionId: null, conversationHistory: makeConversation(2), userMessage: "Et l'hôtel ?", userRole: null, timeElapsedSeconds: 90 });
      expect(vi.mocked(queryRAGDetailed).mock.calls.map((call) => [call[0], call[1]])).toEqual([
        ["Et l'hôtel ?", "question-2 response-2"], ["Et l'hôtel ?", ""],
      ]);
      vi.mocked(queryRAGDetailed).mockClear();
      await processPRD4Turn({ sessionId: null, conversationHistory: makeConversation(2), userMessage: "Et après.", userRole: null, timeElapsedSeconds: 120 });
      expect(vi.mocked(queryRAGDetailed).mock.calls.map((call) => call[1])).toEqual(["question-2 response-2"]);
    } finally {
      vi.mocked(getGameplaySettings).mockReturnValue(base);
    }
  });

  it("audit latence A1 : la recherche lancée pendant le silence sert le tour sans second appel, avec les mêmes souvenirs", async () => {
    const base = getGameplaySettings();
    vi.mocked(getGameplaySettings).mockReturnValue({ ...base, RAG_QUERY_FUSION: true });
    try {
      const turn = { sessionId: "session-prefetch", conversationHistory: makeConversation(2), userMessage: "Et l'hôtel ?", userRole: null, timeElapsedSeconds: 90 };
      await processPRD4Turn(turn);
      const ordinaryCalls = vi.mocked(queryRAGDetailed).mock.calls.map((call) => [call[0], call[1], call[2], call[3], { ...call[4], signal: undefined }]);
      const ordinarySouvenirs = vi.mocked(simulateMaxResponse).mock.calls[0][0].ragCandidates;
      vi.mocked(queryRAGDetailed).mockClear(); vi.mocked(simulateMaxResponse).mockClear();

      const prefetch = createSouvenirPrefetcher();
      expect(prefetch.start(buildLiveSouvenirSearch({ ...turn, characterContext: MAX_CONTEXT }), turn.sessionId)).toBe(true);
      const earlyCalls = vi.mocked(queryRAGDetailed).mock.calls.map((call) => [call[0], call[1], call[2], call[3], { ...call[4], signal: undefined }]);
      expect(earlyCalls).toEqual(ordinaryCalls);
      const observed: string[] = [];
      await processPRD4Turn({ ...turn, souvenirPrefetch: prefetch,
        onServerObserved: (value) => observed.push(...value.spans.map((span) => span.name)) });
      expect(vi.mocked(queryRAGDetailed)).toHaveBeenCalledTimes(ordinaryCalls.length);
      expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].ragCandidates).toEqual(ordinarySouvenirs);
      expect(observed).toContain("souvenir_prefetch_used");

      // Another final sentence: the early search is dropped and the turn asks its own question.
      vi.mocked(queryRAGDetailed).mockClear();
      prefetch.start(buildLiveSouvenirSearch({ ...turn, userMessage: "Et l'hôtel", characterContext: MAX_CONTEXT }), turn.sessionId);
      const redone: string[] = [];
      await processPRD4Turn({ ...turn, souvenirPrefetch: prefetch,
        onServerObserved: (value) => redone.push(...value.spans.map((span) => span.name)) });
      expect(vi.mocked(queryRAGDetailed).mock.calls.map((call) => call[0])).toEqual(["Et l'hôtel", "Et l'hôtel", "Et l'hôtel ?", "Et l'hôtel ?"]);
      expect(redone).toContain("souvenir_prefetch_redone");
    } finally {
      vi.mocked(getGameplaySettings).mockReturnValue(base);
    }
  });

  it("J3 : sans session, la mémoire rejouée en mémoire nourrit le personnage et le GM, sans lecture ni écriture de session", async () => {
    const replayed = (await vi.importActual<typeof import("@/services/conversationMemoryV1")>("@/services/conversationMemoryV1"))
      .mergeConversationMemory(null, { interlocutor: { name: "Claire" }, topics: ["chevreuil"] }, 2, "max");
    const result = await processPRD4Turn({
      sessionId: null,
      conversationHistory: makeConversation(2),
      userMessage: "question-3",
      userRole: null,
      timeElapsedSeconds: 90,
      turnIndex: 3,
      gmGuidance: "Reprends le chevreuil.",
      evaluationOverrides: { featureKey: "llm_as_judge", conversationMemory: replayed },
    });
    expect(fetchConversationMemory).not.toHaveBeenCalled();
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].conversationMemory?.interlocutor.name).toBe("Claire");
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].gmGuidance?.guidance).toBe("Reprends le chevreuil.");
    await result.postTurnPromise;
    const gmInput = vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0];
    expect(gmInput.sessionId).toBeNull();
    expect(gmInput.conversationMemoryBefore?.interlocutor.name).toBe("Claire");
  });

  it("J3 : avec une session, la mémoire de la session prime sur une mémoire rejouée", async () => {
    const result = await processPRD4Turn({
      sessionId: "session-soak",
      conversationHistory: makeConversation(2),
      userMessage: "question-3",
      userRole: null,
      timeElapsedSeconds: 90,
      evaluationOverrides: { conversationMemory: { interlocutor: { name: "Claire" } } as never },
    });
    expect(fetchConversationMemory).toHaveBeenCalledWith("session-soak");
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].conversationMemory?.interlocutor.name).toBeNull();
    await result.postTurnPromise;
  });

  it("transmet le contexte temporel et la guidance GM à Max", async () => {
    const result = await processPRD4Turn({
      sessionId: "session-soak",
      conversationHistory: makeConversation(6),
      userMessage: "question-7",
      userRole: null,
      timeElapsedSeconds: 5 * 60,
      gmGuidance: "Laisse un silence, puis évoque Emma.",
      gmTopicsCovered: ["ava", "lausanne"],
    });

    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0]).toMatchObject({
      temporalContext: {
        timeElapsedSeconds: 300,
        sessionDurationSeconds: 930,
        turnIndex: 7,
      },
      gmGuidance: {
        guidance: "Laisse un silence, puis évoque Emma.",
        topicsCovered: ["ava", "lausanne"],
      },
    });
    await Promise.all([result.labelPromise, result.postTurnPromise]);
  });

  it("préserve le tour global sans transmettre le résumé ni la mémoire privée de Max à Emma", async () => {
    vi.mocked(getGameplaySettings).mockReturnValue({
      TIMEOUT_SECONDS: 930,
      RAG_TOP_K: 3,
      RAG_RERANK_ENABLED: true,
      RAG_RETRIEVE_K: 15,
      RAG_SUMMARY_EVERY_N_TURNS: 4,
      MAX_PROMPT_VARIANT: "optimized_v3",
    } as ReturnType<typeof getGameplaySettings>);
    vi.mocked(fetchSessionSummary).mockImplementation(async (_sessionId, character) => {
      if (character === "emma") return null;
      return {
        session_id: "session-handoff",
        character_key: "max",
        summary: "- L'utilisateur cherche Ava.",
        last_turn: 5,
        updated_at: new Date().toISOString(),
      };
    });
    vi.mocked(fetchConversationMemory).mockResolvedValue({
      version: 2,
      lastTurn: 5,
      interlocutor: { name: "Alice", role: "médecin", traits: [] },
      userFacts: [{ id: "legacy-secret", text: "Secret confié à Max", sourceTurn: 3 }],
      maxDisclosures: [],
      commitments: [],
      openThreads: [],
      topics: [],
      relationship: {
        depth: "fissure",
        trust: "ouverte",
        emotionalState: null,
        tier: "trust",
        topicOpenness: {},
        justification: "Relation privée avec Max",
        evidence: ["honesty"],
        characterKey: "max",
        policyVersion: "unversioned",
        sourceTurn: 5,
      },
      lastExchange: "Échange privé avec Max",
      characterItems: [
        { id: "secret", text: "Secret confié à Max", sourceTurn: 3, sourceCharacter: "max", visibility: "private", visibleTo: ["max"], provenance: "user" },
        { id: "shared-role", text: "Alice est médecin", sourceTurn: 1, sourceCharacter: "max", visibility: "shared", visibleTo: ["max", "emma"], provenance: "user" },
      ],
    });
    const emmaHistory: ConversationMessage[] = [
      { role: "emma", content: "Bonjour, Max m'a demandé de prendre le relais.", timestamp: 1 },
      { role: "user", content: "Merci Emma.", timestamp: 2 },
    ];

    const result = await processPRD4Turn({
      sessionId: "session-handoff",
      conversationHistory: emmaHistory,
      userMessage: "Que savez-vous de la situation ?",
      userRole: null,
      characterContext: EMMA_CONTEXT,
      turnIndex: 6,
      timeElapsedSeconds: 400,
    });
    const emmaInput = vi.mocked(simulateMaxResponse).mock.calls[0][0];

    expect(queryRAGDetailed).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      expect.any(Number),
      undefined,
      expect.objectContaining({ characterId: EMMA_CONTEXT.characterId }),
    );
    expect(emmaInput.temporalContext?.turnIndex).toBe(6);
    expect(emmaInput.conversationHistory).toEqual(emmaHistory);
    expect(fetchSessionSummary).not.toHaveBeenCalledWith("session-handoff", "max");
    expect(emmaInput.sessionSummary).toBeUndefined();
    expect(emmaInput.conversationMemory?.userFacts).toEqual([]);
    expect(emmaInput.conversationMemory?.interlocutor).toMatchObject({ name: "Alice", role: "médecin" });
    expect(emmaInput.conversationMemory?.lastExchange).toBeNull();
    expect(summarizeSessionAsync).not.toHaveBeenCalled(); // Emma still reads her whole conversation.
    await result.postTurnPromise;
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0]).toMatchObject({
      turnIndex: 6,
      currentCharacter: "emma",
    });
  });

  it.each([
    "Non, je suis Max, ton compagnon. On est rentrés de la montagne hier.",
    "Ah, salut Emma. C'est Max. Ça va ?",
  ])("bloque l'inversion des captures avant diffusion et sans second appel LLM", async (unsafeResponse) => {
    vi.mocked(simulateMaxResponse).mockResolvedValue({ response: unsafeResponse, systemPrompt: "system" });
    const result = await processPRD4Turn({
      sessionId: "session-emma",
      conversationHistory: [],
      userMessage: "Qui es-tu ?",
      userRole: null,
      characterContext: EMMA_CONTEXT,
      turnIndex: 1,
      timeElapsedSeconds: 10,
    });

    expect(result.maxResponse).toBe("C’est bien Emma. Reprenons.");
    expect(simulateMaxResponse).toHaveBeenCalledTimes(1);
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0].maxResponse).toBe(result.maxResponse);
  });

  it("n'attache pas de guidance GM quand elle est vide", async () => {
    const result = await processPRD4Turn({
      sessionId: "session-soak",
      conversationHistory: [],
      userMessage: "Allô ?",
      userRole: null,
      timeElapsedSeconds: 10,
      gmGuidance: "   ",
    });

    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].gmGuidance).toBeUndefined();
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].temporalContext).toMatchObject({ turnIndex: 1 });
    await Promise.all([result.labelPromise, result.postTurnPromise]);
  });

  it("skips summarization when the cached summary is recent enough (variants that send only the last messages)", async () => {
    vi.mocked(getGameplaySettings).mockReturnValueOnce({
      TIMEOUT_SECONDS: 930, RAG_TOP_K: 3, RAG_SUMMARY_EVERY_N_TURNS: 4, MAX_PROMPT_VARIANT: "legacy",
    } as unknown as ReturnType<typeof getGameplaySettings>);
    vi.mocked(fetchSessionSummary).mockResolvedValue({
      session_id: "session-soak",
      character_key: "max",
      summary: "- L'utilisateur cherche Ava.",
      last_turn: 34,
      updated_at: new Date().toISOString(),
    });

    const result = await processPRD4Turn({
      sessionId: "session-soak",
      conversationHistory: makeConversation(35),
      userMessage: "question-36",
      userRole: null,
      timeElapsedSeconds: 14 * 60,
    });

    expect(result.memory.summaryLastTurn).toBe(34);
    expect(summarizeSessionAsync).not.toHaveBeenCalled();
    await Promise.all([result.labelPromise, result.postTurnPromise]);
  });

  it("retries the exact recognized text before asking the player to repeat", async () => {
    vi.mocked(simulateMaxResponse).mockRejectedValueOnce(new Error('LLM error: 503'));
    const text = 'Emma m’a passé votre appel, je cherche Ava.';
    const result = await processPRD4Turn({ sessionId: 'session-soak', conversationHistory: [],
      userMessage: text, userRole: null, timeElapsedSeconds: 60 });
    expect(simulateMaxResponse).toHaveBeenCalledTimes(2);
    expect(vi.mocked(simulateMaxResponse).mock.calls.map(([input]) => input.userMessage)).toEqual([text, text]);
    expect(result.maxResponse).toBe('Je vous écoute.');
    await Promise.all([result.labelPromise, result.postTurnPromise]);
  });

  it("varies technical recovery by character without inventing comprehension", async () => {
    vi.mocked(simulateMaxResponse).mockRejectedValue(new Error('LLM error: 503'));
    const input = { sessionId: 'session-soak', conversationHistory: [], userMessage: 'Une confidence privée.',
      userRole: null, timeElapsedSeconds: 60 };
    const max = await processPRD4Turn(input);
    const next = await processPRD4Turn({ ...input,
      conversationHistory: [{ role: 'max', content: max.maxResponse, timestamp: 1 }] });
    const emma = await processPRD4Turn({ ...input, characterContext: EMMA_CONTEXT });
    expect(next.maxResponse).not.toBe(max.maxResponse);
    expect(emma.maxResponse).not.toBe(max.maxResponse);
    // « Emma ne comprend rien » (28 December 2026) left no trace: each rescue line is now in Alertes.
    expect(vi.mocked(recordVoiceError).mock.calls.map(([record]) => [record.component, record.error_type, record.error_message, record.metadata])).toEqual(
      ['max', 'max', 'emma'].map((character) => ['llm', 'character_rescue_line', 'LLM error: 503', { character }]));
    for (const result of [max, next, emma]) {
      expect(result.maxResponse).not.toMatch(/ligne accroche|Une confidence privée/);
      await Promise.all([result.labelPromise, result.postTurnPromise]);
    }
  });

  it.each(['missing header', 'incomplete sentence'])('recovers %s with the same text and no private intent replay', async failure => {
    const text = 'Que savez-vous de la disparition ?';
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
      opts?.onSpeechToken?.(failure === 'missing header' ? 'PRIVATE_MALFORMED_HEADER' : '{"goal":"PRIVATE_INTENT","points":[]}\n<speech>\nUne phrase sans sa fin');
      opts?.finishSpeech?.();
      return { response: '', systemPrompt: 'system' };
    }).mockResolvedValueOnce({ response: 'Je préfère prendre mon temps.', systemPrompt: 'same character' });
    const events: Array<{ type: string; text?: string }> = [];
    const result = await streamPRD4Turn({ sessionId: 'session-soak', conversationHistory: [],
      userMessage: text, userRole: null, timeElapsedSeconds: 60, characterContext: MAX_CONTEXT },
    event => events.push(event), Promise.resolve('Je préfère prendre mon temps.'));
    expect(vi.mocked(simulateMaxResponse).mock.calls.map(([input]) => input.userMessage)).toEqual([text, text]);
    expect(vi.mocked(simulateMaxResponse).mock.calls[1][1]?.onSpeechToken).toBeUndefined();
    expect(events.filter(event => event.type === 'segment').map(event => event.text)).toEqual(['Je préfère prendre mon temps.']);
    expect(events.some(event => event.type === 'reset')).toBe(true);
    await Promise.all([result.labelPromise, result.postTurnPromise]);
  });

  it('lot T8: delivers a locally salvaged streamed answer whole, without a second generation or a reset', async () => {
    const speech = 'Je préfère prendre mon temps.';
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
      opts?.onSpeechToken?.('PRIVATE_MALFORMED_HEADER');
      return { response: speech, speechRecovery: 'local_salvage', systemPrompt: 'system' };
    });
    const events: Array<{ type: string; text?: string }> = [];
    const result = await streamPRD4Turn({ sessionId: 'session-soak', conversationHistory: [],
      userMessage: 'Que savez-vous ?', userRole: null, timeElapsedSeconds: 60, characterContext: MAX_CONTEXT },
    event => events.push(event), Promise.resolve(speech));
    expect(simulateMaxResponse).toHaveBeenCalledOnce();
    expect(events.filter(event => event.type === 'segment').map(event => event.text)).toEqual([speech]);
    expect(events.some(event => event.type === 'reset')).toBe(false);
    expect(result.maxResponse).toBe(speech);
    await Promise.all([result.labelPromise, result.postTurnPromise]);
  });

  it('never retries after a safe phrase has already been submitted', async () => {
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
      opts?.onSpeechToken?.('{"goal":"Écouter","points":[]}\n<speech>\nBonjour. ');
      throw new Error('LLM response incomplete (length)');
    });
    await expect(streamPRD4Turn({ sessionId: 'session-soak', conversationHistory: [], userMessage: 'Bonjour',
      userRole: null, timeElapsedSeconds: 60, characterContext: MAX_CONTEXT }, () => {}, Promise.resolve('Bonjour.')))
      .rejects.toThrow('incomplete');
    expect(simulateMaxResponse).toHaveBeenCalledOnce();
  });

  it.each([MAX_CONTEXT, EMMA_CONTEXT])('finishes T2 for $characterKey without a second generation after submitted audio', async characterContext => {
    const speech = 'Je vous écoute.';
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
      opts?.onSpeechToken?.('{"goal":"PRIVATE","points":[]}\n<speech>\n' + speech + '\n');
      opts?.onSpeechToken?.('</speech');
      return { response: opts?.finishSpeech?.(true) ?? '', systemPrompt: 'system' };
    });
    const segments: string[] = [];
    const result = await streamPRD4Turn({ sessionId: 'session-soak', characterContext, conversationHistory: [],
      userMessage: 'Je voudrais comprendre.', userRole: null, timeElapsedSeconds: 60 }, event => {
      if (event.type === 'segment') segments.push(event.text);
    }, Promise.resolve(speech));
    expect(result.maxResponse).toBe(speech);
    expect(segments).toEqual([speech]);
    expect(simulateMaxResponse).toHaveBeenCalledOnce();
    await result.postTurnPromise;
    expect(evaluatePostTurnPRD4).toHaveBeenCalledOnce();
  });

  it('leaves spoken words without any abort when the model fails after the voice started (speech lot 11)', async () => {
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, options) => {
      options!.onSpeechToken!('{"goal":"Répondre","points":[]}\n<speech>\nJe suis là. Et ensu');
      throw new Error('upstream stream reset');
    });
    const turn = cancellableTurn();
    const sink = createStreamedOutputSink(() => new Promise(() => {}), undefined, turn.signal);
    const types: string[] = [];
    await expect(streamPRD4Turn({ sessionId: 'session-soak', conversationHistory: [], userMessage: 'Bonjour',
      userRole: null, timeElapsedSeconds: 60, characterContext: MAX_CONTEXT, signal: turn.signal },
      event => { types.push(event.type); sink.onEvent(event); }, sink.delivery)).rejects.toThrow('upstream stream reset');
    expect(types).toEqual(['intent', 'segment', 'failed']);
    // No abort: the receipt listener of lot 10 never runs, although the voice already has a sentence.
    expect(turn.signal.aborted).toBe(false);
    expect(sink.written).toMatchObject({ sent: ['Je suis là.'], generated: 'Je suis là. Et ensu' });
    const receipt = cutStreamedReceipt({ turnId: 't', turnIndex: 1, character: 'max', written: sink.written,
      byPlayer: false, failed: true, audibleMs: 1_000 });
    expect(receipt).toMatchObject({ status: 'failed', uncertain: 'Je suis là.' });
  });

  it('reports the recovered speech if the consumer fails after recovery', async () => {
    vi.mocked(simulateMaxResponse).mockRejectedValueOnce(new Error('Missing response intent'))
      .mockResolvedValueOnce({ response: 'Je vous écoute.', systemPrompt: 'system' });
    const failures: Array<{ generated: string; intent: unknown }> = [];
    await expect(streamPRD4Turn({ sessionId: 'session-soak', conversationHistory: [], userMessage: 'Bonjour',
      userRole: null, timeElapsedSeconds: 60, characterContext: MAX_CONTEXT }, event => {
      if (event.type === 'complete') throw new Error('consumer failed');
      if (event.type === 'failed') failures.push(event);
    }, Promise.resolve('Je vous écoute.'))).rejects.toThrow('consumer failed');
    expect(failures).toEqual([expect.objectContaining({ generated: 'Je vous écoute.', intent: null })]);
  });

  it('shares transfer provenance identically with character and GM without foreign confidences', async () => {
    const history: ConversationMessage[] = [{ role: 'max', content: 'Allô.', timestamp: 1, spokenWith: 'max',
      callTransfer: { from: 'emma', returning: false } }, ...makeConversation(12)];
    const result = await processPRD4Turn({ sessionId: 'session-soak', conversationHistory: history,
      userMessage: 'Bonjour', userRole: null, timeElapsedSeconds: 60 });
    await Promise.all([result.labelPromise, result.postTurnPromise]);
    const characterFrame = vi.mocked(simulateMaxResponse).mock.calls[0][0].experienceFrame;
    expect(characterFrame).toContain('Emma');
    expect(characterFrame).toContain('sans connaître ses mots');
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0].experienceFrame).toBe(characterFrame);
  });

  it('tells the recalled character once, identically to the GM, that the player left its last call without a word', async () => {
    const call = (at: number) => ({ id: `c${at}`, startedAt: at, durationSeconds: 900, remainingSeconds: 600, deadlineAt: at + 600_000 });
    const history: ConversationMessage[] = [
      { role: 'max', content: 'Allô.', timestamp: 1, spokenWith: 'max', callStart: call(1),
        callClose: { at: 5, remainingSeconds: 500, reason: 'user_hangup', abrupt: true } },
      { role: 'user', content: 'Tu connais Emma ?', timestamp: 2, spokenWith: 'max' },
      { role: 'max', content: 'Allô. Oui, c’est Max.', timestamp: 10, spokenWith: 'max', callStart: call(10) },
    ];
    const result = await processPRD4Turn({ sessionId: 'session-soak', conversationHistory: history,
      userMessage: 'Bonjour', userRole: null, timeElapsedSeconds: 60 });
    await Promise.all([result.labelPromise, result.postTurnPromise]);
    const characterFrame = vi.mocked(simulateMaxResponse).mock.calls[0][0].experienceFrame;
    expect(characterFrame).toContain('sans au revoir');
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls[0][0].experienceFrame).toBe(characterFrame);
    vi.mocked(simulateMaxResponse).mockClear();
    // Second turn of the recall: nothing more.
    await processPRD4Turn({ sessionId: 'session-soak', conversationHistory: [...history,
      { role: 'user', content: 'Bonjour', timestamp: 11, spokenWith: 'max' }, { role: 'max', content: 'Vous étiez parti.', timestamp: 12, spokenWith: 'max' }],
    userMessage: 'Oui, désolé.', userRole: null, timeElapsedSeconds: 70 });
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][0].experienceFrame ?? '').not.toContain('sans au revoir');
  });

  it('bounds stalled generation and retries without cancelling the parent turn', async () => {
    vi.useFakeTimers();
    const parent = cancellableTurn();
    vi.mocked(simulateMaxResponse).mockImplementationOnce(() => new Promise(() => {}));
    const pending = processPRD4Turn({ sessionId: 'session-soak', conversationHistory: [], userMessage: 'Ma parole est transcrite.',
      userRole: null, timeElapsedSeconds: 60, signal: parent.signal });
    await vi.advanceTimersByTimeAsync(MAX_LLM_RESPONSE_DEADLINE_MS + 1);
    expect(simulateMaxResponse).toHaveBeenCalledTimes(2);
    const result = await pending;
    expect(result.maxResponse).toBe('Je vous écoute.');
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(parent.signal.aborted).toBe(false);
  });

  it('never retries a cancelled turn', async () => {
    const parent = cancellableTurn();
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async () => { parent.abort(); throw new DOMException('Cancelled', 'AbortError'); });
    await expect(processPRD4Turn({ sessionId: 'session-soak', conversationHistory: [], userMessage: 'Bonjour',
      userRole: null, timeElapsedSeconds: 60, signal: parent.signal })).rejects.toThrow();
    expect(simulateMaxResponse).toHaveBeenCalledOnce();
  });

  it("falls back after the configured stalled-RAG deadline and still answers", async () => {
    vi.useFakeTimers();
    vi.mocked(fetchSessionSummary).mockResolvedValue(null);
    vi.mocked(queryRAGDetailed).mockImplementation(() => new Promise(() => {}));

    const turnPromise = processPRD4Turn({
      sessionId: "session-soak",
      conversationHistory: [],
      userMessage: "Vous êtes là ?",
      userRole: null,
      timeElapsedSeconds: 60,
    });
    await vi.advanceTimersByTimeAsync(RAG_DEGRADED_MODE_DEADLINE_MS + 1);
    const result = await turnPromise;

    expect(result.maxResponse).toBe("Je vous écoute.");
    expect(simulateMaxResponse).toHaveBeenCalledOnce();
    expect(result.timings.total_ms).toBeLessThanOrEqual(TURN_RESPONSE_DEADLINE_MS);
  });

  it("preserves a full Max generation window after a stalled RAG", async () => {
    vi.useFakeTimers();
    vi.mocked(fetchSessionSummary).mockResolvedValue(null);
    vi.mocked(queryRAGDetailed).mockImplementation(() => new Promise(() => {}));
    vi.mocked(simulateMaxResponse).mockImplementation(() => new Promise((resolve) => {
      setTimeout(() => resolve({ response: "Réponse complète de Max.", systemPrompt: "system" }), 3_500);
    }));

    const turnPromise = processPRD4Turn({
      sessionId: "session-soak",
      conversationHistory: [],
      userMessage: "Alors, comment vas-tu ?",
      userRole: null,
      timeElapsedSeconds: 60,
    });
    await vi.advanceTimersByTimeAsync(RAG_DEGRADED_MODE_DEADLINE_MS + 3_501);
    const result = await turnPromise;

    expect(result.maxResponse).toBe("Réponse complète de Max.");
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][1]?.timeoutMs).toBe(
      Math.min(MAX_LLM_RESPONSE_DEADLINE_MS, TURN_RESPONSE_DEADLINE_MS - RAG_DEGRADED_MODE_DEADLINE_MS - TURN_RESPONSE_FINALIZATION_RESERVE_MS),
    );
    expect(result.timings.total_ms).toBeLessThanOrEqual(TURN_RESPONSE_DEADLINE_MS);
  });

  it("does not persist or request detailed LLM payloads for a normal session", async () => {
    const result = await processPRD4Turn({
      sessionId: "session-normal",
      conversationHistory: [],
      userMessage: "Bonjour Max",
      userRole: null,
      timeElapsedSeconds: 5,
    });

    expect(enqueueConversationTurnTrace).not.toHaveBeenCalled();
    expect(patchQueuedConversationTurnTrace).not.toHaveBeenCalled();
    expect(vi.mocked(simulateMaxResponse).mock.calls[0][1]).toMatchObject({ diagnosticTrace: false });
    expect(result.traceId).toBeNull();
    await Promise.all([result.labelPromise, result.postTurnPromise]);
  });

  it("queues a compact exact trace locally before returning a diagnostic response", async () => {
    vi.mocked(queryRAGDetailed).mockResolvedValue({
      matches: [{
        id: "chunk-1",
        source_table: "characters",
        source_id: "source-1",
        content: "Ava habite à Lausanne.",
        similarity: 0.91,
        retrieval_similarity: 0.83,
        rerank_score: 0.91,
        character_id: MAX_CONTEXT.characterId,
      }],
      retrievalMatches: [],
      latencyMs: 11,
      embeddingProvider: "voyage",
      rerankUsed: true,
      serverLatencyMs: 8,
      searchInput: "Où habite Ava ?\n\nContexte récent: Ava",
      request: {
        userMessage: "Où habite Ava ?",
        recentContext: "Ava",
        rewrittenQuery: null,
        matchCount: 5,
        matchThreshold: 0.3,
        characterId: MAX_CONTEXT.characterId,
        rerankRequested: true,
        retrieveK: 15,
        rerankModel: "rerank-2.5",
        rerankTruncation: true,
      },
    });
    vi.mocked(simulateMaxResponse).mockResolvedValue({
      response: "Elle habite à Lausanne.",
      systemPrompt: "SYSTEM EXACT",
      promptTrace: {
        baseSystemPrompt: "BASE",
        baseSource: { kind: "database", characterId: MAX_CONTEXT.characterId, canonicalName: "Max", updatedAt: "2026-07-21" },
        characterPrompt: { characterId: MAX_CONTEXT.characterId, canonicalName: "Max", updatedAt: "2026-07-21", renderedSections: "FICHE" },
        technicalRules: "RULES",
        injectedSections: [],
        finalSystemPrompt: "SYSTEM EXACT",
      },
      messages: [
        { role: "system", content: "SYSTEM EXACT" },
        { role: "user", content: "Où habite Ava ?" },
      ],
      diagnosticTrace: {
        clientPayload: { model: "openai/gpt-4.1-mini" },
        upstreamPayload: { model: "openai/gpt-4.1-mini", temperature: 0.7 },
        requestedModel: "openai/gpt-4.1-mini",
        returnedModel: "openai/gpt-4.1-mini-2025-04-14",
        provider: "OpenAI",
        generationId: "generation-1",
        usage: { prompt_tokens: 50, completion_tokens: 8, total_tokens: 58 },
        upstreamLatencyMs: 120,
        proxyLatencyMs: 125,
      },
      promptBuildLatencyMs: 2,
      requestedSettings: {
        model: "openai/gpt-4.1-mini",
        temperature: 0.7,
        maxTokens: 120,
        topP: 0.9,
        reasoning: false,
        timeoutMs: 8000,
      },
    });

    const result = await processPRD4Turn({
      sessionId: "session-traced",
      conversationHistory: [],
      userMessage: "Où habite Ava ?",
      userRole: null,
      timeElapsedSeconds: 15,
      turnId: "turn-stable-1",
      diagnosticTraceEnabled: true,
    });

    expect(result.traceId).toBeNull();
    expect(enqueueConversationTurnTrace).toHaveBeenCalledOnce();
    const compactTrace = vi.mocked(enqueueConversationTurnTrace).mock.calls[0][0];
    expect(compactTrace.schemaVersion).toBe(2);
    const trace = materializeConversationTurnTrace(compactTrace);
    expect(trace.identity).toMatchObject({
      sessionId: "session-traced",
      turnId: "turn-stable-1",
      turnIndex: 1,
      characterKey: "max",
      characterId: MAX_CONTEXT.characterId,
      notionPageId: MAX_CONTEXT.notionPageId,
      environmentId: MAX_CONTEXT.environmentId,
      promptUpdatedAt: MAX_CONTEXT.promptUpdatedAt,
    });
    expect(trace.prompt?.finalSystemPrompt).toBe("SYSTEM EXACT");
    expect(trace.maxCall.messages[0].content).toBe(trace.prompt?.finalSystemPrompt);
    expect(trace.maxCall.diagnostic?.upstreamPayload).toEqual({
      model: "openai/gpt-4.1-mini",
      temperature: 0.7,
      messages: trace.maxCall.messages,
    });
    expect(trace.rag.matches[0]).toMatchObject({ retrieval_similarity: 0.83, rerank_score: 0.91 });
    expect(trace.response).toMatchObject({ rawLlmResponse: "Elle habite à Lausanne.", deliveredResponse: "Elle habite à Lausanne.", source: "llm" });
    await Promise.all([result.labelPromise, result.postTurnPromise]);
    expect(trace.gm.labelPass).toMatchObject({ status: "not_executed", reason: "consolidated_into_post_turn" });
    expect(patchQueuedConversationTurnTrace).toHaveBeenCalledWith("session-traced", 1, ["gm", "postTurn"], expect.objectContaining({ effect: "next_turn" }));
  });

  it("releases Max even when durable local persistence is temporarily unavailable", async () => {
    vi.mocked(enqueueConversationTurnTrace).mockResolvedValue({ durable: false, enqueueMs: 100 });

    const result = await processPRD4Turn({
      sessionId: "session-traced",
      conversationHistory: [],
      userMessage: "Question sensible",
      userRole: null,
      timeElapsedSeconds: 10,
      diagnosticTraceEnabled: true,
    });

    expect(result.maxResponse).toBe("Je vous écoute.");
    expect(result.traceId).toBeNull();
    await result.postTurnPromise;
    expect(evaluatePostTurnPRD4).toHaveBeenCalledOnce();
  });

  it("keeps ordering and the whole call across thirty simulated 35-turn sessions", async () => {
    vi.mocked(getGameplaySettings).mockReturnValue({
      TIMEOUT_SECONDS: 930, RAG_TOP_K: 3, RAG_SUMMARY_EVERY_N_TURNS: 4, MAX_PROMPT_VARIANT: "optimized_v3",
    } as ReturnType<typeof getGameplaySettings>);
    vi.mocked(fetchSessionSummary).mockResolvedValue(null);
    vi.mocked(simulateMaxResponse).mockImplementation(async (input) => ({
      response: `max:${input.userMessage}`,
      systemPrompt: "system",
    }));

    for (let session = 1; session <= 30; session += 1) {
      const history: ConversationMessage[] = [];
      for (let turn = 1; turn <= 35; turn += 1) {
        const userMessage = `session-${session}-turn-${turn}`;
        const result = await processPRD4Turn({
          sessionId: `session-${session}`,
          conversationHistory: history,
          userMessage,
          userRole: null,
          timeElapsedSeconds: Math.floor((turn / 35) * 930),
        });
        expect(result.memory.recentMessages).toBe(history.length);
        history.push(
          { role: "user", content: userMessage, timestamp: turn * 2 },
          { role: "max", content: result.maxResponse, timestamp: turn * 2 + 1 },
        );
        await Promise.all([result.labelPromise, result.postTurnPromise]);
      }

      expect(history).toHaveLength(70);
      expect(history.at(-2)?.content).toBe(`session-${session}-turn-35`);
      expect(history.at(-1)?.content).toBe(`max:session-${session}-turn-35`);
    }
  });

  describe("GM mode switch (off / light / full)", () => {
    const pinned = (gmMode?: "off" | "light" | "full") => vi.mocked(fetchPinnedDirectorRuntime).mockResolvedValueOnce({
      versionId: "gm-ab", versionNumber: 7, prompt: "DIRECTOR",
      config: (gmMode === undefined ? { editor: {} } : { editor: { gmMode } }) as never,
    });
    const parts = [
      { kind: "gm_advice" as const, text: "Laisse-le parler de sa sœur." },
    ];

    it.each([MAX_CONTEXT, EMMA_CONTEXT])("$characterKey keeps today's guidance when the switch is on or absent", async (characterContext) => {
      for (const value of ["full" as const, undefined]) {
        pinned(value);
        const sheet = speechSheets.find(entry => entry.name.startsWith(characterContext.displayName))!;
        vi.mocked(loadCharacterPrompt).mockResolvedValueOnce(sheet as never);
        const result = await processPRD4Turn({ sessionId: "ab-on", characterContext, conversationHistory: [],
          userMessage: "Et ensuite ?", userRole: null, timeElapsedSeconds: 30, diagnosticTraceEnabled: true,
          gmGuidance: "Laisse-le parler de sa sœur.", gmGuidanceParts: parts,
          gmTopicsCovered: ["la soeur"], gmSpeechState: sheet.speech_states[1].name });
        const maxInput = vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0];
        expect(maxInput.gmGuidance).toEqual({ guidance: "Laisse-le parler de sa sœur.", topicsCovered: ["la soeur"] });
        expect(maxInput.speechStateDirective).toBe(sheet.speech_states[1].name);
        expect(result.gmMode).toBe("full");
        const evalInput = vi.mocked(evaluatePostTurnPRD4).mock.calls.at(-1)![0];
        expect(evalInput.injectedToCharacter).toEqual({ text: "Laisse-le parler de sa sœur.", speechState: sheet.speech_states[1].name, topicsCovered: ["la soeur"] });
        await result.postTurnPromise;
      }
    });

    it.each([MAX_CONTEXT, EMMA_CONTEXT])("$characterKey receives no GM advice, speech state or topics in light mode", async (characterContext) => {
      pinned("light");
      const sheet = speechSheets.find(entry => entry.name.startsWith(characterContext.displayName))!;
      vi.mocked(loadCharacterPrompt).mockResolvedValueOnce(sheet as never);
      const result = await processPRD4Turn({ sessionId: "ab-off", characterContext, conversationHistory: [],
        userMessage: "Et ensuite ?", userRole: null, timeElapsedSeconds: 30, diagnosticTraceEnabled: true,
        gmGuidance: "Laisse-le parler de sa sœur.", gmGuidanceParts: parts,
        gmTopicsCovered: ["la soeur"], gmSpeechState: sheet.speech_states[1].name });
      const maxInput = vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0];
      expect(maxInput.gmGuidance).toBeUndefined();
      expect(maxInput.speechStateDirective).toBeNull();
      expect(result.gmMode).toBe("light");
      await result.postTurnPromise;
      expect(vi.mocked(evaluatePostTurnPRD4).mock.calls.at(-1)![0].injectedToCharacter).toEqual({ text: "", speechState: null, topicsCovered: [] });
      // The GM itself still runs on the same turn, with the same pinned version.
      expect(evaluatePostTurnPRD4).toHaveBeenCalledTimes(1);
      const trace = vi.mocked(enqueueConversationTurnTrace).mock.calls.at(-1)![0];
      expect(trace.gm.causalGuidance.speechGuidance).toEqual({ mode: "off", gmMode: "light",
        withheld: { advice: "Laisse-le parler de sa sœur.", speechState: sheet.speech_states[1].name, topicsCovered: 1 } });
      expect(trace.memory.gmSpeechStateProposed).toBeNull();
    });

    it("drops a plain GM advice string when off and leaves nothing to inject", async () => {
      pinned("light");
      const result = await processPRD4Turn({ sessionId: "ab-legacy", conversationHistory: [], userMessage: "Bonjour",
        userRole: null, timeElapsedSeconds: 0, gmGuidance: "Recadre-le.", gmTopicsCovered: ["x"] });
      expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].gmGuidance).toBeUndefined();
      await result.postTurnPromise;
    });

    it("lets a sessionless replay force each mode", async () => {
      const result = await processPRD4Turn({ sessionId: null, conversationHistory: [], userMessage: "Bonjour",
        userRole: null, timeElapsedSeconds: 0, gmGuidance: "Recadre-le.", evaluationOverrides: { gmMode: "light" } });
      expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].gmGuidance).toBeUndefined();
      expect(result.gmMode).toBe("light");
      await result.postTurnPromise.catch(() => undefined);
      const full = await processPRD4Turn({ sessionId: null, conversationHistory: [], userMessage: "Bonjour",
        userRole: null, timeElapsedSeconds: 0, gmGuidance: "Recadre-le.", evaluationOverrides: { gmMode: "full" } });
      expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].gmGuidance).toEqual({ guidance: "Recadre-le.", topicsCovered: [] });
      expect(full.gmMode).toBe("full");
      await full.postTurnPromise.catch(() => undefined);
    });

    it("off: the post-turn GM is never called, the character receives no guidance, and the skipped turn is logged", async () => {
      vi.mocked(evaluatePostTurnPRD4).mockClear();
      vi.mocked(persistPostTurnMemory).mockClear();
      pinned("off");
      const result = await processPRD4Turn({ sessionId: "ab-gm-off", conversationHistory: [], userMessage: "Et ensuite ?",
        userRole: null, timeElapsedSeconds: 30, gmGuidance: "Conseil.",
        gmGuidanceParts: [{ kind: "gm_advice", text: "Conseil." }], gmTopicsCovered: ["x"] });
      expect(result.gmMode).toBe("off");
      expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].gmGuidance).toBeUndefined();
      const evaluation = await result.postTurnPromise;
      const labels = await result.labelPromise;
      expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
      expect(evaluation).toMatchObject({ execution_status: "skipped", execution_reason: "gm_off", gm_mode: "off",
        speech_guidance: "off", action: { type: "none" }, end_recommended: false, trigger_video_id: null,
        injected: { text: "", speechState: null, topicsCovered: [] } });
      expect(labels.ok).toBe(true);
      expect(persistPostTurnMemory).toHaveBeenCalledTimes(1);
      expect(vi.mocked(persistPostTurnMemory).mock.calls[0][1]).toMatchObject({ gm_mode: "off", execution_status: "skipped" });
      expect(vi.mocked(persistPostTurnMemory).mock.calls[0][2]).toBeNull();
    });

    it("off: a sessionless replay (judge) logs nothing and calls no GM", async () => {
      vi.mocked(evaluatePostTurnPRD4).mockClear();
      vi.mocked(persistPostTurnMemory).mockClear();
      const result = await processPRD4Turn({ sessionId: null, conversationHistory: [], userMessage: "Bonjour",
        userRole: null, timeElapsedSeconds: 0, evaluationOverrides: { gmMode: "off" } });
      await result.postTurnPromise;
      expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
      expect(persistPostTurnMemory).not.toHaveBeenCalled();
    });
  });
});

describe("character state radar (lot D)", () => {
  const profile = { initial: { combativite: 3, initiative: 3, lucidite: 3, ouverture: 3, agitation: 2 }, gmCanEvolve: true, maxStepPerTurn: 1 };
  const evolved = { combativite: 3, initiative: 3, lucidite: 3, ouverture: 3, agitation: 5 };
  const pin = (gmMode: "off" | "light" | "full") => vi.mocked(fetchPinnedDirectorRuntime).mockResolvedValueOnce({
    versionId: "gm-state", versionNumber: 1, prompt: "DIRECTOR", config: { editor: { gmMode } } as never,
  });
  const turn = (extra: Record<string, unknown> = {}) => processPRD4Turn({ sessionId: "state-s", conversationHistory: [],
    userMessage: "Et ensuite ?", userRole: null, timeElapsedSeconds: 30, ...extra });
  const normalized = async () => (await import("@/services/characterState")).normalizeStateProfile(profile);

  it("sends no state block when the character has no profile (behaviour unchanged)", async () => {
    pin("full");
    await turn();
    expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].characterState).toBeUndefined();
    expect(vi.mocked(evaluatePostTurnPRD4).mock.calls.at(-1)![0].characterState).toBeNull();
  });

  it("full and light: the evolved state reaches the character and the GM", async () => {
    for (const mode of ["full", "light"] as const) {
      vi.mocked(fetchCharacterStateProfile).mockResolvedValueOnce(await normalized());
      pin(mode);
      const result = await turn({ characterStateLogged: evolved });
      await result.postTurnPromise;
      expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].characterState).toContain("à vif");
      expect(vi.mocked(evaluatePostTurnPRD4).mock.calls.at(-1)![0].characterState?.levels.agitation).toBe(5);
    }
  });

  it("off: the initial state stays fixed, no GM call, and the fixed state is logged", async () => {
    vi.mocked(evaluatePostTurnPRD4).mockClear();
    vi.mocked(fetchCharacterStateProfile).mockResolvedValueOnce(await normalized());
    pin("off");
    const result = await turn({ characterStateLogged: evolved });
    const evaluation = await result.postTurnPromise;
    const sent = vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].characterState ?? "";
    expect(sent).not.toContain("à vif");
    expect(sent).toContain("détendu");
    expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
    expect(evaluation.character_state_used?.agitation).toBe(2);
    expect(evaluation.character_state_after?.agitation).toBe(2);
  });

  it("a failed profile read never fails the reply: no state this turn", async () => {
    vi.mocked(fetchCharacterStateProfile).mockRejectedValueOnce(new Error("boom"));
    pin("full");
    await turn();
    expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![0].characterState).toBeUndefined();
  });
});

describe("speech crescendo through the turn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(queryRAGDetailed).mockRejectedValue(new Error("no rag"));
    vi.mocked(fetchSessionSummary).mockResolvedValue(null);
    vi.mocked(fetchConversationMemory).mockResolvedValue(null);
    vi.mocked(simulateMaxResponse).mockResolvedValue({ response: "Je vous écoute.", systemPrompt: "system" });
    vi.mocked(evaluatePostTurnPRD4).mockResolvedValue(postTurnResult);
    vi.mocked(summarizeSessionAsync).mockResolvedValue();
    vi.mocked(enqueueConversationTurnTrace).mockResolvedValue({ durable: true, enqueueMs: 3 });
  });

  const turn = (conversationHistory: ConversationMessage[], characterContext: typeof MAX_CONTEXT | typeof EMMA_CONTEXT, userMessage?: string) =>
    processPRD4Turn({ sessionId: null, characterContext, conversationHistory, userMessage: userMessage ?? "Et hier ?", userRole: null, timeElapsedSeconds: 120 });

  it("counts exchanges per character: Max has opened up, Emma starts over", async () => {
    const history = makeConversation(6);
    await turn(history, MAX_CONTEXT);
    await turn(history, EMMA_CONTEXT);
    const [max, emma] = vi.mocked(simulateMaxResponse).mock.calls;
    expect(max[1]?.replyLimit).toMatchObject({ exchange: 7, stage: "open" });
    expect(max[0].experienceFrame ?? "").not.toContain("OUVERTURE DE L'APPEL");
    expect(emma[1]?.replyLimit).toMatchObject({ exchange: 1, stage: "opening" });
    expect(emma[0].experienceFrame).toContain("OUVERTURE DE L'APPEL");
  });

  it("does not advance on a reply the player never heard", async () => {
    const history = makeConversation(4);
    const lastReply = history.map(message => message.role).lastIndexOf("max");
    history[lastReply] = { ...history[lastReply], delivery: { turnId: "cut", turnIndex: 4, character: "max", intent: null,
      generated: history[lastReply].content, delivered: "", uncertain: history[lastReply].content, privateContinuation: "",
      status: "cancelled", scheduledSamples: null, playedSamples: null, sampleRate: null, audibleMs: 400 } };
    await turn(history, MAX_CONTEXT);
    expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![1]?.replyLimit).toMatchObject({ exchange: 4, stage: "opening" });
    history[lastReply] = { ...history[lastReply], delivery: { ...history[lastReply].delivery!, audibleMs: 6000 } };
    await turn(history, MAX_CONTEXT);
    expect(vi.mocked(simulateMaxResponse).mock.calls.at(-1)![1]?.replyLimit).toMatchObject({ exchange: 5, stage: "open" });
  });

  it("cuts the live stream at the limit of the turn", async () => {
    vi.mocked(simulateMaxResponse).mockImplementationOnce(async (_input, opts) => {
      opts?.onSpeechToken?.('{"goal":"Retenir","points":[]}\n<speech>\nC’est compliqué ici. Je dors plus. Ava reste enfermée. Le fusil était chargé. Emma ne parle plus. Mona est loin. ');
      return { response: opts?.finishSpeech?.(true) ?? "", systemPrompt: "system" };
    });
    const result = await streamPRD4Turn({ sessionId: null, characterContext: MAX_CONTEXT, conversationHistory: [],
      userMessage: "Tu vas bien ?", userRole: null, timeElapsedSeconds: 30 }, () => {}, Promise.resolve("C’est compliqué ici."));
    expect(result.maxResponse).toBe("C’est compliqué ici. Je dors plus. Ava reste enfermée. Le fusil était chargé. Emma ne parle plus.");
  });

  it("gives the account the player asks for, from the first exchange, without the opening brake", async () => {
    await turn([], MAX_CONTEXT, "Raconte-moi la scène devant le chalet.");
    const [input, options] = vi.mocked(simulateMaxResponse).mock.calls.at(-1)!;
    expect(options!.replyLimit).toMatchObject({ stage: "account", exchange: 1 });
    expect(input.experienceFrame ?? "").not.toContain("OUVERTURE DE L'APPEL");
  });
});

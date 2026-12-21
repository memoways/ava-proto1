/**
 * One simulated player of the load test (audit lot A2), in its own process: the app modules keep one
 * identity, one held seat and one session cache per process, like a browser.
 *
 * It plays the live code of the game: invitation, settings, session, seat, listening token, guarded session
 * write, `streamPRD4Turn` (souvenirs, character, Game Master, summary), voice of each phrase as it is
 * written, image selectors, delivery receipt, telemetry. Not played: microphone, transcription stream,
 * audio playback, live avatar.
 *
 * Started by `run.ts` only, driven by messages. The invitation password arrives in a message and stays in memory.
 */
import { createMemoryStorage, guardAdminSettingsWrites } from "@/services/evalJudgeNodeRuntime";
import type { ResponseDeliveryReceipt } from "@/services/responseDelivery";
import type { PRD4PostTurnDetailedResult } from "@/agents/gameMasterPRD4";
import type { ConversationMessage } from "@/types";
import {
  assertLoadEnvironment, llmCost, requestName, seededRandom, TURN_PROFILE, UNIT_COSTS,
  type FromPlayer, type LoadEvent, type ToPlayer,
} from "./core";
import { PLAYER_LINES } from "./lines";

// Before any app module: storage in memory, settings read-only, every request measured.
Object.assign(globalThis, { localStorage: createMemoryStorage(), sessionStorage: createMemoryStorage() });
for (const level of ["log", "info", "debug", "warn", "error"] as const) console[level] = () => {};

let playerId = 0;
const send = (message: FromPlayer) => { process.send?.(message); };
type EventBody = LoadEvent extends infer E ? E extends LoadEvent ? Omit<E, "player" | "at"> : never : never;
const emit = (event: EventBody) => send({ type: "event", event: { ...event, player: playerId, at: Date.now() } as LoadEvent });
const text = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 240);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Every model call is counted when the app logs it, whether the row is saved or not: an anonymous player's row is
 * refused today (finding F1 of lot A2), and the cap must still see the spend. The real cost replaces the estimate
 * when the app writes it back on a saved row.
 */
function trackLlmUsage(method: string, url: string, body: unknown, response: Response): void {
  if (!/\/rest\/v1\/llm_usage/.test(url) || typeof body !== "string") return;
  try {
    if (method === "POST") {
      const row = JSON.parse(body) as { feature_key?: string; cost_usd?: number; generation_id?: string };
      const estimate = (id: string) => emit({ kind: "cost", id: `llm:${id}`, usd: row.cost_usd || llmCost(row.feature_key), measured: Boolean(row.cost_usd) });
      if (!response.ok) { estimate(row.generation_id || crypto.randomUUID()); return; }
      void response.clone().json().then((saved: { id?: string } | { id?: string }[]) => {
        estimate((Array.isArray(saved) ? saved[0]?.id : saved?.id) || row.generation_id || crypto.randomUUID());
      }).catch(() => estimate(row.generation_id || crypto.randomUUID()));
    } else if (method === "PATCH" && response.ok) {
      const id = new URL(url).searchParams.get("id")?.replace(/^eq\./, "");
      const cost = (JSON.parse(body) as { cost_usd?: number }).cost_usd;
      if (id && typeof cost === "number" && cost > 0) emit({ kind: "cost", id: `llm:${id}`, usd: cost, measured: true });
    }
  } catch { /* cost tracking never blocks a call */ }
}

const guarded = guardAdminSettingsWrites(globalThis.fetch.bind(globalThis)).fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const name = requestName(method, url, init?.body);
  const startedAt = performance.now();
  try {
    const response = await guarded(input, init);
    emit({ kind: "request", name, status: response.status, ms: Math.round(performance.now() - startedAt) });
    if (name === "query-rag" && response.ok) emit({ kind: "cost", id: `rag:${crypto.randomUUID()}`, usd: UNIT_COSTS.ragQuery, measured: false });
    if (name === "summarize-session" && response.ok) emit({ kind: "cost", id: `summary:${crypto.randomUUID()}`, usd: UNIT_COSTS.summary, measured: false });
    trackLlmUsage(method, url, init?.body, response);
    return response;
  } catch (error) {
    emit({ kind: "request", name, status: 0, ms: Math.round(performance.now() - startedAt), error: text(error) });
    throw error;
  }
};

/** One after the other: loaded together, the modules that import each other wait for each other forever in vite-node. */
async function loadApp() {
  return {
    ...await import("@/integrations/supabase/client"),
    ...await import("@/services/environmentContext"),
    ...await import("@/services/externalTestInvitations"),
    ...await import("@/services/experienceSettings"),
    ...await import("@/services/experienceOrchestration"),
    ...await import("@/services/characterIdentityGuard"),
    ...await import("@/services/prd4Session"),
    ...await import("@/services/conversationSeats"),
    ...await import("@/services/prd4Orchestrator"),
    ...await import("@/services/sessionHandoff"),
    ...await import("@/services/characterHandoffState"),
    ...await import("@/services/handoffDeliveryGate"),
    ...await import("@/services/gmCarryOver"),
    ...await import("@/services/sessionConversationMemory"),
    ...await import("@/services/voiceTelemetry"),
    ...await import("@/services/voiceTurnTelemetryV2"),
    ...await import("@/services/latencyTelemetry"),
    ...await import("@/services/characterSheetCompression"),
    ...await import("@/services/deepgramSTT"),
    ...await import("@/services/tts/providers/elevenlabs"),
    ...await import("@/services/tts/textChunking"),
    ...await import("@/services/gameAuth"),
    ...await import("@/services/videoTriggerService"),
    ...await import("@/services/locale/videoTexts"),
    ...await import("@/services/videoEligibility"),
    ...await import("@/services/overlayVideoSelector"),
    ...await import("@/services/toldMoment"),
    ...await import("@/services/openRouterLLM"),
    ...await import("@/config/experienceRuntime"),
    ...await import("@/services/settingsService"),
  };
}
type App = Awaited<ReturnType<typeof loadApp>>;
type Character = "max" | "emma";

let app: App;
let stopRequested = false;
/** Same list as `ELEVENLABS_RETRYABLE_CODES` in src/services/tts/index.ts. */
const RETRYABLE_VOICE_CODES = new Set(["concurrent_limit_exceeded", "rate_limit_exceeded", "system_busy", "too_many_concurrent_requests"]);
let tierRunning: Promise<void> | null = null;
let turnAbort: AbortController | null = null;

async function init(invitationId: string, code: string): Promise<string> {
  const access = await app.redeemExternalTestInvitation(invitationId, code);
  if (!access) throw new Error("Invitation refusée (identifiant, mot de passe ou dates).");
  assertLoadEnvironment(access.environmentId);
  const runtime = app.configureExternalTestRuntime(access);
  assertLoadEnvironment(runtime.environmentId, app.getActiveEnvironment());
  await app.ensureExperienceSettings({ sessionContext: "load_test", timeoutMs: 20_000 });
  return runtime.environmentId;
}

/** The voice of a reply: two generations at a time like `TTSQueue`, first audio byte measured on the first phrase. */
function createVoice(voiceId: string | null, context: { sid: string; turnId: string; turnIndex: number }, signal: AbortSignal) {
  const waiting: Array<() => void> = [];
  const jobs: Promise<boolean>[] = [];
  let running = 0;
  let previousText: string | undefined;
  let firstByteAt: number | null = null;
  let characters = 0;
  const slot = async () => { if (running >= 2) await new Promise<void>((resolve) => waiting.push(resolve)); running += 1; };
  const free = () => { running -= 1; waiting.shift()?.(); };
  const speak = async (chunk: string, previous: string | undefined): Promise<boolean> => {
    await slot();
    const startedAt = performance.now();
    let chunkByteMs: number | null = null;
    try {
      const { body } = app.buildElevenLabsRequest(chunk, { ...(voiceId ? { voiceId } : {}), ...(previous ? { previousText: previous } : {}) });
      emit({ kind: "cost", id: `tts:${crypto.randomUUID()}`, usd: body.text.length * UNIT_COSTS.ttsCharacter, measured: false });
      const request = () => app.requestElevenLabsSpeech(body, 12_000, signal, `load-${context.turnId}`, Date.now());
      // Same single retry as the app (services/tts/index.ts) when ElevenLabs refuses one voice too many.
      const response = await request().catch(async (error: { statusCode?: number; providerErrorCode?: string }) => {
        const busy = error?.statusCode === 429 && !/credits|insufficient|quota_exceeded/i.test(text(error))
          && (!error.providerErrorCode || RETRYABLE_VOICE_CODES.has(error.providerErrorCode));
        if ((!busy && !(Number(error?.statusCode) >= 500)) || signal.aborted) throw error;
        await new Promise((resolve) => setTimeout(resolve, 650 + Math.floor(Math.random() * 250)));
        signal.throwIfAborted();
        return request();
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("voix sans contenu");
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value?.length && chunkByteMs === null) {
          chunkByteMs = Math.round(performance.now() - startedAt);
          firstByteAt ??= performance.now();
        }
      }
      if (chunkByteMs === null) throw new Error("voix vide");
      emit({ kind: "tts", ok: true, firstByteMs: chunkByteMs, characters: chunk.length, error: null });
      app.recordAudioLatency({ session_id: context.sid, turn_index: context.turnIndex, direction: "out", t_tts_first_byte_ms: chunkByteMs,
        t_tts_total_ms: Math.round(performance.now() - startedAt), tts_text_len: chunk.length, metadata: { provider: "elevenlabs", load_test: true } });
      return true;
    } catch (error) {
      emit({ kind: "tts", ok: false, firstByteMs: chunkByteMs, characters: chunk.length, error: text(error) });
      return false;
    } finally { free(); }
  };
  return {
    push(segment: string) {
      for (const chunk of app.chunkTextForTTS(segment)) {
        characters += chunk.length;
        jobs.push(speak(chunk, previousText));
        previousText = chunk;
      }
    },
    finish: async () => { const results = await Promise.all(jobs); return { segments: results.length, failed: results.filter((ok) => !ok).length }; },
    get firstByteAt() { return firstByteAt; },
    get characters() { return characters; },
  };
}

/** The two image questions the page asks after a reply, at the measured share of turns. */
async function askImages(call: Call, reply: string, userMessage: string, turnIndex: number, sent: readonly unknown[]): Promise<void> {
  const videos = app.localizeVideoTexts(await app.getVideoTriggersCached().catch(() => []));
  const name = call.profile.displayName;
  const ask = (featureKey: string, maxTokens: number) => async (messages: never, options: { signal?: AbortSignal; timeoutMs: number }) =>
    (await app.callLLMWithUsage(messages, { model: app.getLLMSettings().LLM_MODEL_GM, temperature: 0, max_tokens: maxTokens, reasoning: false,
      disableReasoning: true, timeoutMs: options.timeoutMs, signal: options.signal, feature_key: featureKey, session_id: call.sid })).content;
  const jobs: Promise<unknown>[] = [];
  if (turnIndex % 5 < Math.round(5 * TURN_PROFILE.overlayShare)) {
    jobs.push(app.selectOverlayVideo({ replyText: reply, userMessage, characterName: name, timeoutMs: 4_000,
      candidates: app.selectEligibleVideos(videos, { currentCharacter: call.character, playedVideoIds: [] }).filter((video) => Boolean(video.video_url)),
      recentExchanges: app.recentOverlayExchanges(call.conversation, { userMessage, replyText: reply }),
    }, ask("prd4_overlay_video_selection", app.OVERLAY_SELECTOR_MAX_TOKENS) as never));
  }
  if (turnIndex % Math.round(1 / TURN_PROFILE.toldShare) === 0) {
    jobs.push(app.identifyToldMoment({ replyText: reply, userMessage, characterName: name, timeoutMs: 4_000,
      moments: app.storyMoments(videos, call.character, sent as never) }, ask("prd4_told_moment", app.TOLD_MOMENT_MAX_TOKENS) as never));
  }
  await Promise.allSettled(jobs);
}

interface Call {
  sid: string;
  character: Character;
  profile: NonNullable<Awaited<ReturnType<App["getCharacterRuntimeReadiness"]>>>;
  context: NonNullable<ReturnType<App["toCharacterExecutionContext"]>>;
  conversation: ConversationMessage[];
  snapshot: Awaited<ReturnType<App["readHandoffSnapshot"]>>;
  carry: App["EMPTY_GM_CARRY_OVER"];
  startedAt: number;
  background: Set<Promise<unknown>>;
}

/** Page behaviour: writes that do not hold the voice. Failures are counted, never thrown. */
function background(call: Call, stage: string, work: Promise<unknown>): void {
  const tracked: Promise<unknown> = work.catch((error) => {
    if (!stopRequested) emit({ kind: "player_error", stage, error: text(error) });
  }).finally(() => call.background.delete(tracked));
  call.background.add(tracked);
}

async function openSession(character: Character): Promise<string> {
  const sid = await app.createPRD4Session(null, character, {
    output_mode: "tts", active_character: character,
    resume_expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
  } as never);
  emit({ kind: "session", sessionId: sid });
  // The database may rewrite the environment of an anonymous session: read it back before anything is spent.
  const { data, error } = await app.supabase.from("sessions").select("environment_id" as never).eq("id", sid).single();
  try {
    if (error) throw new Error(`Environnement de la session non relu : ${error.message}`);
    assertLoadEnvironment((data as unknown as { environment_id: string }).environment_id);
  } catch (failure) {
    await app.endPRD4Session(sid, "load_test_refused", [], 0).catch(() => undefined);
    throw failure;
  }
  return sid;
}

async function playTurn(call: Call, turnIndex: number, userMessage: string): Promise<void> {
  const controller = new AbortController();
  turnAbort = controller;
  const { sid, character } = call;
  const turnId = app.createVoiceTurnId(sid, turnIndex);
  const runtime = app.getRuntimeContext();
  let fallback: string | null = null;
  let firstSegmentMs: number | null = null;
  let resolveDelivered!: (text: string) => void;
  let resolveReceipt!: (receipt: ResponseDeliveryReceipt | undefined) => void;
  const delivered = new Promise<string>((resolve) => { resolveDelivered = resolve; });
  const handoffDelivery = new Promise<ResponseDeliveryReceipt | undefined>((resolve) => { resolveReceipt = resolve; });

  // The player has just stopped speaking: every latency counts from here.
  const origin = performance.now();
  const telemetry = app.createVoiceTurnV2({ session_id: sid, turn_id: turnId, turn_index: turnIndex, character, environment_id: runtime.environmentId,
    context_type: runtime.contextType, input_mode: "hands_free", latency_origin: "transcript_final" }, origin, app.recordVoiceTurnV2);
  const voice = createVoice(call.profile.ttsVoiceId, { sid, turnId, turnIndex }, controller.signal);
  const base = { kind: "turn", turn: turnIndex } as const;
  try {
    call.conversation.push({ role: "user", content: userMessage, timestamp: Date.now() });
    const versionId = call.snapshot.orchestration_version_id;
    if (!versionId) throw new Error("Aucune version d'orchestration épinglée");
    const state = app.advanceHandoffTurn(call.snapshot.pending_handoff, { sessionId: sid, sourceCharacter: character, orchestrationVersionId: versionId, turnId, turnIndex });
    const write = app.writeOwnHandoffSnapshot(call.snapshot, state, [...call.conversation]).then((saved) => { call.snapshot = saved; return saved; });
    write.catch(() => controller.abort("handoff-write-failed"));
    const gate = app.createHandoffDeliveryGate<Parameters<Parameters<App["streamPRD4Turn"]>[1]>[0], typeof call.snapshot>(write, (event) => {
      if (event.type !== "segment") return;
      firstSegmentMs ??= Math.round(performance.now() - origin);
      voice.push(event.text);
    });
    gate.ready.catch(() => undefined);
    const guidance = app.selectGmGuidanceParts(call.carry);
    const speechState = app.selectGmSpeechState(call.carry);
    call.carry = app.gmCarryOverReducer(call.carry, { type: "turn_started" });
    let result: Awaited<ReturnType<App["streamPRD4Turn"]>>;
    try {
      result = await app.streamPRD4Turn({
        sessionId: sid, handoffDelivery, conversationHistory: call.conversation.slice(0, -1), userMessage, userRole: null,
        hasSeenFilm: playerId % 2 ? "vu" : "pas_vu", userPostureRaw: null, timeElapsedSeconds: Math.round((Date.now() - call.startedAt) / 1000),
        characterContext: call.context, triggeredVideoIds: [], gmGuidanceParts: guidance,
        gmTopicsCovered: app.selectTopicsCovered(call.carry), gmSpeechState: speechState,
        characterStateLogged: app.selectCharacterState(call.carry, character),
        sheetCompression: app.sheetCompressionFor(app.getSheetCompressionSettings(), character),
        playedSpeechStateRef: { current: null }, signal: controller.signal, responseDeadlineAt: origin + app.TURN_RESPONSE_DEADLINE_MS,
        turnId, turnIndex, onVoiceObservation: telemetry.observe, onServiceObserved: telemetry.service,
        onServerObserved: telemetry.server, onVersionsObserved: telemetry.versions, onGmObserved: telemetry.gm,
      }, (event) => gate.push(event), delivered);
      await gate.ready;
    } finally { gate.dispose(); }
    if (result.characterError) fallback = result.characterError;

    const images = askImages(call, result.maxResponse, userMessage, turnIndex, result.sentMemories ?? []);
    background(call, "images", images);
    const spoken = await voice.finish();
    const firstSoundMs = voice.firstByteAt === null ? null : Math.round(voice.firstByteAt - origin);
    // The reply is heard: about 15 characters per second from its first byte.
    const playbackEnd = (voice.firstByteAt ?? performance.now()) + (voice.characters / 15) * 1000;
    while (!stopRequested && performance.now() < playbackEnd) await sleep(100);

    const receipt: ResponseDeliveryReceipt = { turnId, turnIndex, character, intent: null, generated: result.maxResponse, delivered: result.maxResponse,
      uncertain: "", privateContinuation: "", status: "completed", scheduledSamples: null, playedSamples: null, sampleRate: null };
    call.conversation.push({ role: character, content: result.maxResponse, timestamp: Date.now(), delivery: receipt } as ConversationMessage);
    background(call, "reçu", app.persistDeliveryReceipt(sid, receipt));
    // A newer turn already wrote: the page ignores that refusal too.
    const persist = () => app.writeHandoffSnapshot(call.snapshot, app.parseHandoffState(call.snapshot.pending_handoff) ?? state, undefined, [...call.conversation])
      .catch((error) => { if (!(error instanceof app.HandoffConflictError)) throw error; });
    background(call, "conversation", persist());
    const gmStartedAt = performance.now();
    resolveDelivered(result.maxResponse);
    resolveReceipt(receipt);
    telemetry.finish("completed");
    app.recordVoiceTurnCompleted(app.buildVoiceTurnCompletedPayload({ session_id: sid, turn_id: turnId, turn_index: turnIndex, character, voice_modality: "micro_ouvert",
      user_message_len: userMessage.length, max_response_len: result.maxResponse.length,
      timings: { t_rag_total_ms: result.timings.rag_ms, t_max_llm_ms: result.timings.max_ms, ...(firstSoundMs === null ? {} : { t_turn_voice_ready_ms: firstSoundMs }) },
      tts: { provider: "elevenlabs", segments_count: spoken.segments, segments_played: spoken.segments - spoken.failed, segments_failed: spoken.failed },
      rag: { matches_count: result.ragMatches }, latency_origin: "transcript_final", had_error: firstSoundMs === null, error_type: firstSoundMs === null ? "tts" : null }));

    // Voice cut by the end of the test: not a failed turn.
    if (stopRequested && firstSoundMs === null) return;
    background(call, "gm", result.postTurnPromise.then((evaluation) => {
      const gmError = (evaluation as PRD4PostTurnDetailedResult).diagnostic?.error;
      const current = turnAbort === controller;
      call.carry = app.gmCarryOverReducer(call.carry, { type: "gm_post_turn", result: evaluation, current });
      emit({ ...base, ok: firstSoundMs !== null && fallback === null, firstSoundMs, firstSegmentMs, ragMs: result.timings.rag_ms, llmMs: result.timings.max_ms,
        gmMs: Math.round(performance.now() - gmStartedAt), ragMatches: result.ragMatches ?? null, fallback,
        error: firstSoundMs === null ? "aucun son" : gmError ? `gm : ${text(gmError)}` : null });
      return current && evaluation.labels ? persist() : undefined;
    }, (error) => {
      emit({ ...base, ok: false, firstSoundMs, firstSegmentMs, ragMs: result.timings.rag_ms, llmMs: result.timings.max_ms, gmMs: null,
        ragMatches: result.ragMatches ?? null, fallback, error: `gm : ${text(error)}` });
    }));
  } catch (error) {
    telemetry.finish(stopRequested ? "cancelled" : "failed");
    resolveDelivered(""); resolveReceipt(undefined);
    controller.abort("turn-failed");
    // A turn cut by the end of the test is not a failure of the platform.
    if (!stopRequested) emit({ ...base, ok: false, firstSoundMs: null, firstSegmentMs, ragMs: null, llmMs: null, gmMs: null, ragMatches: null, fallback, error: text(error) });
    if (!stopRequested) call.snapshot = await app.readHandoffSnapshot(sid);
  }
}

async function runTier(tier: number, minutes: number, delayMs: number, witness: boolean): Promise<void> {
  stopRequested = false;
  const random = seededRandom(tier * 1000 + playerId);
  const character: Character = playerId % 2 ? "max" : "emma";
  await sleep(delayMs);
  if (stopRequested) return;
  const sid = await openSession(character);
  let call: Call | null = null;
  const openedAt = Date.now();
  let reason = "load_test_done";
  try {
    const seat = await app.acquireConversationSeat(sid, false, { stationCode: null });
    emit({ kind: "seat", witness, granted: seat.granted, reason: seat.reason, occupancy: seat.occupancy });
    if (!seat.enforced) {
      send({ type: "fatal", error: `Places simultanées non appliquées (${seat.reason}) : le réglage de sandbox-ulrich n'est pas actif.` });
      return;
    }
    if (witness || seat.granted === null) { reason = seat.granted === null ? "seats_full" : reason; return; }

    const profile = await app.getCharacterRuntimeReadiness(character);
    const context = app.toCharacterExecutionContext(profile);
    if (!profile?.ready || !context) throw new Error(`Fiche de ${character} non prête`);
    if (profile.ttsProvider !== "elevenlabs") throw new Error(`Voix ${profile.ttsProvider} non prévue par l'essai (ElevenLabs attendu)`);
    await app.updatePRD4Onboarding(sid, { has_seen_film: playerId % 2 ? "vu" : "pas_vu" });
    call = { sid, character, profile, context, conversation: [], snapshot: await app.readHandoffSnapshot(sid),
      carry: app.EMPTY_GM_CARRY_OVER, startedAt: Date.now(), background: new Set() };
    const endAt = openedAt + minutes * 60_000;
    const lines = PLAYER_LINES[character];
    for (let turn = 1; !stopRequested && Date.now() < endAt; turn += 1) {
      // Listening token, then the time the player takes to speak.
      background(call, "jeton d'écoute", app.getDeepgramToken());
      await sleep(3_000 + random() * 5_000);
      if (stopRequested) break;
      await playTurn(call, turn, lines[(turn - 1) % lines.length]);
    }
    // Stopped: no waiting for the background writes, the seat comes first.
    const drained = Date.now() + (stopRequested ? 0 : 20_000);
    while (call.background.size && Date.now() < drained) await sleep(100);
    if (stopRequested) reason = "load_test_stopped";
  } finally {
    turnAbort = null;
    await app.releaseConversationSeat("load_test");
    await app.endPRD4Session(sid, reason, call?.conversation ?? [], Math.round((Date.now() - openedAt) / 1000));
  }
}

process.on("message", (message: ToPlayer) => {
  if (message.type === "init") {
    playerId = message.player;
    init(message.invitationId, message.code).then((environment) => send({ type: "ready", environment }),
      (error) => send({ type: "init_failed", error: text(error) }));
  } else if (message.type === "start") {
    tierRunning = runTier(message.tier, message.minutes, message.delayMs, message.witness).catch((error) => {
      const reason = text(error);
      if (/^Environnement/.test(reason)) send({ type: "fatal", error: reason });
      else emit({ kind: "player_error", stage: "partie", error: reason });
    }).finally(() => { tierRunning = null; send({ type: "done", tier: message.tier }); });
  } else if (message.type === "stop") {
    stopRequested = true;
    turnAbort?.abort("load-test-stop");
  } else if (message.type === "exit") {
    leave();
  }
});
/** Leaves once the running tier has released its seat and closed its session (15 s at most). */
function leave(): void {
  stopRequested = true;
  turnAbort?.abort("load-test-stop");
  const done = tierRunning ?? Promise.resolve();
  void Promise.race([done, sleep(15_000)]).finally(() => process.exit(0));
}
// The orchestrator is gone (window closed): free the seat, then leave.
process.on("disconnect", leave);
// Ctrl+C reaches the whole group: the orchestrator decides, the player only obeys its messages.
process.on("SIGINT", () => {});
process.on("unhandledRejection", (error) => { if (!stopRequested) emit({ kind: "player_error", stage: "non rattrapée", error: text(error) }); });

loadApp().then((loaded) => { app = loaded; send({ type: "loaded" }); }, (error) => { send({ type: "init_failed", error: text(error) }); });

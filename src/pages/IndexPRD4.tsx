import { joinGuidanceParts, type GmGuidancePart } from '@/services/gmSpeechGuidance';
import { rebuildCharacterStates, type StateLevels } from '@/services/characterState';
import { HandoffCoordinator, prepareCharacterHandoff, finalizeCharacterHandoff, completedCallExchanges, needsHandoffPreparation, handoffFinalizationMode, handoffFinalizationStep, HANDOFF_DEPENDENCY_TIMEOUT_MS } from '@/services/handoffCoordinator';
import { createVoiceTurnV2, handleVoiceInputError, type AvatarCueObservation, type ServiceObservation, type VoiceObserver } from "@/services/voiceTurnTelemetryV2";
import { renderWithVideoLatency, splitOutputLatency } from "@/services/streamingAvatar/latency";
import type { AvatarVideoFit, VideoLatencyObservation } from "@/services/streamingAvatar/types";
import type { AvatarLineFeed } from "@/services/streamingAvatar/avatarAudioBridge";
import { chooseOutputStreamMode, createStreamedOutputSink, type StreamedOutputSink } from "@/services/streamedOutputSink";
import { getRuntimeContext } from "@/services/environmentContext";
/**
 * IndexPRD4 — Nouveau parcours (mai 2026).
 *
 * Phase 3 : Max contextualisé (résumé du rôle joueur injecté), conversation
 * réelle STT + TTS via TTSQueue, GM post-turn PRD4 en void (jamais bloquant).
 * Fin de session : durée admin OU clôture naturelle du GM après le seuil minimum.
 */
import { createLocalSpeechDetector } from "@/services/localSpeechDetection";
import { generateSpeech } from "@/services/tts";
import { playAudioBlobRobust } from "@/services/audioPlayback";
import { GM_CODE_VERSION } from "@/agents/gameMasterPRD4";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useExperienceState } from "@/hooks/useExperienceState";
import type { AudioState, ConversationMessage, FilmAnswer } from "@/types";
import { identifyUser, trackEvent } from "@/services/posthogService";
import { prepareStreamedVoiceTurn } from "@/services/streamedVoiceTurn";
import { persistDeliveryReceipt } from "@/services/sessionConversationMemory";
import { getActiveProviderId } from "@/services/tts/providerSettings";
import { advanceHandoffTurn, parseHandoffState, restoreHandoffOffer, revokeHandoff, type HandoffState } from '@/services/characterHandoffState';
import { readHandoffSnapshot, writeHandoffSnapshot, revalidateHandoffCall, HandoffConflictError, type HandoffSnapshot } from '@/services/sessionHandoff';
import { heardPrefix, type ResponseDeliveryReceipt } from "@/services/responseDelivery";
import { processPRD4Turn, streamPRD4Turn, type PRD4StreamEvent } from "@/services/prd4Orchestrator";
import { EMPTY_SHEET_COMPRESSION, getSheetCompressionSettings, sheetCompressionFor, type SheetCompressionSettings } from "@/services/characterSheetCompression";
import {
  createPRD4Session,
  endPRD4Session,
  fetchSessionLocale,
  recordPRD4EffectiveSettings,
  updatePRD4Onboarding,
  updatePRD4ExperienceState,
  updatePRD4StreamingAvatar,
} from "@/services/prd4Session";
import {
  createConfiguredSTT,
  getSTTProvider,
  prefetchGamilabSDK,
  type STTSession,
} from "@/services/stt";
import type { TTSProviderId } from "@/services/tts/types";
import { derivePerformanceIntent, logPerformanceIntent, pacingEntryFor, pacingFromHistory, recordPacing, type PacingEntry, type PerformanceIntent } from "@/services/tts/performanceIntent";
import { getSpeechPerformanceSettings, loadSpeechPerformanceSettings } from '@/services/tts/speechPerformanceSettings';
import { getAudioContextState, installAudioGestureUnlock, unlockAudioPlayback } from "@/services/audioPlayback";
import { disableScreenWakeLock, enableScreenWakeLock } from "@/services/screenWakeLock";
import { describeMicStartError } from "@/services/micStartError";
import {
  getGameplaySettings,
  getLLMSettings,
  loadGameplaySettingsFromDB,
  getQuestionnaireQuestionsSettings,
  loadQuestionnaireQuestionsSettingsFromDB,
  type GameplaySettings,
  type QuestionnaireQuestionsSettings,
} from "@/services/settingsService";
import { withTimeout } from "@/services/asyncUtils";
import {
  CINEMATIC_IDLE,
  CINEMATIC_OVERLAY_REVEAL_MS,
  CINEMATIC_OVERLAY_START_DEADLINE_MS,
  OVERLAY_MIN_REMAINING_SPEECH_MS,
  cinematicDroppedBeforePlayback,
  cinematicHoldsInput,
  cinematicInterruptRunning,
  cinematicOverlayActive,
  cinematicOverlayVisible,
  cinematicPhaseDurationMs,
  cinematicPresentationFrom,
  cinematicShowsVideo,
  estimatedRemainingSpeechMs,
  overlayHasTimeToShow,
  overlayVideoVolume,
  cinematicSilencedOnPhone,
  cinematicTransitionStep,
  cinematicVeilOpacity,
  cinematicVeilTransitionMs,
  type CinematicTransitionEvent,
  type CinematicTransitionState,
} from "@/services/cinematicTransition";
import {
  OVERLAY_SELECTOR_MAX_TOKENS,
  orderOverlayCandidates,
  overlaySelectionTimeoutMs,
  recentOverlayExchanges,
  selectOverlayVideo,
} from "@/services/overlayVideoSelector";
import { callLLMWithUsage } from "@/services/openRouterLLM";
import { holdMicrophone, type MicHold } from "@/services/micHold";
import {
  buildVoiceTurnCompletedPayload,
  createVoiceTurnId,
  recordVoiceTurnCompleted,
  recordVoiceTurnV2,
} from "@/services/voiceTelemetry";
import { useTimer } from "@/hooks/useTimer";
import { toast } from "@/hooks/use-toast";
import LatencyOverlay from "@/components/LatencyOverlay";
import {
  useLatencyInstrumentation,
  useLatencyOverlayEnabled,
  type LatencySegmentEvent,
} from "@/hooks/useLatencyOverlay";
import {
  getConfiguredLLMServiceInfo,
  getConfiguredRAGServiceInfo,
  getConfiguredSTTServiceInfo,
  getConfiguredTTSServiceInfo,
  latencyServiceLabel,
} from "@/services/latencyServiceMetadata";
import {
  AvatarRenderError,
  createResponseOutput,
  getOutputSettings,
  getStreamingAvatarSettings,
  LocalTTSOutput,
  type OutputSettings,
  type ResponseOutput,
  type ResponseOutputResult,
  type StreamingAvatarConnectionState,
  type StreamingAvatarSettings,
} from "@/services/streamingAvatar";

import WelcomeScreen from "@/components/prd4/WelcomeScreen";
import {
  getLocaleServices,
  getLocaleSettings,
  getSessionLocale,
  openLocales,
  readRememberedLocale,
  rememberLocaleChoice,
  resolveLocaleVoice,
  resolveSessionLocale,
  setSessionLocale,
  type Locale,
} from "@/services/locale";
import FilmQuestionScreen from "@/components/prd4/FilmQuestionScreen";
import TransitionScreen from "@/components/prd4/TransitionScreen";
import CharacterSelectScreen from "@/components/prd4/CharacterSelectScreen";
import CallingMaxScreen from "@/components/prd4/CallingMaxScreen";
import ConversationScreen from "@/components/prd4/ConversationScreen";
import { conversationLayoutFor, touchFirstFor } from "@/services/callOutputMode";
import { leavesAvatarRoom, resolveCallVideo } from "@/services/callVideoRouting";
import { avatarConnectBudgetMs } from "@/services/streamingAvatar/settings";
import { getDeviceClass } from "@/services/deviceClass";
import { effectiveSmartphoneVideoMode, smartphonePanStartFrom } from "@/services/videoFraming";
import { deviceServicesReady, resolveDeviceVoice } from "@/services/deviceServices";
import { getCharacterVoices } from "@/services/tts/characterVoices";
import { ensureExperienceSettings, startExperienceSettingsLoad } from "@/services/experienceSettings";
import { describeCurrentEffectiveVoice } from "@/services/effectiveVoiceCurrent";
import { buildSessionEffectiveSettings } from "@/services/sessionEffectiveSettings";
import QuestionnaireScreenPRD4 from "@/components/prd4/QuestionnaireScreenPRD4";
import ConversationalQuestionnaire from "@/components/prd4/ConversationalQuestionnaire";
import { buildSessionContext } from "@/services/conversationalQuestionnaire";
import { requestQuestionnaireFollowUp } from "@/services/conversationalFollowUpClient";
import { requestQuestionnaireScore } from "@/services/conversationalScoreInferenceClient";
import ThanksScreen from "@/components/ThanksScreen";
import { requestGamiwaysNews } from "@/services/newsletterSubscribe";
import GumletVideoPlayer, { type GumletVideoPlayerHandle } from "@/components/GumletVideoPlayer";
import {
  saveConversationalQuestionnaire,
  savePRD4Questionnaire,
  createConversationalNotionSync,
  type ConversationalNotionSync,
  syncPRD4QuestionnaireToNotion,
} from "@/services/prd4Questionnaire";
import { getVideoTriggersCached, type VideoTriggerRow } from "@/services/videoTriggerService";
import { countPlayedExtracts, selectEligibleVideos } from "@/services/videoEligibility";
import {
  buildExtractPostVideoContext,
  EXTRACT_SELECTOR_MAX_TOKENS,
  extractDecisionBlockedReason,
  extractPresentation,
  extractSelectionTimeoutMs,
  extractUsability,
  orderExtractCandidates,
  selectExtract,
  selectExtractCandidates,
  type ExtractVideo,
} from "@/services/extractSelection";
import { videoDecisionJournal } from "@/services/videoDecisionLog";
import { buildPostVideoContext, formatWatchedVideos, rememberWatchedVideo, watchedVideoFrom, type WatchedVideo } from "@/services/watchedVideoMemory";
import { experiencePathFromFilmAnswer } from "@/services/experienceFrame";
import {
  loadVideoTriggerSettingsFromDB,
  loadExtractSettingsFromDB,
  extractDefaults,
  type ExtractSettings,
  videoTriggerDefaults,
  type VideoTriggerSettings,
} from "@/services/settingsService";
import type { QuestionnaireConversationalData, QuestionnaireConversationalProgress, QuestionnairePRD4Answers, QuestionnairePRD4Data, UserPosture } from "@/types";
import { ensureGameAuth, isCurrentUserAdmin, isGameCaptchaEnabled, isGameSecurityEnabled } from "@/services/gameAuth";
import {
  getPrivacyPreferences,
  isPrivacyNoticeEnabled,
  savePrivacyPreferences,
  type PrivacyPreferences,
} from "@/services/privacyConsent";
import {
  getSessionMinimumClosureSeconds,
  normalizeSessionDurationSeconds,
  TURN_FIRST_AUDIO_DEADLINE_MS,
  TURN_RESPONSE_DEADLINE_MS,
} from "@/config/experienceRuntime";
import {
  pauseConversationTraceSync,
  prewarmConversationTraceOutbox,
  resumeConversationTraceSync,
} from "@/services/conversationTraceOutbox";
import {
  getPassiveVoiceNetworkObservation,
  recordPassiveVoiceNetworkObservation,
} from "@/services/networkDiagnostics";
import {
  fetchResumablePRD4Session,
  latestPostTurnForCharacter,
  type ResumablePRD4Session,
} from "@/services/sessionConversationMemory";
import { withLegacyCallMarker, callTime, currentCall, newCall, sourceCallId, freshCallState, closedCallHistory,
  TECHNICAL_RESUME_SECONDS, savePendingCallClose, readPendingCallClose, clearPendingCallClose, canApplyPendingClose } from '@/services/callCycle';
import { resolveResumeTimerWindow } from "@/services/resumeTimer";
import { DEFAULT_DIRECTOR_CONFIG, fetchPinnedDirectorRuntime, getCharacterRuntimeReadiness, type CharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import {
  guardCharacterResponse,
  responseClaimsForeignIdentity,
  toCharacterExecutionContext,
  type CharacterExecutionContext,
} from "@/services/characterIdentityGuard";
import { appendExperienceEvent, applyTopicHandoffFallback, validateDirectorDecision, type GuardedDirectorDecision } from "@/services/experienceDirector";
import type { ExperienceDirectorDecisionV1, PRD4PostTurnEvaluation, RuntimeCharacter } from "@/types";
import { createAcousticInterruptionController, recognizedWordsChanged, withoutRejectedPrefix, endOfSpeechDelayMs, normalizeHandsFreeSettings, shouldBargeIn, type HandsFreeVoiceSettings } from "@/services/handsFreeVoice";
import { createMicRecoveryPolicy, isMicSilentlyDead, MIC_WATCHDOG_STRIKES } from "@/services/handsFreeRecovery";
import { characterRecallGreeting, characterHandoffGreeting, characterRecoveryLine, createInitialGreetingSelector, greetingDelivery } from '@/services/characterConversationContinuity';
import {
  buildSwitchRequestGuidance,
  characterDisplayName,
  detectPlayerSwitchRequest,
  continueCancelledPlayerTurn, playerUtteranceSinceLastReply,
  hasSpokenWithCharacter,
  inferSpokenWith,
  lastHandoffUserTurn,
  sliceConversationForCharacter,
  tagSpokenWith,
  type CharacterHandoffOffer,
} from "@/services/characterConversation";

/** Longest extra wait for the player to stop audibly speaking before the turn is closed. */
const END_OF_SPEECH_VOICE_HOLD_MAX_MS = 4_000;


const TEASER_VIDEO_URL = "https://video.gumlet.io/673f29f4a5e1bf70aa645cb7/6acc8341689a80cf2e4a427d/main.m3u8";
/** Microphone kept open this long after a cinematic, while hands-free capture reopens it. */
const MIC_HOLD_RELEASE_DELAY_MS = 6_000;

/**
 * Character profile with this device's speech engine and voice (admin
 * Expérience › Appareils, voice from the TTS Config catalogue); unchanged when
 * the device keeps the character's voice.
 */
async function getCharacterRuntimeProfile(character: "max" | "emma"): Promise<CharacterRuntimeReadiness | null> {
  const [profile, services] = await Promise.all([getCharacterRuntimeReadiness(character), deviceServicesReady()]);
  if (!profile) return null;
  const device = getDeviceClass();
  const catalogue = getCharacterVoices();
  // Lot M2: engine and voice of the session language (device × language → language), over the device choice.
  return resolveLocaleVoice(
    resolveDeviceVoice(profile, character, services[device], catalogue),
    character, device, getSessionLocale(), getLocaleServices(), catalogue,
  );
}

function asTTSProviderId(value: string | null | undefined): TTSProviderId | null {
  return value === "elevenlabs" || value === "inworld" || value === "fish" || value === "gradium" || value === "cartesia" ? value : null;
}

const IndexPRD4 = () => {
  const {
    state,
    setPhase,
    setFilmAnswer,
    markTeaserSeen,
    setAudioState,
    addMessage,
    removeLastMessage,
    incrementPttError,
    endExperience,
    reset,
    setLastUserLabels,
    restoreConversation,
    setSelectedCharacter,
  } = useExperienceState();

  const phaseRef = useRef(state.phase);
  phaseRef.current = state.phase;
  const [userSubtitle, setUserSubtitle] = useState("");
  const [maxSubtitle, setMaxSubtitle] = useState("");
  const [resumableSession, setResumableSession] = useState<ResumablePRD4Session | null>(null);
  // Session language (multilingual lot M1): resolved at the welcome screen, fixed at session start.
  const [localeOptions, setLocaleOptions] = useState<Locale[]>(() => [getSessionLocale()]);
  const [selectedLocale, setSelectedLocale] = useState<Locale>(() => getSessionLocale());
  const localePickedRef = useRef(false);
  const [technicalExpiresAt, setTechnicalExpiresAt] = useState<number | null>(null);
  const [resumeLoading, setResumeLoading] = useState(true);
  const [privacyPreferences, setPrivacyPreferences] = useState<PrivacyPreferences | null>(() => getPrivacyPreferences());
  const initialSessionDuration = normalizeSessionDurationSeconds(getGameplaySettings().TIMEOUT_SECONDS);
  const [sessionDurationSeconds, setSessionDurationSeconds] = useState(initialSessionDuration);
  const latencyOverlayEnabled = useLatencyOverlayEnabled();
  const {
    segments: latencySegments,
    currentTurn: latencyCurrentTurn,
    startTurn: startLatencyTurn,
    startSegment: startLatencySegment,
    endSegment: endLatencySegment,
    addCompletedSegment: addCompletedLatencySegment,
  } = useLatencyInstrumentation(latencyOverlayEnabled);

  // Refs pour pipeline conversation
  const sttRef = useRef<STTSession | null>(null);
  // Mains libres : micro ouvert en continu, fin de parole sur silence, interruption.
  const handsFreeSettingsRef = useRef<HandsFreeVoiceSettings>(normalizeHandsFreeSettings(getGameplaySettings().VOICE_HANDS_FREE));
  const incrementalOutputEnabledRef = useRef(getGameplaySettings().VOICE_INCREMENTAL_OUTPUT === true);
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(handsFreeSettingsRef.current.enabled);
  const [handsFreeListening, setHandsFreeListening] = useState(false);
  const handsFreeListeningRef = useRef(false);
  const handsFreeTimerRef = useRef<number | null>(null);
  const handsFreeFinalizingRef = useRef(false);
  /** User message whose turn was cancelled by the player speaking on, before any reply was heard. */
  const cancelledPlayerTurnRef = useRef<number | null>(null);
  const handsFreeBlockedRef = useRef(false);
  const handsFreeTranscriptRef = useRef<((text: string, isFinal: boolean) => void) | null>(null);
  const lastCharacterTextRef = useRef("");
  const streamedVoiceRef = useRef<ReturnType<typeof prepareStreamedVoiceTurn> | null>(null);
  const acousticRef = useRef<ReturnType<typeof createAcousticInterruptionController> | null>(null);
  const voiceHoldStartRef = useRef(0);
  const detectorRef = useRef<Awaited<ReturnType<typeof createLocalSpeechDetector>>>(null);
  const acousticVoiceRef = useRef(false);
  const lastTranscriptRef = useRef("");
  const discardedPrefixRef = useRef("");
  const confirmedTextRef = useRef("");
  const activeVoiceTelemetryRef = useRef<ReturnType<typeof createVoiceTurnV2> | null>(null);
  // From the frozen device class: smartphones get the voice call screen, unless
  // "Services par appareil" connects the live avatar (set when the call starts).
  const [conversationLayout, setConversationLayout] = useState(() => conversationLayoutFor(getDeviceClass()));
  const [touchFirst] = useState(() => touchFirstFor(getDeviceClass()));
  const rescueRef = useRef(new Map<RuntimeCharacter, { text: string; blob: Blob }>());
  const lastRescueRef = useRef(new Map<RuntimeCharacter, string>());
  const rescuePendingRef = useRef(new Set<RuntimeCharacter>());
  const preloadRescueRef = useRef<(character: RuntimeCharacter, voiceId?: string, providerId?: TTSProviderId) => void>(() => {});
  const handsFreeNeedsRearmRef = useRef(false);
  const handoffMicResumeRef = useRef(false);
  const rearmHandsFreeRef = useRef<() => Promise<void>>(async () => {});
  // Reprise automatique du micro : la conversation reste intacte, seul le flux STT est rouvert.
  const micRecoveryRef = useRef(createMicRecoveryPolicy());
  const micRecoveryTimerRef = useRef<number | null>(null);
  const handsFreeStartingRef = useRef(false);
  const micGaveUpRef = useRef(false);
  const scheduleMicRecoveryRef = useRef<(reason: string) => boolean>(() => false);
  const rescueLifetimeRef = useRef(new AbortController());
  preloadRescueRef.current = (character, voiceId, providerId) => {
    if (endedRef.current || rescueRef.current.has(character) || rescuePendingRef.current.has(character)) return;
    if (rescueLifetimeRef.current.signal.aborted) rescueLifetimeRef.current = new AbortController();
    const lifetime = rescueLifetimeRef.current;
    rescuePendingRef.current.add(character);
    const previous = lastRescueRef.current.get(character);
    const history = previous ? [...conversationRef.current, { role: character, content: previous, timestamp: Date.now(), spokenWith: character }] : conversationRef.current;
    const text = characterRecoveryLine(character, history);
    void generateSpeech(text, { characterKey: character, voiceId, providerId, signal: lifetime.signal })
      .then(blob => { if (!lifetime.signal.aborted) rescueRef.current.set(character, { text, blob }); }).catch(() => {})
      .finally(() => rescuePendingRef.current.delete(character));
  };

  const responseOutputRef = useRef<ResponseOutput | null>(null);
  const outputSettingsRef = useRef<OutputSettings>(getOutputSettings());
  const avatarSettingsRef = useRef<StreamingAvatarSettings>(getStreamingAvatarSettings());
  const outputSettingsLoadRef = useRef<Promise<[OutputSettings, StreamingAvatarSettings]> | null>(null);
  const callGenerationRef = useRef(0);
  const openingCommitRef = useRef<Promise<HandoffSnapshot> | null>(null);
  const gridCallRef = useRef(false);
  const gridSelectionLockRef = useRef(false);
  const closeWriteRef = useRef<Promise<void> | null>(null);
  const [callSaveIssue, setCallSaveIssue] = useState<string | null>(null);
  const callPreparationRef = useRef<Promise<void> | null>(null);
  const expectedAvatarTextRef = useRef(new Map<string, string>());
  const avatarConnectStartedAtRef = useRef<number | null>(null);
  const avatarFirstFrameAtRef = useRef<number | null>(null);
  const avatarFirstSpeechAtRef = useRef<number | null>(null);
  const [streamingAvatarActive, setStreamingAvatarActive] = useState(false);
  /** Character the video room was opened for: only that one is shown and voiced in it. */
  const [avatarRoomCharacter, setAvatarRoomCharacter] = useState<RuntimeCharacter>("max");
  const avatarRoomCharacterRef = useRef<RuntimeCharacter>("max");
  const [streamingAvatarState, setStreamingAvatarState] =
    useState<StreamingAvatarConnectionState>("inactive");
  const [avatarVideoFit, setAvatarVideoFit] = useState<AvatarVideoFit>("cover");
  const sttLatencySegmentRef = useRef<string | null>(null);
  const pttFinalizingRef = useRef(false);
  const turnInputReadyAtRef = useRef<number | null>(null);
  const inputTelemetryRef = useRef<ReturnType<typeof createVoiceTurnV2> | null>(null);
  const turnLatencyOriginRef = useRef<"ptt_finalized" | "transcript_final">("transcript_final");
  const selectedEncounterFrameRef = useRef<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const diagnosticTraceRequestedRef = useRef(
    new URLSearchParams(window.location.search).get("diagnostic") === "full",
  );
  const diagnosticTraceEnabledRef = useRef(false);
  /** Compression de la fiche lot 1 — levels pinned while the call is prepared. */
  const sheetCompressionRef = useRef<SheetCompressionSettings>(EMPTY_SHEET_COMPRESSION);
  const conversationRef = useRef<ConversationMessage[]>([]);
  const isProcessingRef = useRef(false);
  const processingWatchdogRef = useRef<number | null>(null);
  const activeTurnControllerRef = useRef<AbortController | null>(null);
  const activeOutputControllerRef = useRef<AbortController | null>(null);
  const initialGreetingRef = useRef<AbortController | null>(null);
  const selectInitialGreetingRef = useRef(createInitialGreetingSelector());
  const activeTurnSequenceRef = useRef(0);
  const endedRef = useRef(false);
  const userRoleRef = useRef(state.userRoleProfile);
  userRoleRef.current = state.userRoleProfile;
  const promptVersionsRef = useRef<Record<string, string>>({});
  const hasSeenFilmRef = useRef(state.hasSeenFilm);
  hasSeenFilmRef.current = state.hasSeenFilm;
  const userPostureRef = useRef<UserPosture | null>(state.userPosture);
  userPostureRef.current = state.userPosture;
  const turnLatenciesRef = useRef<number[]>([]);
  const sessionDurationRef = useRef<number>(0);
  const configuredSessionDurationRef = useRef<number>(initialSessionDuration);
  const showQuestionnaireRef = useRef(getGameplaySettings().SHOW_QUESTIONNAIRE);
  // PRD4 form unless the admin chose the conversational questionnaire (lot 2).
  const questionnaireModeRef = useRef(getGameplaySettings().QUESTIONNAIRE_MODE);
  const gameplaySettingsLoadRef = useRef<Promise<GameplaySettings> | null>(null);
  const triggeredVideoIdsRef = useRef<string[]>([]);
  const lastVideoTurnRef = useRef<number>(-Infinity);
  const videoTriggerSettingsRef = useRef<VideoTriggerSettings>(videoTriggerDefaults);
  // Film extracts: own settings, own spacing, own pending decision (never mixed with the cinematics').
  const extractSettingsRef = useRef<ExtractSettings>(extractDefaults);
  const lastExtractTurnRef = useRef<number>(-Infinity);
  const extractMetaRef = useRef<{ videoId: string; question: string; previousLastExtractTurn: number } | null>(null);
  const pendingPostVideoContextRef = useRef<string | null>(null);
  // Lot 5 : vidéos vues pendant la page de jeu, dans l'ordre (ni GM ni personnage ne les oublient).
  const watchedVideosRef = useRef<WatchedVideo[]>([]);
  // Boucle GM→Max : guidance produite par le post-tour N, consommée au tour N+1.
  // Origin is kept so the GM speech guidance switch withholds only the GM advice.
  const pendingGmGuidanceRef = useRef<GmGuidancePart | null>(null);
  const pendingSpeechStateRef = useRef<string | null>(null);
  const pendingEmotionalStateRef = useRef<string | null>(null);
  /** Lot D: evolved state radar per character, validated at each post-turn (never read from a late result). */
  const characterStateRef = useRef<Record<string, StateLevels>>({});
  const gmTopicsCoveredRef = useRef<string[]>([]);
  const activeCharacterRef = useRef<RuntimeCharacter>("max");
  const activeCharacterContextRef = useRef<CharacterExecutionContext | null>(null);
  const startingCharacterRef = useRef<RuntimeCharacter>("max");
  // Conversational questionnaire session context: call mode resolved at call start, and
  // whether the avatar fell back to voice-only. Read at the end, never asked.
  const callModeRef = useRef<{ mode: "streaming_avatar" | "tts"; avatarFallback: boolean }>({ mode: "tts", avatarFallback: false });
  const activeVoiceIdRef = useRef<string | null>(null);
  const activeTTSProviderIdRef = useRef<TTSProviderId | null>(null);
  const handoffCountRef = useRef(0);
  const handoffCoordinatorRef = useRef(new HandoffCoordinator());
  const [handoffIssue, setHandoffIssue] = useState<{ phase: 'preparing' | 'error'; reason: string; retryText: string; reload?: boolean } | null>(null);
  const handoffSnapshotRef = useRef<HandoffSnapshot | null>(null);
  const handoffWriteRef = useRef<Promise<HandoffSnapshot> | null>(null);
  const persistHandoffChange = useCallback((...args: Parameters<typeof writeHandoffSnapshot>) => {
    const write = writeHandoffSnapshot(...args);
    handoffWriteRef.current = write;
    void write.finally(() => { if (handoffWriteRef.current === write) handoffWriteRef.current = null; }).catch(() => {});
    return write;
  }, []);
  const handoffPhaseRef = useRef<'none' | 'validating' | 'calling' | 'switching' | 'completed' | 'failed' | 'declined' | 'revoked'>('none');
  const [handoffPortraits, setHandoffPortraits] = useState<Partial<Record<RuntimeCharacter, string | null>>>({});
  const [handoffOffer, setHandoffOffer] = useState<CharacterHandoffOffer | null>(null);
  const handoffOfferRef = useRef<CharacterHandoffOffer | null>(null);
  const acceptedHandoffRef = useRef<CharacterHandoffOffer | null>(null);
  const setCurrentHandoffOffer = useCallback((offer: CharacterHandoffOffer | null) => {
    handoffOfferRef.current = offer;
    setHandoffOffer(offer);
  }, []);
  const [handoffCalling, setHandoffCalling] = useState(false);
  const [handoffInputLocked, setHandoffInputLocked] = useState(false);
  const [handoffCallingTarget, setHandoffCallingTarget] = useState<RuntimeCharacter>("emma");
  const handoffCallingRef = useRef(false);
  const approvedCallingTargetRef = useRef<RuntimeCharacter | null>(null);
  const handoffAttemptIdRef = useRef<string | null>(null);
  const [approvedCallingTarget, setApprovedCallingTarget] = useState<RuntimeCharacter | null>(null);
  const [submittingQuestionnaire, setSubmittingQuestionnaire] = useState(false);
  /** A Gamiways news request reached Memoways: the thanks screen asks to confirm by email. */
  const [newsletterRequested, setNewsletterRequested] = useState(false);
  const requestNews = useCallback((email: string | undefined, optIn: boolean) => {
    void requestGamiwaysNews({ email, optIn }).then((result) => {
      if (result === "requested") setNewsletterRequested(true);
      if (result !== "skipped") trackEvent("newsletter_gamiways_request", { result });
    });
  }, []);
  const [activeVideo, setActiveVideo] = useState<VideoTriggerRow | null>(null);
  const activeVideoRef = useRef(activeVideo);
  activeVideoRef.current = activeVideo;
  const [teaserPlayerReady, setTeaserPlayerReady] = useState(false);
  const [activePortraitUrl, setActivePortraitUrl] = useState<string | null>(null);
  // Chrono onboarding (mesure du time-to-first-Max-response)
  const onboardingStartedAtRef = useRef<number | null>(null);
  const firstMaxResponseAtRef = useRef<number | null>(null);
  const cinematicPlayerRef = useRef<GumletVideoPlayerHandle | null>(null);
  // Lot 3b: a validated cinematic waits for the reply to end, holds player input
  // from its announcement on, then fades through black (see cinematicTransition).
  const [cinematic, setCinematic] = useState<CinematicTransitionState<VideoTriggerRow>>(CINEMATIC_IDLE);
  const cinematicRef = useRef<CinematicTransitionState<VideoTriggerRow>>(CINEMATIC_IDLE);
  const cinematicMetaRef = useRef<{ turnId: string; turnIndex: number; reason: string | null; confidence: number | null;
    orchestrationVersionId: string | null; previousLastVideoTurn: number } | null>(null);
  // Voice pacing (emotions lot 1, 27 Nov 2026): rendered intensity history per character,
  // so a reply climbs one step at most and flares up at most once per outburst window.
  const pacingHistoryRef = useRef(new Map<string, PacingEntry[]>());
  const pacingKey = (character: string) => `${sessionIdRef.current ?? "local"}:${character}`;
  const pacingFor = (character: string, turnId?: string | null) =>
    pacingFromHistory(pacingHistoryRef.current.get(pacingKey(character)) ?? [], turnId);
  const rememberReplyPacing = (character: string, turnId: string | null | undefined, intent: PerformanceIntent) => {
    const key = pacingKey(character);
    const entry = pacingEntryFor(turnId ?? `local-${Date.now()}`, intent);
    pacingHistoryRef.current.set(key, recordPacing(pacingHistoryRef.current.get(key) ?? [], entry));
  };
  const audioStateRef = useRef<AudioState>(state.audioState);
  audioStateRef.current = state.audioState;
  // Avatar listening posture while the microphone is open; Ava keeps the audio (never published).
  const playerSpeaking = state.audioState === "user_speaking" || state.audioState === "user_finalizing";
  useEffect(() => {
    try { responseOutputRef.current?.setListening?.(playerSpeaking); } catch { /* cosmetic */ }
  }, [playerSpeaking]);
  const dispatchCinematicRef = useRef<(event: CinematicTransitionEvent<VideoTriggerRow>, reason?: string) => void>(() => {});



  // Timer piloté par le réglage admin TIMEOUT_SECONDS, fin auto à 0.
  const handleTimeout = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    void finalizeAndEnd("timeout_configured_duration");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const timer = useTimer(sessionDurationSeconds, handleTimeout);
  const timerRef = useRef(timer);
  timerRef.current = timer;

  // PostHog : phase tracking
  useEffect(() => {
    trackEvent("prd4_phase_changed", { phase: state.phase });
  }, [state.phase]);

  // iOS stops Web Audio when the microphone starts; every later tap resumes it.
  useEffect(() => installAudioGestureUnlock(), []);

  const resolveLocale = useCallback(() => {
    if (localePickedRef.current) return;
    const open = openLocales(getLocaleSettings(), getRuntimeContext().contextType);
    const resolved = resolveSessionLocale({
      link: new URLSearchParams(window.location.search).get("lang"),
      remembered: readRememberedLocale(),
      browser: typeof navigator !== "undefined" ? navigator.languages : [],
    }, open);
    setSessionLocale(resolved.locale);
    setLocaleOptions(open);
    setSelectedLocale(resolved.locale);
  }, []);

  const handleLocaleChange = useCallback((locale: Locale) => {
    localePickedRef.current = true;
    setSessionLocale(locale);
    rememberLocaleChoice(locale);
    setSelectedLocale(locale);
  }, []);

  useEffect(() => {
    // Every setting that drives a call, read once from admin_settings (read-only) for the
    // active environment; the getters then read that copy. The first call waits for it.
    resolveLocale();
    const settingsLoad = startExperienceSettingsLoad().catch(() => null);
    void settingsLoad.then(() => resolveLocale());
    const outputPromise = settingsLoad.then(
      () => [getOutputSettings(), getStreamingAvatarSettings()] as [OutputSettings, StreamingAvatarSettings],
    );
    outputSettingsLoadRef.current = outputPromise;
    void outputPromise.then(([output, avatar]) => {
      outputSettingsRef.current = output;
      avatarSettingsRef.current = avatar;
    });
    const settingsPromise = settingsLoad.then(() => getGameplaySettings());
    gameplaySettingsLoadRef.current = settingsPromise;
    void settingsPromise.then((settings) => {
      const duration = normalizeSessionDurationSeconds(settings.TIMEOUT_SECONDS);
      configuredSessionDurationRef.current = duration;
      showQuestionnaireRef.current = settings.SHOW_QUESTIONNAIRE;
      questionnaireModeRef.current = settings.QUESTIONNAIRE_MODE;
      setSessionDurationSeconds(duration);
    });
  }, [resolveLocale]);

  // Sans CAPTCHA, démarre l'identité anonyme dès que l'information obligatoire
  // est acceptée. Le clic « Commencer » réutilise cette promesse et ne paie donc
  // pas la latence réseau. Avec CAPTCHA, l'identité attend sa preuve utilisateur.
  useEffect(() => {
    if (
      (!isPrivacyNoticeEnabled() || privacyPreferences?.voiceAndStorageAcknowledged) &&
      isGameSecurityEnabled() &&
      !isGameCaptchaEnabled()
    ) {
      void ensureGameAuth().catch(() => {
        // handleStart affichera une erreur actionnable si le second essai échoue.
      });
    }
  }, [privacyPreferences?.voiceAndStorageAcknowledged]);

  useEffect(() => {
    if (isPrivacyNoticeEnabled() && !privacyPreferences?.voiceAndStorageAcknowledged) return;
    let cancelled = false;
    setResumeLoading(true);
    void fetchResumablePRD4Session()
      .then((session) => { if (!cancelled) setResumableSession(session); })
      .catch(() => { if (!cancelled) setResumableSession(null); })
      .finally(() => { if (!cancelled) setResumeLoading(false); });
    return () => { cancelled = true; };
  }, [privacyPreferences?.voiceAndStorageAcknowledged]);

  // ---- Helpers conversation -------------------------------------------------
  const cleanupAudio = useCallback(() => {
    callGenerationRef.current += 1;
    handoffCoordinatorRef.current.endCall();
    dispatchCinematicRef.current({ type: "cancel" }, "experience_cleanup");
    cinematicPlayerRef.current?.stop();
    callPreparationRef.current = null;
    if (micRecoveryTimerRef.current) window.clearTimeout(micRecoveryTimerRef.current);
    micRecoveryTimerRef.current = null;
    inputTelemetryRef.current?.finish('cancelled'); inputTelemetryRef.current = null;
    activeVoiceTelemetryRef.current?.finish('cancelled'); activeVoiceTelemetryRef.current = null;
    isProcessingRef.current = false;
    if (processingWatchdogRef.current) window.clearTimeout(processingWatchdogRef.current);
    processingWatchdogRef.current = null;
    setHandoffIssue(null);
    initialGreetingRef.current?.abort('experience-cleanup');
    initialGreetingRef.current = null;
    approvedCallingTargetRef.current = null;
    acceptedHandoffRef.current = null;
    handoffAttemptIdRef.current = null;
    setApprovedCallingTarget(null);
    handoffCallingRef.current = false;
    setHandoffCalling(false);
    setHandoffInputLocked(false);
    detectorRef.current?.stop(); detectorRef.current = null;
    acousticRef.current?.reset(); acousticVoiceRef.current = false;
    streamedVoiceRef.current = null; rescueLifetimeRef.current.abort(); rescueRef.current.clear(); handsFreeNeedsRearmRef.current = false;
    activeTurnSequenceRef.current += 1;
    activeTurnControllerRef.current?.abort("experience-cleanup");
    activeTurnControllerRef.current = null;
    activeOutputControllerRef.current?.abort("experience-cleanup");
    activeOutputControllerRef.current = null;
    pttFinalizingRef.current = false;
    handsFreeFinalizingRef.current = false;
    if (handsFreeTimerRef.current) window.clearTimeout(handsFreeTimerRef.current);
    handsFreeTimerRef.current = null;
    handsFreeListeningRef.current = false;
    handoffMicResumeRef.current = false;
    setHandsFreeListening(false);
    const stt = sttRef.current;
    sttRef.current = null;
    try { stt?.stop(); } catch { /* ignore */ }
    try { responseOutputRef.current?.interrupt(); } catch { /* ignore */ }
    const output = responseOutputRef.current;
    responseOutputRef.current = null;
    if (output) void output.dispose();
    setStreamingAvatarActive(false);
    setStreamingAvatarState("inactive");
    setAvatarVideoFit("cover");
  }, []);

  const finalizeAndEnd = useCallback(
    async (reason: string) => {
      endedRef.current = true;
      timerRef.current.pause();
      disableScreenWakeLock();
      cleanupAudio();
      const sid = sessionIdRef.current;
      const configuredDuration = configuredSessionDurationRef.current;
      const duration = configuredDuration - (timerRef.current?.snapshot() ?? configuredDuration);
      sessionDurationRef.current = duration;
      endExperience(reason);
      setTechnicalExpiresAt(null);
      if (sid) clearPendingCallClose(sid);
      if (sid) {
        await withTimeout('end_experience', endPRD4Session(sid, reason, conversationRef.current, duration), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch((e) =>
          console.warn("[PRD4] endSession failed:", e),
        );
      }
      trackEvent("prd4_session_ended", { reason, duration_s: duration, turns: conversationRef.current.filter((m) => m.role === "user").length });
    },
    [cleanupAudio, endExperience],
  );


  useEffect(() => {
    if (technicalExpiresAt === null) return;
    const id = window.setTimeout(() => void finalizeAndEnd('resume_expired'), Math.max(0, technicalExpiresAt - Date.now()));
    return () => window.clearTimeout(id);
  }, [technicalExpiresAt, finalizeAndEnd]);

  // ---- Welcome / Film / Teaser ----------------------------------------------
  const unlockCinematicPlayback = useCallback(() => {
    // This callback runs on the initial pointer/touch gesture. It unlocks the
    // top-level audio context for the whole session and starts the preloaded
    // native cinematic player without any additional play button.
    // Keep the screen on for the whole experience (a sleeping phone cuts audio and microphone).
    enableScreenWakeLock();
    void unlockAudioPlayback()
      // iOS: attach the attenuation gain now, while the context runs (it is interrupted once the mic opens).
      .then(() => { if (videoTriggerSettingsRef.current.PRESENTATION === "overlay") cinematicPlayerRef.current?.prepareGain(); })
      .catch(() => { /* native video activation still proceeds */ });
    cinematicPlayerRef.current?.playWithAudio();
  }, []);

  const handlePrivacyChange = useCallback((choice: Pick<PrivacyPreferences, "voiceAndStorageAcknowledged" | "analyticsAllowed">) => {
    setPrivacyPreferences(savePrivacyPreferences(choice));
  }, []);

  const handleStart = useCallback(async (captchaToken?: string): Promise<boolean> => {
    if (isPrivacyNoticeEnabled() && !privacyPreferences?.voiceAndStorageAcknowledged) return false;

    // Enter the teaser and issue playback while the click still owns browser
    // activation. Authentication can safely finish in parallel with this
    // public/preloaded cinematic; on failure we stop and return to welcome.
    unlockCinematicPlayback();
    flushSync(() => {
      setPhase("teaser");
    });

    if (isGameSecurityEnabled()) {
      try {
        await withTimeout("anonymous_game_auth", ensureGameAuth(captchaToken), 5_000);
      } catch (error) {
        cinematicPlayerRef.current?.stop();
        flushSync(() => setPhase("welcome"));
        console.error("[Auth] Anonymous game session unavailable:", error);
        toast({
          title: "Connexion temporairement indisponible",
          description: "Réessaie la vérification avant de commencer l'expérience.",
          variant: "destructive",
        });
        return false;
      }
    }
    // Gamilab reste hors de la page tant que l'information obligatoire n'a pas
    // été acceptée, puis se précharge pendant le teaser pour préserver la latence.
    if (getSTTProvider() === "gamilab") {
      void prefetchGamilabSDK().catch((error) => {
        console.warn("[Gamilab] SDK prefetch failed; PTT will retry:", error);
      });
    }
    onboardingStartedAtRef.current = Date.now();
    firstMaxResponseAtRef.current = null;
    trackEvent("prd4_onboarding_started", {});
    return true;
  }, [privacyPreferences, setPhase, unlockCinematicPlayback]);

  // Legacy briefing files/storage are retained but never used by this flow.
  const introductionReviewRef = useRef(false);
  const handleIntroductionReview = useCallback(() => {
    introductionReviewRef.current = true;
    trackEvent("prd4_introduction_reviewed", {});
    unlockCinematicPlayback();
    setPhase("teaser");
  }, [setPhase, unlockCinematicPlayback]);

  const handleFilmAnswer = useCallback(
    (a: FilmAnswer) => {
      setFilmAnswer(a);
      trackEvent("prd4_film_answered", { answer: a });
      setPhase("character_select");
    },
    [setFilmAnswer, setPhase],
  );
  const handleTeaserContinue = useCallback(() => {
    if (phaseRef.current !== 'teaser') return;
    if (!introductionReviewRef.current) markTeaserSeen(false);
    setPhase(introductionReviewRef.current ? "character_select" : "film_question");
    introductionReviewRef.current = false;
  }, [setPhase, markTeaserSeen]);
  const handleTeaserSkip = useCallback(() => {
    if (phaseRef.current !== 'teaser') return;
    if (!introductionReviewRef.current) markTeaserSeen(true);
    setPhase(introductionReviewRef.current ? "character_select" : "film_question");
    introductionReviewRef.current = false;
  }, [setPhase, markTeaserSeen]);

  // ---- Character select / Calling -------------------------------------------
  const activateTTSFallback = useCallback(async (reason: string) => {
    const generation = callGenerationRef.current;
    const previous = responseOutputRef.current;
    if (previous?.mode === "tts") return previous;
    responseOutputRef.current = null;
    await previous?.dispose().catch(() => {});
    if (endedRef.current || callGenerationRef.current !== generation) throw new DOMException('Call closed', 'AbortError');
    const fallback = new LocalTTSOutput();
    if (sessionIdRef.current) await fallback.prepare({ sessionId: sessionIdRef.current });
    if (endedRef.current || callGenerationRef.current !== generation) { await fallback.dispose(); throw new DOMException('Call closed', 'AbortError'); }
    responseOutputRef.current = fallback;
    if (callModeRef.current.mode === "streaming_avatar") callModeRef.current = { ...callModeRef.current, avatarFallback: true };
    setStreamingAvatarState("failed");
    const sid = sessionIdRef.current;
    if (sid) {
      void updatePRD4StreamingAvatar(sid, {
        streaming_avatar_fallback_reason: reason.slice(0, 500),
      });
    }
    trackEvent("prd4_streaming_avatar_fallback", {
      session_id: sid,
      provider: avatarSettingsRef.current.activeProvider,
      reason: reason.slice(0, 200),
    });
    return fallback;
  }, []);

  const renderResponseText = useCallback(async (
    text: string,
    context: {
      turnId?: string;
      turnIndex?: number;
      signal?: AbortSignal;
      cacheOpening?: boolean;
      onPlaybackStart?: () => void;
      voiceId?: string;
      providerId?: TTSProviderId;
      characterKey?: string;
      userMessage?: string | null;
      speechPerformanceContext?: { state: string | null; rugosite: number; states: string[] };
      attemptId?: string;
      onVoiceObservation?: VoiceObserver;
      onServiceObserved?: (value: ServiceObservation) => void;
      onAvatarCue?: (value: AvatarCueObservation) => void;
      /** Lot T7: the reply is still generated; `text` is then its first phrase (voice and face intent only). */
      feed?: AvatarLineFeed;
    } = {},
  ): Promise<ResponseOutputResult> => {
    context.signal?.throwIfAborted();
    const generation = callGenerationRef.current;
    let output = responseOutputRef.current;
    if (!output) {
      output = new LocalTTSOutput();
      if (sessionIdRef.current) await output.prepare({ sessionId: sessionIdRef.current });
      if (context.signal?.aborted || endedRef.current || callGenerationRef.current !== generation) { await output.dispose(); throw new DOMException('Call closed', 'AbortError'); }
      responseOutputRef.current = output;
    }
    // Latency lot 4: the voice-only output (LocalTTSOutput) takes the same feed as the avatars.
    const streamedFeed = output.renderTextStream ? context.feed : undefined;
    if (output.mode === "streaming_avatar" && context.turnId && !streamedFeed) {
      expectedAvatarTextRef.current.set(context.turnId, text);
    }
    const characterKey = context.characterKey ?? activeCharacterRef.current;
    const intent = derivePerformanceIntent({
      text,
      characterKey,
      previousEmotionalState: pendingEmotionalStateRef.current,
      userMessage: context.userMessage,
      speechState: context.speechPerformanceContext?.state,
      rugosite: context.speechPerformanceContext?.rugosite,
      validSpeechStates: context.speechPerformanceContext?.states,
      pacing: pacingFor(characterKey, context.turnId),
    });
    rememberReplyPacing(characterKey, context.turnId, intent);
    logPerformanceIntent(intent, { turnId: context.turnId, characterKey });
    trackEvent("prd4_tts_performance", {
      session_id: sessionIdRef.current,
      turn_id: context.turnId,
      turn_index: context.turnIndex,
      character: characterKey,
      emotion: intent.emotion,
      intensity: intent.intensity,
      source: intent.source,
      speech_state: intent.speechState ?? null,
      mapping_version: intent.mappingVersion ?? null,
      tempered: intent.tempered ?? null,
      paced_from: intent.paced?.from ?? null,
      outburst: intent.outburst ?? null,
    });
    const turnContext = {
      sessionId: sessionIdRef.current ?? undefined,
      turnId: context.turnId,
      turnIndex: context.turnIndex,
      attemptId: context.attemptId,
      onVoiceObservation: context.onVoiceObservation,
      onServiceObserved: context.onServiceObserved,
      onAvatarCue: context.onAvatarCue,
      signal: context.signal,
      cacheOpening: context.cacheOpening,
      onPlaybackStart: context.onPlaybackStart,
      voiceId: context.voiceId,
      providerId: context.providerId,
      characterKey,
      performance: intent,
    };
    let videoLatency: VideoLatencyObservation | undefined;
    try {
      if (output.mode === "tts") setAudioState("max_speaking");
      const result = output.mode === "streaming_avatar"
        ? await renderWithVideoLatency(output, text, turnContext, value => { videoLatency = value; },
          streamedFeed ? turn => output.renderTextStream!(streamedFeed, turn) : undefined)
        : streamedFeed ? await output.renderTextStream!(streamedFeed, turnContext)
        : await output.renderText(text, turnContext);
      return videoLatency ? { ...result, videoLatency } : result;
    } catch (error) {
      if (context.signal?.aborted) {
        return {
          status: "cancelled",
          provider: output.provider,
          videoLatency,
          firstPlaybackStartMs: 0,
          playbackTotalMs: 0,
          generatedSegments: 0,
          playedSegments: 0,
          failedSegments: 0,
          started: false,
        };
      }
      // Lot T7 / latency lot 4: a generation failure is not a voice failure; the turn answers it.
      if (output.mode === "tts" && streamedFeed?.failure() != null) {
        return { status: "failed", provider: output.provider, firstPlaybackStartMs: 0, playbackTotalMs: 0,
          generatedSegments: 1, playedSegments: 0, failedSegments: 1, started: false,
          error: error instanceof Error ? error : new Error(String(error)) };
      }
      if (output.mode === "tts") {
        const ttsError = error instanceof Error ? error : new Error(String(error));
        toast({
          title: "Voix temporairement indisponible",
          description: "La réponse du personnage reste affichée. Tu peux continuer la conversation.",
          variant: "destructive",
        });
        return {
          status: "failed",
          provider: output.provider,
          firstPlaybackStartMs: 0,
          playbackTotalMs: 0,
          generatedSegments: 1,
          playedSegments: 0,
          failedSegments: 1,
          started: false,
          error: ttsError,
        };
      }
      const started = error instanceof AvatarRenderError && error.started;
      const message = error instanceof Error ? error.message : String(error);
      // Lot T7: a generation failure is not an avatar failure; the turn's own error handling answers it.
      if (streamedFeed?.failure() != null) {
        return { status: "failed", provider: output.provider, videoLatency, firstPlaybackStartMs: 0, playbackTotalMs: 0,
          generatedSegments: 1, playedSegments: 0, failedSegments: 1, started,
          error: error instanceof Error ? error : new Error(message) };
      }
      const fallback = await activateTTSFallback(message);
      if (!started) {
        setAudioState("max_speaking");
        const fullText = streamedFeed ? await streamedFeed.completed().catch(() => null) : text;
        if (fullText === null) {
          return { status: "failed", provider: output.provider, videoLatency, firstPlaybackStartMs: 0, playbackTotalMs: 0,
            generatedSegments: 1, playedSegments: 0, failedSegments: 1, started: false,
            error: error instanceof Error ? error : new Error(message) };
        }
        const result = await fallback.renderText(fullText, turnContext);
        return { ...result, videoLatency: videoLatency ? { ...videoLatency, fallbackUsed: true } : undefined };
      }
      return {
        status: "failed",
        provider: output.provider,
        videoLatency,
        firstPlaybackStartMs: 0,
        playbackTotalMs: 0,
        generatedSegments: 1,
        playedSegments: 0,
        failedSegments: 1,
        started: true,
        error: error instanceof Error ? error : new Error(message),
      };
    } finally {
      if (context.turnId) expectedAvatarTextRef.current.delete(context.turnId);
    }
  }, [activateTTSFallback, setAudioState]);

  const prepareCall = useCallback(async () => {
    const generation = callGenerationRef.current;
    const current = () => callGenerationRef.current === generation && !endedRef.current;
    // Speech states may be edited between two calls of the same page.
    void loadSpeechPerformanceSettings();
    avatarConnectStartedAtRef.current = null;
    avatarFirstFrameAtRef.current = null;
    avatarFirstSpeechAtRef.current = null;
    const startingCharacter = startingCharacterRef.current;
    // Bounded wait for the database settings; past it the call goes on with the local copy
    // or the code defaults, and the fallback is reported (never silent).
    const settingsState = await ensureExperienceSettings({ sessionContext: "prepare_call" });
    // Read once per call: a level changed in the back-office applies from the next call.
    sheetCompressionRef.current = getSheetCompressionSettings();
    // Character profiles for the session record: requested now, never awaited before the call.
    const recordProfiles = Promise.all([
      getCharacterRuntimeProfile("max").catch(() => null),
      getCharacterRuntimeProfile("emma").catch(() => null),
    ]);
    const outputSettings = getOutputSettings();
    const configuredAvatarSettings = getStreamingAvatarSettings();
    const deviceServices = await deviceServicesReady();
    const deviceClass = getDeviceClass();
    const deviceSettings = deviceServices[deviceClass];
    // A linked character opens its own video service; otherwise Max follows the device
    // or the global switch and the others stay voice-only. A device set to voice
    // (smartphone by default) never connects a video room.
    const { mode: outputMode, reason: outputModeReason, avatar: avatarSettings } = resolveCallVideo({
      character: startingCharacter,
      configuredMode: outputSettings.mode,
      deviceClass,
      deviceServices: deviceSettings,
      avatar: configuredAvatarSettings,
    });
    outputSettingsRef.current = outputSettings;
    avatarSettingsRef.current = avatarSettings;

    let diagnosticTraceEnabled = false;
    if (diagnosticTraceRequestedRef.current) {
      diagnosticTraceEnabled = await isCurrentUserAdmin().catch(() => false);
      if (!diagnosticTraceEnabled) console.warn("[PRD4] diagnostic request ignored: admin role required");
      else await prewarmConversationTraceOutbox().catch((error) => {
        console.warn("[PRD4] diagnostic outbox prewarm failed", error);
      });
    }
    diagnosticTraceEnabledRef.current = diagnosticTraceEnabled;

    avatarRoomCharacterRef.current = startingCharacter;
    setAvatarRoomCharacter(startingCharacter);
    setConversationLayout(conversationLayoutFor(deviceClass, outputMode));
    callModeRef.current = { mode: outputMode === "streaming_avatar" ? "streaming_avatar" : "tts", avatarFallback: false };
    rescueLifetimeRef.current = new AbortController();
    const pinnedGameplay = getGameplaySettings();
    incrementalOutputEnabledRef.current = pinnedGameplay.VOICE_INCREMENTAL_OUTPUT === true;
    handsFreeSettingsRef.current = normalizeHandsFreeSettings(pinnedGameplay.VOICE_HANDS_FREE);
    setHandsFreeEnabled(handsFreeSettingsRef.current.enabled);
    const technicalExpiry = Date.now() + TECHNICAL_RESUME_SECONDS * 1000;
    // Settings pinned at call start; the voices are described once the profiles arrive.
    const recordStartedAt = new Date();
    const recordLlm = getLLMSettings();
    const describeVoices = ([maxProfile, emmaProfile]: Awaited<typeof recordProfiles>) => ({
      max: describeCurrentEffectiveVoice(deviceClass, "max", maxProfile, { deviceServices: deviceSettings, configuredOutput: outputSettings.mode, avatar: configuredAvatarSettings }),
      emma: describeCurrentEffectiveVoice(deviceClass, "emma", emmaProfile, { deviceServices: deviceSettings, configuredOutput: outputSettings.mode, avatar: configuredAvatarSettings }),
    });
    const sid = await createPRD4Session(
      state.userRoleProfile,
      startingCharacter,
      {
        diagnostic_trace_enabled: diagnosticTraceEnabled,
        output_mode: outputMode,
        streaming_avatar_provider:
          outputMode === "streaming_avatar" ? avatarSettings.activeProvider : null,
        resume_expires_at: new Date(technicalExpiry).toISOString(),
        active_character: startingCharacter,
      } as never,
    );
    void withTimeout("session_effective_settings_profiles", recordProfiles, 10_000)
      .catch(() => [null, null] as Awaited<typeof recordProfiles>)
      .then((profiles) => recordPRD4EffectiveSettings(sid, buildSessionEffectiveSettings({
        settings: settingsState,
        llm: recordLlm,
        startingCharacter,
        outputMode,
        outputModeReason,
        voices: describeVoices(profiles),
        now: recordStartedAt,
      })))
      .catch((error) => console.warn("[PRD4] effective settings not recorded", error));
    if (!current()) { void endPRD4Session(sid, 'abandoned_before_answer', [], 0); return; }
    sessionIdRef.current = sid;
    setTechnicalExpiresAt(technicalExpiry);
    identifyUser(sid, { experience: "prd4", character: startingCharacter });
    trackEvent("prd4_session_started", {
      session_id: sid,
      character: startingCharacter,
      diagnostic_trace_enabled: diagnosticTraceEnabled,
      output_mode: outputMode,
      output_mode_reason: outputModeReason,
      streaming_avatar_provider:
        outputMode === "streaming_avatar" ? avatarSettings.activeProvider : null,
    });
    const startedAt = onboardingStartedAtRef.current;
    const posture = userPostureRef.current;
    void updatePRD4Onboarding(sid, {
      has_seen_film: state.hasSeenFilm ?? null,
      teaser_shown: state.teaserSeen,
      user_posture_raw: posture?.raw ?? null,
      user_posture_mode: posture?.mode ?? null,
      onboarding_started_at: startedAt ? new Date(startedAt).toISOString() : null,
    });

    const output = await createResponseOutput({
      mode: outputMode,
      avatarSettings,
      callbacks: {
        onConnectionStateChange: value => { if (current()) setStreamingAvatarState(value); },
        onMediaDiagnostics: diagnostics => trackEvent("prd4_streaming_avatar_media", {
          session_id: sid, provider: avatarSettings.activeProvider, ...diagnostics,
        }),
        onStreamReady: () => {
          if (!current()) return;
          avatarFirstFrameAtRef.current = performance.now();
          setStreamingAvatarState("ready");
          const connectStart = avatarConnectStartedAtRef.current;
          const firstFrameMs = connectStart
            ? Math.round(avatarFirstFrameAtRef.current - connectStart)
            : null;
          void updatePRD4StreamingAvatar(sid, {
            streaming_avatar_first_frame_ms: firstFrameMs,
          });
        },
        onDisconnected: (reason) => {
          if (!current()) return;
          setStreamingAvatarState("disconnected");
          void activateTTSFallback(reason || "provider_disconnected");
        },
        onSpeakStart: () => {
          if (!current()) return;
          setStreamingAvatarState("speaking");
          setAudioState("max_speaking");
          if (avatarFirstSpeechAtRef.current === null) {
            avatarFirstSpeechAtRef.current = performance.now();
            const connectStart = avatarConnectStartedAtRef.current;
            void updatePRD4StreamingAvatar(sid, {
              streaming_avatar_first_speech_ms: connectStart
                ? Math.round(avatarFirstSpeechAtRef.current - connectStart)
                : null,
            });
          }
        },
        onSpeakEnd: () => { if (current()) setStreamingAvatarState("ready"); },
        onTranscript: (text, turnId) => {
          if (!current()) return;
          const expected = turnId ? expectedAvatarTextRef.current.get(turnId) : undefined;
          if (expected !== undefined && text !== expected) {
            trackEvent("prd4_streaming_avatar_transcript_mismatch", {
              session_id: sid,
              turn_id: turnId,
              provider: avatarSettings.activeProvider,
              expected_length: expected.length,
              actual_length: text.length,
            });
          }
        },
      },
    });
    if (!current()) { await output.dispose(); return; }
    responseOutputRef.current = output;
    setStreamingAvatarActive(output.mode === "streaming_avatar");
    setAvatarVideoFit(output.videoFit ?? "cover");
    if (output.mode === "streaming_avatar") avatarConnectStartedAtRef.current = performance.now();
    try {
      await output.prepare({ sessionId: sid, characterKey: startingCharacter });
      // A timeout/disconnect may have installed the TTS fallback while the
      // provider was still finishing its connection in the background.
      if (responseOutputRef.current !== output) {
        await output.dispose().catch(() => {});
        return;
      }
      if (output.mode === "streaming_avatar") {
        const connectMs = avatarConnectStartedAtRef.current
          ? Math.round(performance.now() - avatarConnectStartedAtRef.current)
          : null;
        void updatePRD4StreamingAvatar(sid, {
          streaming_avatar_session_id: output.externalSessionId,
          streaming_avatar_connect_ms: connectMs,
        });
      }
    } catch (error) {
      // Le repli TTS ne doit pas désactiver la trace diagnostique : la session
      // reste traçable, seul le rendu de sortie change.
      if (!current()) return;
      await activateTTSFallback(error instanceof Error ? error.message : String(error));
    }
  }, [
    activateTTSFallback,
    setAudioState,
    state.hasSeenFilm,
    state.teaserSeen,
    state.userRoleProfile,
  ]);

  const handleSelectCharacter = useCallback((character: RuntimeCharacter, profile: CharacterRuntimeReadiness | null) => {
    if (gridSelectionLockRef.current || closeWriteRef.current || callSaveIssue) return;
    gridSelectionLockRef.current = true;
    gridCallRef.current = Boolean(sessionIdRef.current);
    endedRef.current = false;
    startingCharacterRef.current = character;
    activeCharacterRef.current = character;
    activeCharacterContextRef.current = null;
    selectedEncounterFrameRef.current = profile?.situationSummary ?? null;
    setActivePortraitUrl(profile?.portraitUrl ?? null);
    setSelectedCharacter(character);
    setPhase("calling_max");
    if (gridCallRef.current) return;
    callPreparationRef.current = prepareCall().catch((error) => {
      console.error("[PRD4] call preparation failed", error);
      throw error;
    });
  }, [callSaveIssue, prepareCall, setPhase, setSelectedCharacter]);

  const handleResumeCall = useCallback(async () => {
    if (!resumableSession) return;
    const freshHandoff = await readHandoffSnapshot(resumableSession.id).catch(() => null);
    if (!freshHandoff) {
      toast({ title: 'Reprise indisponible', description: 'Recharge l’appel pour vérifier son état.', variant: 'destructive' });
      return;
    }
    if (Date.parse(resumableSession.resume_expires_at) <= Date.now()) {
      setResumableSession(null); toast({ title: 'Le délai de reprise est expiré' }); return;
    }
    let resumedSnapshot = freshHandoff;
    const pendingClose = readPendingCallClose(resumableSession.id);
    if (pendingClose && !currentCall(freshHandoff.conversation_log)?.callClose) {
      if (!canApplyPendingClose(freshHandoff, pendingClose)) {
        toast({ title: 'La session a changé', description: 'Recharge la page pour vérifier son état.', variant: 'destructive' }); return;
      }
      try {
        resumedSnapshot = await writeHandoffSnapshot(freshHandoff,
          freshCallState(freshHandoff, freshHandoff.active_character, pendingClose.callId), undefined,
          closedCallHistory(freshHandoff.conversation_log, pendingClose));
        clearPendingCallClose(resumableSession.id);
      } catch { toast({ title: 'Fermeture non sauvegardée', description: 'Réessaie la reprise quand le réseau revient.', variant: 'destructive' }); return; }
    }
    const session = { ...resumableSession, ...resumedSnapshot };
    // A resumed call keeps the language it started with.
    void fetchSessionLocale(session.id).then((locale) => {
      if (!locale) return;
      localePickedRef.current = true;
      setSessionLocale(locale);
      setSelectedLocale(locale);
    });
    incrementalOutputEnabledRef.current = session.conversation_memory.incrementalOutputEnabled === true;
    const preset = session.conversation_memory.voicePreset;
    handsFreeSettingsRef.current = normalizeHandsFreeSettings(preset?.handsFree ?? { ...getGameplaySettings().VOICE_HANDS_FREE, interruptionStrategy: "text" });
    setHandsFreeEnabled(handsFreeSettingsRef.current.enabled);
    cleanupAudio();
    const now = Date.now();
    const cycleTime = callTime(session.conversation_log, now);
    if (currentCall(session.conversation_log) && !cycleTime) {
      toast({ title: 'Reprise indisponible', description: 'Le temps de cet appel ne peut pas être vérifié.', variant: 'destructive' }); return;
    }
    const timerWindow = cycleTime ?? resolveResumeTimerWindow(session.started_at, session.resume_expires_at, now);
    if (!timerWindow) {
      setResumableSession(null);
      return;
    }
    const { configuredDurationSeconds, elapsedSeconds, remainingSeconds } = timerWindow;
    // A resumed call (often after a reload) must also play the database settings.
    await ensureExperienceSettings({ sessionContext: "resume" });
    const profile = await getCharacterRuntimeProfile(session.active_character).catch(() => null);
    const characterContext = toCharacterExecutionContext(profile);
    if (!profile?.ready || !characterContext) {
      toast({
        title: "Personnage indisponible",
        description: "Sa fiche ou son attribution n’est pas complète. La reprise a été arrêtée pour protéger son identité.",
        variant: "destructive",
      });
      return;
    }
    const postureMode = session.user_posture_mode === "voice" || session.user_posture_mode === "surprise"
      ? session.user_posture_mode
      : null;
    const posture: UserPosture | null = session.user_posture_raw && postureMode
      ? { raw: session.user_posture_raw, mode: postureMode }
      : null;
    const latestGm = latestPostTurnForCharacter(session.gm_post_turn_log, session.active_character);

    const safeConversationLog = withLegacyCallMarker(resumedSnapshot, configuredDurationSeconds, remainingSeconds, now).filter((message, index, messages) =>
      message.role === "user"
      || !responseClaimsForeignIdentity(message.content, inferSpokenWith(messages, index, session.active_character))
    );
    sessionIdRef.current = session.id;
    setTechnicalExpiresAt(Date.parse(session.resume_expires_at));
    diagnosticTraceEnabledRef.current = session.diagnostic_trace_enabled;
    conversationRef.current = safeConversationLog;
    configuredSessionDurationRef.current = configuredDurationSeconds;
    sessionDurationRef.current = Math.min(configuredDurationSeconds, elapsedSeconds);
    triggeredVideoIdsRef.current = session.triggers_activated;
    // Ce que montraient les vidéos n'est pas persisté pour le joueur (experience_events : lecture admin).
    watchedVideosRef.current = [];
    activeCharacterRef.current = session.active_character;
    activeCharacterContextRef.current = characterContext;
    activeVoiceIdRef.current = profile.ttsVoiceId;
    activeTTSProviderIdRef.current = asTTSProviderId(profile.ttsProvider);
    setActivePortraitUrl(profile.portraitUrl);
    handoffCountRef.current = session.handoff_count;
    startingCharacterRef.current = session.active_character;
    setSelectedCharacter(session.active_character);
    const handoffSnapshot = resumedSnapshot;
    handoffSnapshotRef.current = handoffSnapshot;
    const restoredState = parseHandoffState(handoffSnapshot?.pending_handoff);
    const restoredOffer = restoredState && handoffSnapshot?.orchestration_version_id ? restoreHandoffOffer(restoredState,
      { ...restoredState, sessionId: session.id, sourceCharacter: session.active_character,
        orchestrationVersionId: handoffSnapshot.orchestration_version_id,
        turnIndex: safeConversationLog.filter(m => m.role === 'user').length }, safeConversationLog) : null;
    setHandoffPortraits({});
    setCurrentHandoffOffer(restoredOffer);
    if (restoredState?.openRequest && !restoredOffer) setHandoffIssue({ phase: 'error',
      reason: 'Le passage n’a pas été finalisé. Tu peux réessayer.', retryText: restoredState.openRequest.userText });
    if (restoredOffer) {
      // Display data must never delay resume or update a replaced offer.
      void getCharacterRuntimeProfile(restoredOffer.targetCharacter).then(targetProfile => {
        if (endedRef.current || sessionIdRef.current !== session.id || handoffOfferRef.current !== restoredOffer) return;
        setHandoffPortraits({ [restoredOffer.targetCharacter]: targetProfile?.portraitUrl ?? null });
      }).catch(() => {});
    }
    // Second gate at the source: advice from a GM whose pinned version turned
    // speech guidance off is never queued, even if a later lookup times out.
    const resumedGuidanceAllowed = latestGm?.execution_status === "executed" && latestGm.speech_guidance !== "off";
    const resumedAdvice = resumedGuidanceAllowed ? latestGm?.next_turn_guidance?.trim() : "";
    pendingGmGuidanceRef.current = resumedAdvice ? { kind: "gm_advice", text: resumedAdvice } : null;
    pendingSpeechStateRef.current = resumedGuidanceAllowed
      ? latestGm?.next_speech_state ?? null
      : null;
    pendingEmotionalStateRef.current = null;
    characterStateRef.current = rebuildCharacterStates(session.gm_post_turn_log);
    gmTopicsCoveredRef.current = latestGm?.topics_covered ?? [];
    endedRef.current = false;
    isProcessingRef.current = false;
    dispatchCinematicRef.current({ type: "cancel" }, "reset");
    setActiveVideo(null);
    setSessionDurationSeconds(configuredDurationSeconds);
    timer.reset(remainingSeconds);
    if (!cycleTime?.paused) timer.start();
    gridSelectionLockRef.current = false;
    gridCallRef.current = false;
    restoreConversation({
      conversationLog: safeConversationLog,
      userRoleProfile: session.player_role,
      userPosture: posture,
      hasSeenFilm: session.has_seen_film === "vu" || session.has_seen_film === "pas_vu" || session.has_seen_film === "rappel"
        ? session.has_seen_film
        : null,
      teaserSeen: session.teaser_shown === true,
      selectedCharacter: session.active_character,
    });
    const activeConversationLog = sliceConversationForCharacter(safeConversationLog, session.active_character);
    const lastCharacterReply = [...activeConversationLog].reverse().find((message) => message.role !== "user");
    const lastUser = [...activeConversationLog].reverse().find((message) => message.role === "user");
    setMaxSubtitle(lastCharacterReply?.content ?? "");
    setUserSubtitle(lastUser?.content ?? "");
    if (cycleTime?.paused) {
      endedRef.current = true;
      setCurrentHandoffOffer(null);
      setPhase('character_select');
    }
    if (remainingSeconds <= 0) { void finalizeAndEnd('timeout_configured_duration'); return; }
    setResumableSession(null);
    trackEvent("prd4_session_resumed", {
      session_id: session.id,
      remaining_seconds: remainingSeconds,
      turns: safeConversationLog.filter((message) => message.role === "user").length,
    });
  }, [cleanupAudio, finalizeAndEnd, restoreConversation, resumableSession, setCurrentHandoffOffer, setSelectedCharacter, setPhase, timer]);
  const handleLockedClick = useCallback(
    (id: "emma" | "ava" | "leo") => trackEvent("prd4_character_locked_clicked", { character: id }),
    [],
  );

  const answerGridCallRef = useRef<() => Promise<void>>(async () => {});
  // ---- Calling → conversation ------------------------------------------------
  const handleAnswered = useCallback(async () => {
    if (gridCallRef.current) { await answerGridCallRef.current(); return; }
    if (initialGreetingRef.current || endedRef.current) return;
    const controller = new AbortController();
    initialGreetingRef.current = controller; // synchronous lock, before any await
    const sequence = activeTurnSequenceRef.current;
    const isCurrent = () => initialGreetingRef.current === controller && !controller.signal.aborted
      && !endedRef.current && activeTurnSequenceRef.current === sequence;
    // La lecture démarre au montage et ne peut retarder l'ouverture de l'appel
    // de plus de 800 ms. En cas de réseau lent, le dernier réglage admin mis en
    // cache reste préférable à une interface bloquée.
    const gameplaySettings = await withTimeout(
      "gameplay_settings_before_call",
      gameplaySettingsLoadRef.current ?? loadGameplaySettingsFromDB(),
      800,
    ).catch(() => getGameplaySettings());
    if (!isCurrent()) return;
    const configuredDuration = normalizeSessionDurationSeconds(gameplaySettings.TIMEOUT_SECONDS);
    configuredSessionDurationRef.current = configuredDuration;
    showQuestionnaireRef.current = gameplaySettings.SHOW_QUESTIONNAIRE;
    questionnaireModeRef.current = gameplaySettings.QUESTIONNAIRE_MODE;
    // Voice behavior was pinned with the session; admin changes affect new sessions.
    setHandsFreeEnabled(handsFreeSettingsRef.current.enabled);
    setSessionDurationSeconds(configuredDuration);

    // The provider was started when entering `calling_max`. Do not let the
    // shorter post-ringing grace period dispose a HeyGen session that is still
    // legitimately connecting: the provider's connection deadline remains the
    // authoritative minimum before falling back to local TTS.
    try {
      const preparation = callPreparationRef.current ?? prepareCall();
      callPreparationRef.current = preparation;
      await withTimeout(
        "streaming_avatar_after_rings",
        preparation,
        Math.max(
          avatarSettingsRef.current.fallbackTimeoutMs,
          avatarConnectBudgetMs(avatarSettingsRef.current),
        ),
      );
    } catch (error) {
      if (!isCurrent()) return;
      const message = error instanceof Error ? error.message : String(error);
      console.warn("[PRD4] call preparation unavailable:", error);
      if (!sessionIdRef.current) {
        toast({
          title: "Appel temporairement indisponible",
          description: "La session n’a pas pu être ouverte. Réessaie dans un instant.",
          variant: "destructive",
        });
        setPhase("calling_max");
        initialGreetingRef.current = null;
        return;
      }
      await activateTTSFallback(message);
    }
    if (!isCurrent()) return;

    setPhase("conversation_max");
    endedRef.current = false;
    conversationRef.current = [];
    turnLatenciesRef.current = [];
    sessionDurationRef.current = 0;
    triggeredVideoIdsRef.current = [];
    watchedVideosRef.current = [];
    lastVideoTurnRef.current = -Infinity;
    lastExtractTurnRef.current = -Infinity;
    extractMetaRef.current = null;
    pendingPostVideoContextRef.current = null;
    const startingCharacter = startingCharacterRef.current;
    const profile = await getCharacterRuntimeProfile(startingCharacter).catch(() => null);
    if (!isCurrent()) return;
    const characterContext = toCharacterExecutionContext(profile);
    if (!profile?.ready || !characterContext) {
      toast({
        title: "Personnage indisponible",
        description: "Sa fiche ou son attribution n’est pas complète. Aucun dialogue ne sera généré.",
        variant: "destructive",
      });
      setPhase("calling_max");
      initialGreetingRef.current = null;
      gridSelectionLockRef.current = false;
      return;
    }
    activeCharacterRef.current = startingCharacter;
    activeCharacterContextRef.current = characterContext;
    activeVoiceIdRef.current = profile?.ttsVoiceId ?? null;
    activeTTSProviderIdRef.current = asTTSProviderId(profile?.ttsProvider);
    setActivePortraitUrl(profile?.portraitUrl ?? null);
    handoffSnapshotRef.current = null;
    handoffPhaseRef.current = 'none';
    handoffCountRef.current = 0;

    setCurrentHandoffOffer(null);
    setHandoffCalling(false);
    pendingGmGuidanceRef.current = null;
    pendingEmotionalStateRef.current = null;
    characterStateRef.current = {};
    gmTopicsCoveredRef.current = [];
    setSelectedCharacter(startingCharacter);
    dispatchCinematicRef.current({ type: "cancel" }, "reset");
    setActiveVideo(null);

    // Recharge les règles de déclenchement vidéo (admin)
    loadVideoTriggerSettingsFromDB()
      .then((s) => { videoTriggerSettingsRef.current = s; })
      .catch(() => { videoTriggerSettingsRef.current = videoTriggerDefaults; });
    loadExtractSettingsFromDB()
      .then((s) => { extractSettingsRef.current = s; })
      .catch(() => { extractSettingsRef.current = extractDefaults; });
    // Le réglage admin est relu au démarrage pour éviter un cache public obsolète.
    timer.reset(configuredDuration);
    timer.start();
    trackEvent("prd4_session_duration_loaded", { duration_seconds: configuredDuration });

    // Réplique d'ouverture du personnage actif (scriptée pour amorcer)
    const rawOpening = selectInitialGreetingRef.current(sessionIdRef.current ?? 'local',
      getRuntimeContext().environmentId, startingCharacter, profile.openingLine);
    const opening = guardCharacterResponse(rawOpening, characterContext).response;
    preloadRescueRef.current(startingCharacter, activeVoiceIdRef.current ?? undefined, activeTTSProviderIdRef.current ?? undefined);
    setMaxSubtitle(opening);
    const openingTurnId = `${sessionIdRef.current ?? 'local'}:opening`;
    const openingMsg: ConversationMessage = tagSpokenWith(
      { role: startingCharacter, content: opening, timestamp: Date.now(),
        delivery: greetingDelivery(openingTurnId, 0, startingCharacter, opening) },
      startingCharacter,
    );
    const call = newCall(configuredDuration);
    openingMsg.callStart = call;
    try {
      const snapshot = await readHandoffSnapshot(sessionIdRef.current!);
      if (!isCurrent()) return;
      const commit = writeHandoffSnapshot(snapshot, freshCallState(snapshot, startingCharacter, call.id), undefined, [openingMsg]);
      openingCommitRef.current = commit;
      handoffSnapshotRef.current = await commit;
    } catch {
      if (!isCurrent()) return;
      initialGreetingRef.current = null;
      gridSelectionLockRef.current = false;
      cleanupAudio(); endedRef.current = true; timer.pause();
      if (sessionIdRef.current) void endPRD4Session(sessionIdRef.current, 'opening_persistence_failed', [], 0);
      sessionIdRef.current = null; handoffSnapshotRef.current = null; openingCommitRef.current = null;
      setTechnicalExpiresAt(null);
      setPhase('character_select');
      toast({ title: 'Appel non ouvert', description: 'La sauvegarde est indisponible. Réessaie quand le réseau revient.', variant: 'destructive' });
      return;
    }
    if (!isCurrent()) return;
    timer.reset(configuredDuration); timer.start();
    openingCommitRef.current = null;
    conversationRef.current = [openingMsg];
    gridSelectionLockRef.current = false;
    addMessage(openingMsg);
    setAudioState(
      responseOutputRef.current?.mode === "streaming_avatar"
        ? "max_thinking"
        : "max_speaking",
    );

    let openingStarted = false;
    const markOpeningPlayback = () => {
      openingStarted = true;
      if (!isCurrent()) return;
      // Marque le first_max_response et calcule la durée onboarding
      if (!firstMaxResponseAtRef.current) {
        firstMaxResponseAtRef.current = Date.now();
        const startedAt = onboardingStartedAtRef.current;
        const durationMs = startedAt ? firstMaxResponseAtRef.current - startedAt : null;
        trackEvent("prd4_first_max_response", {
          session_id: sessionIdRef.current,
          duration_ms: durationMs,
        });
        if (sessionIdRef.current) {
          void updatePRD4Onboarding(sessionIdRef.current, {
            first_max_response_at: new Date(firstMaxResponseAtRef.current).toISOString(),
            onboarding_duration_ms: durationMs,
          });
        }
      }
    };

    try {
      activeOutputControllerRef.current = controller;
      const output = await renderResponseText(opening, {
        turnId: openingTurnId,
        turnIndex: 0,
        onPlaybackStart: markOpeningPlayback,
        voiceId: activeVoiceIdRef.current ?? undefined,
        providerId: activeTTSProviderIdRef.current ?? undefined,
        characterKey: startingCharacter,
        signal: controller.signal,
        cacheOpening: true,
      });
      openingMsg.delivery = greetingDelivery(openingTurnId, 0, startingCharacter, opening,
        { ...output, started: output.started || openingStarted });
    } catch (err) {
      openingMsg.delivery = greetingDelivery(openingTurnId, 0, startingCharacter, opening,
        { status: controller.signal.aborted ? 'cancelled' : 'failed', started: openingStarted });
      console.warn("[PRD4] opening output failed:", err);
    } finally {
      if (activeOutputControllerRef.current === controller) activeOutputControllerRef.current = null;
    }
    if (!isCurrent()) return;

    setAudioState("idle");
  }, [
    activateTTSFallback,
    addMessage,
    cleanupAudio,
    prepareCall,
    renderResponseText,
    setAudioState,
    setPhase,
    setSelectedCharacter,
    setCurrentHandoffOffer,
    timer,
  ]);


  const beginInputTelemetry = useCallback((mode: "push_to_talk" | "hands_free") => {
    inputTelemetryRef.current?.finish("cancelled");
    const turnIndex = conversationRef.current.filter((message) => message.role === "user").length + 1;
    const runtime = getRuntimeContext();
    const telemetry = createVoiceTurnV2({
      session_id: sessionIdRef.current, turn_id: createVoiceTurnId(sessionIdRef.current, turnIndex), turn_index: turnIndex,
      character: activeCharacterRef.current, environment_id: runtime.environmentId, context_type: runtime.contextType,
      input_mode: mode, latency_origin: "capture_start",
    }, performance.now(), recordVoiceTurnV2);
    inputTelemetryRef.current = telemetry;
    return telemetry;
  }, []);
  const finishInputTelemetry = useCallback((status: "failed" | "no_audio" | "cancelled") => {
    inputTelemetryRef.current?.finish(status);
    inputTelemetryRef.current = null;
  }, []);
  useEffect(() => () => { inputTelemetryRef.current?.finish("cancelled"); }, []);

  // ---- Transition cinématique (lot 3b) ----------------------------------------
  dispatchCinematicRef.current = (event, reason) => {
    const previous = cinematicRef.current;
    const next = cinematicTransitionStep(previous, event);
    if (next === previous) return;
    cinematicRef.current = next;
    setCinematic(next);
    const meta = cinematicMetaRef.current;
    const sid = sessionIdRef.current;
    const video = previous.phase !== "idle" ? previous.video : next.phase !== "idle" ? next.video : null;
    if (!video) return;

    const heldBefore = cinematicHoldsInput(previous);
    const heldAfter = cinematicHoldsInput(next);
    if (!heldBefore && heldAfter && previous.phase === "idle") {
      // Announcement: drop any half-heard utterance; a paused reply resumes.
      if (handsFreeTimerRef.current) window.clearTimeout(handsFreeTimerRef.current);
      handsFreeTimerRef.current = null;
      acousticRef.current?.reset(); acousticVoiceRef.current = false;
      lastTranscriptRef.current = ""; discardedPrefixRef.current = "";
      if (!isProcessingRef.current) finishInputTelemetry("cancelled");
      setUserSubtitle("");
    }
    if (heldBefore && !heldAfter) {
      // Listening reopens on a clean transcript; nothing said during the hold counts.
      lastTranscriptRef.current = ""; discardedPrefixRef.current = "";
      setUserSubtitle("");
      if (handsFreeListeningRef.current && !handsFreeFinalizingRef.current && !isProcessingRef.current) sttRef.current?.resume();
    }

    if (previous.phase === "idle") {
      trackEvent("prd4_video_announced", { session_id: sid, video_id: video.id, phase: next.phase,
        deferred: next.phase !== "idle" && next.deferrals > 0,
        presentation: next.phase !== "idle" ? next.presentation : null });
      if (next.phase !== "idle" && next.deferrals > 0) {
        trackEvent("prd4_video_deferred", { session_id: sid, video_id: video.id, reason: "player_speaking" });
      }
    }
    const startedShowing = (next.phase === "playing" && previous.phase !== "playing")
      || (next.phase === "overlay_showing" && previous.phase !== "overlay_showing");
    if (startedShowing) {
      const decisionToStartMs = Math.max(0, Math.round((next.startedAt ?? performance.now()) - next.decidedAt));
      trackEvent("prd4_video_triggered", { session_id: sid, turn_id: meta?.turnId, video_id: video.id, title: video.title,
        source: "experience_director", decision_to_start_ms: decisionToStartMs, deferrals: next.deferrals,
        presentation: next.presentation });
      if (sid && meta) void appendExperienceEvent({
        sessionId: sid,
        eventKey: `cinematic-played:${meta.turnId}`,
        eventType: "cinematic_played",
        turnId: meta.turnId,
        turnIndex: meta.turnIndex,
        character: activeCharacterRef.current,
        orchestrationVersionId: meta.orchestrationVersionId,
        payload: { videoId: video.id, reason: meta.reason, confidence: meta.confidence, decisionToStartMs, deferrals: next.deferrals,
          presentation: next.presentation,
          // Overlay: what the attenuation really did on this device (mode, iOS, read-back, context).
          ...(next.presentation === "overlay" ? { audio: cinematicPlayerRef.current?.getAudioDiagnostics() } : {}) },
      });
      if (next.presentation === "interrupt") setActiveVideo(video);
    }
    // Overlay: the video leaves the screen (reply over, interruption, end of media, error).
    if (previous.phase === "overlay_showing" && next.phase === "overlay_closing") {
      const outcome = next.outcome ?? "completed";
      const partial = outcome !== "completed";
      // Seen alongside the reply: remembered (partially when cut), no post-video bridge needed.
      if (outcome !== "error") {
        watchedVideosRef.current = rememberWatchedVideo(watchedVideosRef.current,
          watchedVideoFrom(video, meta?.turnIndex ?? null, partial));
      }
      if (extractMetaRef.current?.videoId === video.id) extractMetaRef.current = null;
      const visibleMs = previous.startedAt == null ? null : Math.round(performance.now() - previous.startedAt);
      trackEvent("prd4_video_completed", { session_id: sid, video_id: video.id, skipped: partial, outcome,
        played_ms: visibleMs, presentation: "overlay" });
      if (sid) void appendExperienceEvent({
        sessionId: sid,
        eventKey: `cinematic-${outcome === "skipped" ? "skipped" : "completed"}:${video.id}`,
        eventType: outcome === "skipped" ? "cinematic_skipped" : "cinematic_completed",
        turnId: meta?.turnId ?? null,
        turnIndex: meta?.turnIndex ?? null,
        character: activeCharacterRef.current,
        payload: { videoId: video.id, skipped: partial, outcome, presentation: "overlay", visibleMs },
      });
    }
    if (cinematicShowsVideo(previous) && !cinematicShowsVideo(next)) setActiveVideo(null);

    if (cinematicDroppedBeforePlayback(previous, next)) {
      const skipped = event.type === "skip";
      const stage = previous.phase;
      trackEvent("prd4_video_cancelled", { session_id: sid, video_id: video.id, stage, reason: skipped ? "skipped" : reason ?? event.type,
        presentation: previous.phase !== "idle" ? previous.presentation : null });
      if (!skipped) {
        // Never shown: the director may offer it again later.
        triggeredVideoIdsRef.current = triggeredVideoIdsRef.current.filter((id) => id !== video.id);
        if (meta) lastVideoTurnRef.current = meta.previousLastVideoTurn;
        if (extractMetaRef.current?.videoId === video.id) lastExtractTurnRef.current = extractMetaRef.current.previousLastExtractTurn;
      }
      if (sid && meta) void appendExperienceEvent({
        sessionId: sid,
        eventKey: `cinematic-${skipped ? "skipped" : "cancelled"}:${video.id}:${meta.turnId}`,
        eventType: skipped ? "cinematic_skipped" : "cinematic_blocked",
        turnId: meta.turnId,
        turnIndex: meta.turnIndex,
        character: activeCharacterRef.current,
        orchestrationVersionId: meta.orchestrationVersionId,
        payload: skipped
          ? { videoId: video.id, skipped: true, stage }
          : { blockedReason: "transition_cancelled", videoId: video.id, stage, reason: reason ?? event.type },
      });
    }
    if (next.phase === "idle") cinematicMetaRef.current = null;
  };

  // Timed phases of the transition (fades) advance on their own.
  useEffect(() => {
    const duration = cinematicPhaseDurationMs(cinematic.phase);
    if (duration == null) return;
    const phase = cinematic.phase;
    const id = window.setTimeout(() => {
      if (phase === "fading_out") dispatchCinematicRef.current({ type: "fade_out_done", at: performance.now() });
      else if (phase === "closing" || phase === "overlay_closing") dispatchCinematicRef.current({ type: "close_done" });
      else if (phase === "fading_in") dispatchCinematicRef.current({ type: "fade_in_done" });
    }, duration);
    return () => window.clearTimeout(id);
  }, [cinematic]);

  // Overlay: media and voice must both be ready soon after the decision, else the reply goes on alone.
  const overlayWaitingSince = cinematic.phase === "overlay_waiting" ? cinematic.decidedAt : null;
  useEffect(() => {
    if (overlayWaitingSince == null) return;
    const remaining = Math.max(0, CINEMATIC_OVERLAY_START_DEADLINE_MS - (performance.now() - overlayWaitingSince));
    const id = window.setTimeout(() => dispatchCinematicRef.current({ type: "start_deadline" }, "overlay_start_deadline"), remaining);
    return () => window.clearTimeout(id);
  }, [overlayWaitingSince]);

  // Overlay: follows the reply it illustrates. Audible → may show; anything else (end,
  // interruption by the player, failure) → back to the character.
  const overlayRunning = cinematic.phase === "overlay_waiting" || cinematic.phase === "overlay_showing";
  useEffect(() => {
    if (!overlayRunning) return;
    if (state.audioState === "max_speaking") dispatchCinematicRef.current({ type: "reply_speaking", at: performance.now() });
    else if (state.audioState !== "max_thinking") dispatchCinematicRef.current({ type: "reply_ended" }, `reply_${state.audioState}`);
  }, [overlayRunning, state.audioState]);

  // The reply has really ended (no turn in flight, nobody speaking): a waiting cinematic starts.
  useEffect(() => {
    if (cinematic.phase !== "pending" || state.audioState !== "idle") return;
    if (isProcessingRef.current || handsFreeFinalizingRef.current) return;
    dispatchCinematicRef.current({ type: "conversation_idle" });
  }, [cinematic, state.audioState]);

  // ---- Conversation : process turn ------------------------------------------
  const processTurn = useCallback(
    async (userText: string) => {
      if (isProcessingRef.current || !userText.trim() || endedRef.current
        || ['validating', 'calling', 'switching'].includes(handoffPhaseRef.current)
        || cinematicHoldsInput(cinematicRef.current)) return;
      // One spoken block is one turn: the player spoke on while the previous turn was still
      // thinking (cancelled, nothing heard), so this text continues that message.
      const continued = continueCancelledPlayerTurn(conversationRef.current, cancelledPlayerTurnRef.current, userText);
      cancelledPlayerTurnRef.current = null;
      if (continued) {
        conversationRef.current = continued.messages;
        removeLastMessage(continued.removed.timestamp);
        userText = continued.text;
      }
      // The request owns its offer; ordinary speech is not a revocation.
      isProcessingRef.current = true;
      dispatchCinematicRef.current({ type: "turn_started" });
      const inputReadyAt = turnInputReadyAtRef.current ?? performance.now();
      const latencyOrigin = turnInputReadyAtRef.current ? turnLatencyOriginRef.current : "transcript_final";
      turnInputReadyAtRef.current = null;
      turnLatencyOriginRef.current = "transcript_final";
      pauseConversationTraceSync();
      activeTurnControllerRef.current?.abort("superseded-turn");
      activeOutputControllerRef.current?.abort("superseded-turn");
      activeOutputControllerRef.current = null;
      const turnController = new AbortController();
      activeTurnControllerRef.current = turnController;
      const turnSequence = activeTurnSequenceRef.current + 1;
      activeTurnSequenceRef.current = turnSequence;
      const isCurrentTurn = () =>
        activeTurnSequenceRef.current === turnSequence &&
        activeTurnControllerRef.current === turnController &&
        !turnController.signal.aborted &&
        !endedRef.current;

      // Watchdog de réponse : protège uniquement RAG/LLM. Le TTS recevra ensuite
      // sa propre fenêtre complète, indépendante des écritures diagnostiques.
      const responseDeadlineAt = performance.now() + TURN_RESPONSE_DEADLINE_MS;
      if (processingWatchdogRef.current) window.clearTimeout(processingWatchdogRef.current);
      processingWatchdogRef.current = window.setTimeout(() => {
        if (!isCurrentTurn()) return;
        console.warn("[PRD4] turn watchdog fired — releasing processing lock");
        turnController.abort("turn-recovery-deadline");
        isProcessingRef.current = false;
        setAudioState("idle");
        toast({ title: "Le tour a pris trop de temps", description: "Tu peux reparler.", variant: "destructive" });
        trackEvent("prd4_turn_recovered", {
          session_id: sessionIdRef.current,
          turn_sequence: turnSequence,
          reason: "recovery_deadline",
        });
      }, TURN_RESPONSE_DEADLINE_MS);
      setAudioState("max_thinking");
      setUserSubtitle(userText);

      const userMsg: ConversationMessage = tagSpokenWith(
        { role: "user", content: userText, timestamp: Date.now() },
        activeCharacterRef.current,
      );
      conversationRef.current = [...conversationRef.current, userMsg];
      addMessage(userMsg);

      const turnIndex = conversationRef.current.filter((m) => m.role === "user").length;
      const turnId = createVoiceTurnId(sessionIdRef.current, turnIndex);
      const turnCharacter = activeCharacterRef.current;
      // STT splits one request into fragments; handoff proofs read the whole utterance.
      const handoffUserText = playerUtteranceSinceLastReply(conversationRef.current);
      const inputMode = handsFreeListeningRef.current ? "hands_free" : "push_to_talk";
      const runtime = getRuntimeContext();
      const telemetry = inputTelemetryRef.current ?? createVoiceTurnV2({
        session_id: sessionIdRef.current, turn_id: turnId, turn_index: turnIndex, character: turnCharacter,
        environment_id: runtime.environmentId, context_type: runtime.contextType, input_mode: inputMode,
        latency_origin: "transcript_final",
      }, inputReadyAt, recordVoiceTurnV2);
      inputTelemetryRef.current = null;
      telemetry.bindTurn(turnId, turnIndex);
      telemetry.setOrigin(inputReadyAt, latencyOrigin === "ptt_finalized" ? "ptt_release" : inputMode === "hands_free" ? "app_turn_decision" : latencyOrigin);
      telemetry.observe("transcript_final");
      activeVoiceTelemetryRef.current = telemetry;
      if (detectorRef.current) telemetry.captureDsp(detectorRef.current.dsp);
      const finishAborted = () => telemetry.finish(
        turnController.signal.reason === "player-barge-in" ? "interrupted"
          : /deadline/.test(String(turnController.signal.reason)) ? "timeout" : "cancelled",
      );
      turnController.signal.addEventListener("abort", finishAborted, { once: true });
      const configuredDuration = configuredSessionDurationRef.current;
      const elapsed = configuredDuration - (timerRef.current?.snapshot() ?? configuredDuration);
      const llmSettings = (() => { try { return getLLMSettings(); } catch { return null; } })();
      const ttsService = getConfiguredTTSServiceInfo(activeTTSProviderIdRef.current ?? undefined);
      const ragService = getConfiguredRAGServiceInfo();
      const latencySegmentIds: Record<string, string | null> = {};
      const serviceLabelForLatency = (segment: string) => {
        if (segment === "RAG") return latencyServiceLabel(ragService);
        if (segment === "LLM") return latencyServiceLabel(getConfiguredLLMServiceInfo(llmSettings?.LLM_MODEL));
        if (segment === "GM") return latencyServiceLabel(getConfiguredLLMServiceInfo(llmSettings?.LLM_MODEL_GM));
        return segment;
      };
      const handleLatencySegment = latencyOverlayEnabled
        ? (event: { type: "start" | "end"; segment: "RAG" | "LLM" | "GM"; service: string; durationMs?: number }) => {
            const key = `${event.segment}:${event.service}`;
            const segment: LatencySegmentEvent = {
              segment: event.segment,
              service: serviceLabelForLatency(event.segment),
            };
            if (event.type === "start") {
              latencySegmentIds[key] = startLatencySegment(segment);
              return;
            }
            const activeId = latencySegmentIds[key];
            if (activeId) {
              endLatencySegment(activeId);
              latencySegmentIds[key] = null;
            } else if (typeof event.durationMs === "number") {
              addCompletedLatencySegment(segment, event.durationMs);
            }
          }
        : undefined;

      let streamedVoice: ReturnType<typeof prepareStreamedVoiceTurn> | null = null;
      let earlyFirstPlaybackAt: number | null = null;
      let streamTtsStartedAt: number | null = null;
      let streamGenerationComplete = false;
      let responseReceipt: ResponseDeliveryReceipt | undefined;
      let resolveHandoffDelivery!: (receipt: ResponseDeliveryReceipt | undefined) => void;
      const handoffDelivery = new Promise<ResponseDeliveryReceipt | undefined>(resolve => { resolveHandoffDelivery = resolve; });
      turnController.signal.addEventListener('abort', () => resolveHandoffDelivery(responseReceipt), { once: true });
      let turnHandoffState: HandoffState | null = null;
      let turnHandoffSnapshot: HandoffSnapshot | null = null;
      let preparedState: HandoffState | null = null;
      let handoffFinalizationScheduled = false;
      let handoffLease: ReturnType<HandoffCoordinator['bind']> | null = null;
      let heldOutput = false;
      const heldEvents: Parameters<ReturnType<typeof prepareStreamedVoiceTurn>['onEvent']>[0][] = [];
      let responseMessage: ConversationMessage | null = null;
      const owningSessionId = sessionIdRef.current;
      const owningCallGeneration = callGenerationRef.current;
      const persistTurnConversation = () => {
        if (!turnHandoffSnapshot || !turnHandoffState || sessionIdRef.current !== owningSessionId
          || endedRef.current || callGenerationRef.current !== owningCallGeneration) return;
        void writeHandoffSnapshot(handoffSnapshotRef.current ?? turnHandoffSnapshot,
          parseHandoffState(handoffSnapshotRef.current?.pending_handoff) ?? turnHandoffState, undefined, conversationRef.current)
          .catch(error => { if (!(error instanceof HandoffConflictError)) console.warn('[PRD4] conversation persistence failed', error); });
      };
      const persistReceipt = (receipt: ResponseDeliveryReceipt) => {
        if (endedRef.current || callGenerationRef.current !== owningCallGeneration) return;
        responseReceipt = receipt;
        if (owningSessionId) void persistDeliveryReceipt(owningSessionId, receipt).catch(error => {
          console.error('[P1 delivery] Receipt persistence failed; local receipt retained', error);
        });
        const existing = responseMessage ?? conversationRef.current.find(m => m.delivery?.turnId === receipt.turnId);
        if (existing) { existing.delivery = receipt; existing.content = receipt.generated; }
        else if ((turnController.signal.aborted || receipt.status === 'failed') && receipt.generated && sessionIdRef.current === owningSessionId) {
          const interrupted = tagSpokenWith({ role: turnCharacter, content: receipt.generated,
            delivery: receipt, timestamp: Date.now() }, turnCharacter);
          conversationRef.current = [...conversationRef.current, interrupted];
          addMessage(interrupted);
        }
        if (owningSessionId && sessionIdRef.current === owningSessionId) {
          persistTurnConversation();
        }
      };
      try {
        const sid = sessionIdRef.current;
        if (sid) {
          const handoffWaitStartedAt = performance.now();
          await handoffWriteRef.current?.catch(() => undefined);
          const handoffPriorWriteEndedAt = performance.now();
          if (!isCurrentTurn()) return;
          const expected = handoffSnapshotRef.current ?? await readHandoffSnapshot(sid);
          const handoffReadEndedAt = performance.now();
          if (!isCurrentTurn()) return;
          if (expected.active_character !== turnCharacter || !expected.orchestration_version_id) throw new HandoffConflictError();
          turnHandoffState = advanceHandoffTurn(expected.pending_handoff, { sessionId: sid,
            sourceCharacter: turnCharacter, orchestrationVersionId: expected.orchestration_version_id, turnId, turnIndex }, handoffUserText);
          turnHandoffState.sourceCallId ??= sourceCallId(expected);
          handoffLease = handoffCoordinatorRef.current.bind(sid, turnHandoffState.sourceCallId, turnCharacter,
            expected.orchestration_version_id, turnHandoffState.requestId ?? turnHandoffState.revision);
          heldOutput = turnHandoffState.state !== 'available' && Boolean(turnHandoffState.openRequest);
          if (turnHandoffState.openRequest && turnHandoffState.state !== 'available') setHandoffIssue({
            phase: 'preparing', reason: 'Préparation du passage…', retryText: userText });
          if (turnHandoffState.state !== 'available') setCurrentHandoffOffer(null);
          const write = writeHandoffSnapshot(expected, turnHandoffState, undefined, conversationRef.current).then(saved => {
            if (isCurrentTurn()) handoffSnapshotRef.current = saved;
            return saved;
          });
          handoffWriteRef.current = write;
          turnHandoffSnapshot = await write.finally(() => { if (handoffWriteRef.current === write) handoffWriteRef.current = null; });
          // Lots T1/T2: total wait plus its three parts (previous write still pending, snapshot read, own write).
          // Measured on c293829f: the slow turns waited for the previous GM post-turn (see analyse_latence_tavus_20261119.md).
          const handoffWaitEndedAt = performance.now();
          const handoffSpan = (name: string, from: number, to: number) => ({ name, start_ms: Math.max(0, from - handoffWaitStartedAt),
            end_ms: Math.max(0, to - handoffWaitStartedAt), status: 'ok' as const });
          telemetry.server({ request_id: `${turnId}:handoff-wait`, clock: 'client_monotonic', client_origin_at: handoffWaitStartedAt,
            spans: [handoffSpan('pre_turn_handoff_wait', handoffWaitStartedAt, handoffWaitEndedAt),
              handoffSpan('pre_turn_handoff_prior_write', handoffWaitStartedAt, handoffPriorWriteEndedAt),
              handoffSpan('pre_turn_handoff_read', handoffPriorWriteEndedAt, handoffReadEndedAt),
              handoffSpan('pre_turn_handoff_own_write', handoffReadEndedAt, handoffWaitEndedAt)] });
          if (!isCurrentTurn()) return;
          handoffPhaseRef.current = 'revoked';
          if (parseHandoffState(expected.pending_handoff)?.state === 'available' && turnHandoffState.state !== 'available') void appendExperienceEvent({
            sessionId: sid, eventKey: `handoff-revoked:${turnId}`, eventType: 'handoff_revoked', turnId, turnIndex,
            character: turnCharacter, payload: { reason: 'explicit_request_change' } });
        }
        const turnCharacterContext = activeCharacterContextRef.current;
        if (!turnCharacterContext || turnCharacterContext.characterKey !== activeCharacterRef.current) {
          throw new Error("Character context is missing or obsolete; generation blocked");
        }
        // Traçabilité : version de fiche utilisée par personnage, écrite une fois par changement.
        if (sessionIdRef.current && promptVersionsRef.current[turnCharacterContext.characterKey] !== turnCharacterContext.promptUpdatedAt) {
          promptVersionsRef.current = { ...promptVersionsRef.current, [turnCharacterContext.characterKey]: turnCharacterContext.promptUpdatedAt };
          void updatePRD4ExperienceState(sessionIdRef.current, {
            characterPromptVersions: promptVersionsRef.current,
            gmCodeVersion: GM_CODE_VERSION,
          }).catch(() => undefined);
        }
        const postVideoContext = pendingPostVideoContextRef.current ?? undefined;
        pendingPostVideoContextRef.current = null;
        // Consommation one-shot : une guidance périmée ne doit pas survivre à son tour.
        const requestedSwitch = detectPlayerSwitchRequest(handoffUserText, activeCharacterRef.current);
        const switchGuidance = requestedSwitch
          ? buildSwitchRequestGuidance(activeCharacterRef.current, requestedSwitch)
          : null;
        const gmGuidanceParts: GmGuidancePart[] = [
          ...(pendingGmGuidanceRef.current ? [pendingGmGuidanceRef.current] : []),
          ...(switchGuidance ? [{ kind: "switch_request" as const, text: switchGuidance }] : []),
        ];
        const gmGuidance = joinGuidanceParts(gmGuidanceParts);
        pendingGmGuidanceRef.current = null;
        // Consommation one-shot : un état de parole périmé ne survit pas à son tour.
        const gmSpeechState = pendingSpeechStateRef.current;
        pendingSpeechStateRef.current = null;
        const playedSpeechStateRef = { current: null as string | null };

        const priorConversation = sliceConversationForCharacter(
          conversationRef.current.slice(0, -1),
          activeCharacterRef.current,
        );
        let speechRuntimeForVoice: { rugosite: number; states: string[] } = { rugosite: 0, states: [] };
        const speechSettingsForVoice = getSpeechPerformanceSettings();
        const incremental = incrementalOutputEnabledRef.current
          && responseOutputRef.current?.mode === 'tts'
          && (activeTTSProviderIdRef.current ?? getActiveProviderId()) === 'gradium';
        if (incremental) {
          streamTtsStartedAt = performance.now();
          lastCharacterTextRef.current = '';
          const voiceId = activeVoiceIdRef.current ?? undefined;
          const performanceIntent = derivePerformanceIntent({ text: '', characterKey: turnCharacter,
            previousEmotionalState: pendingEmotionalStateRef.current, userMessage: userText,
            pacing: pacingFor(turnCharacter, turnId) });
          streamedVoice = prepareStreamedVoiceTurn({ characterKey: turnCharacter, voiceId,
            resolveSpeechPerformance: (state, text) => {
              const intent = derivePerformanceIntent({ text, characterKey: turnCharacter,
                speechState: state, rugosite: speechRuntimeForVoice.rugosite, validSpeechStates: speechRuntimeForVoice.states,
                speechSettings: speechSettingsForVoice, previousEmotionalState: pendingEmotionalStateRef.current,
                pacing: pacingFor(turnCharacter, turnId) });
              rememberReplyPacing(turnCharacter, turnId, intent);
              logPerformanceIntent(intent, { turnId, characterKey: turnCharacter, mappingVersion: intent.mappingVersion });
              trackEvent('prd4_tts_performance', { session_id: owningSessionId, turn_id: turnId, turn_index: turnIndex,
                character: turnCharacter, emotion: intent.emotion, intensity: intent.intensity, source: intent.source,
                speech_state: intent.speechState ?? null, mapping_version: intent.mappingVersion ?? null, tempered: intent.tempered ?? null,
                paced_from: intent.paced?.from ?? null, outburst: intent.outburst ?? null });
              return intent;
            },
            performance: performanceIntent, signal: turnController.signal,
            turn_id: turnId, turn_index: turnIndex, session_id: owningSessionId,
            attempt_id: telemetry.attemptId, onVoiceObservation: telemetry.observe,
            onServiceObserved: telemetry.service }, {
            onPlaybackStart: () => {
              if (!isCurrentTurn()) return;
              earlyFirstPlaybackAt = performance.now();
              if (streamGenerationComplete && processingWatchdogRef.current) {
                window.clearTimeout(processingWatchdogRef.current); processingWatchdogRef.current = null;
              }
              setAudioState('max_speaking');
              // This watchdog protects generation until completion, even if audio has begun.
            },
            onReceipt: persistReceipt,

          });
          streamedVoiceRef.current = streamedVoice;
        }
        // Lot T7 (prototype), generalized by latency lot 4: an output whose switch is on (Tavus with Ava's
        // audio, Anam, voice-only TTS) speaks the first safe phrase while the LLM is still answering.
        // Never with an open passage request (output stays held), never when Gradium's progressive voice runs.
        let avatarPlaybackAt: number | null = null;
        let latePlaybackStart: (() => void) | null = null;
        let avatarStream: StreamedOutputSink | null = null;
        const streamingOutput = responseOutputRef.current;
        const outputStreamMode = chooseOutputStreamMode({ gradiumIncremental: Boolean(streamedVoice), held: heldOutput,
          streamable: Boolean(streamingOutput?.renderTextStream) && streamingOutput?.canStreamText?.() === true });
        telemetry.outputStream({ output: streamingOutput?.mode === 'streaming_avatar' ? streamingOutput.provider : 'tts', mode: outputStreamMode });
        if (outputStreamMode === 'feed') {
          avatarStream = createStreamedOutputSink((firstText, feed, responseIntent) => {
            streamTtsStartedAt ??= performance.now();
            return renderResponseText(firstText, {
              feed, turnId, turnIndex, attemptId: telemetry.attemptId, onVoiceObservation: telemetry.observe,
              onServiceObserved: telemetry.service, onAvatarCue: telemetry.avatarCue, signal: turnController.signal,
              onPlaybackStart: () => {
                if (!isCurrentTurn()) return;
                avatarPlaybackAt ??= performance.now();
                earlyFirstPlaybackAt ??= avatarPlaybackAt;
                latePlaybackStart?.();
              },
              voiceId: activeVoiceIdRef.current ?? undefined, providerId: activeTTSProviderIdRef.current ?? undefined,
              characterKey: turnCharacter, userMessage: userText,
              speechPerformanceContext: { state: responseIntent?.parole ?? null,
                rugosite: speechRuntimeForVoice.rugosite, states: speechRuntimeForVoice.states },
            });
          }, response => {
            if (streamingOutput?.mode === 'streaming_avatar') expectedAvatarTextRef.current.set(turnId, response);
          }, turnController.signal);
        }
        const prepareHandoff = async (ev: import('@/types').PRD4PostTurnEvaluation, text: string, preparationSignal: AbortSignal, started: number): Promise<boolean> => {
          if (!turnHandoffState || !turnHandoffSnapshot || !handoffLease?.current() || endedRef.current) return false;
          if (turnHandoffState.state === 'available') return true;
          if (!ev.handoff_assessment && ev.action?.type === 'none' && ev.execution_status === 'executed'
            && !needsHandoffPreparation(text)) return true;
          // A refusal/defer is a valid conversational response, never an offer.
          if (ev.execution_status === 'executed' && ev.handoff_assessment?.consent.stance !== 'accept'
            && ev.handoff_assessment) return true;
          setHandoffIssue({ phase: 'preparing', reason: 'Préparation du passage…', retryText: userText });
          try {
            const prepared = await prepareCharacterHandoff({ state: turnHandoffState, evaluation: ev, text, userText: handoffUserText,
              history: conversationRef.current, handoffCount: handoffCountRef.current, signal: preparationSignal,
              current: handoffLease.current, readiness: getCharacterRuntimeProfile,
              persist: async next => {
                const saved = await writeHandoffSnapshot(turnHandoffSnapshot!, next, undefined, conversationRef.current, preparationSignal);
                turnHandoffSnapshot = saved; handoffSnapshotRef.current = saved;
              } });
            preparedState = prepared.state;
            setHandoffPortraits({ [prepared.target]: prepared.portraitUrl });
            if (owningSessionId) void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-prepared:${turnId}`,
              eventType: 'handoff_prepared', turnId, turnIndex, character: turnCharacter,
              payload: { requestId: preparedState.requestId, offerId: preparedState.revision,
                preparationMs: Math.round(performance.now() - started), targetCharacter: prepared.target } });
            return true;
          } catch (error) {
            if (handoffLease?.current()) {
              const reason = error instanceof HandoffConflictError ? 'offer_conflict' : error instanceof Error ? error.message : 'preparation_failed';
              setHandoffIssue({ phase: 'error', reason: error instanceof HandoffConflictError ? 'L’appel a changé dans une autre fenêtre. Recharge cet appel.' : reason === 'request_unresolved' ? 'Précise le nom du personnage à appeler.' : 'Ce passage n’est pas encore disponible. Réessaie.', retryText: userText, reload: error instanceof HandoffConflictError });
              if (owningSessionId) void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-prepare-failed:${turnId}`,
                eventType: 'handoff_blocked', turnId, turnIndex, character: turnCharacter,
                payload: { stage: 'preparation', blockedReason: reason, requestId: turnHandoffState.requestId,
                  preparationMs: Math.round(performance.now() - started) } });
            }
            return false;
          }
        };
        const turnInput = {
          onSpeechRuntimeReady: (value: { rugosite: number; states: string[] }) => { speechRuntimeForVoice = value; },
          sessionId: sessionIdRef.current,
          handoffDelivery,
          handoffRequested: Boolean(requestedSwitch),
          handoffSignal: handoffLease?.signal,
          postTurnSignal: handoffLease?.postTurnSignal,
          prepareHandoff,
          handoffOpenRequest: turnHandoffState?.openRequest ?? null,
          handoffUserText,
          conversationHistory: priorConversation,
          userMessage: userText,
          userRole: userRoleRef.current,
          hasSeenFilm: hasSeenFilmRef.current,
          minExtractsBeforeCinematic: videoTriggerSettingsRef.current.MIN_EXTRACTS_BEFORE_CINEMATIC,
          extractsSeparate: extractSettingsRef.current.ENABLED,
          userPostureRaw: userPostureRef.current?.raw ?? null,
          timeElapsedSeconds: elapsed,
          characterContext: turnCharacterContext,
          triggeredVideoIds: triggeredVideoIdsRef.current,
          postVideoContext,
          watchedVideos: formatWatchedVideos(watchedVideosRef.current) || undefined,
          gmGuidance,
          gmGuidanceParts,
          gmTopicsCovered: gmTopicsCoveredRef.current,
          gmSpeechState,
          characterStateLogged: characterStateRef.current[activeCharacterRef.current] ?? null,
          sheetCompression: sheetCompressionFor(sheetCompressionRef.current, turnCharacterContext.characterKey),
          playedSpeechStateRef,
          onLatencySegment: handleLatencySegment,
          signal: turnController.signal,
          responseDeadlineAt,
          turnId,
          turnIndex,
          diagnosticTraceEnabled: diagnosticTraceEnabledRef.current,
          onVoiceObservation: telemetry.observe,
          onServiceObserved: telemetry.service,
          onServerObserved: telemetry.server,
          onVersionsObserved: telemetry.versions,
          onGmObserved: telemetry.gm,
        };
        const streamSink = streamedVoice ?? avatarStream;
        const result = streamSink
          ? await streamPRD4Turn(turnInput, event => {
              if (event.type === 'segment' && needsHandoffPreparation(event.text)) heldOutput = true;
              if (heldOutput) heldEvents.push(event);
              else streamSink.onEvent(event);
              if (isCurrentTurn() && event.type === 'segment') {
                lastCharacterTextRef.current += ` ${event.text}`;
              }
            }, streamSink.delivery)
          : await processPRD4Turn(turnInput);

        if (!isCurrentTurn()) return;
        if (heldOutput && streamSink) {
          if (result.handoffPreparationBlocked) {
            streamSink.onEvent({ type: 'reset' });
            streamSink.onEvent({ type: 'segment', text: result.maxResponse });
            streamSink.onEvent({ type: 'complete', response: result.maxResponse });
          } else for (const event of heldEvents) streamSink.onEvent(event);
        }
        streamGenerationComplete = true;

        if (processingWatchdogRef.current) {
          window.clearTimeout(processingWatchdogRef.current);
          processingWatchdogRef.current = null;
        }

        // Finalize only the prepared request, using the ACTUAL complete receipt and the same GM evaluation.
        handoffFinalizationScheduled = true;
        // Lot T2: only a turn where a passage may be in play makes the next turn wait for the GM post-turn and its write.
        // A name alone validates in the background (see handoffFinalizationMode).
        const finalizationMode = preparedState ? 'blocking' : handoffFinalizationMode(turnHandoffState, handoffUserText,
          result.maxResponse, turnCharacter, getGameplaySettings().VOICE_HANDOFF_WAIT_ON_NAME);
        const holdNextTurn = () => {
          handoffWriteRef.current = finalizeHandoff;
          void finalizeHandoff.finally(() => { if (handoffWriteRef.current === finalizeHandoff) handoffWriteRef.current = null; }).catch(() => {});
        };
        const finalizeHandoff: Promise<HandoffSnapshot> = result.postTurnPromise.then(async ev => {
          if (!turnHandoffState || !turnHandoffSnapshot || endedRef.current) return handoffSnapshotRef.current!;
          const validatesOnReceipt = () => responseReceipt?.status === 'completed' && responseReceipt.delivered === responseReceipt.generated
            && finalizeCharacterHandoff(turnHandoffState!, ev, handoffUserText, responseReceipt, true).validation.authorized;
          const step = handoffFinalizationStep(finalizationMode, handoffLease?.current() === true, validatesOnReceipt);
          if (step === 'late' || step === 'drop') {
            // A passage validated after the next turn started is dropped, never written over it: record the loss.
            if (step === 'late' && owningSessionId) {
              void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-late:${turnId}`,
                eventType: 'handoff_blocked', turnId, turnIndex, character: turnCharacter,
                payload: { stage: 'validation', blockedReason: 'late_after_next_turn', requestId: turnHandoffState.requestId } });
            }
            return handoffSnapshotRef.current!;
          }
          if (turnHandoffState.state === 'available') return handoffSnapshotRef.current!;
          // Nothing to write (state 'none' and no consent the GM validated on the heard reply): the next turn does not
          // wait; the transcript is persisted by the receipt and by the next turn's own write.
          if (step === 'idle') {
            if (owningSessionId && ev.action?.type === 'handoff') {
              const idle = finalizeCharacterHandoff(turnHandoffState, ev, handoffUserText, responseReceipt, false);
              void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-final:${turnId}`,
                eventType: 'handoff_blocked', turnId, turnIndex, character: turnCharacter,
                payload: { stage: 'delivery', requestId: idle.state.requestId, offerId: idle.state.revision,
                  targetCharacter: idle.state.offer?.targetCharacter, blockedReason: idle.validation.reason } });
            }
            return handoffSnapshotRef.current!;
          }
          // A passage granted in the background before the next turn: that turn now waits for this write only.
          if (step === 'hold') holdNextTurn();
          // A consent the GM validated on the heard receipt, spoken without an output
          // hold, gets the same readiness/director guards instead of being dropped.
          if (!preparedState && validatesOnReceipt()) {
            try {
              const prepared = await prepareCharacterHandoff({ state: turnHandoffState, evaluation: ev, text: responseReceipt.generated,
                userText: handoffUserText, history: conversationRef.current.filter(message => message.delivery?.turnId !== turnId),
                handoffCount: handoffCountRef.current, signal: handoffLease.signal, current: handoffLease.current,
                readiness: getCharacterRuntimeProfile,
                persist: async next => {
                  const saved = await writeHandoffSnapshot(turnHandoffSnapshot!, next, undefined, conversationRef.current, handoffLease!.signal);
                  turnHandoffSnapshot = saved; handoffSnapshotRef.current = saved;
                } });
              preparedState = prepared.state;
              setHandoffPortraits({ [prepared.target]: prepared.portraitUrl });
            } catch { /* A guard or readiness refusal keeps the offer revoked below. */ }
            if (!handoffLease.current()) return handoffSnapshotRef.current!;
          }
          const assessed = finalizeCharacterHandoff(turnHandoffState, ev, handoffUserText, responseReceipt, Boolean(preparedState));
          const next = assessed.state;
          try {
            const saved = await writeHandoffSnapshot(turnHandoffSnapshot, next, undefined, conversationRef.current);
            if (!handoffLease.current()) return saved;
            handoffSnapshotRef.current = saved;
            setCurrentHandoffOffer(next.state === 'available' ? next.offer : null);
            if (next.state === 'available') {
              setHandoffIssue(null);
              if (owningSessionId) void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-validated:${turnId}`,
                eventType: 'handoff_validated', turnId, turnIndex, character: turnCharacter, payload: { requestId: next.requestId } });
            }
            else if (preparedState || turnHandoffState.openRequest) setHandoffIssue({ phase: 'error',
              reason: assessed.validation.reason === 'character_refused' ? 'Le personnage préfère poursuivre cet appel.'
                : assessed.validation.reason === 'character_deferred' ? 'Le passage attend son accord.'
                : 'Ce passage n’est pas disponible. Tu peux réessayer.', retryText: userText });
            if (owningSessionId && (preparedState || turnHandoffState.openRequest || ev.action?.type === 'handoff')) {
              void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-final:${turnId}`,
                eventType: next.state === 'available' ? 'handoff_proposed' : 'handoff_blocked', turnId, turnIndex, character: turnCharacter,
                payload: { stage: next.state === 'available' ? 'available' : 'delivery', requestId: next.requestId,
                  offerId: next.revision, targetCharacter: next.offer?.targetCharacter, blockedReason: next.state === 'available' ? null : assessed.validation.reason } });
            }
            return saved;
          } catch (error) {
            if (handoffLease.current()) setHandoffIssue({ phase: 'error', reason: 'Le passage n’a pas pu être enregistré. Recharge cet appel.', retryText: userText, reload: true });
            if (owningSessionId) void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-final-failed:${turnId}`,
              eventType: 'handoff_blocked', turnId, turnIndex, character: turnCharacter,
              payload: { stage: 'persistence', blockedReason: error instanceof HandoffConflictError ? 'offer_conflict' : 'persistence_failed' } });
            return handoffSnapshotRef.current!;
          }
        }).catch(() => {
          if (handoffLease?.current() && turnHandoffState?.openRequest) {
            setHandoffIssue({ phase: 'error', reason: 'La validation du passage a échoué. Tu peux réessayer.', retryText: userText });
            if (owningSessionId) void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-gm-failed:${turnId}`,
              eventType: 'handoff_blocked', turnId, turnIndex, character: turnCharacter,
              payload: { stage: 'validation', blockedReason: 'gm_unavailable', requestId: turnHandoffState.requestId } });
          }
          return handoffSnapshotRef.current!;
        });
        if (finalizationMode === 'blocking') holdNextTurn();

        const ttsStart = streamTtsStartedAt ?? performance.now();
        const responseReadyMs = Math.max(0, Math.round(performance.now() - inputReadyAt));
        const blocker =
          (result.timings.max_ms ?? 0) >= (result.timings.rag_ms ?? 0) ? "max_ms" : "rag_ms";
        const maxMsg: ConversationMessage = tagSpokenWith({
          role: activeCharacterRef.current,
          content: result.maxResponse,
          timestamp: Date.now(),
          pipeline: {
            rag_ms: result.timings.rag_ms,
            max_ms: result.timings.max_ms,
            total_ms: responseReadyMs,
            latency_origin: latencyOrigin,
            first_sound_status: "not_measured",
            blocker,
            segmentServices: {
              rag_ms: ragService,
              max_ms: getConfiguredLLMServiceInfo(llmSettings?.LLM_MODEL),
            },
            ...(result.promptSections ? { prompt: result.promptSections } : {}),
          },
        }, activeCharacterRef.current);
        responseMessage = maxMsg;
        if (responseReceipt) maxMsg.delivery = responseReceipt;
        conversationRef.current = [...conversationRef.current, maxMsg];
        addMessage(maxMsg);
        setMaxSubtitle(result.maxResponse);
        lastCharacterTextRef.current = result.maxResponse;
        setAudioState(
          responseOutputRef.current?.mode === "streaming_avatar"
            ? "max_thinking"
            : "max_speaking",
        );

        // Ava owns the exact final text; the selected output only renders it.
        // Avatar providers are never allowed to generate or transform a reply.
        const outputAtStart = responseOutputRef.current;
        const outputLatencySegmentId = latencyOverlayEnabled
          ? startLatencySegment({
              segment: "TTS",
              service: outputAtStart?.mode === "streaming_avatar"
                ? `Avatar · ${outputAtStart.provider}`
                : latencyServiceLabel(ttsService),
            })
          : null;
        let outputLatencySegmentDone = false;
        let firstPlaybackAt: number | null = earlyFirstPlaybackAt;
        const outputController = new AbortController();
        activeOutputControllerRef.current = outputController;
        const abortOutputFromTurn = () => outputController.abort(turnController.signal.reason);
        turnController.signal.addEventListener("abort", abortOutputFromTurn, { once: true });
        if (earlyFirstPlaybackAt == null) processingWatchdogRef.current = window.setTimeout(() => {
          if (activeOutputControllerRef.current !== outputController || outputController.signal.aborted) return;
          console.warn("[PRD4] TTS first-audio watchdog fired — cancelling output only");
          outputController.abort("tts-first-audio-deadline");
          streamedVoice?.cancel("tts-first-audio-deadline");
          try { responseOutputRef.current?.interrupt(); } catch { /* ignore */ }
          setAudioState("idle");
          toast({
            title: "La voix prend trop de temps",
            description: "La réponse du personnage reste affichée. Tu peux continuer.",
            variant: "destructive",
          });
          trackEvent("prd4_tts_first_audio_timeout", {
            session_id: sessionIdRef.current,
            turn_id: turnId,
            turn_index: turnIndex,
            deadline_ms: TURN_FIRST_AUDIO_DEADLINE_MS,
          });
          const observed = getPassiveVoiceNetworkObservation();
          recordPassiveVoiceNetworkObservation({
            firstAudioTimeouts: observed.firstAudioTimeouts + 1,
          });
        }, TURN_FIRST_AUDIO_DEADLINE_MS);
        const onPlaybackStart = () => {
          if (!isCurrentTurn() || outputController.signal.aborted) return;
          firstPlaybackAt ??= performance.now();
          // Blob/avatars expose software playback start, never a physical acoustic timestamp.
          if (!streamedVoice) telemetry.observe("output_estimated", firstPlaybackAt);
          if (processingWatchdogRef.current) {
            window.clearTimeout(processingWatchdogRef.current);
            processingWatchdogRef.current = null;
          }
          if (outputLatencySegmentDone) return;
          outputLatencySegmentDone = true;
          endLatencySegment(outputLatencySegmentId);
          recordPassiveVoiceNetworkObservation({
            firstAudioMs: Math.round(performance.now() - ttsStart),
            firstAudioTimeouts: 0,
          });
        };
        // One guard for every director action; the cinematic path below and the
        // post-reply director share it so a waiting video obeys the same rules.
        if (avatarStream) {
          latePlaybackStart = onPlaybackStart;
          if (avatarPlaybackAt != null) onPlaybackStart();
        }
        const guardDirector = (decision: ExperienceDirectorDecisionV1,
          director: { config: PRD4PostTurnEvaluation["orchestration_config"]; versionId: string | null | undefined },
          videos: VideoTriggerRow[], proposalProfile: { enabled?: boolean; ready?: boolean } | null) => {
          const directorConfig = director.config;
          const settings = videoTriggerSettingsRef.current;
          const proposalTarget = decision.action.type === 'handoff' ? decision.action.targetCharacter : null;
          return validateDirectorDecision(decision, {
            configPublished: Boolean(director.versionId && directorConfig),
            currentCharacter: activeCharacterRef.current,
            userTurn: turnIndex,
            completedExchanges: completedCallExchanges(conversationRef.current, turnCharacter),
            handoffCount: handoffCountRef.current,
            handoffPending: Boolean(handoffOfferRef.current),
            lastHandoffTurn: lastHandoffUserTurn(conversationRef.current),
            handoffsEnabled: directorConfig?.editor.allowHandoffs ?? DEFAULT_DIRECTOR_CONFIG.editor.allowHandoffs,
            minimumHandoffTurn: directorConfig?.minimumHandoffTurn ?? DEFAULT_DIRECTOR_CONFIG.minimumHandoffTurn,
            maximumHandoffsPerSession: directorConfig?.maximumHandoffsPerSession ?? DEFAULT_DIRECTOR_CONFIG.maximumHandoffsPerSession,
            minimumTurnsBetweenHandoffs: directorConfig?.minimumTurnsBetweenHandoffs ?? DEFAULT_DIRECTOR_CONFIG.minimumTurnsBetweenHandoffs,
            targetReady: proposalProfile?.enabled === true && proposalProfile.ready === true
              && Boolean(proposalTarget && directorConfig?.activeCharacters.includes(proposalTarget)),
            playedVideoIds: triggeredVideoIdsRef.current,
            availableVideoIds: videos.filter((video) => Boolean(video.video_url)).map((video) => video.id),
            eligibleVideoIds: selectEligibleVideos(videos, {
              path: experiencePathFromFilmAnswer(hasSeenFilmRef.current),
              currentCharacter: activeCharacterRef.current,
              playedVideoIds: triggeredVideoIdsRef.current,
              extractsShown: countPlayedExtracts(videos, triggeredVideoIdsRef.current),
              minExtractsBeforeCinematic: settings.MIN_EXTRACTS_BEFORE_CINEMATIC,
              extractsSeparate: extractSettingsRef.current.ENABLED,
            }).map((video) => video.id),
            lastVideoTurn: Number.isFinite(lastVideoTurnRef.current) ? lastVideoTurnRef.current : null,
            minimumVideoTurn: settings.ENABLED ? settings.MIN_TURNS_BEFORE_FIRST : Number.MAX_SAFE_INTEGER,
            minimumTurnsBetweenVideos: settings.MIN_TURNS_BETWEEN,
            maximumVideosPerSession: settings.MAX_PER_SESSION,
            cinematicsEnabled: directorConfig?.editor.allowCinematics ?? true,
            resultIsCurrent: isCurrentTurn(),
          });
        };
        const journalFor = (
          mechanism: "overlay" | "extract" | "game_master",
          candidates: readonly { id: string; title?: string | null }[],
          excluded: readonly { id: string; reason: string | null | undefined }[],
          linkDetail?: string | null,
        ) => videoDecisionJournal({ mechanism, candidates, excluded, replyText: result.maxResponse, userText, linkDetail });
        const logDirectorBlocked = (guarded: GuardedDirectorDecision, ev: PRD4PostTurnEvaluation, extra: Record<string, unknown> = {}) => {
          if (guarded.accepted || guarded.recommendedAction.type === "none") return;
          const sid = sessionIdRef.current;
          trackEvent(`prd4_${guarded.recommendedAction.type}_blocked`, { session_id: sid, turn_id: turnId, reason: guarded.blockedReason });
          if (sid) void appendExperienceEvent({
            sessionId: sid,
            eventKey: `director-blocked:${turnId}:${guarded.recommendedAction.type}`,
            eventType: guarded.recommendedAction.type === "handoff" ? "handoff_blocked" : "cinematic_blocked",
            turnId,
            turnIndex,
            character: activeCharacterRef.current,
            orchestrationVersionId: ev.orchestration_version_id,
            payload: { blockedReason: guarded.blockedReason, action: guarded.recommendedAction, ...extra },
          });
        };

        const presentation = cinematicPresentationFrom(videoTriggerSettingsRef.current.PRESENTATION);
        // Reserved at decision time: a waiting video is never offered twice and counts for spacing
        // (the same counters for both presentations).
        const reserveCinematic = (video: VideoTriggerRow, decision: { reason: string | null; confidence: number | null;
          orchestrationVersionId: string | null; source: string; latencyMs?: number; extra?: Record<string, unknown> }) => {
          const sid = sessionIdRef.current;
          cinematicMetaRef.current = { turnId, turnIndex, reason: decision.reason, confidence: decision.confidence,
            orchestrationVersionId: decision.orchestrationVersionId, previousLastVideoTurn: lastVideoTurnRef.current };
          triggeredVideoIdsRef.current = [...triggeredVideoIdsRef.current, video.id];
          lastVideoTurnRef.current = turnIndex;
          trackEvent("prd4_video_recommended", { session_id: sid, turn_id: turnId, video_id: video.id, confidence: decision.confidence,
            presentation, source: decision.source });
          if (sid) void appendExperienceEvent({
            sessionId: sid,
            eventKey: `cinematic-recommended:${turnId}`,
            eventType: "cinematic_recommended",
            turnId,
            turnIndex,
            character: activeCharacterRef.current,
            orchestrationVersionId: decision.orchestrationVersionId,
            payload: { videoId: video.id, reason: decision.reason, confidence: decision.confidence, presentation,
              source: decision.source, ...(decision.latencyMs != null ? { selectionMs: decision.latencyMs } : {}), ...decision.extra },
          });
        };

        if (presentation === "interrupt") {
          // Lot 3b: the cinematic decision is read as soon as the GM answers (after the reply was
          // heard). The video waits in the transition machine and player input is held meanwhile.
          void result.postTurnPromise.then(async (ev) => {
            if (!isCurrentTurn() || ev.execution_status !== "executed" || ev.action?.type !== "cinematic") return;
            const videos = await withTimeout('director_videos', getVideoTriggersCached(), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => []);
            if (!isCurrentTurn()) return;
            const guarded = guardDirector({
              labels: ev.labels ?? { themes: [], topics: [], intentions: [] },
              nextTurnGuidance: ev.next_turn_guidance || null,
              memoryDelta: ev.memory_delta ?? null,
              action: ev.action,
            }, { config: ev.orchestration_config, versionId: ev.orchestration_version_id }, videos, null);
            const triggerSettings = videoTriggerSettingsRef.current;
            const eligible = selectEligibleVideos(videos, {
              path: experiencePathFromFilmAnswer(hasSeenFilmRef.current),
              currentCharacter: activeCharacterRef.current,
              playedVideoIds: triggeredVideoIdsRef.current,
              extractsShown: countPlayedExtracts(videos, triggeredVideoIdsRef.current),
              minExtractsBeforeCinematic: triggerSettings.MIN_EXTRACTS_BEFORE_CINEMATIC,
              extractsSeparate: extractSettingsRef.current.ENABLED,
            });
            const excluded = videos.filter((video) => Boolean(video.video_url)).flatMap((video) => {
              const guard = guardDirector({
                labels: ev.labels ?? { themes: [], topics: [], intentions: [] },
                nextTurnGuidance: null,
                memoryDelta: null,
                action: { type: "cinematic", videoId: video.id, reason: "journal", confidence: 1 },
              }, { config: ev.orchestration_config, versionId: ev.orchestration_version_id }, videos, null);
              return guard.accepted ? [] : [{ id: video.id, reason: guard.blockedReason }];
            });
            const journal = journalFor("game_master", eligible, excluded);
            logDirectorBlocked(guarded, ev, journal);
            if (guarded.action.type !== "cinematic" || cinematicRef.current.phase !== "idle") return;
            const cinematic = guarded.action;
            const video = videos.find((candidate) => candidate.id === cinematic.videoId && candidate.video_url) ?? null;
            if (!video) return;
            reserveCinematic(video, { reason: cinematic.reason ?? null, confidence: cinematic.confidence ?? null,
              orchestrationVersionId: ev.orchestration_version_id ?? null, source: "game_master", extra: journal });
            const audio = audioStateRef.current;
            dispatchCinematicRef.current({
              type: "decided",
              video,
              at: performance.now(),
              conversationBusy: isProcessingRef.current,
              playerSpeaking: audio === "user_speaking" || audio === "user_finalizing" || handsFreeTimerRef.current !== null
                || handsFreeFinalizingRef.current || acousticVoiceRef.current,
            });
          }).catch((cinematicError) => console.warn("[PRD4] cinematic decision ignored:", cinematicError));
        } else {
          // Overlay: the GM judges a turn only after its reply was heard, too late to illustrate it.
          // A short dedicated selection reads the reply text now, while the voice starts, among the
          // videos the same guards allow; no answer in time → the reply stays as it is.
          void (async () => {
            const director = result.director ?? { versionId: null, config: null };
            const sid = sessionIdRef.current;
            const logOverlaySkip = (blockedReason: string, payload: Record<string, unknown> = {}) => {
              trackEvent("prd4_cinematic_blocked", { session_id: sid, turn_id: turnId, reason: blockedReason, presentation });
              if (sid) void appendExperienceEvent({
                sessionId: sid,
                eventKey: `overlay-selection:${turnId}`,
                eventType: "cinematic_blocked",
                turnId,
                turnIndex,
                character: activeCharacterRef.current,
                orchestrationVersionId: director.versionId,
                payload: { blockedReason, presentation, ...payload },
              });
            };
            const replyStillAhead = () => {
              const audio = audioStateRef.current;
              const inFlight = isCurrentTurn() && activeOutputControllerRef.current === outputController && !outputController.signal.aborted
                && (audio === "max_thinking" || audio === "max_speaking");
              const remainingSpeechMs = estimatedRemainingSpeechMs(result.maxResponse, firstPlaybackAt, performance.now());
              return { inFlight, remainingSpeechMs, enough: overlayHasTimeToShow(remainingSpeechMs) };
            };
            if (cinematicRef.current.phase !== "idle" || !result.maxResponse.trim() || result.handoffPreparationBlocked) return;
            const videos = await withTimeout('overlay_videos', getVideoTriggersCached(), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => []);
            const noLabels = { themes: [], topics: [], intentions: [] };
            const guardVideo = (video: VideoTriggerRow) => guardDirector({ labels: noLabels, nextTurnGuidance: null, memoryDelta: null,
              action: { type: "cinematic", videoId: video.id, reason: "overlay", confidence: 1 } }, director, videos, null);
            const allowed = (video: VideoTriggerRow) => guardVideo(video).accepted;
            // Frequency, eligibility and played videos first: no selection call when nothing may play.
            const playable = videos.filter((video) => Boolean(video.video_url));
            const guardedPlayable = playable.map((video) => ({ video, guard: guardVideo(video) }));
            const candidates = guardedPlayable.filter((entry) => entry.guard.accepted).map((entry) => entry.video);
            const excluded = guardedPlayable
              .filter((entry) => !entry.guard.accepted)
              .map((entry) => ({ id: entry.video.id, reason: entry.guard.blockedReason ?? "unknown" }));
            const ordered = orderOverlayCandidates(candidates, result.maxResponse);
            const overlayJournal = (linkDetail?: string | null) => journalFor("overlay", ordered, excluded, linkDetail);
            if (!candidates.length) {
              // Lot 2: a turn kept free by the backoffice rules (first video, spacing, maximum) is visible.
              const guardReasons: Record<string, number> = {};
              for (const entry of excluded) guardReasons[entry.reason] = (guardReasons[entry.reason] ?? 0) + 1;
              const mainReason = Object.entries(guardReasons).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "no_video";
              const rules = videoTriggerSettingsRef.current;
              logOverlaySkip("overlay_no_allowed_video", { guardReason: mainReason, guardReasons, videos: playable.length,
                // The backoffice rules as applied this turn, to check the spacing against the settings.
                rules: { minTurnsBeforeFirst: rules.MIN_TURNS_BEFORE_FIRST, minTurnsBetween: rules.MIN_TURNS_BETWEEN,
                  maxPerSession: rules.MAX_PER_SESSION, lastVideoTurn: Number.isFinite(lastVideoTurnRef.current) ? lastVideoTurnRef.current : null,
                  played: triggeredVideoIdsRef.current.length }, ...overlayJournal() });
              return;
            }
            const before = replyStillAhead();
            if (!before.inFlight || !before.enough) {
              logOverlaySkip(before.inFlight ? "overlay_reply_too_short" : "overlay_reply_over", { remainingSpeechMs: before.remainingSpeechMs, ...overlayJournal() });
              return;
            }
            const llm = getLLMSettings();
            const selectorModel = llm.LLM_MODEL_GM;
            const timeoutMs = overlaySelectionTimeoutMs(before.remainingSpeechMs,
              OVERLAY_MIN_REMAINING_SPEECH_MS + CINEMATIC_OVERLAY_REVEAL_MS);
            const selection = await selectOverlayVideo({
              replyText: result.maxResponse,
              userMessage: userText,
              characterName: characterDisplayName(turnCharacter),
              candidates,
              recentExchanges: recentOverlayExchanges(conversationRef.current, { userMessage: userText, replyText: result.maxResponse }),
              signal: outputController.signal,
              timeoutMs,
            }, async (messages, options) => (await callLLMWithUsage(messages, {
              model: selectorModel,
              temperature: 0,
              max_tokens: OVERLAY_SELECTOR_MAX_TOKENS,
              reasoning: false,
              disableReasoning: true,
              timeoutMs: options.timeoutMs,
              signal: options.signal,
              feature_key: "prd4_overlay_video_selection",
              session_id: sid ?? undefined,
            })).content);
            if (selection.status !== "selected") {
              logOverlaySkip(`overlay_selection_${selection.status}`, { selectionMs: selection.latencyMs, detail: selection.detail ?? null,
                timeoutMs, model: selectorModel, ...overlayJournal(selection.status === "weak_link" ? selection.detail ?? null : null) });
              return;
            }
            const video = candidates.find((candidate) => candidate.id === selection.videoId) ?? null;
            const after = replyStillAhead();
            if (!video || !after.inFlight || !after.enough || cinematicRef.current.phase !== "idle" || !allowed(video)) {
              logOverlaySkip(!after.inFlight ? "overlay_reply_over" : "overlay_reply_too_short",
                { videoId: selection.videoId, selectionMs: selection.latencyMs, remainingSpeechMs: after.remainingSpeechMs, ...overlayJournal() });
              return;
            }
            reserveCinematic(video, { reason: selection.reason || null, confidence: selection.confidence,
              orchestrationVersionId: director.versionId, source: "overlay_selector", latencyMs: selection.latencyMs,
              extra: { replyCue: selection.replyCue, videoCue: selection.videoCue, timeoutMs, model: selectorModel, ...overlayJournal() } });
            dispatchCinematicRef.current({
              type: "decided",
              video,
              at: performance.now(),
              presentation,
              replySpeaking: audioStateRef.current === "max_speaking",
              conversationBusy: true,
              playerSpeaking: false,
            });
          })().catch((cinematicError) => console.warn("[PRD4] overlay cinematic ignored:", cinematicError));
        }

        // Film extracts (« film pas vu »): their own selection, settings and playback, in parallel with
        // the cinematics. Decided while the reply is still ahead; a late decision, another turn,
        // character or video in progress drops it (no waiting). Spoken → after the reply with its own
        // sound; silent → laid over the voice.
        if (extractSettingsRef.current.ENABLED && !result.handoffPreparationBlocked && result.maxResponse.trim()) void (async () => {
          const sid = sessionIdRef.current;
          const director = result.director ?? { versionId: null, config: null };
          const logExtractSkip = (blockedReason: string, payload: Record<string, unknown> = {}) => {
            trackEvent("prd4_extract_blocked", { session_id: sid, turn_id: turnId, reason: blockedReason });
            if (sid) void appendExperienceEvent({
              sessionId: sid,
              eventKey: `extract-selection:${turnId}`,
              eventType: "cinematic_blocked",
              turnId,
              turnIndex,
              character: activeCharacterRef.current,
              orchestrationVersionId: director.versionId,
              payload: { blockedReason, mechanism: "extract", ...payload },
            });
          };
          const replyAhead = () => {
            const audio = audioStateRef.current;
            const inFlight = isCurrentTurn() && activeOutputControllerRef.current === outputController && !outputController.signal.aborted
              && (audio === "max_thinking" || audio === "max_speaking");
            return { inFlight, remainingSpeechMs: estimatedRemainingSpeechMs(result.maxResponse, firstPlaybackAt, performance.now()) };
          };
          const videos = await withTimeout('extract_videos', getVideoTriggersCached(), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => []);
          const gate = selectExtractCandidates(videos as ExtractVideo[], {
            path: experiencePathFromFilmAnswer(hasSeenFilmRef.current),
            character: turnCharacter,
            shownVideoIds: triggeredVideoIdsRef.current,
            settings: extractSettingsRef.current,
            userTurn: turnIndex,
            lastExtractTurn: Number.isFinite(lastExtractTurnRef.current) ? lastExtractTurnRef.current : null,
          });
          const extractExcluded = (videos as ExtractVideo[]).flatMap((video) => {
            const usability = extractUsability(video, {
              character: turnCharacter,
              shownVideoIds: triggeredVideoIdsRef.current,
              requireVerifiedTranscript: extractSettingsRef.current.REQUIRE_VERIFIED_TRANSCRIPT,
            });
            if (usability === "usable" || usability === "not_extract") return [];
            return [{ id: video.id, reason: usability }];
          });
          if ("reason" in gate) {
            // Silent for paths and settings that simply do not apply; visible when usable extracts exist but are held back.
            if (gate.reason !== "extract_film_seen_path" && gate.reason !== "extracts_disabled") {
              logExtractSkip(gate.reason, { skipped: gate.skippedByReason, ...journalFor("extract", [], extractExcluded) });
            }
            return;
          }
          const orderedExtracts = orderExtractCandidates(gate.candidates);
          const extractJournal = (linkDetail?: string | null) => journalFor("extract", orderedExtracts, extractExcluded, linkDetail);
          if (cinematicRef.current.phase !== "idle") { logExtractSkip("extract_video_overlap", extractJournal()); return; }
          const before = replyAhead();
          if (!before.inFlight) { logExtractSkip("extract_reply_over", { remainingSpeechMs: before.remainingSpeechMs, ...extractJournal() }); return; }
          const llm = getLLMSettings();
          const selectorModel = llm.LLM_MODEL_GM;
          const timeoutMs = extractSelectionTimeoutMs(before.remainingSpeechMs);
          const shownExtracts = (videos as ExtractVideo[]).filter((video) => triggeredVideoIdsRef.current.includes(video.id) && video.nature === "extract")
            .map((video) => ({ title: video.title, summary: video.description || video.ai_description || "" }));
          const selection = await selectExtract({
            replyText: result.maxResponse,
            userMessage: userText,
            characterName: characterDisplayName(turnCharacter),
            candidates: gate.candidates,
            shown: shownExtracts,
            recentExchanges: recentOverlayExchanges(conversationRef.current, { userMessage: userText, replyText: result.maxResponse }),
            signal: outputController.signal,
            timeoutMs,
          }, async (messages, options) => (await callLLMWithUsage(messages, {
            model: selectorModel,
            temperature: 0,
            max_tokens: EXTRACT_SELECTOR_MAX_TOKENS,
            reasoning: false,
            disableReasoning: true,
            timeoutMs: options.timeoutMs,
            signal: options.signal,
            feature_key: "prd4_extract_selection",
            session_id: sid ?? undefined,
          })).content);
          if (selection.status !== "selected") {
            logExtractSkip(`extract_selection_${selection.status}`, { selectionMs: selection.latencyMs, detail: selection.detail ?? null,
              timeoutMs, model: selectorModel, ...extractJournal(selection.status === "weak_link" ? selection.detail ?? null : null) });
            return;
          }
          const video = gate.candidates.find((candidate) => candidate.id === selection.videoId) ?? null;
          const after = replyAhead();
          const blocked = !video ? "extract_unknown_video" : extractDecisionBlockedReason({
            turnIsCurrent: isCurrentTurn(),
            replyInFlight: after.inFlight,
            sameCharacter: activeCharacterRef.current === turnCharacter,
            transitionIdle: cinematicRef.current.phase === "idle",
            alreadyShown: triggeredVideoIdsRef.current.includes(video.id),
            enoughSpeechForOverlay: overlayHasTimeToShow(after.remainingSpeechMs),
            presentation: selection.presentation,
          });
          if (!video || blocked) {
            logExtractSkip(blocked ?? "extract_unknown_video", { videoId: selection.videoId, selectionMs: selection.latencyMs, remainingSpeechMs: after.remainingSpeechMs, ...extractJournal() });
            return;
          }
          // Reserved at decision time: never offered twice, counted for the extracts' own spacing.
          extractMetaRef.current = { videoId: video.id, question: userText, previousLastExtractTurn: lastExtractTurnRef.current };
          cinematicMetaRef.current = { turnId, turnIndex, reason: selection.reason || null, confidence: selection.confidence,
            orchestrationVersionId: director.versionId ?? null, previousLastVideoTurn: lastVideoTurnRef.current };
          triggeredVideoIdsRef.current = [...triggeredVideoIdsRef.current, video.id];
          lastExtractTurnRef.current = turnIndex;
          trackEvent("prd4_video_recommended", { session_id: sid, turn_id: turnId, video_id: video.id, confidence: selection.confidence,
            presentation: selection.presentation, source: "extract_selector" });
          if (sid) void appendExperienceEvent({
            sessionId: sid,
            eventKey: `cinematic-recommended:${turnId}`,
            eventType: "cinematic_recommended",
            turnId,
            turnIndex,
            character: activeCharacterRef.current,
            orchestrationVersionId: director.versionId,
            payload: { videoId: video.id, reason: selection.reason, confidence: selection.confidence, presentation: selection.presentation,
              source: "extract_selector", dialogue: video.dialogue ?? null, selectionMs: selection.latencyMs,
              replyCue: selection.replyCue, videoCue: selection.videoCue, complement: selection.complement, timeoutMs, model: selectorModel,
              ...extractJournal() },
          });
          dispatchCinematicRef.current({
            type: "decided",
            video: video as unknown as VideoTriggerRow,
            at: performance.now(),
            presentation: extractPresentation(video),
            replySpeaking: audioStateRef.current === "max_speaking",
            conversationBusy: true,
            playerSpeaking: false,
          });
        })().catch((extractError) => console.warn("[PRD4] extract selection ignored:", extractError));

        const outputResult = await (streamedVoice ? streamedVoice.finish() : avatarStream?.render ?? renderResponseText(result.maxResponse, {
          turnId,
          turnIndex,
          attemptId: telemetry.attemptId,
          onVoiceObservation: telemetry.observe,
          onServiceObserved: telemetry.service,
          onAvatarCue: telemetry.avatarCue,
          signal: outputController.signal,
          onPlaybackStart,
          voiceId: activeVoiceIdRef.current ?? undefined,
          providerId: activeTTSProviderIdRef.current ?? undefined,
          characterKey: activeCharacterRef.current,
          userMessage: userText,
          speechPerformanceContext: result.speechPerformanceContext,
        })).finally(() => {
          turnController.signal.removeEventListener("abort", abortOutputFromTurn);
          if (activeOutputControllerRef.current === outputController) activeOutputControllerRef.current = null;
          if (!outputLatencySegmentDone) endLatencySegment(outputLatencySegmentId);
        });
        if (processingWatchdogRef.current) {
          window.clearTimeout(processingWatchdogRef.current);
          processingWatchdogRef.current = null;
        }
        if (!streamedVoice) {
          const complete = outputResult.status === 'played' && outputResult.failedSegments === 0
            && outputResult.playedSegments > 0 && outputResult.playedSegments === outputResult.generatedSegments;
          // Interruption douce : le reçu garde seulement les phrases entendues jusqu'au bout.
          const soft = outputResult.soft ? heardPrefix(result.maxResponse, outputResult.soft.heardTexts) : null;
          persistReceipt({ turnId, turnIndex, character: turnCharacter, intent: null, generated: result.maxResponse,
            delivered: soft ? soft.delivered : complete ? result.maxResponse : '',
            uncertain: soft ? soft.uncertain : complete ? '' : result.maxResponse, privateContinuation: '',
            status: soft ? (!soft.delivered ? 'cancelled' : soft.uncertain ? 'interrupted' : 'completed') : complete ? 'completed' : outputResult.status === 'cancelled' ? 'cancelled' : 'failed',
            scheduledSamples: null, playedSamples: null, sampleRate: null });
        }
        resolveHandoffDelivery(responseReceipt);
        avatarStream?.confirmHeard(responseReceipt?.delivered ?? '');
        if (outputResult.status === "played") telemetry.observe("audio_end");
        if (streamedVoice && earlyFirstPlaybackAt != null) onPlaybackStart();
        telemetry.durations(outputResult.generatedSegments > 0 ? outputResult.generationWallMs ?? null : null, outputResult.status === "played" ? outputResult.playbackTotalMs : null,
          outputResult.videoLatency?.status !== "not_measured" ? outputResult.videoLatency?.waitMs : undefined);
        telemetry.finish(outputController.signal.aborted && /deadline/.test(String(outputController.signal.reason)) ? "timeout"
          : outputResult.status === "failed" ? "failed" : outputResult.status === "cancelled" ? "cancelled"
          : outputResult.started ? "completed" : "no_audio");
        if (!isCurrentTurn()) return;
        if (outputResult.status === "failed" && rescueRef.current.has(turnCharacter)) {
          const rescue = rescueRef.current.get(turnCharacter)!;
          rescueRef.current.delete(turnCharacter);
          lastRescueRef.current.set(turnCharacter, rescue.text);
          void playAudioBlobRobust(rescue.blob, undefined, undefined, turnController.signal).catch(() => {}).finally(() => {
            if (isCurrentTurn()) preloadRescueRef.current(turnCharacter, activeVoiceIdRef.current ?? undefined, activeTTSProviderIdRef.current ?? undefined);
          });
        }
        resumeConversationTraceSync(true);
        const outputWaitMs = firstPlaybackAt == null ? undefined : Math.max(0, Math.round(firstPlaybackAt - ttsStart));
        const { ttsMs: tts_ms, videoMs: video_ms } = splitOutputLatency(outputWaitMs, outputResult.videoLatency);
        const voiceReadyMs = firstPlaybackAt == null ? undefined : Math.max(0, Math.round(firstPlaybackAt - inputReadyAt));
        if (maxMsg.pipeline) {
          if (video_ms != null) maxMsg.pipeline.video_ms = video_ms;
          if (outputResult.videoLatency) maxMsg.pipeline.video_status = outputResult.videoLatency.status;
          if (tts_ms != null && tts_ms > 0) {
            maxMsg.pipeline.tts_ms = tts_ms;
            maxMsg.pipeline.tts_first_playback_ms = tts_ms;
          }
          maxMsg.pipeline.total_ms = voiceReadyMs ?? responseReadyMs;
          maxMsg.pipeline.first_sound_status = voiceReadyMs != null
            ? "measured"
            : outputResult.status === "failed"
              ? "failed"
              : "not_measured";
          maxMsg.pipeline.segmentServices = {
            ...(maxMsg.pipeline.segmentServices || {}),
            ...(tts_ms != null ? { tts_ms: { serviceProvider: outputResult.provider, serviceName: outputResult.provider, model: outputResult.model ?? "Unknown" } } : {}),
            ...(outputResult.videoLatency ? { video_ms: {
              serviceProvider: outputResult.videoLatency.provider, serviceName: outputResult.videoLatency.provider,
              model: outputResult.videoLatency.model ?? "Unknown", mode: "webrtc", endpointType: "video",
            } } : {}),
          };
          if ((tts_ms ?? 0) > (maxMsg.pipeline.max_ms ?? 0) && (tts_ms ?? 0) > (maxMsg.pipeline.rag_ms ?? 0)) {
            maxMsg.pipeline.blocker = "tts_ms";
          }
          if ((video_ms ?? 0) > Math.max(tts_ms ?? 0, maxMsg.pipeline.max_ms ?? 0, maxMsg.pipeline.rag_ms ?? 0)) {
            maxMsg.pipeline.blocker = "video_ms";
          }
        }

        const sttTelemetry = sttRef.current?.getLastFinalTelemetry();
        if (maxMsg.pipeline && typeof sttTelemetry?.t_stt_ms === "number") {
          const sttProvider = sttTelemetry.provider || "Unknown";
          maxMsg.pipeline.stt_ms = sttTelemetry.t_stt_ms;
          maxMsg.pipeline.stt_service_ms = sttTelemetry.t_stt_ms;
          maxMsg.pipeline.segmentServices = {
            ...(maxMsg.pipeline.segmentServices || {}),
            stt_ms: {
              serviceProvider: sttProvider,
              serviceName: sttProvider.toLowerCase().replace(/\s+/g, "_"),
              model: sttTelemetry.model || "Unknown",
              mode: "realtime",
            },
          };
        }
        recordVoiceTurnCompleted(buildVoiceTurnCompletedPayload({
          session_id: sessionIdRef.current,
          turn_id: turnId,
          turn_index: turnIndex,
          character: activeCharacterRef.current,
          voice_modality: inputMode === "hands_free" ? "micro_ouvert" : "push_to_talk",
          user_message_len: userText.length,
          max_response_len: result.maxResponse.length,
          timings: {
            t_stt_total_ms: sttTelemetry?.t_stt_ms,
            t_rag_total_ms: result.timings.rag_ms,
            t_max_llm_ms: result.timings.max_ms,
            t_tts_total_ms: tts_ms,
            t_video_wait_ms: video_ms,
            t_audio_playback_total_ms: outputResult.playbackTotalMs,
            t_turn_response_ready_ms: responseReadyMs,
            t_turn_voice_ready_ms: voiceReadyMs,
          },
          models: {
            max_model: llmSettings?.LLM_MODEL,
            gm_model: llmSettings?.LLM_MODEL_GM,
          },
          rag: { matches_count: result.ragMatches },
          video: outputResult.videoLatency,
          had_fallback: outputResult.videoLatency?.fallbackUsed,
          tts: tts_ms == null ? undefined : {
            provider: outputResult.provider,
            model: outputResult.model,
            segments_count: outputResult.generatedSegments,
            segments_played: outputResult.playedSegments,
            segments_failed: outputResult.failedSegments,
          },
          stt: {
            provider: sttTelemetry?.provider,
            model: sttTelemetry?.model,
            mode: "realtime",
          },
          stt_trigger: inputMode === "hands_free" ? "silence" : "ptt_flush",
          latency_origin: latencyOrigin,
          had_error: outputResult.status === "failed",
          error_type: outputResult.status === "failed"
            ? (outputAtStart?.mode === "streaming_avatar" ? "streaming_avatar" : "tts")
            : null,
          error_detail: outputResult.status === "failed" ? {
            name: outputResult.error?.name ?? "unknown",
            message: (outputResult.error?.message ?? "").slice(0, 200),
            audio_context_state: getAudioContextState(),
          } : null,
        }));

        // Persist conversation (best effort, fire-and-forget)
        if (sessionIdRef.current) {
          persistTurnConversation();
        }

        // ---- Directeur d'expérience unique : labels, mémoire, guidance et une
        // action recommandée, toujours après le texte et la voix du personnage.
        void result.postTurnPromise.then(async (ev) => {
          if (!isCurrentTurn()) return;
          const gmExecuted = ev.execution_status === "executed";
          // Second gate at the source (see resume): an "off" version never queues advice.
          const speechGuidanceAllowed = gmExecuted && ev.speech_guidance !== "off";
          const nextAdvice = speechGuidanceAllowed ? ev.next_turn_guidance?.trim() : "";
          pendingGmGuidanceRef.current = nextAdvice ? { kind: "gm_advice", text: nextAdvice } : null;
          pendingSpeechStateRef.current = speechGuidanceAllowed ? ev.next_speech_state ?? null : null;
          // Lot D: state applied from the next turn. isCurrentTurn() above drops a late result;
          // the delta itself was already checked against character and source turn.
          if (ev.character_key && ev.character_state_after) {
            characterStateRef.current = { ...characterStateRef.current, [ev.character_key]: ev.character_state_after };
          }
          if (gmExecuted) {
            pendingEmotionalStateRef.current = ev.memory_after?.relationship.emotionalState
              ?? pendingEmotionalStateRef.current;
          }
          if (gmExecuted && ev.topics_covered?.length) {
            const known = new Set(gmTopicsCoveredRef.current.map((t) => t.toLowerCase()));
            for (const topic of ev.topics_covered) {
              const clean = topic?.trim();
              if (clean && !known.has(clean.toLowerCase())) {
                known.add(clean.toLowerCase());
                gmTopicsCoveredRef.current = [...gmTopicsCoveredRef.current, clean].slice(-24);
              }
            }
          }
          trackEvent("prd4_gm_post_turn", {
            session_id: sessionIdRef.current,
            turn_id: turnId,
            turn_index: ev.turn_index,
            character: ev.character_key,
            engagement_delta: ev.engagement_delta,
            end_recommended: ev.end_recommended,
            trigger_video_id: ev.trigger_video_id ?? null,
            latency_ms: ev.latency_ms,
            labels: ev.labels ?? null,
            action: ev.action ?? { type: "none" },
            orchestration_version_id: ev.orchestration_version_id ?? null,
            execution_status: ev.execution_status ?? "executed",
            speech_guidance: ev.speech_guidance ?? "on",
            gm_mode: ev.gm_mode ?? "full",
          });
          if (gmExecuted && ev.labels) {
            const total = (ev.labels.themes?.length ?? 0) + (ev.labels.topics?.length ?? 0) + (ev.labels.intentions?.length ?? 0);
            const log = conversationRef.current;
            if (total > 0) {
              setLastUserLabels(ev.labels);
              for (let i = log.length - 1; i >= 0; i--) {
                if (log[i].role === "user") {
                  log[i] = { ...log[i], labels: ev.labels };
                  break;
                }
              }
              if (sessionIdRef.current) {
                persistTurnConversation();
              }
            }
          }

          // Cinematics are owned by the transition path registered before playback.
          if (gmExecuted && ev.action?.type === 'cinematic') return;
          const directorConfig = ev.orchestration_config;
          // Offer creation is owned above. Unconfirmed GM recommendations still guide the next turn.
          const coordinatedHandoff = Boolean(preparedState || turnHandoffState?.state === 'available');
          const currentAction = coordinatedHandoff && ev.action?.type === 'handoff'
            ? { type: 'none' as const } : ev.action ?? { type: 'none' as const };
          const decision: ExperienceDirectorDecisionV1 = applyTopicHandoffFallback({
            labels: gmExecuted ? ev.labels ?? { themes: [], topics: [], intentions: [] } : { themes: [], topics: [], intentions: [] },
            nextTurnGuidance: gmExecuted ? ev.next_turn_guidance || null : null,
            memoryDelta: gmExecuted ? ev.memory_delta ?? null : null,
            action: gmExecuted ? currentAction : { type: 'none' },
          }, gmExecuted && !coordinatedHandoff ? directorConfig : null, activeCharacterRef.current);
          const proposalTarget = decision.action.type === 'handoff' ? decision.action.targetCharacter : null;
          const proposalProfile = proposalTarget
            ? await withTimeout('handoff_recommendation', getCharacterRuntimeProfile(proposalTarget), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => null)
            : null;
          if (!isCurrentTurn()) return;
          const guarded = guardDirector(decision, { config: ev.orchestration_config, versionId: ev.orchestration_version_id }, [], proposalProfile);
          const sid = sessionIdRef.current;
          logDirectorBlocked(guarded, ev);

          if (guarded.action.type === 'handoff') {
            // Guidance is a proposal to the character, never permission or a UI offer.
            pendingGmGuidanceRef.current = { kind: "handoff_proposal", text: guarded.action.proposalGuidance };
          } else if (guarded.action.type === "end") {
            const minimumClosureSeconds = getSessionMinimumClosureSeconds(configuredSessionDurationRef.current);
            if (elapsed >= minimumClosureSeconds && !endedRef.current) {
              endedRef.current = true;
              void finalizeAndEnd("gm_end_recommended");
            } else if (elapsed < minimumClosureSeconds) {
              trackEvent("prd4_early_end_blocked", { session_id: sid, elapsed_seconds: elapsed, minimum_closure_seconds: minimumClosureSeconds });
            }
          }
        }).catch((directorError) => console.warn("[PRD4] director result ignored:", directorError));

        trackEvent("prd4_turn_completed", {
          session_id: sessionIdRef.current,
          ...result.timings,
          rag_matches: result.ragMatches,
          trace_id: result.traceId,
          gm_mode: result.gmMode ?? "full",
        });
        if (maxMsg.pipeline?.first_sound_status === "measured" && typeof maxMsg.pipeline.total_ms === "number") {
          turnLatenciesRef.current.push(maxMsg.pipeline.total_ms);
        }

      } catch (err) {
        telemetry.finish(turnController.signal.aborted ? "cancelled" : "failed");
        if (turnController.signal.aborted || activeTurnSequenceRef.current !== turnSequence) return;
        console.error("[PRD4] turn failed:", err);
        const diagnosticFailure = diagnosticTraceEnabledRef.current && !streamedVoice;
        if (diagnosticFailure) {
          // Le tour n'a pas été diffusé : retire le message optimiste afin qu'un
          // nouvel appui PTT rejoue bien le même index causal, sans doublon.
          const current = conversationRef.current;
          if (current.at(-1)?.timestamp === userMsg.timestamp && current.at(-1)?.role === "user") {
            conversationRef.current = current.slice(0, -1);
            removeLastMessage(userMsg.timestamp);
          }
          trackEvent("prd4_diagnostic_turn_blocked", {
            session_id: sessionIdRef.current,
            turn_id: turnId,
            turn_index: turnIndex,
            error: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200),
          });
        }
        toast({
          title: diagnosticFailure ? "Trace diagnostique non enregistrée" : "Erreur dans la conversation",
          description: diagnosticFailure ? "La réponse du personnage n’a pas été diffusée. Tu peux rejouer le tour après avoir vérifié la base." : "Réessaie.",
          variant: "destructive",
        });
      } finally {
        if (!handoffFinalizationScheduled && handoffLease?.current() && (turnHandoffState?.openRequest || needsHandoffPreparation(userText))) {
          setHandoffIssue({ phase: 'error', reason: 'La préparation du passage a été interrompue. Tu peux réessayer.', retryText: userText });
          if (owningSessionId) void appendExperienceEvent({ sessionId: owningSessionId, eventKey: `handoff-interrupted:${turnId}`,
            eventType: 'handoff_blocked', turnId, turnIndex, character: turnCharacter,
            payload: { stage: 'output', blockedReason: 'preparation_interrupted', requestId: turnHandoffState?.requestId } });
        }
        resolveHandoffDelivery(responseReceipt);
        if (streamedVoiceRef.current === streamedVoice) { streamedVoiceRef.current = null; acousticRef.current?.reset(); }
        streamedVoice?.cancel('turn-cleanup');
        turnController.signal.removeEventListener("abort", finishAborted);
        if (activeTurnSequenceRef.current === turnSequence) {
          if (processingWatchdogRef.current) {
            window.clearTimeout(processingWatchdogRef.current);
            processingWatchdogRef.current = null;
          }
          isProcessingRef.current = false;
          setAudioState("idle");
          resumeConversationTraceSync(true);
          // Mains libres : l'écho de la réplique entendu pendant la lecture est oublié.
          if (handsFreeListeningRef.current && !handsFreeFinalizingRef.current) sttRef.current?.resume();
          // The reply has ended: a cinematic waiting for it may start (input is held, nobody speaks).
          dispatchCinematicRef.current({ type: "conversation_idle" });
        } else {
          dispatchCinematicRef.current({ type: "turn_abandoned" }, "turn_abandoned");
        }
      }
    },
    [
      addCompletedLatencySegment,
      addMessage,
      removeLastMessage,
      renderResponseText,
      endLatencySegment,
      finalizeAndEnd,
      setCurrentHandoffOffer,
      latencyOverlayEnabled,
      setAudioState,
      setLastUserLabels,
      startLatencySegment,
    ],
  );

  // ---- PTT handlers : démarre/reprend STT, finalise au release -------------
  const teardownSTT = useCallback((preserveInputTelemetry = false) => {
    if (!preserveInputTelemetry) finishInputTelemetry("cancelled");
    pttFinalizingRef.current = false;
    handsFreeFinalizingRef.current = false;
    detectorRef.current?.stop(); detectorRef.current = null;
    acousticRef.current?.reset(); acousticVoiceRef.current = false;
    lastTranscriptRef.current = ""; discardedPrefixRef.current = "";
    const stt = sttRef.current;
    sttRef.current = null;
    try { stt?.stop(); } catch { /* ignore */ }
  }, [finishInputTelemetry]);

  const createSTT = useCallback(async (initialStream?: Promise<MediaStream>) => {
    teardownSTT(true);
    const captureSequence = activeTurnSequenceRef.current;
    const captureTelemetry = inputTelemetryRef.current;
    const stt = await createConfiguredSTT(
      (text, isFinal) => {
        if (sttRef.current !== stt || endedRef.current) return;
        if (handsFreeListeningRef.current) {
          handsFreeTranscriptRef.current?.(text, isFinal);
          return;
        }
        setUserSubtitle(text);
        if (isFinal && text.trim()) {
          endLatencySegment(sttLatencySegmentRef.current);
          sttLatencySegmentRef.current = null;
          stt.pause();
          void processTurn(text);
        }
      },
      {
        onError: (err) => handleVoiceInputError(inputTelemetryRef, captureTelemetry, sttRef.current === stt, () => {
          console.error("[PRD4 STT]", err);
          const wasHandsFree = handsFreeListeningRef.current;
          acousticRef.current?.sttFailed(performance.now());
          handsFreeListeningRef.current = false; setHandsFreeListening(false);
          // Mains libres : la réplique en cours continue, seul le micro est rouvert.
          // En appuyer-pour-parler, le tour en cours reste abandonné comme avant.
          if (!wasHandsFree) {
            activeTurnControllerRef.current?.abort("stt-recovery");
            activeOutputControllerRef.current?.abort("stt-recovery");
          }
          incrementPttError();
          trackEvent("prd4_ptt_error", { phase: "conversation", message: err.message, hands_free: wasHandsFree });
          setUserSubtitle("Micro indisponible — réessaie.");
          // Force reset: drop the dead STT so the next click recreates a fresh one
          teardownSTT();
          if (sttLatencySegmentRef.current) {
            endLatencySegment(sttLatencySegmentRef.current);
            sttLatencySegmentRef.current = null;
          }
          if (!wasHandsFree || !isProcessingRef.current) setAudioState("idle");
          if (wasHandsFree) scheduleMicRecoveryRef.current(`stt_error:${err.message}`);
        }),
        getTelemetryContext: () => {
          const turnIndex = conversationRef.current.filter((m) => m.role === "user").length + 1;
          return {
            session_id: sessionIdRef.current,
            turn_index: turnIndex,
            turn_id: createVoiceTurnId(sessionIdRef.current, turnIndex),
          };
        },
        initialStream,
        onVoiceObservation: (name, at) => {
          if (sttRef.current === stt) inputTelemetryRef.current?.observe(name, at);
          else if (!sttRef.current && inputTelemetryRef.current === captureTelemetry) captureTelemetry?.observe(name, at);
        },
        onServiceObserved: (service) => { if (sttRef.current === stt) inputTelemetryRef.current?.service(service); },
      },
    ).catch((error: unknown) => {
      if (endedRef.current || activeTurnSequenceRef.current !== captureSequence) {
        throw new DOMException("Voice capture replaced", "StaleCaptureError");
      }
      throw error;
    });
    const discardReplacedCapture = (): never => {
      try { void Promise.resolve(stt.stop()).catch(() => {}); } catch { /* already closed */ }
      throw new DOMException("Voice capture replaced", "StaleCaptureError");
    };
    if (endedRef.current || activeTurnSequenceRef.current !== captureSequence) {
      discardReplacedCapture();
    }
    sttRef.current = stt;
    try {
      await stt.start();
    } catch (error) {
      if (sttRef.current !== stt || endedRef.current) discardReplacedCapture();
      throw error;
    }
    if (sttRef.current !== stt || endedRef.current) {
      discardReplacedCapture();
    }
    recordPassiveVoiceNetworkObservation({
      sttConnected: true,
      lastSttConnectedAt: Date.now(),
    });
    stt.getStream?.()?.getAudioTracks?.().forEach(track => track.addEventListener?.("ended", () => {
      if (sttRef.current !== stt) return;
      activeTurnControllerRef.current?.abort("microphone-ended");
      activeOutputControllerRef.current?.abort("microphone-ended");
      try { responseOutputRef.current?.interrupt(); } catch { /* already closed */ }
      teardownSTT(); handsFreeListeningRef.current = false; setHandsFreeListening(false);
      isProcessingRef.current = false; setAudioState("idle");
    }, { once: true }));
    stt.setManualMode(true); // toggle-to-talk: pas de silence auto-finalize
    return stt;
  }, [endLatencySegment, finishInputTelemetry, incrementPttError, processTurn, setAudioState, teardownSTT]);

  const handlePTTPress = useCallback(async () => {
    if (endedRef.current || ['validating', 'calling', 'switching'].includes(handoffPhaseRef.current)
      || cinematicHoldsInput(cinematicRef.current)) return;
    // Filet anti-blocage : si le verrou est resté coincé mais que l'état audio est
    // au repos (signe que le tour précédent a bien fini), on libère le verrou.
    if (isProcessingRef.current && state.audioState === "idle") {
      console.warn("[PRD4] PTT: stale processing lock detected — releasing.");
      if (processingWatchdogRef.current) {
        window.clearTimeout(processingWatchdogRef.current);
        processingWatchdogRef.current = null;
      }
      activeTurnControllerRef.current?.abort("stale-processing-lock");
      activeTurnControllerRef.current = null;
      activeOutputControllerRef.current?.abort("stale-processing-lock");
      activeOutputControllerRef.current = null;
      activeTurnSequenceRef.current += 1;
      isProcessingRef.current = false;
    }
    if (isProcessingRef.current) return;
    if (pttFinalizingRef.current) return;
    pauseConversationTraceSync();
    // Le nouveau geste utilisateur invalide les analyses asynchrones du tour précédent.
    activeTurnControllerRef.current?.abort("new-user-turn");
    activeTurnControllerRef.current = null;
    activeOutputControllerRef.current?.abort("new-user-turn");
    activeOutputControllerRef.current = null;
    activeTurnSequenceRef.current += 1;
    let initialStream: Promise<MediaStream> | undefined;
    beginInputTelemetry("push_to_talk");
    try {
      initialStream = navigator.mediaDevices?.getUserMedia({ audio: true });
      initialStream?.catch(() => { /* handled below when createSTT awaits it */ });
      // Always start a fresh STT per turn for robustness (avoid stale WS, paused state, etc.)
      const nextTurn = conversationRef.current.filter((m) => m.role === "user").length + 1;
      if (latencyOverlayEnabled) {
        startLatencyTurn(nextTurn);
      }
      endLatencySegment(sttLatencySegmentRef.current);
      sttLatencySegmentRef.current = latencyOverlayEnabled
        ? startLatencySegment({ segment: "STT", service: latencyServiceLabel(getConfiguredSTTServiceInfo()) })
        : null;
      setAudioState("mic_starting");
      setUserSubtitle("");
      await createSTT(initialStream);
      preloadRescueRef.current(activeCharacterRef.current, activeVoiceIdRef.current ?? undefined, activeTTSProviderIdRef.current ?? undefined);
      setAudioState("user_speaking");
    } catch (err) {
      void initialStream?.then((stream) => stream.getTracks().forEach((track) => track.stop())).catch(() => {});
      if (err instanceof Error && err.name === "StaleCaptureError") return;
      const micError = describeMicStartError(err);
      inputTelemetryRef.current?.captureError({ kind: micError.kind, name: micError.name, message: micError.message });
      finishInputTelemetry("failed");
      trackEvent("prd4_mic_start_failed", { session_id: sessionIdRef.current, mode: "push_to_talk", kind: micError.kind, error_name: micError.name });
      console.warn("[PRD4] PTT start failed:", err);
      endLatencySegment(sttLatencySegmentRef.current);
      sttLatencySegmentRef.current = null;
      teardownSTT();
      incrementPttError();
      setAudioState("idle");
      resumeConversationTraceSync(true);
      toast({ title: micError.title, description: micError.description, variant: "destructive" });
    }
  }, [
    beginInputTelemetry,
    finishInputTelemetry,
    createSTT,
    endLatencySegment,
    incrementPttError,
    latencyOverlayEnabled,
    setAudioState,
    startLatencySegment,
    startLatencyTurn,
    state.audioState,
    teardownSTT,
  ]);

  const handlePTTRelease = useCallback(async () => {
    const stt = sttRef.current;
    if (!stt || pttFinalizingRef.current) {
      // Nothing recording — just normalize state
      if (!stt) setAudioState("idle");
      return;
    }
    pttFinalizingRef.current = true;
    turnInputReadyAtRef.current = performance.now();
    inputTelemetryRef.current?.observe("turn_decided", turnInputReadyAtRef.current);
    turnLatencyOriginRef.current = "ptt_finalized";
    setAudioState("user_finalizing");
    try {
      // Every provider resolves only after its audio tail and latest transcript
      // revision have been preserved. The final callback starts processTurn.
      await stt.flush();
    } catch (error) {
      if (sttRef.current !== stt) return;
      finishInputTelemetry("failed");
      throw error;
    } finally {
      if (sttRef.current === stt) {
        pttFinalizingRef.current = false;
        endLatencySegment(sttLatencySegmentRef.current);
        sttLatencySegmentRef.current = null;
        if (!isProcessingRef.current) {
          finishInputTelemetry("no_audio");
          turnInputReadyAtRef.current = null;
          turnLatencyOriginRef.current = "transcript_final";
          setAudioState("idle");
          setUserSubtitle("");
          teardownSTT();
        }
      }
    }
  }, [endLatencySegment, finishInputTelemetry, setAudioState, teardownSTT]);

  // ---- Mains libres -----------------------------------------------------------
  useEffect(() => {
    handsFreeBlockedRef.current = handoffInputLocked || handoffCalling || Boolean(activeVideo) || state.phase !== "conversation_max";
    if (handsFreeBlockedRef.current) {
      finishInputTelemetry("cancelled");
      if (handsFreeTimerRef.current) clearTimeout(handsFreeTimerRef.current);
      handsFreeTimerRef.current = null;
      acousticRef.current?.reset(); acousticVoiceRef.current = false;
      discardedPrefixRef.current = ""; lastTranscriptRef.current = "";
      if (handsFreeListeningRef.current) {
        handsFreeNeedsRearmRef.current = true;
        teardownSTT();
        activeTurnSequenceRef.current++;
        activeTurnControllerRef.current?.abort("capture-interlude");
        activeOutputControllerRef.current?.abort("capture-interlude");
        isProcessingRef.current = false;
      }
    } else if (handsFreeNeedsRearmRef.current && handsFreeListeningRef.current) {
      handsFreeNeedsRearmRef.current = false;
      handsFreeListeningRef.current = false;
      void rearmHandsFreeRef.current();
    }
  }, [activeVideo, finishInputTelemetry, handoffCalling, handoffInputLocked, handoffOffer, state.phase, teardownSTT]);

  /** Le joueur coupe la parole : la voix s'arrête, le tour en cours est abandonné. */
  const interruptCharacter = useCallback(() => {
    const estimatedStop = streamedVoiceRef.current?.estimatedStopAt();
    if (estimatedStop != null) activeVoiceTelemetryRef.current?.observe("output_stop_estimated", estimatedStop);
    if (processingWatchdogRef.current) {
      window.clearTimeout(processingWatchdogRef.current);
      processingWatchdogRef.current = null;
    }
    // Nothing of the character was heard yet: the player is continuing, not interrupting.
    const lastMessage = conversationRef.current.at(-1);
    cancelledPlayerTurnRef.current = audioStateRef.current === "max_thinking" && lastMessage?.role === "user"
      ? lastMessage.timestamp : null;
    // Interruption douce (réglage > 0, voix seule) : la phrase entendue va à sa fin, bornée, puis fondu.
    // Marqué avant les abort : la sortie ignore alors l'annulation du tour et ne coupe pas net.
    let softInterrupted = false;
    const softMs = handsFreeSettingsRef.current.softInterruptMs ?? 0;
    if (softMs > 0) { try { softInterrupted = responseOutputRef.current?.softInterrupt?.(softMs) === true; } catch { /* arrêt net */ } }
    activeTurnSequenceRef.current += 1;
    activeTurnControllerRef.current?.abort("player-barge-in");
    activeTurnControllerRef.current = null;
    activeOutputControllerRef.current?.abort("player-barge-in");
    activeOutputControllerRef.current = null;
    if (!softInterrupted) { try { responseOutputRef.current?.interrupt(); } catch { /* ignore */ } }
    isProcessingRef.current = false;
    resumeConversationTraceSync(true);
    setAudioState("user_speaking");
    trackEvent("prd4_barge_in", { session_id: sessionIdRef.current, character: activeCharacterRef.current });
  }, [setAudioState]);

  const finalizeHandsFreeUtterance = useCallback(async () => {
    handsFreeTimerRef.current = null;
    const stt = sttRef.current;
    if (!stt || handsFreeFinalizingRef.current || isProcessingRef.current || handsFreeBlockedRef.current
      || cinematicHoldsInput(cinematicRef.current)) return;
    // The player is still audibly speaking although recognition went quiet (provider lag):
    // never cut the turn mid-sentence. Bounded so persistent noise cannot hold the turn.
    if (acousticVoiceRef.current) {
      const now = performance.now();
      if (!voiceHoldStartRef.current) voiceHoldStartRef.current = now;
      if (now - voiceHoldStartRef.current < END_OF_SPEECH_VOICE_HOLD_MAX_MS) {
        handsFreeTimerRef.current = window.setTimeout(() => void finalizeHandsFreeUtterance(), 100);
        return;
      }
    }
    voiceHoldStartRef.current = 0;
    handsFreeFinalizingRef.current = true;
    turnInputReadyAtRef.current = performance.now();
    inputTelemetryRef.current?.observe("turn_decided", turnInputReadyAtRef.current);
    turnLatencyOriginRef.current = "transcript_final";
    setAudioState("user_finalizing");
    try {
      await stt.flush(); // le callback final lance processTurn
    } catch (error) {
      if (sttRef.current !== stt) return;
      finishInputTelemetry("failed");
      throw error;
    } finally {
      if (sttRef.current === stt) {
        handsFreeFinalizingRef.current = false;
        if (handsFreeListeningRef.current) stt.resume();
        if (!isProcessingRef.current) { finishInputTelemetry("no_audio"); setAudioState("idle"); }
      }
    }
  }, [finishInputTelemetry, setAudioState]);

  if (!acousticRef.current) acousticRef.current = createAcousticInterruptionController({
    observe: event => activeVoiceTelemetryRef.current?.interruption(event),
    confirm: text => { confirmedTextRef.current = text; interruptCharacter(); },
    discard: text => { discardedPrefixRef.current = text; },
    recover: () => {
      activeTurnControllerRef.current?.abort("stt-recovery");
      activeOutputControllerRef.current?.abort("stt-recovery");
      try { responseOutputRef.current?.interrupt(); } catch { /* already stopped */ }
      handsFreeListeningRef.current = false; setHandsFreeListening(false);
      teardownSTT(); isProcessingRef.current = false; setAudioState("idle");
      scheduleMicRecoveryRef.current("acoustic_recovery");
    },
  });

  handsFreeTranscriptRef.current = (rawText: string, isFinal: boolean) => {
    const settings = handsFreeSettingsRef.current;
    // A cinematic is announced: nothing the player says starts a turn or interrupts.
    if (!rawText.trim() || handsFreeBlockedRef.current || cinematicHoldsInput(cinematicRef.current)) return;
    // Le micro livre de la parole : le budget de reprise automatique est rendu.
    micRecoveryRef.current.reset(); micGaveUpRef.current = false;
    let text = rawText;
    if (isFinal) {
      if (isProcessingRef.current) return;
      text = withoutRejectedPrefix(text, discardedPrefixRef.current);
      lastTranscriptRef.current = ""; discardedPrefixRef.current = "";
      if (!text.trim()) return;
      endLatencySegment(sttLatencySegmentRef.current); sttLatencySegmentRef.current = null;
      setUserSubtitle(text); void processTurn(text); return;
    }
    const changed = recognizedWordsChanged(lastTranscriptRef.current, text);
    if (isProcessingRef.current) {
      const acoustic = settings.interruptionStrategy === "acoustic_confirmed" && detectorRef.current && streamedVoiceRef.current?.reversibleOutput;
      if (acoustic) {
        if (!acousticRef.current?.transcript(text, performance.now())) { lastTranscriptRef.current = text; return; }
        discardedPrefixRef.current = text.endsWith(confirmedTextRef.current) ? text.slice(0, text.length - confirmedTextRef.current.length) : "";
        text = confirmedTextRef.current;
      } else {
        if (!shouldBargeIn(text, lastCharacterTextRef.current, settings)) { lastTranscriptRef.current = text; return; }
        interruptCharacter();
      }
    } else text = withoutRejectedPrefix(text, discardedPrefixRef.current);
    lastTranscriptRef.current = rawText;
    if (!changed || !text.trim()) return;
    if (!inputTelemetryRef.current) beginInputTelemetry("hands_free");
    setUserSubtitle(text); setAudioState("user_speaking");
    if (handsFreeTimerRef.current) window.clearTimeout(handsFreeTimerRef.current);
    handsFreeTimerRef.current = window.setTimeout(() => void finalizeHandsFreeUtterance(), endOfSpeechDelayMs(text, settings));
  };

  const handleToggleHandsFree = useCallback(async () => {
    if (endedRef.current || ['validating', 'calling', 'switching'].includes(handoffPhaseRef.current)) return;
    if (handsFreeListeningRef.current) {
      handsFreeNeedsRearmRef.current = false;
      if (micRecoveryTimerRef.current) window.clearTimeout(micRecoveryTimerRef.current);
      micRecoveryTimerRef.current = null;
      if (handsFreeTimerRef.current) window.clearTimeout(handsFreeTimerRef.current);
      handsFreeTimerRef.current = null;
      handsFreeListeningRef.current = false;
      setHandsFreeListening(false);
      teardownSTT();
      if (!isProcessingRef.current) setAudioState("idle");
      return;
    }
    let initialStream: Promise<MediaStream> | undefined;
    handsFreeStartingRef.current = true;
    beginInputTelemetry("hands_free");
    try {
      initialStream = navigator.mediaDevices?.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      initialStream?.catch(() => { /* handled by createSTT */ });
      setAudioState("mic_starting");
      setUserSubtitle("");
      handsFreeListeningRef.current = true;
      const stt = await createSTT(initialStream);
      stt.setManualMode(true); // application-owned end of speech
      const stream = stt.getStream?.();
      if (stream) {
        // Always listening for voice: in text mode it only gates the end of speech.
        const detector = await createLocalSpeechDetector(stream, (voiced, at) => {
          if (sttRef.current !== stt || !handsFreeListeningRef.current || handsFreeBlockedRef.current
            || cinematicHoldsInput(cinematicRef.current)) return;
          acousticVoiceRef.current = voiced;
          if (handsFreeSettingsRef.current.interruptionStrategy !== "acoustic_confirmed") return;
          const output = handsFreeSettingsRef.current.bargeInEnabled && isProcessingRef.current ? streamedVoiceRef.current?.reversibleOutput ?? null : null;
          acousticRef.current?.signal(voiced, at, output, lastTranscriptRef.current);
        }, () => {
          if (sttRef.current !== stt) return;
          // Text mode: the detector only guards end of speech; losing it must not stop the call.
          if (handsFreeSettingsRef.current.interruptionStrategy !== "acoustic_confirmed") {
            detectorRef.current?.stop(); detectorRef.current = null; acousticVoiceRef.current = false; return;
          }
          activeTurnControllerRef.current?.abort("acoustic-capture-failed");
          activeOutputControllerRef.current?.abort("acoustic-capture-failed");
          try { responseOutputRef.current?.interrupt(); } catch { /* already stopped */ }
          teardownSTT(); handsFreeListeningRef.current = false; setHandsFreeListening(false);
          isProcessingRef.current = false; setAudioState("idle");
          scheduleMicRecoveryRef.current("acoustic_capture_failed");
        }).catch(() => null);
        if (sttRef.current !== stt || endedRef.current) { detector?.stop(); return; }
        detectorRef.current = detector;

      }
      preloadRescueRef.current(activeCharacterRef.current, activeVoiceIdRef.current ?? undefined, activeTTSProviderIdRef.current ?? undefined);
      setHandsFreeListening(true);
      if (!isProcessingRef.current) setAudioState("idle");
      trackEvent("prd4_hands_free_started", { session_id: sessionIdRef.current, ...handsFreeSettingsRef.current });
    } catch (err) {
      void initialStream?.then((stream) => stream.getTracks().forEach((track) => track.stop())).catch(() => {});
      if (err instanceof Error && err.name === "StaleCaptureError") {
        // Capture remplacée pendant son ouverture (changement de tour, transfert…) :
        // sans micro et sans relance en attente, la reprise doit être reprogrammée.
        if (!endedRef.current && handsFreeListeningRef.current && !sttRef.current && !handsFreeNeedsRearmRef.current) {
          handsFreeListeningRef.current = false;
          setHandsFreeListening(false);
          scheduleMicRecoveryRef.current("stale_capture");
        }
        return;
      }
      const micError = describeMicStartError(err);
      inputTelemetryRef.current?.captureError({ kind: micError.kind, name: micError.name, message: micError.message });
      finishInputTelemetry("failed");
      trackEvent("prd4_mic_start_failed", { session_id: sessionIdRef.current, mode: "hands_free", kind: micError.kind, error_name: micError.name });
      console.warn("[PRD4] hands-free start failed:", err);
      handsFreeListeningRef.current = false;
      setHandsFreeListening(false);
      teardownSTT();
      incrementPttError();
      setAudioState("idle");
      // Une réouverture automatique qui échoue est retentée avant d'alerter le joueur.
      // A refused permission or a browser without capture will not recover by itself.
      if (micRecoveryRef.current.attempts === 0 || micError.kind === "permission" || micError.kind === "unsupported") {
        toast({ title: micError.title, description: micError.description, variant: "destructive" });
      } else scheduleMicRecoveryRef.current("rearm_failed");
    } finally {
      handsFreeStartingRef.current = false;
    }
  }, [beginInputTelemetry, createSTT, finishInputTelemetry, incrementPttError, setAudioState, teardownSTT]);

  rearmHandsFreeRef.current = handleToggleHandsFree;

  scheduleMicRecoveryRef.current = (reason: string) => {
    if (endedRef.current) return false;
    if (micRecoveryTimerRef.current) return true;
    const delay = micRecoveryRef.current.next();
    if (delay === null) {
      if (!micGaveUpRef.current) {
        micGaveUpRef.current = true;
        trackEvent("prd4_mic_recovery_failed", { session_id: sessionIdRef.current, reason });
        toast({ title: "Micro à réactiver", description: "La reconnaissance a coupé. Réactive le micro pour reprendre.", variant: "destructive" });
      }
      return false;
    }
    trackEvent("prd4_mic_recovery", { session_id: sessionIdRef.current, reason, attempt: micRecoveryRef.current.attempts, delay_ms: delay });
    setUserSubtitle("Reconnexion du micro…");
    micRecoveryTimerRef.current = window.setTimeout(() => {
      micRecoveryTimerRef.current = null;
      if (endedRef.current || handsFreeListeningRef.current || handsFreeNeedsRearmRef.current) return;
      if (handsFreeBlockedRef.current) {
        // Vidéo ou transfert en cours : l'effet de blocage rouvrira le micro à la fin.
        handsFreeNeedsRearmRef.current = true; handsFreeListeningRef.current = true;
        return;
      }
      void rearmHandsFreeRef.current();
    }, delay);
    return true;
  };

  // Filet de sécurité : un micro censé écouter sans flux STT connecté (fermeture
  // silencieuse du fournisseur) est relancé sans attendre une action du joueur.
  useEffect(() => {
    if (!handsFreeListening) return;
    let strikes = 0;
    const id = window.setInterval(() => {
      const dead = isMicSilentlyDead({
        listening: handsFreeListeningRef.current,
        ended: endedRef.current,
        blocked: handsFreeBlockedRef.current || handsFreeNeedsRearmRef.current,
        starting: handsFreeStartingRef.current || micRecoveryTimerRef.current !== null,
        sttActive: sttRef.current?.isActive === true,
      });
      strikes = dead ? strikes + 1 : 0;
      if (strikes < MIC_WATCHDOG_STRIKES) return;
      strikes = 0;
      console.warn("[PRD4] hands-free mic lost without error — reopening");
      handsFreeListeningRef.current = false; setHandsFreeListening(false);
      teardownSTT();
      if (!isProcessingRef.current) setAudioState("idle");
      scheduleMicRecoveryRef.current("watchdog");
    }, 2_000);
    return () => window.clearInterval(id);
  }, [handsFreeListening, setAudioState, teardownSTT]);

  useEffect(() => () => {
    if (micRecoveryTimerRef.current) window.clearTimeout(micRecoveryTimerRef.current);
    micRecoveryTimerRef.current = null;
  }, []);

  const persistClosedCall = useCallback(async () => {
    const generation = callGenerationRef.current;
    const sid = sessionIdRef.current;
    if (!sid) return;
    const pending = readPendingCallClose(sid);
    if (!pending) return;
    const expected = handoffSnapshotRef.current ?? await readHandoffSnapshot(sid);
    if (currentCall(expected.conversation_log)?.callClose?.at === pending.at) {
      clearPendingCallClose(sid); setCallSaveIssue(null); return;
    }
    if (!canApplyPendingClose(expected, pending)) throw new HandoffConflictError();
    const history = closedCallHistory(conversationRef.current, pending);
    const saved = await writeHandoffSnapshot(expected,
      freshCallState(expected, expected.active_character, pending.callId), undefined, history);
    if (generation !== callGenerationRef.current || sid !== sessionIdRef.current) return;
    handoffSnapshotRef.current = saved;
    conversationRef.current = history;
    clearPendingCallClose(sid);
    setCallSaveIssue(null);
    void appendExperienceEvent({ sessionId: sid, eventKey: `call-closed:${pending.callId}`,
      eventType: 'call_closed', character: expected.active_character, orchestrationVersionId: saved.orchestration_version_id,
      payload: { callId: pending.callId, reason: pending.reason, remainingSeconds: pending.remainingSeconds,
        durationSeconds: Math.max(0, Math.floor((pending.at - (currentCall(history)?.callStart?.startedAt ?? pending.at)) / 1000)) } });
  }, []);

  const retryClosedCall = useCallback(() => {
    if (closeWriteRef.current) return;
    const write = persistClosedCall().catch(error => {
      setCallSaveIssue(error instanceof HandoffConflictError ? 'La session a changé. Recharge la page pour vérifier son état.'
        : 'La fermeture n’est pas sauvegardée. Réessaie quand le réseau revient.');
    }).finally(() => { if (closeWriteRef.current === write) closeWriteRef.current = null; });
    closeWriteRef.current = write;
  }, [persistClosedCall]);

  const handleHangUp = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true; // retire all async owners before stopping providers
    const remaining = timerRef.current.pause();
    const snapshot = handoffSnapshotRef.current;
    const call = currentCall(conversationRef.current);
    cleanupAudio();
    setActiveVideo(null);
    setCurrentHandoffOffer(null);
    setUserSubtitle(''); setMaxSubtitle(''); setAudioState('idle');
    gridSelectionLockRef.current = false;
    gridCallRef.current = false;
    setPhase('character_select'); // immediate, independent of network
    const generation = callGenerationRef.current;
    const openingCommit = openingCommitRef.current;
    const pendingHandoffWrite = handoffWriteRef.current;
    if ((!call?.callStart || call.callClose || !snapshot) && !openingCommit) {
      if (!call && sessionIdRef.current) {
        void endPRD4Session(sessionIdRef.current, 'abandoned_before_answer', [], 0);
        sessionIdRef.current = null;
      }
      return;
    }
    const sid = snapshot?.id ?? sessionIdRef.current!;
    let close = { callId: call?.callStart?.id ?? '', at: Date.now(), remainingSeconds: remaining,
      reason: 'user_hangup', revision: parseHandoffState(snapshot?.pending_handoff)?.revision ?? null };
    try { if (!openingCommit) savePendingCallClose(sid, close); }
    catch { setCallSaveIssue('La sauvegarde locale est indisponible. Garde cette page ouverte et réessaie.'); return; }
    setCallSaveIssue('Sauvegarde de la fermeture…');
    // A voice-turn CAS already sent may finish after cleanup. Settle it before
    // closing; never let its old owner republish UI or a snapshot afterwards.
    const write = (async () => {
      const opened = await openingCommit?.catch(() => null);
      if (generation !== callGenerationRef.current || sid !== sessionIdRef.current) return;
      if (opened) {
        handoffSnapshotRef.current = opened;
        conversationRef.current = opened.conversation_log;
        const started = currentCall(opened.conversation_log)?.callStart;
        if (started) close = { ...close, callId: started.id, remainingSeconds: started.remainingSeconds };
      }
      openingCommitRef.current = null;
      const inFlight = await pendingHandoffWrite?.catch(() => null);
      if (generation !== callGenerationRef.current || sid !== sessionIdRef.current) return;
      if (!opened && inFlight) handoffSnapshotRef.current = inFlight;
      const expected = handoffSnapshotRef.current!;
      if (!expected || !close.callId) throw new HandoffConflictError();
      savePendingCallClose(sid, { ...close, revision: parseHandoffState(expected.pending_handoff)?.revision ?? null });
      await persistClosedCall();
    })().catch(error => {
      if (generation !== callGenerationRef.current || sid !== sessionIdRef.current) return;
      setCallSaveIssue(error instanceof HandoffConflictError ? 'La session a changé. Recharge la page pour vérifier son état.'
        : 'La fermeture n’est pas sauvegardée. Réessaie quand le réseau revient.');
    }).finally(() => { if (closeWriteRef.current === write) closeWriteRef.current = null; });
    closeWriteRef.current = write;
  }, [cleanupAudio, persistClosedCall, setAudioState, setCurrentHandoffOffer, setPhase]);

  answerGridCallRef.current = async () => {
    if (initialGreetingRef.current || endedRef.current || !sessionIdRef.current) return;
    const controller = new AbortController();
    initialGreetingRef.current = controller;
    const sequence = activeTurnSequenceRef.current;
    const sid = sessionIdRef.current;
    const target = startingCharacterRef.current;
    const current = () => !endedRef.current && !controller.signal.aborted && initialGreetingRef.current === controller
      && activeTurnSequenceRef.current === sequence && sessionIdRef.current === sid;
    let committed = false;
    try {
      const [snapshot, profile, runtime] = await withTimeout('grid_call', Promise.all([
        readHandoffSnapshot(sid), getCharacterRuntimeProfile(target), fetchPinnedDirectorRuntime(sid),
      ]), HANDOFF_DEPENDENCY_TIMEOUT_MS);
      if (!current()) return;
      const time = callTime(snapshot.conversation_log);
      const context = toCharacterExecutionContext(profile);
      if (!profile?.enabled || !profile.ready || !context || !runtime.config?.activeCharacters.includes(target)
        || runtime.versionId !== snapshot.orchestration_version_id) throw new Error('Ce personnage est indisponible pour cette expérience.');
      if (!time?.paused || readPendingCallClose(sid)) throw new HandoffConflictError();
      if (time.remainingSeconds <= 0) { void finalizeAndEnd('timeout_configured_duration'); return; }
      await activateTTSFallback('grid_call');
      if (!current()) return;
      const call = newCall(time.configuredDurationSeconds, time.remainingSeconds);
      const text = guardCharacterResponse(characterRecallGreeting(target, snapshot.conversation_log, profile.openingLine), context).response;
      const turnIndex = snapshot.conversation_log.filter(m => m.role === 'user').length;
      const turnId = `${call.id}:opening`;
      const opening = tagSpokenWith({ role: target, content: text, timestamp: Date.now(), callStart: call,
        delivery: greetingDelivery(turnId, turnIndex, target, text) }, target);
      const history = [...snapshot.conversation_log, opening];
      const next = freshCallState(snapshot, target, call.id);
      const commit = writeHandoffSnapshot(snapshot, next, undefined, history, undefined, target);
      openingCommitRef.current = commit;
      const saved = await commit;
      committed = true;
      if (!current()) return;
      openingCommitRef.current = null;
      handoffSnapshotRef.current = saved;
      conversationRef.current = history;
      activeCharacterRef.current = target; activeCharacterContextRef.current = context;
      activeVoiceIdRef.current = profile.ttsVoiceId; activeTTSProviderIdRef.current = asTTSProviderId(profile.ttsProvider);
      setActivePortraitUrl(profile.portraitUrl); setSelectedCharacter(target);
      pendingGmGuidanceRef.current = null; pendingSpeechStateRef.current = null;
      pendingEmotionalStateRef.current = null; pendingPostVideoContextRef.current = null;
      gmTopicsCoveredRef.current = []; handoffPhaseRef.current = 'none'; setCurrentHandoffOffer(null);
      addMessage(opening); setUserSubtitle(''); setMaxSubtitle(text);
      setPhase('conversation_max'); setAudioState('max_speaking');
      timerRef.current.reset(time.remainingSeconds); timerRef.current.start();
      void appendExperienceEvent({ sessionId: sid, eventKey: `call-opened:${call.id}`, eventType: 'call_opened',
        character: target, orchestrationVersionId: saved.orchestration_version_id,
        payload: { callId: call.id, source: 'grid', remainingSeconds: time.remainingSeconds,
          returning: hasSpokenWithCharacter(snapshot.conversation_log, target) } });
      activeOutputControllerRef.current = controller;
      const output = await renderResponseText(text, { turnId, turnIndex, characterKey: target,
        voiceId: profile.ttsVoiceId ?? undefined, providerId: asTTSProviderId(profile.ttsProvider) ?? undefined,
        signal: controller.signal, cacheOpening: true });
      if (!current()) return;
      opening.delivery = greetingDelivery(turnId, turnIndex, target, text, output);
      handoffSnapshotRef.current = await writeHandoffSnapshot(saved, next, undefined, history, controller.signal);
      if (!current()) return;
      setAudioState('idle');
      if (output.status !== 'played') toast({ title: 'Voix indisponible', description: 'L’appel est ouvert. Tu peux réactiver le micro.', variant: 'destructive' });
    } catch (error) {
      if (!current()) return;
      if (committed) {
        setAudioState('idle');
        toast({ title: 'Appel ouvert, sauvegarde à vérifier', description: 'Recharge la page avant de poursuivre.', variant: 'destructive' });
      } else {
        openingCommitRef.current = null;
        cleanupAudio(); endedRef.current = true; timerRef.current.pause(); setPhase('character_select');
        toast({ title: 'Appel indisponible', description: error instanceof Error ? error.message : 'Réessaie dans un instant.', variant: 'destructive' });
      }
    } finally {
      if (initialGreetingRef.current === controller) initialGreetingRef.current = null;
      if (activeOutputControllerRef.current === controller) activeOutputControllerRef.current = null;
      gridSelectionLockRef.current = false;
    }
  };

  const revalidateCall = useCallback(async () => {
    const expected = handoffSnapshotRef.current;
    if (!expected) throw new HandoffConflictError();
    const attempt = handoffAttemptIdRef.current;
    const sequence = activeTurnSequenceRef.current;
    const current = () => sessionIdRef.current === expected.id && handoffAttemptIdRef.current === attempt
      && activeTurnSequenceRef.current === sequence && !endedRef.current;
    const validated = await revalidateHandoffCall(expected);
    if (!current()) throw new HandoffConflictError();
    if (validated.blockedReason) {
      const revoked = revokeHandoff(validated.state!);
      const saved = await persistHandoffChange(validated.snapshot, revoked);
      if (!current()) throw new HandoffConflictError();
      handoffSnapshotRef.current = saved;
      setCurrentHandoffOffer(null);
      throw new Error(`${characterDisplayName(validated.offer.targetCharacter)} n’est plus disponible pour cet appel.`);
    }
    return validated;
  }, [persistHandoffChange, setCurrentHandoffOffer]);

  const switchToCharacter = useCallback(async (target: RuntimeCharacter) => {
    if (endedRef.current || handoffCallingRef.current || activeCharacterRef.current === target
      || acceptedHandoffRef.current?.targetCharacter !== target || handoffPhaseRef.current !== 'calling') return;
    handoffCallingRef.current = true;
    handoffPhaseRef.current = 'switching';
    const from = activeCharacterRef.current;
    activeTurnControllerRef.current?.abort('character-switch');
    activeOutputControllerRef.current?.abort('character-switch');
    activeTurnSequenceRef.current += 1;
    const switchSequence = activeTurnSequenceRef.current;
    handoffCoordinatorRef.current.endCall();
    setHandoffCallingTarget(target);
    setHandoffCalling(true);
    setApprovedCallingTarget(null);
    const sid = sessionIdRef.current;
    const isSwitchCurrent = () => !endedRef.current && activeTurnSequenceRef.current === switchSequence && sessionIdRef.current === sid;
    const eventSuffix = handoffAttemptIdRef.current ?? crypto.randomUUID();
    const targetName = characterDisplayName(target);
    let committed = false;
    try {
      const validated = await revalidateCall();
      if (!isSwitchCurrent()) return;
      const { profile, snapshot, state: savedState } = validated;
      const characterContext = toCharacterExecutionContext(profile);
      if (!profile || !characterContext || !savedState) throw new HandoffConflictError();
      // The video room belongs to the character that opened the call: any other one is voice-only.
      if (leavesAvatarRoom(responseOutputRef.current?.mode, avatarRoomCharacterRef.current, target)) {
        await activateTTSFallback(`${target}_handoff_tts_v1`);
      }
      if (!isSwitchCurrent()) return;
      const firstContact = !hasSpokenWithCharacter(conversationRef.current, target);
      // The CAS consumes this exact offer and increments the counter once.
      const transferredCall = newCall(configuredSessionDurationRef.current, timerRef.current.snapshot());
      const previousCall = currentCall(snapshot.conversation_log);
      if (previousCall?.callStart) transferredCall.deadlineAt = previousCall.callStart.deadlineAt;
      const closedPrevious = previousCall ? closedCallHistory(snapshot.conversation_log, {
        at: transferredCall.startedAt, remainingSeconds: transferredCall.remainingSeconds, reason: 'gm_handoff',
      }) : snapshot.conversation_log;
      const consumed = { ...revokeHandoff(savedState), sourceCharacter: target, sourceCallId: transferredCall.id, requestId: crypto.randomUUID() };
      const saved = await persistHandoffChange(snapshot, consumed, target, closedPrevious);
      committed = true;
      if (sid) void appendExperienceEvent({ sessionId: sid, eventKey: `handoff-executed:${eventSuffix}`,
        eventType: 'handoff_executed', character: target, orchestrationVersionId: saved.orchestration_version_id,
        payload: { stage: 'connected', offerId: savedState.revision, timerPreserved: true, sessionPreserved: true, firstContact, source: 'gm' } });
      if (!isSwitchCurrent()) return;
      handoffSnapshotRef.current = saved;
      conversationRef.current = closedPrevious;
      pendingGmGuidanceRef.current = null;
      pendingEmotionalStateRef.current = null;
      pendingPostVideoContextRef.current = null;
      gmTopicsCoveredRef.current = [];

      activeCharacterRef.current = target;
      activeCharacterContextRef.current = characterContext;
      activeVoiceIdRef.current = profile.ttsVoiceId;
      activeTTSProviderIdRef.current = asTTSProviderId(profile.ttsProvider);
      setActivePortraitUrl(profile.portraitUrl);
      handoffCountRef.current = saved.handoff_count;
      setSelectedCharacter(target);
      setCurrentHandoffOffer(null);
      trackEvent('prd4_handoff_executed', { session_id: sid, target_character: target, first_contact: firstContact, source: 'gm' });
      const rawOpeningLine = characterHandoffGreeting(target, from, conversationRef.current);
      const openingLine = guardCharacterResponse(rawOpeningLine, characterContext).response;
      const openingTurnId = `${sid ?? 'local'}:${target}-opening:${eventSuffix}`;
      const openingTurnIndex = conversationRef.current.filter(m => m.role === 'user').length;
      const opening = tagSpokenWith({ role: target, content: openingLine, timestamp: Date.now(),
        delivery: greetingDelivery(openingTurnId, openingTurnIndex, target, openingLine),
        callStart: transferredCall, callTransfer: { from, returning: !firstContact } }, target);
      conversationRef.current = [...conversationRef.current, opening];
      addMessage(opening);
      setMaxSubtitle(openingLine);
      const withOpening = await persistHandoffChange(saved, consumed, undefined, conversationRef.current);
      if (sessionIdRef.current === sid) handoffSnapshotRef.current = withOpening;
      if (!isSwitchCurrent()) return;
      acceptedHandoffRef.current = null;
      approvedCallingTargetRef.current = null;
      setHandoffCalling(false);
      setAudioState('max_speaking');
      preloadRescueRef.current(target, profile.ttsVoiceId ?? undefined, asTTSProviderId(profile.ttsProvider) ?? undefined);
      const openingController = new AbortController();
      activeOutputControllerRef.current = openingController;
      let openingStarted = false;
      const output = await renderResponseText(openingLine, {
        turnId: openingTurnId,
        turnIndex: openingTurnIndex,
        voiceId: profile.ttsVoiceId ?? undefined, providerId: asTTSProviderId(profile.ttsProvider) ?? undefined,
        characterKey: target, signal: openingController.signal,
        cacheOpening: true,
        onPlaybackStart: () => { openingStarted = true; },
      });
      opening.delivery = greetingDelivery(openingTurnId, openingTurnIndex, target, openingLine,
        { ...output, started: output.started || openingStarted });
      if (activeOutputControllerRef.current === openingController) activeOutputControllerRef.current = null;
      if (!isSwitchCurrent()) return;
      const deliveredOpening = await persistHandoffChange(withOpening, consumed, undefined, conversationRef.current);
      if (!isSwitchCurrent()) return;
      handoffSnapshotRef.current = deliveredOpening;
      if (output.status !== 'played') throw new Error('La connexion est établie, mais sa voix est indisponible. Réactive le micro pour reprendre.');
      handoffPhaseRef.current = 'completed';
      // Restore the player's choice only after successful pickup and greeting.
      handsFreeNeedsRearmRef.current = handoffMicResumeRef.current;
      handsFreeListeningRef.current = handoffMicResumeRef.current;
      setHandoffInputLocked(false);
      setHandoffCalling(false);
      setAudioState('idle');
    } catch (error) {
      if (!isSwitchCurrent()) return;
      handoffPhaseRef.current = 'failed';
      if (!committed) {
        handsFreeNeedsRearmRef.current = handoffMicResumeRef.current;
        handsFreeListeningRef.current = handoffMicResumeRef.current;
      }
      setHandoffInputLocked(false);
      setHandoffCalling(false);
      setAudioState('idle');
      if (!committed && !(error instanceof HandoffConflictError)
        && parseHandoffState(handoffSnapshotRef.current?.pending_handoff)?.state === 'available') {
        setCurrentHandoffOffer(acceptedHandoffRef.current);
      }
      toast({ title: committed ? `${targetName} est connecté, voix indisponible` : `${targetName} n’est pas disponible`,
        description: error instanceof Error ? error.message : `Restez avec ${characterDisplayName(from)}.`, variant: 'destructive' });
      if (sid) void appendExperienceEvent({ sessionId: sid, eventKey: `handoff-failed:${eventSuffix}`,
        eventType: 'handoff_blocked', character: committed ? target : from,
        payload: { stage: committed ? 'audio_after_commit' : 'before_commit',
          blockedReason: error instanceof HandoffConflictError ? 'offer_conflict' : committed ? 'audio_failed' : 'persistence_or_availability_failed' } });
    } finally {
      if (isSwitchCurrent()) {
        handoffMicResumeRef.current = false;
        handoffCallingRef.current = false;
        approvedCallingTargetRef.current = null;
        acceptedHandoffRef.current = null;
      }
    }
  }, [activateTTSFallback, addMessage, persistHandoffChange, renderResponseText, revalidateCall, setAudioState, setCurrentHandoffOffer, setSelectedCharacter]);

  const handleAcceptHandoff = useCallback(async () => {
    if (endedRef.current || isProcessingRef.current || ['mic_starting', 'user_finalizing', 'user_speaking'].includes(state.audioState)
      || ['validating', 'calling', 'switching'].includes(handoffPhaseRef.current) || approvedCallingTargetRef.current) return;
    const offer = handoffOfferRef.current;
    if (!offer?.gmApproval || offer.targetCharacter === activeCharacterRef.current) return;
    handoffPhaseRef.current = 'validating'; // synchronous lock before the first await
    const sid = sessionIdRef.current;
    dispatchCinematicRef.current({ type: "cancel" }, "handoff");
    finishInputTelemetry('cancelled');
    const resumeMicrophone = handsFreeListeningRef.current || handsFreeNeedsRearmRef.current;
    cleanupAudio();
    handoffMicResumeRef.current = resumeMicrophone;
    handsFreeBlockedRef.current = true;
    setHandoffCallingTarget(offer.targetCharacter);
    setHandoffInputLocked(true);
    setAudioState('idle');
    const sequence = activeTurnSequenceRef.current;
    const eventId = crypto.randomUUID();
    handoffAttemptIdRef.current = eventId;
    if (sid) void appendExperienceEvent({ sessionId: sid, eventKey: `handoff-click:${eventId}`,
      eventType: 'handoff_accepted', character: activeCharacterRef.current,
      payload: { stage: 'click', targetCharacter: offer.targetCharacter, offerId: parseHandoffState(handoffSnapshotRef.current?.pending_handoff)?.revision } });
    try {
      const validated = await revalidateCall();
      if (endedRef.current || sessionIdRef.current !== sid || activeTurnSequenceRef.current !== sequence) return;
      setHandoffPortraits({ [offer.targetCharacter]: validated.profile?.portraitUrl ?? null });
      setHandoffCalling(true);
      acceptedHandoffRef.current = offer;
      setCurrentHandoffOffer(null);
      if (processingWatchdogRef.current) window.clearTimeout(processingWatchdogRef.current);
      processingWatchdogRef.current = null;
      isProcessingRef.current = false;
      resumeConversationTraceSync(true);
      setUserSubtitle(''); setMaxSubtitle(''); setAudioState('idle');
      handoffPhaseRef.current = 'calling';
      approvedCallingTargetRef.current = offer.targetCharacter;
      setApprovedCallingTarget(offer.targetCharacter);
    } catch (error) {
      if (endedRef.current || sessionIdRef.current !== sid || activeTurnSequenceRef.current !== sequence) return;
      handoffPhaseRef.current = 'failed';
      handsFreeNeedsRearmRef.current = handoffMicResumeRef.current;
      handsFreeListeningRef.current = handoffMicResumeRef.current;
      handoffMicResumeRef.current = false;
      setHandoffInputLocked(false);
      setHandoffCalling(false);
      if (error instanceof HandoffConflictError) setCurrentHandoffOffer(null);
      toast({ title: 'Appel indisponible', description: error instanceof Error ? error.message : 'Réessaie.', variant: 'destructive' });
      if (sid) void appendExperienceEvent({ sessionId: sid, eventKey: `handoff-click-blocked:${eventId}`,
        eventType: 'handoff_blocked', character: activeCharacterRef.current,
        payload: { stage: 'click_validation', blockedReason: error instanceof HandoffConflictError ? 'offer_conflict' : 'validation_failed' } });
    }
  }, [cleanupAudio, finishInputTelemetry, revalidateCall, setAudioState, setCurrentHandoffOffer, state.audioState]);

  const handleApprovedCallAnswered = useCallback(() => {
    const target = approvedCallingTargetRef.current;
    if (target && !endedRef.current) void switchToCharacter(target);
  }, [switchToCharacter]);

  const handleRejectHandoff = useCallback(async () => {
    if (['validating', 'calling', 'switching'].includes(handoffPhaseRef.current)) return;
    const expected = handoffSnapshotRef.current;
    const savedState = parseHandoffState(expected?.pending_handoff);
    if (!expected || !savedState?.offer) return;
    handoffCoordinatorRef.current.invalidate();
    cinematicPlayerRef.current?.stop();
    callPreparationRef.current = null;
    if (micRecoveryTimerRef.current) window.clearTimeout(micRecoveryTimerRef.current);
    micRecoveryTimerRef.current = null;
    inputTelemetryRef.current?.finish('cancelled'); inputTelemetryRef.current = null;
    activeVoiceTelemetryRef.current?.finish('cancelled'); activeVoiceTelemetryRef.current = null;
    isProcessingRef.current = false;
    if (processingWatchdogRef.current) window.clearTimeout(processingWatchdogRef.current);
    processingWatchdogRef.current = null;
    setHandoffIssue(null);
    handoffPhaseRef.current = 'validating';
    setCurrentHandoffOffer(null);
    try {
      const saved = await persistHandoffChange(expected, revokeHandoff(savedState));
      if (sessionIdRef.current !== expected.id) return;
      handoffSnapshotRef.current = saved;
      handoffPhaseRef.current = 'declined';
      void appendExperienceEvent({ sessionId: expected.id, eventKey: `handoff-refused:${savedState.revision}`,
        eventType: 'handoff_refused', character: activeCharacterRef.current, payload: { offerId: savedState.revision } });
      trackEvent('prd4_handoff_refused', { session_id: expected.id, target_character: savedState.offer.targetCharacter });
    } catch (error) {
      if (sessionIdRef.current !== expected.id) return;
      handoffPhaseRef.current = 'failed';
      if (!(error instanceof HandoffConflictError)) setCurrentHandoffOffer(savedState.offer);
      toast({ title: 'Choix non enregistré', description: error instanceof Error ? error.message : 'Réessaie.', variant: 'destructive' });
    }
  }, [persistHandoffChange, setCurrentHandoffOffer]);

  // Cleanup au démontage
  useEffect(() => () => { cleanupAudio(); }, [cleanupAudio]);
  useEffect(() => {
    const closeProvider = () => {
      const output = responseOutputRef.current;
      responseOutputRef.current = null;
      if (output) void output.dispose();
    };
    window.addEventListener("pagehide", closeProvider);
    return () => window.removeEventListener("pagehide", closeProvider);
  }, []);

  // ---- End / Questionnaire --------------------------------------------------
  // No intermediate « La communication se coupe » screen: the end of the
  // experience leads straight to the questionnaire (or the thanks screen).
  useLayoutEffect(() => {
    if (state.phase === "end_session") setPhase(showQuestionnaireRef.current ? "questionnaire" : "thanks");
  }, [state.phase, setPhase]);

  const handleQuestionnaireSubmit = useCallback(
    async (answers: QuestionnairePRD4Answers) => {
      setSubmittingQuestionnaire(true);
      const latencies = turnLatenciesRef.current;
      const avg = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
      const max = latencies.length ? Math.max(...latencies) : null;
      const onboardingDuration =
        onboardingStartedAtRef.current && firstMaxResponseAtRef.current
          ? firstMaxResponseAtRef.current - onboardingStartedAtRef.current
          : null;
      const data: QuestionnairePRD4Data = {
        version: "prd4",
        answers,
        technical: {
          session_id: sessionIdRef.current,
          submitted_at: new Date().toISOString(),
          duration_seconds: sessionDurationRef.current,
          teaser_seen: state.teaserSeen,
          teaser_skipped: state.teaserSkipped,
          role_profile: state.userRoleProfile,
          active_character: state.selectedCharacter,
          turn_count: conversationRef.current.filter((m) => m.role === "user").length,
          avg_latency_ms: avg,
          max_latency_ms: max,
          ptt_errors: state.pttErrors,
          transcript_available: conversationRef.current.length > 0,
          ava_start_variant: null,
          has_seen_film: state.hasSeenFilm,
          user_posture_raw: state.userPosture?.raw ?? null,
          user_posture_mode: state.userPosture?.mode ?? null,
          onboarding_duration_ms: onboardingDuration,
        },
      };
      try {
        if (sessionIdRef.current) {
          await savePRD4Questionnaire(sessionIdRef.current, data);
          void syncPRD4QuestionnaireToNotion(sessionIdRef.current, data);
        }
        requestNews(answers.contact_email, answers.opt_in_updates);
        trackEvent("prd4_questionnaire_submitted", {
          session_id: sessionIdRef.current,
          turn_count: data.technical.turn_count,
          duration_s: data.technical.duration_seconds,
          ptt_errors: data.technical.ptt_errors,
          q1_film_seen: answers.q1_film_seen,
          q9_duration_feeling: answers.q9_duration_feeling,
        });
      } catch (err) {
        console.warn("[PRD4] questionnaire submit failed:", err);
      } finally {
        setSubmittingQuestionnaire(false);
        setPhase("thanks");
      }
    },
    [
      setPhase,
      state.hasSeenFilm,
      state.pttErrors,
      state.selectedCharacter,
      state.teaserSeen,
      state.teaserSkipped,
      state.userPosture,
      state.userRoleProfile,
      requestNews,
    ],
  );

  // Conversational questionnaire: everything the session knows is collected here and never asked.
  const conversationalContext = useMemo(() => {
    if (state.phase !== "questionnaire" || questionnaireModeRef.current !== "conversational") return null;
    return buildSessionContext({
      sessionId: sessionIdRef.current,
      film: state.hasSeenFilm,
      teaserSeen: state.teaserSeen,
      teaserSkipped: state.teaserSkipped,
      startingCharacter: startingCharacterRef.current,
      conversation: conversationRef.current,
      watchedVideos: watchedVideosRef.current,
      durationSeconds: sessionDurationRef.current,
      turnLatenciesMs: turnLatenciesRef.current,
      micErrors: state.pttErrors,
      handsFree: handsFreeSettingsRef.current.enabled,
      endReason: state.endReason,
      deviceClass: getDeviceClass(),
      callMode: callModeRef.current.mode,
      avatarFallback: callModeRef.current.avatarFallback,
      roleProfile: state.userRoleProfile,
      posture: state.userPosture,
    });
    // Frozen when the questionnaire opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase]);
  // Back-office questions, read once at the opening (cached or default ones when the database is slow).
  const [conversationalQuestions, setConversationalQuestions] = useState<QuestionnaireQuestionsSettings | null>(null);
  useEffect(() => {
    setConversationalQuestions(null);
    if (!conversationalContext) return;
    let active = true;
    void withTimeout("questionnaire questions", loadQuestionnaireQuestionsSettingsFromDB(), 2000)
      .catch(() => getQuestionnaireQuestionsSettings())
      .then((settings) => { if (active) setConversationalQuestions(settings); });
    return () => { active = false; };
  }, [conversationalContext]);

  // Progressive Notion save (v2): one serialized queue per questionnaire opening.
  const conversationalSyncRef = useRef<{ sessionId: string; sync: ConversationalNotionSync } | null>(null);
  const conversationalSync = useCallback((): ConversationalNotionSync | null => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return null;
    if (conversationalSyncRef.current?.sessionId !== sessionId) {
      conversationalSyncRef.current = { sessionId, sync: createConversationalNotionSync(sessionId) };
    }
    return conversationalSyncRef.current.sync;
  }, []);
  const handleConversationalProgress = useCallback(
    (progress: QuestionnaireConversationalProgress) => { void conversationalSync()?.push(progress); },
    [conversationalSync],
  );

  const handleConversationalSave = useCallback(
    async (data: QuestionnaireConversationalData) => {
      setSubmittingQuestionnaire(true);
      try {
        if (sessionIdRef.current) {
          const result = await saveConversationalQuestionnaire(sessionIdRef.current, data);
          // The Notion row already exists (« En cours »): mark it « Complété »
          // unless the payload itself is invalid.
          if (result.saved === true || (result.saved === false && result.reason !== "invalid")) void conversationalSync()?.push(data);
        }
        requestNews(data.consent.contact_email, data.consent.opt_in_updates);
        trackEvent("conversational_questionnaire_submitted", {
          session_id: sessionIdRef.current,
          rated: Object.values(data.dimensions).filter((d) => d.score !== null).length,
          follow_ups: Object.values(data.dimensions).filter((d) => d.follow_up !== null).length,
          device_class: data.session_context.device_class,
          edited_by_user: data.summary.edited_by_user,
          contact_email_given: !!data.consent.contact_email,
        });
      } catch (err) {
        console.warn("[PRD4] conversational questionnaire submit failed:", err);
      } finally {
        setSubmittingQuestionnaire(false);
        setPhase("thanks");
      }
    },
    [setPhase, requestNews, conversationalSync],
  );

  const handleRestart = useCallback(() => {
    cleanupAudio();
    reset();
    setTechnicalExpiresAt(null); setCallSaveIssue(null);
    setNewsletterRequested(false);
    gridSelectionLockRef.current = false; gridCallRef.current = false;
    closeWriteRef.current = null; openingCommitRef.current = null;
    introductionReviewRef.current = false;
    setUserSubtitle("");
    setMaxSubtitle("");
    sessionIdRef.current = null;
    conversationRef.current = [];
    turnLatenciesRef.current = [];
    sessionDurationRef.current = 0;
    triggeredVideoIdsRef.current = [];
    watchedVideosRef.current = [];
    lastExtractTurnRef.current = -Infinity;
    extractMetaRef.current = null;
    pendingPostVideoContextRef.current = null;
    pendingGmGuidanceRef.current = null;
    pendingEmotionalStateRef.current = null;
    activeCharacterRef.current = "max";
    activeCharacterContextRef.current = null;
    activeVoiceIdRef.current = null;
    activeTTSProviderIdRef.current = null;
    handoffSnapshotRef.current = null;
    handoffPhaseRef.current = 'none';
    handoffCountRef.current = 0;

    startingCharacterRef.current = "max";
    callModeRef.current = { mode: "tts", avatarFallback: false };
    setCurrentHandoffOffer(null);
    setHandoffCalling(false);
    activeTurnControllerRef.current?.abort("experience-restart");
    activeTurnControllerRef.current = null;
    activeOutputControllerRef.current?.abort("experience-restart");
    activeOutputControllerRef.current = null;
    activeTurnSequenceRef.current += 1;
    dispatchCinematicRef.current({ type: "cancel" }, "reset");
    setActiveVideo(null);
    callPreparationRef.current = null;
    expectedAvatarTextRef.current.clear();
    endedRef.current = false;
  }, [cleanupAudio, reset, setCurrentHandoffOffer]);

  const finishActiveVideo = useCallback((outcome: "completed" | "skipped" | "error") => {
    const transition = cinematicRef.current;
    if (!activeVideo || activeVideoRef.current !== activeVideo || endedRef.current || phaseRef.current !== 'conversation_max'
      || transition.phase !== "playing") return;
    const skipped = outcome !== "completed";
    if (outcome !== "error") {
      const extractMeta = extractMetaRef.current?.videoId === activeVideo.id ? extractMetaRef.current : null;
      // A film extract: the next turn knows the question that led to it and what was really broadcast.
      pendingPostVideoContextRef.current = extractMeta
        ? buildExtractPostVideoContext(activeVideo, { question: extractMeta.question, partial: skipped })
        : buildPostVideoContext(activeVideo);
      // Passée en cours de lecture : vue en partie, gardée et marquée comme telle.
      watchedVideosRef.current = rememberWatchedVideo(watchedVideosRef.current,
        watchedVideoFrom(activeVideo, cinematicMetaRef.current?.turnIndex ?? null, skipped,
          extractMeta && activeVideo.dialogue === "spoken" ? { transcription: activeVideo.transcription } : undefined));
    }
    if (extractMetaRef.current?.videoId === activeVideo.id) extractMetaRef.current = null;
    trackEvent("prd4_video_completed", {
      session_id: sessionIdRef.current,
      video_id: activeVideo.id,
      skipped,
      outcome,
      played_ms: transition.startedAt == null ? null : Math.round(performance.now() - transition.startedAt),
    });
    if (sessionIdRef.current) void appendExperienceEvent({
      sessionId: sessionIdRef.current,
      eventKey: `cinematic-${skipped ? "skipped" : "completed"}:${activeVideo.id}`,
      eventType: skipped ? "cinematic_skipped" : "cinematic_completed",
      character: activeCharacterRef.current,
      payload: { videoId: activeVideo.id, skipped, outcome },
    });
    // Fade to black over the video, then back to the character (activeVideo clears on the way).
    dispatchCinematicRef.current({ type: "video_ended", outcome });
  }, [activeVideo]);

  // Hands-free capture stops for a cinematic and restarts after it; a held capture keeps the
  // microphone open meanwhile, so a Bluetooth headset never switches profile (sound cut ~2 s).
  const micHoldRef = useRef<MicHold | null>(null);
  // Overlay mode keeps the conversation (and hands-free capture) running.
  const cinematicRunning = state.phase === "conversation_max" && cinematicInterruptRunning(cinematic);
  useEffect(() => {
    if (cinematicRunning && handsFreeEnabled) {
      micHoldRef.current ??= holdMicrophone();
      return;
    }
    const hold = micHoldRef.current;
    if (!hold) return;
    // Released once the hands-free capture had time to reopen the device.
    const timer = window.setTimeout(() => {
      if (micHoldRef.current === hold) micHoldRef.current = null;
      hold.release();
    }, MIC_HOLD_RELEASE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [cinematicRunning, handsFreeEnabled]);
  useEffect(() => () => { micHoldRef.current?.release(); micHoldRef.current = null; }, []);

  // Narrative interludes keep the provider session connected but silent.
  useEffect(() => {
    if (activeVideo?.video_url) responseOutputRef.current?.interrupt();
  }, [activeVideo]);

  const attachAvatarMedia = useCallback((element: HTMLMediaElement | null) => {
    if (element) responseOutputRef.current?.attachMedia(element);
  }, []);


  // ---- Render ---------------------------------------------------------------
  // Shown from the announcement until the screen fades to black.
  const cinematicAnnounced = cinematicHoldsInput(cinematic) && (cinematic.phase === "pending" || cinematic.phase === "fading_out");
  let screen: ReactNode = null;
  switch (state.phase) {
    case "welcome":
      screen = (
        <WelcomeScreen
          onStart={handleStart}
          onStartIntent={unlockCinematicPlayback}
          videoReady={teaserPlayerReady}
          privacyPreferences={privacyPreferences}
          onPrivacyChange={handlePrivacyChange}
          resumeAvailable={Boolean(resumableSession)}
          resumeLoading={resumeLoading}
          onResume={handleResumeCall}
          locales={localeOptions}
          locale={selectedLocale}
          onLocaleChange={handleLocaleChange}
        />
      );
      break;
    case "teaser":
      break;
    case "volunteer_briefing":
    case "film_question":
      screen = <FilmQuestionScreen onAnswer={handleFilmAnswer} />;
      break;
    case "transition_max":
      screen = <TransitionScreen onContinue={handleAnswered} />;
      break;
    case "character_select":
      screen = (
        <>
        {callSaveIssue ? <div role="status" className="fixed top-4 left-4 right-4 z-50 rounded bg-background p-4 text-center">
          <p>{callSaveIssue}</p>
          <button className="underline" onClick={retryClosedCall}>Réessayer la fermeture</button>
        </div> : null}
        <CharacterSelectScreen
          onSelect={handleSelectCharacter}
          onLockedClick={handleLockedClick}
          onReviewIntroduction={handleIntroductionReview}
          onEndExperience={sessionIdRef.current ? () => void finalizeAndEnd('user_end_experience') : undefined}
          touchFirst={touchFirst}
        />
        </>
      );
      break;
    case "calling_max":
      screen = <CallingMaxScreen character={startingCharacterRef.current} situation={selectedEncounterFrameRef.current} portraitUrl={activePortraitUrl} onAnswered={handleAnswered} onHangUp={gridCallRef.current ? handleHangUp : undefined} />;
      break;
    case "conversation_max":
      screen = (
        <>
          {!activeVideo?.video_url ? (
            approvedCallingTarget ? (
              <CallingMaxScreen character={approvedCallingTarget} portraitUrl={handoffPortraits[approvedCallingTarget]} onAnswered={handleApprovedCallAnswered} onHangUp={handleHangUp} />
            ) : (
            <ConversationScreen
              audioState={state.audioState}
              userSubtitle={userSubtitle}
              maxSubtitle={maxSubtitle}
              conversationLog={state.conversationLog}
              sessionTimeRemaining={timer.formatted}
              onPTTPress={handlePTTPress}
              onPTTRelease={handlePTTRelease}
              layout={conversationLayout}
              touchFirst={touchFirst}
              handsFree={handsFreeEnabled}
              handsFreeListening={handsFreeListening}
              onToggleHandsFree={() => { micRecoveryRef.current.reset(); micGaveUpRef.current = false; void handleToggleHandsFree(); }}
              onHangUp={handleHangUp}
              streamingAvatarActive={streamingAvatarActive}
              streamingAvatarState={streamingAvatarState}
              attachAvatarMedia={attachAvatarMedia}
              avatarVideoFit={avatarVideoFit}
              avatarCharacter={avatarRoomCharacter}
              activeCharacter={state.selectedCharacter}
              portraitUrl={activePortraitUrl}
              handoffIssue={handoffIssue}
              onRetryHandoff={() => { if (handoffIssue?.reload) window.location.reload();
                else if (handoffIssue?.retryText) void processTurn(handoffIssue.retryText); }}
              handoffOffer={handoffOffer}
              handoffPortraitUrl={handoffOffer ? handoffPortraits[handoffOffer.targetCharacter] : null}
              handoffCalling={handoffCalling}
              handoffInputLocked={handoffInputLocked}
              inputHeld={cinematicHoldsInput(cinematic)}
              cinematicAnnounced={cinematicAnnounced}
              onIgnoreCinematic={() => dispatchCinematicRef.current({ type: "skip" })}
              cinematicOverlay={cinematicOverlayVisible(cinematic)}
              handoffCallingTarget={handoffCallingTarget}
              onAcceptHandoff={() => void handleAcceptHandoff()}
              onRejectHandoff={handleRejectHandoff}
            />
            )
          ) : null}
          <LatencyOverlay enabled={latencyOverlayEnabled} segments={latencySegments} currentTurn={latencyCurrentTurn} />
        </>
      );
      break;
    case "end_session":
      screen = null; // transient: the layout effect above moves on before paint
      break;
    case "questionnaire":
      screen = conversationalContext ? (conversationalQuestions &&
        <ConversationalQuestionnaire
          questions={conversationalQuestions.questions}
          complementary={conversationalQuestions}
          sessionContext={conversationalContext}
          requestFollowUp={requestQuestionnaireFollowUp}
          requestScore={(request, signal) => requestQuestionnaireScore(request, conversationalContext.session_id, signal)}
          onSave={handleConversationalSave}
          onProgress={handleConversationalProgress}
          onSkip={handleRestart}
          submitting={submittingQuestionnaire}
        />
      ) : (
        <QuestionnaireScreenPRD4
          teaserSeen={state.teaserSeen}
          onSubmit={handleQuestionnaireSubmit}
          onSkip={handleRestart}
          submitting={submittingQuestionnaire}
        />
      );
      break;
    case "thanks":
      screen = <ThanksScreen onRestart={handleRestart} newsletterRequested={newsletterRequested} />;
      break;
    default:
      break;
  }

  const teaserActive = state.phase === "teaser";
  const interludeActive = state.phase === "conversation_max" && Boolean(activeVideo?.video_url);
  const cinematicActive = teaserActive || interludeActive;
  // Preload a decided cinematic while it is announced and the screen fades: started on an empty
  // buffer, it stalled in its first seconds (sound cut). The hidden player stays muted.
  const preloadCinematicUrl = state.phase === "conversation_max" && (cinematic.phase === "pending" || cinematic.phase === "fading_out")
    ? cinematic.video.video_url || null
    : null;
  // Overlay: the same single element plays muted under the character, then shows with lowered sound.
  const overlayActive = state.phase === "conversation_max" && cinematicOverlayActive(cinematic)
    && cinematic.phase !== "idle" && Boolean(cinematic.video.video_url);
  const overlayVisible = overlayActive && cinematicOverlayVisible(cinematic);
  const overlayVideoUrl = overlayActive ? cinematic.video.video_url : null;
  const cinematicVideoUrl = interludeActive && activeVideo?.video_url
    ? activeVideo.video_url
    : overlayVideoUrl ?? preloadCinematicUrl ?? TEASER_VIDEO_URL;
  const endOverlayVideo = (outcome: "completed" | "error") => dispatchCinematicRef.current({ type: "video_ended", outcome });

  return (
    <>
      {/* A single persistent native element is used for every cinematic. The
          initial "Commencer" gesture authorizes audible playback on this exact
          element; later videos only replace its HLS source. */}
      <GumletVideoPlayer
        ref={cinematicPlayerRef}
        videoUrl={cinematicVideoUrl}
        onComplete={interludeActive ? () => finishActiveVideo("completed") : overlayActive ? () => endOverlayVideo("completed") : handleTeaserContinue}
        onSkip={interludeActive ? () => finishActiveVideo("skipped") : handleTeaserSkip}
        onError={interludeActive ? () => finishActiveVideo("error") : overlayActive ? () => endOverlayVideo("error") : undefined}
        onReady={teaserActive || state.phase === "welcome" ? () => setTeaserPlayerReady(true) : undefined}
        onPlaying={overlayActive ? () => dispatchCinematicRef.current({ type: "media_started", at: performance.now() }) : undefined}
        active={cinematicActive || overlayActive}
        muted={(overlayActive && !overlayVisible)
          || cinematicSilencedOnPhone(getDeviceClass(), videoTriggerSettingsRef.current.MUTE_CINEMATICS_ON_SMARTPHONE, overlayActive || interludeActive)}
        volume={overlayActive ? overlayVideoVolume(videoTriggerSettingsRef.current.OVERLAY_VIDEO_GAIN_DB) : 1}
        allowFullscreen={!overlayActive}
        showSkip={teaserActive || (interludeActive && cinematic.phase === "playing")}
        touchFirst={touchFirst}
        videoMode={effectiveSmartphoneVideoMode(getDeviceClass(), videoTriggerSettingsRef.current.SMARTPHONE_VIDEO_MODE)}
        panStart={smartphonePanStartFrom(videoTriggerSettingsRef.current.SMARTPHONE_PAN_START)}
      />
      {screen}
      {/* Lot 3b: black veil for the fades between the character and the video. */}
      {state.phase === "conversation_max" ? (
        <div
          data-testid="cinematic-veil"
          data-phase={cinematic.phase}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-black"
          style={{
            opacity: cinematicVeilOpacity(cinematic),
            transition: `opacity ${cinematicVeilTransitionMs(cinematic.phase)}ms ease-in-out`,
          }}
        />
      ) : null}

    </>
  );
};

export default IndexPRD4;

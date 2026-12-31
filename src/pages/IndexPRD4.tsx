import { stripEndCallMarker } from "@/services/endCallMarker";
import { joinGuidanceParts } from '@/services/gmSpeechGuidance';
import {
  EMPTY_GM_CARRY_OVER, gmCarryOverReducer, selectCharacterState, selectEmotionalState, selectGmGuidanceParts,
  selectGmSpeechState, selectTopicsCovered, type GmCarryOver,
} from '@/services/gmCarryOver';
import { HandoffCoordinator, completedCallExchanges, HANDOFF_DEPENDENCY_TIMEOUT_MS } from '@/services/handoffCoordinator';
import { callShortcutTargets, CALLABLE_CHARACTERS } from '@/services/callShortcut';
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
import { createLocalSpeechDetector, SPEECH_HANGOVER_MS } from "@/services/localSpeechDetection";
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
import { advanceHandoffTurn, parseHandoffState, type HandoffState } from '@/services/characterHandoffState';
import { readHandoffSnapshot, writeHandoffSnapshot, writeOwnHandoffSnapshot, HandoffConflictError, type HandoffSnapshot } from '@/services/sessionHandoff';
import { heardPrefix, type ResponseDeliveryReceipt } from "@/services/responseDelivery";
import { cutStreamedReceipt, heardBeforeFailure } from "@/services/cutStreamedReply";
import { buildLiveSouvenirSearch, processPRD4Turn, streamPRD4Turn, type PRD4StreamEvent } from "@/services/prd4Orchestrator";
import { createHandoffDeliveryGate, HANDOFF_WRITE_FAILED, type HandoffDeliveryGate } from "@/services/handoffDeliveryGate";
import { createSouvenirPrefetcher, createVoiceStopTrigger, startAfterSilence, SOUVENIR_PREFETCH_STABLE_MS, type SouvenirPrefetcher } from "@/services/souvenirPrefetch";
import { startReferenceBlocks, type ReferenceBlocks } from "@/services/characterReferenceLines";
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
  type STTSession,
} from "@/services/stt";
import type { TTSProviderId } from "@/services/tts/types";
import { derivePerformanceIntent, logPerformanceIntent, pacingEntryFor, pacingFromHistory, recordPacing, type PacingEntry, type PerformanceIntent } from "@/services/tts/performanceIntent";
import { getSpeechPerformanceSettings, loadSpeechPerformanceSettings } from '@/services/tts/speechPerformanceSettings';
import { getAudioContextState, installAudioGestureUnlock, unlockAudioPlayback } from "@/services/audioPlayback";
import { disableScreenWakeLock, enableScreenWakeLock } from "@/services/screenWakeLock";
import { describeMicStartError, type MicStartErrorInfo } from "@/services/micStartError";
import {
  getGameplaySettings,
  CALL_SHORTCUT_DEFAULT_EXCHANGES,
  normalizeCallShortcutExchanges,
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
  CINEMATIC_OVERLAY_CLOSE_MS,
  CINEMATIC_OVERLAY_REVEAL_MS,
  cinematicOverlayStartDeadlineMs,
  overlayStartBufferDeadline,
  overlayStartReport,
  OVERLAY_MIN_REMAINING_SPEECH_MS,
  cinematicDroppedBeforePlayback,
  cinematicHoldsInput,
  cinematicInterruptRunning,
  cinematicOutcomeComplete,
  cinematicOverlayActive,
  cinematicOverlayFading,
  cinematicOverlayVisible,
  cinematicPhaseDurationMs,
  cinematicPresentationFrom,
  type CinematicPresentation,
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
  type OverlaySelection,
} from "@/services/overlayVideoSelector";
import { callLLMWithUsage } from "@/services/openRouterLLM";
import { holdMicrophone, type MicHold } from "@/services/micHold";
import { ensureMicBeforeCall, knownMicPermission, MIC_GATE_RELEASE_MS, micConstraints, readMicPermission, setMicVerified, stopMicStream, streamMicId } from "@/services/micAccess";
import { MicLevelTracker, MIC_SILENT_NOTICE_MS } from "@/services/micLevel";
import {
  buildVoiceTurnCompletedPayload,
  createVoiceTurnId,
  detectBrowserFamily,
  recordVoiceTurnCompleted,
  recordVoiceTurnV2,
  recordVoiceError,
} from "@/services/voiceTelemetry";
import { useTimer } from "@/hooks/useTimer";
import { joinDictation, useDictation } from "@/hooks/useDictation";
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
  type OutputMode,
  type OutputSettings,
  type ResponseOutput,
  type ResponseOutputResult,
  type StreamingAvatarConnectionState,
  type StreamingAvatarSettings,
} from "@/services/streamingAvatar";

import WelcomeScreen from "@/components/prd4/WelcomeScreen";
import { MicGate, MicSilentNotice } from "@/components/prd4/MicSetupPanel";
import {
  getLocaleServices,
  getLocaleSettings,
  DEFAULT_LOCALE,
  getSessionLocale,
  loadCharacterLines,
  loadQuestionnaireLines,
  loadVideoTexts,
  localizeVideoTexts,
  localizeQuestionnaireQuestions,
  openLocales,
  readRememberedLocale,
  rememberLocaleChoice,
  resolveLocaleVoice,
  resolveSessionLocale,
  setSessionLocale,
  teaserVideoUrl,
  UiTextProvider,
  sessionUiText,
  playerErrorText,
  type Locale,
} from "@/services/locale";
import FilmQuestionScreen from "@/components/prd4/FilmQuestionScreen";
import FilmCardScreen from "@/components/prd4/FilmCardScreen";
import TransitionScreen from "@/components/prd4/TransitionScreen";
import CharacterSelectScreen from "@/components/prd4/CharacterSelectScreen";
import { needsExperienceProof, openInExperience } from "@/services/characterOpening";
import CallingMaxScreen from "@/components/prd4/CallingMaxScreen";
import LineBusyScreen from "@/components/prd4/LineBusyScreen";
import ConversationScreen from "@/components/prd4/ConversationScreen";
import { conversationLayoutFor, touchFirstFor } from "@/services/callOutputMode";
import { resolveCallVideo } from "@/services/callVideoRouting";
import { createCallRoomGate } from "@/services/callRoomGate";
import { startCallVideoRecord, type CallVideoRecord } from "@/services/callVideoRecord";
import type { OutputModeReason } from "@/services/callOutputMode";
import { setUsageSession } from "@/services/usageMeter";
import { acquireConversationSeat, checkConversationLine, releaseConversationSeat, seatCallMode, SeatsFullError, type SeatDecision } from "@/services/conversationSeats";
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
import { planVideoQuestions, questionsForSeenVideos, type SeenVideo, type VideoQuestion } from "@/services/questionnaireVideoQuestions";
import { requestQuestionnaireFollowUp } from "@/services/conversationalFollowUpClient";
import { resolveQuestionnaireContext } from "@/services/questionnaireConversation";
import { requestQuestionnaireScore } from "@/services/conversationalScoreInferenceClient";
import ThanksScreen from "@/components/ThanksScreen";
import { requestGamiwaysNews } from "@/services/newsletterSubscribe";
import GumletVideoPlayer, { type GumletVideoPlayerHandle } from "@/components/GumletVideoPlayer";
import CinematicLiveRating from "@/components/CinematicLiveRating";
import CinematicCommentPanel from "@/components/CinematicCommentPanel";
import { EMPTY_AUTO_OPEN_MEMORY, noteMicCutByPlayer, noteMicOpened, shouldAutoOpenMic, type MicOpenTrigger } from "@/services/autoOpenMic";
import { buildCommentRow, COMMENT_REPLY_SETTLE_MS, commentContext, conversationMicHold, defaultCommentChoice, replyBusy, saveComment, type CommentChoice, type CommentContext, type CommentPhase, type TurnCinematic } from "@/services/cinematicComment";
import { createLiveRatingRecorder, liveRatingTarget, type CinematicRatingScore } from "@/services/cinematicLiveRating";
import {
  saveConversationalQuestionnaire,
  savePRD4Questionnaire,
  createConversationalNotionSync,
  type ConversationalNotionSync,
  syncPRD4QuestionnaireToNotion,
} from "@/services/prd4Questionnaire";
import { getVideoTriggersCached, type VideoTriggerRow } from "@/services/videoTriggerService";
import { createCinematicPrewarmer, memoryPrewarmCandidates, spacingAllowsCinematic } from "@/services/cinematicPrewarm";
import { ownMemoryRefs, toldDay } from "@/services/cinematicMemoryLink";
import { effectiveCinematicSpacing, recountSpacingJournal } from "@/services/cinematicRecountSpacing";
import { videoNature, selectEligibleVideos } from "@/services/videoEligibility";
import {
  buildExtractPostVideoContext,
  EXTRACT_SELECTOR_MAX_TOKENS,
  extractDecisionBlockedReason,
  extractPresentation,
  extractSelectionTimeoutMs,
  extractSharedMemoryRefs,
  extractMemoriesInPlay,
  extractUsability,
  selectExtract,
  selectExtractCandidates,
  type ExtractSelection,
  type ExtractVideo,
} from "@/services/extractSelection";
import { createExtractTurnClaim, extractMayWaitForScreen, waitedExtractStart } from "@/services/videoTurnPriority";
import {
  generalImageReason, identifyToldMoment, storyMoments, TOLD_MOMENT_MAX_TOKENS, toldAmbianceCandidates, toldAmbianceLevel, toldCinematic, toldExtractSelection,
  toldMomentDay, toldMomentJournal, toldRefs, type ToldMoment,
} from "@/services/toldMoment";
import { cueStartDelayMs, cueStartsNow, scheduleCueStart } from "@/services/cueAlignedStart";
import { shownByNature, unseenBalanceBlock } from "@/services/unseenCinematicBalance";
import { planCinematicTurn, toldMomentActive } from "@/services/cinematicSelectionRules";
import { memoryLevelOfSelection, memoryLinkJournal, memorySelectorCandidates, planMemoryCinematics, type MemoryLinkLevel } from "@/services/cinematicMemoryLink";
import { extractMemoryJournal, videoDecisionJournal } from "@/services/videoDecisionLog";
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
import type { ConversationalSessionContext, QuestionnaireConversationalData, QuestionnaireConversationalProgress, QuestionnairePRD4Answers, QuestionnairePRD4Data, UserPosture } from "@/types";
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
import { fetchPinnedDirectorRuntime, getCharacterRuntimeReadiness, type CharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import {
  guardCharacterResponse,
  responseClaimsForeignIdentity,
  toCharacterExecutionContext,
  type CharacterExecutionContext,
} from "@/services/characterIdentityGuard";
import { appendExperienceEvent, validateDirectorDecision, type GuardedDirectorDecision } from "@/services/experienceDirector";
import type { ExperienceDirectorDecisionV1, PRD4PostTurnEvaluation, RuntimeCharacter } from "@/types";
import { createAcousticInterruptionController, continuesUnheardTurn, staleRejectedWords, recognizedWordsChanged, withoutRejectedPrefix, endOfSpeechDelayMs, endOfTurnStep, normalizeHandsFreeSettings, shouldBargeIn, type HandsFreeVoiceSettings } from "@/services/handsFreeVoice";
import { createMicRecoveryPolicy, isMicSilentlyDead, MIC_WATCHDOG_STRIKES } from "@/services/handsFreeRecovery";
import { DEFAULT_CALL_FAREWELL_PHRASES, directorMayEndAfter, normalizeCallFarewellPhrases } from '@/services/callFarewell';
import { callStateFromHistory, selectIsAbruptCallLeave } from '@/services/callState';
import { characterRecallGreeting, characterRecoveryLine, createInitialGreetingSelector, greetingDelivery } from '@/services/characterConversationContinuity';
import {
  characterDisplayName,
  continueCancelledPlayerTurn,
  hasSpokenWithCharacter,
  inferSpokenWith,
  sliceConversationForCharacter,
  tagSpokenWith,
} from "@/services/characterConversation";


/** Microphone kept open this long after a cinematic, while hands-free capture reopens it. */
const MIC_HOLD_RELEASE_DELAY_MS = 6_000;

/**
 * Character profile with this device's speech engine and voice (admin
 * Diffusion › Appareils, voice from the TTS Config catalogue); unchanged when
 * the device keeps the character's voice.
 */
async function getCharacterRuntimeProfile(character: RuntimeCharacter): Promise<CharacterRuntimeReadiness | null> {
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

/** Ava and Léo are only answered for when the session's own Game Master version names them. */
async function listedInExperience(sessionId: string | null, character: RuntimeCharacter, profile: CharacterRuntimeReadiness | null): Promise<boolean> {
  if (!needsExperienceProof(character)) return true;
  const runtime = await fetchPinnedDirectorRuntime(sessionId).catch(() => null);
  return openInExperience(character, profile, runtime?.config?.activeCharacters);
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
  // First call: no microphone until the greeting is saved. Speaking earlier superseded the
  // opening, so the session closed as abandoned and lost the questionnaire button.
  const openingPendingRef = useRef(false);
  const [openingPending, setOpeningPendingState] = useState(false);
  const setOpeningPending = useCallback((pending: boolean) => {
    openingPendingRef.current = pending;
    setOpeningPendingState(pending);
  }, []);
  // Micro ouvert d'office (C1, lot 1): the per-call memory (automatic attempt made, microphone cut by the
  // player). `docs/plan_micro_ouvert_d_office.md`.
  const autoOpenMemoryRef = useRef(EMPTY_AUTO_OPEN_MEMORY);
  // While a greeting is said, the call microphone is open but paused: the character's voice is never a turn.
  const greetingHoldRef = useRef<AbortController | null>(null);
  const [greetingHeld, setGreetingHeld] = useState(false);
  const holdForGreeting = useCallback((owner: AbortController) => {
    greetingHoldRef.current = owner;
    setGreetingHeld(true);
  }, []);
  /** Only the greeting that holds may release: a newer one keeps its own hold. */
  const releaseGreeting = useCallback((owner: AbortController) => {
    if (greetingHoldRef.current !== owner) return;
    greetingHoldRef.current = null;
    setGreetingHeld(false);
    if (handsFreeListeningRef.current && !handsFreeBlockedRef.current && !cinematicHoldsInput(cinematicRef.current)
      && !handsFreeFinalizingRef.current && !isProcessingRef.current) sttRef.current?.resume();
  }, []);
  const [micOpening, setMicOpening] = useState(false);
  const handsFreeTimerRef = useRef<number | null>(null);
  // Latency audit A1: souvenir search started during the end-of-speech silence. It decides nothing.
  const souvenirPrefetchRef = useRef<SouvenirPrefetcher | null>(null);
  if (!souvenirPrefetchRef.current) souvenirPrefetchRef.current = createSouvenirPrefetcher();
  const souvenirPrefetchWaitRef = useRef<(() => void) | null>(null);
  /** The newest recognised text of the spoken block, punctuation included. */
  const souvenirPrefetchTextRef = useRef("");
  const lastVoicedAtRef = useRef(Number.NEGATIVE_INFINITY);
  // Lot 1d: where the microphone service can settle the phrase on demand, it is asked for at each voice
  // stop and the early search runs on that answer only, never on a provisional text.
  const startSouvenirPrefetchRef = useRef(() => {});
  const phraseAskRef = useRef(() => {});
  const phraseSoFarRef = useRef(() => {});
  const voiceStopRef = useRef<ReturnType<typeof createVoiceStopTrigger> | null>(null);
  if (!voiceStopRef.current) voiceStopRef.current = createVoiceStopTrigger(() => phraseAskRef.current());
  const stopSouvenirPrefetchRef = useRef(() => {
    souvenirPrefetchWaitRef.current?.();
    souvenirPrefetchWaitRef.current = null;
    souvenirPrefetchRef.current?.reset();
  });
  const handsFreeFinalizingRef = useRef(false);
  /** User message whose turn was cancelled by the player speaking on, before any reply was heard. */
  const cancelledPlayerTurnRef = useRef<number | null>(null);
  /** The last barge-in let the sentence being heard finish. */
  const softCutRef = useRef(false);
  const handsFreeBlockedRef = useRef(false);
  const handsFreeTranscriptRef = useRef<((text: string, isFinal: boolean) => void) | null>(null);
  const lastCharacterTextRef = useRef("");
  const streamedVoiceRef = useRef<ReturnType<typeof prepareStreamedVoiceTurn> | null>(null);
  const acousticRef = useRef<ReturnType<typeof createAcousticInterruptionController> | null>(null);
  /** When the recognized words of the open utterance last changed (end-of-turn rule). */
  const handsFreeWordsAtRef = useRef(0);
  const handsFreeWordsTextRef = useRef("");
  const detectorRef = useRef<Awaited<ReturnType<typeof createLocalSpeechDetector>>>(null);
  const acousticVoiceRef = useRef(false);
  /** What the open microphone has heard; a silent one is shown once per call. */
  const micLevelRef = useRef(new MicLevelTracker());
  const micSilentSinceRef = useRef<number | null>(null);
  const micSilentShownCallRef = useRef<string | null>(null);
  const micSilentVisibleRef = useRef(false);
  const noteMicLevelRef = useRef<(rms: number, speechLike: boolean) => void>(() => {});
  const [micSilent, setMicSilent] = useState(false);
  /** Microphone checked between the choice of a character and the ringing. */
  const [micGate, setMicGate] = useState<{ error: MicStartErrorInfo | null; retry: () => void } | null>(null);
  const micGateRunRef = useRef(0);
  const micGateDoneRef = useRef<(() => void) | null>(null);
  const closeMicSilent = useCallback(() => {
    micSilentSinceRef.current = null;
    if (!micSilentVisibleRef.current) return;
    micSilentVisibleRef.current = false;
    setMicSilent(false);
  }, []);
  const lastTranscriptRef = useRef("");
  const discardedPrefixRef = useRef("");
  /** Words heard during the character's turn and refused as an interruption. */
  const rejectedWordsRef = useRef<{ text: string; at: number } | null>(null);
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
  const rearmHandsFreeRef = useRef<() => Promise<void>>(async () => {});
  // Reprise automatique du micro : la conversation reste intacte, seul le flux STT est rouvert.
  const micRecoveryRef = useRef(createMicRecoveryPolicy());
  const micRecoveryTimerRef = useRef<number | null>(null);
  const handsFreeStartingRef = useRef(false);
  /** Each opening has its number: a late end of an old one never touches the current one. */
  const handsFreeOpeningRef = useRef(0);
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
  /** Refused call shown by the « ligne occupée » screen, and the profile to call again with. */
  const [busyLine, setBusyLine] = useState<{ sessionId: string; retryAfterSeconds: number } | null>(null);
  const selectedProfileRef = useRef<CharacterRuntimeReadiness | null>(null);
  const closeWriteRef = useRef<Promise<void> | null>(null);
  const [callSaveIssue, setCallSaveIssue] = useState<string | null>(null);
  // Mirrored synchronously: the call shortcut reads it right after the close write settles, before any re-render.
  const callSaveIssueRef = useRef<string | null>(null);
  const updateCallSaveIssue = useCallback((issue: string | null) => { callSaveIssueRef.current = issue; setCallSaveIssue(issue); }, []);
  const callPreparationRef = useRef<Promise<void> | null>(null);
  /** Call placed from the grid: its room opens while it rings. `expired`: the call went on without it. */
  const gridPreparationRef = useRef<{ ready: Promise<void>; seat: Promise<SeatDecision> | null; busy: SeatDecision | null; expired: boolean } | null>(null);
  const roomGateRef = useRef(createCallRoomGate());
  const callVideoRecordRef = useRef<CallVideoRecord | null>(null);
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
  /** Reference lines lot 4 — examples of each character, filled while the call is prepared (empty: usual prompt). */
  const referenceBlocksRef = useRef<ReferenceBlocks>({});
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
  // Cinematics-souvenirs lot 5: the day told when the last cinematic was decided (shorter spacing while the story continues).
  const lastVideoDayRef = useRef<string | null>(null);
  const videoTriggerSettingsRef = useRef<VideoTriggerSettings>(videoTriggerDefaults);
  // Film extracts: own settings, own spacing, own pending decision (never mixed with the cinematics').
  const extractSettingsRef = useRef<ExtractSettings>(extractDefaults);
  const lastExtractTurnRef = useRef<number>(-Infinity);
  const extractMetaRef = useRef<{ videoId: string; question: string; previousLastExtractTurn: number } | null>(null);
  // « Il attend la fin » (`TOLD_MOMENT`): the extract waiting for the cinematic on screen; called once the screen is free.
  const waitingExtractRef = useRef<((inCall: boolean) => void) | null>(null);
  const pendingPostVideoContextRef = useRef<string | null>(null);
  // Lot 5 : vidéos vues pendant la page de jeu, dans l'ordre (ni GM ni personnage ne les oublient).
  const watchedVideosRef = useRef<WatchedVideo[]>([]);
  // Boucle GM→Max (S4 lot 3) : guidance et état de parole du post-tour N consommés au tour N+1, émotion, état du
  // personnage et sujets couverts ; un seul état, changé seulement par les événements de `gmCarryOver.ts`.
  const gmCarryOverRef = useRef<GmCarryOver>(EMPTY_GM_CARRY_OVER);
  const activeCharacterRef = useRef<RuntimeCharacter>("max");
  const activeCharacterContextRef = useRef<CharacterExecutionContext | null>(null);
  const startingCharacterRef = useRef<RuntimeCharacter>("max");
  // Conversational questionnaire session context: call mode resolved at call start, and
  // whether the avatar fell back to voice-only. Read at the end, never asked.
  const callModeRef = useRef<{ mode: "streaming_avatar" | "tts"; avatarFallback: boolean }>({ mode: "tts", avatarFallback: false });
  const activeVoiceIdRef = useRef<string | null>(null);
  const activeTTSProviderIdRef = useRef<TTSProviderId | null>(null);
  const handoffCoordinatorRef = useRef(new HandoffCoordinator());
  const handoffSnapshotRef = useRef<HandoffSnapshot | null>(null);
  const handoffWriteRef = useRef<Promise<HandoffSnapshot> | null>(null);
  // Call shortcut: threshold read from the global settings at session start; targets recomputed once per call.
  const callShortcutThresholdRef = useRef(CALL_SHORTCUT_DEFAULT_EXCHANGES);
  const farewellPhrasesRef = useRef<readonly string[]>(DEFAULT_CALL_FAREWELL_PHRASES);
  const [whoIsWho, setWhoIsWho] = useState(false);
  const [shortcutTargets, setShortcutTargets] = useState<RuntimeCharacter[]>([]);
  const shortcutCallIdRef = useRef<string | null>(null);
  const closeOkRef = useRef(true);
  const refreshCallShortcutRef = useRef<() => void>(() => undefined);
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
  // « Mode test cinématiques » (cinematics lot 2): live 0-5 rating, written to cinematic_feedback only.
  const [cinematicTestMode, setCinematicTestMode] = useState(false);
  const liveRatingRef = useRef(createLiveRatingRecorder());
  const [, setLiveRatingTick] = useState(0);
  // Lot 3 (revised 10 Dec): voice comment. The character keeps speaking; only the conversation microphone is cut,
  // and the dictation opens once the reply has ended. Written to cinematic_feedback only.
  const [comment, setCommentState] = useState<{ phase: CommentPhase; choice: CommentChoice; text: string; context: CommentContext } | null>(null);
  const commentRef = useRef(comment);
  const setComment = useCallback((next: typeof comment | ((current: typeof comment) => typeof comment)) => {
    const value = typeof next === "function" ? next(commentRef.current) : next;
    commentRef.current = value;
    setCommentState(value);
  }, []);
  const commentActive = comment !== null;
  const turnCinematicRef = useRef<TurnCinematic | null>(null);
  const commentPausedTimerRef = useRef(false);
  const flushCommentRef = useRef<(reason: "hangup" | "leave") => void>(() => {});
  const commentDictation = useDictation({
    onFinal: (text) => setComment((current) => current ? { ...current, text: joinDictation(current.text, text) } : current),
  });
  const commentDictationRef = useRef(commentDictation);
  commentDictationRef.current = commentDictation;
  const cinematicRef = useRef<CinematicTransitionState<VideoTriggerRow>>(CINEMATIC_IDLE);
  // Cinematics-souvenirs lot 4 (« PRELOAD », off by default): warms candidate cinematics during the choice, never plays.
  const cinematicPrewarmRef = useRef(createCinematicPrewarmer());
  const cinematicMetaRef = useRef<{ turnId: string; turnIndex: number; reason: string | null; confidence: number | null;
    orchestrationVersionId: string | null; previousLastVideoTurn: number; previousLastVideoDay: string | null } | null>(null);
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
  // Cinematics lot 1: when the reply ended under an overlay cinematic that plays on to its end.
  const overlayReplyEndedAtRef = useRef<number | null>(null);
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
      callShortcutThresholdRef.current = normalizeCallShortcutExchanges(settings.CALL_SHORTCUT_AFTER_EXCHANGES);
      farewellPhrasesRef.current = normalizeCallFarewellPhrases(settings.CALL_FAREWELL_PHRASES);
      questionnaireModeRef.current = settings.QUESTIONNAIRE_MODE;
      setWhoIsWho(settings.SHOW_WHO_IS_WHO);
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
    gridPreparationRef.current = null;
    callVideoRecordRef.current?.settle("abandoned");
    callVideoRecordRef.current = null;
    // Soleure lot 1: the call is over or reset, its seat goes back to the pool.
    void releaseConversationSeat("call_end");
    if (micRecoveryTimerRef.current) window.clearTimeout(micRecoveryTimerRef.current);
    micRecoveryTimerRef.current = null;
    inputTelemetryRef.current?.finish('cancelled'); inputTelemetryRef.current = null;
    activeVoiceTelemetryRef.current?.finish('cancelled'); activeVoiceTelemetryRef.current = null;
    isProcessingRef.current = false;
    if (processingWatchdogRef.current) window.clearTimeout(processingWatchdogRef.current);
    processingWatchdogRef.current = null;
    setShortcutTargets([]); shortcutCallIdRef.current = null;
    initialGreetingRef.current?.abort('experience-cleanup');
    initialGreetingRef.current = null;
    setOpeningPending(false);
    greetingHoldRef.current = null;
    setGreetingHeld(false);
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
    stopSouvenirPrefetchRef.current();
    handsFreeListeningRef.current = false;
    setHandsFreeListening(false);
    handsFreeOpeningRef.current += 1; handsFreeStartingRef.current = false; setMicOpening(false);
    closeMicSilent();
    const stt = sttRef.current;
    sttRef.current = null;
    try { stt?.stop(); } catch { /* ignore */ }
    try { responseOutputRef.current?.interrupt(); } catch { /* ignore */ }
    const output = responseOutputRef.current;
    responseOutputRef.current = null;
    if (output) roomGateRef.current.track(output.dispose());
    setStreamingAvatarActive(false);
    setStreamingAvatarState("inactive");
    setAvatarVideoFit("cover");
  }, [closeMicSilent, setOpeningPending]);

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
    // The language shown at the click is the game's: settings still loading can no longer change it.
    localePickedRef.current = true;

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
          title: sessionUiText("notice.connectionTitle"),
          description: sessionUiText("notice.connectionText"),
          variant: "destructive",
        });
        return false;
      }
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
      setPhase("film_card");
    },
    [setFilmAnswer, setPhase],
  );
  // Set while the card is shown again after a replay of the introduction: the film answer is kept.
  const [filmCardReview, setFilmCardReview] = useState(false);
  const leaveTeaser = useCallback((skipped: boolean) => {
    if (phaseRef.current !== 'teaser') return;
    const review = introductionReviewRef.current;
    introductionReviewRef.current = false;
    if (!review) markTeaserSeen(skipped);
    const answered = hasSeenFilmRef.current === "vu" || hasSeenFilmRef.current === "pas_vu";
    setFilmCardReview(review);
    setPhase(!review ? "film_question" : answered ? "film_card" : "character_select");
  }, [setPhase, markTeaserSeen]);
  const leaveFilmCard = useCallback((next: "character_select" | "film_question") => {
    setPhase(next);
    // On a small screen the player may have scrolled down to the buttons.
    window.scrollTo(0, 0);
  }, [setPhase]);
  const handleTeaserContinue = useCallback(() => leaveTeaser(false), [leaveTeaser]);
  const handleTeaserSkip = useCallback(() => leaveTeaser(true), [leaveTeaser]);

  // ---- Character select / Calling -------------------------------------------
  const activateTTSFallback = useCallback(async (reason: string) => {
    const generation = callGenerationRef.current;
    const previous = responseOutputRef.current;
    if (previous?.mode === "tts") return previous;
    responseOutputRef.current = null;
    if (previous) {
      const closing = previous.dispose();
      roomGateRef.current.track(closing);
      await closing.catch(() => {});
    }
    if (endedRef.current || callGenerationRef.current !== generation) throw new DOMException('Call closed', 'AbortError');
    const fallback = new LocalTTSOutput();
    if (sessionIdRef.current) await fallback.prepare({ sessionId: sessionIdRef.current });
    if (endedRef.current || callGenerationRef.current !== generation) { await fallback.dispose(); throw new DOMException('Call closed', 'AbortError'); }
    responseOutputRef.current = fallback;
    if (callModeRef.current.mode === "streaming_avatar") callModeRef.current = { ...callModeRef.current, avatarFallback: true };
    setStreamingAvatarState("failed");
    callVideoRecordRef.current?.settle("failed", { reason });
    const sid = sessionIdRef.current;
    if (sid) {
      void updatePRD4StreamingAvatar(sid, {
        streaming_avatar_fallback_reason: reason.slice(0, 500),
      });
      // Timestamped trace for the outage alerts: the session column only keeps the reason.
      recordVoiceError({ session_id: sid, component: "video", provider: avatarSettingsRef.current.activeProvider,
        error_type: "video_lost", error_message: reason, recoverable: true, fallback_used: "voice" });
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
      previousEmotionalState: selectEmotionalState(gmCarryOverRef.current),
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
          heardSegments: heardBeforeFailure(error),
          error: error instanceof Error ? error : new Error(String(error)) };
      }
      if (output.mode === "tts") {
        const ttsError = error instanceof Error ? error : new Error(String(error));
        toast({
          title: sessionUiText("notice.voiceUnavailableTitle"),
          description: sessionUiText("notice.voiceUnavailableText"),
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

  /** Video or voice for a call of this character, by the stored settings. Same rule for every call of the experience. */
  const resolveCallOutput = useCallback(async (character: RuntimeCharacter) => {
    const outputSettings = getOutputSettings();
    const configuredAvatarSettings = getStreamingAvatarSettings();
    const deviceServices = await deviceServicesReady();
    const deviceClass = getDeviceClass();
    const deviceSettings = deviceServices[deviceClass];
    // A linked character opens its own video service; otherwise Max follows the device
    // or the global switch and the others stay voice-only. A device set to voice
    // (smartphone by default) never connects a video room.
    // The session language picks its avatar service, code and voices (lot M7); French with
    // nothing set opens exactly the same room as before.
    const sessionLocale = getSessionLocale();
    const localeServices = getLocaleServices();
    const decision = resolveCallVideo({
      character,
      configuredMode: outputSettings.mode,
      deviceClass,
      deviceServices: deviceSettings,
      avatar: configuredAvatarSettings,
      locale: { code: sessionLocale, services: localeServices },
    });
    if (decision.mode === "streaming_avatar" && decision.localeAvatar?.voice === "fallback") {
      console.warn(`[PRD4] ${decision.avatar.activeProvider} has no avatar voice set for "${sessionLocale}": voice fallback`);
    }
    outputSettingsRef.current = outputSettings;
    avatarSettingsRef.current = decision.avatar;
    return { ...decision, outputSettings, configuredAvatarSettings, deviceClass, deviceSettings, sessionLocale, localeServices };
  }, []);

  /** Opens the output of one call: its video room, with a voice fallback, or the voice. */
  const openCallOutput = useCallback(async ({ sid, character, mode, avatarSettings, voiceReason, roomsClosed, current }: {
    sid: string;
    character: RuntimeCharacter;
    mode: OutputMode;
    avatarSettings: StreamingAvatarSettings;
    /** Why a voice call is in voice, for the record. */
    voiceReason: string;
    /** False when a room of an earlier call may still be open. */
    roomsClosed: Promise<boolean>;
    current: () => boolean;
  }) => {
    const record = startCallVideoRecord({ sessionId: sid, character,
      provider: mode === "streaming_avatar" ? avatarSettings.activeProvider : null });
    callVideoRecordRef.current = record;
    avatarConnectStartedAtRef.current = null;
    avatarFirstFrameAtRef.current = null;
    avatarFirstSpeechAtRef.current = null;
    if (mode === "tts") record.settle("voice", { reason: voiceReason });
    else if (!await roomsClosed) {
      if (current()) await activateTTSFallback("previous_room_open");
      return;
    }
    if (!current()) return;
    const output = await createResponseOutput({
      mode,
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
          record.settle("shown", { firstFrameMs });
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
    if (!current()) { await output.dispose().catch(() => {}); return; }
    responseOutputRef.current = output;
    setStreamingAvatarActive(output.mode === "streaming_avatar");
    setAvatarVideoFit(output.videoFit ?? "cover");
    if (output.mode === "streaming_avatar") avatarConnectStartedAtRef.current = performance.now();
    try {
      await output.prepare({ sessionId: sid, characterKey: character });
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
  }, [activateTTSFallback, setAudioState]);

  const prepareCall = useCallback(async () => {
    const generation = callGenerationRef.current;
    const current = () => callGenerationRef.current === generation && !endedRef.current;
    const roomsClosed = roomGateRef.current.settled();
    // Speech states may be edited between two calls of the same page.
    void loadSpeechPerformanceSettings();
    const startingCharacter = startingCharacterRef.current;
    // Bounded wait for the database settings; past it the call goes on with the local copy
    // or the code defaults, and the fallback is reported (never silent).
    const settingsState = await ensureExperienceSettings({ sessionContext: "prepare_call" });
    // Read once per call: a level changed in the back-office applies from the next call.
    sheetCompressionRef.current = getSheetCompressionSettings();
    referenceBlocksRef.current = startReferenceBlocks(getSessionLocale());
    // Character profiles for the session record: requested now, never awaited before the call.
    const recordCharacters: RuntimeCharacter[] = startingCharacter === "max" || startingCharacter === "emma"
      ? ["max", "emma"] : ["max", "emma", startingCharacter];
    const recordProfiles = Promise.all(recordCharacters.map(character => getCharacterRuntimeProfile(character).catch(() => null)));
    const { outputSettings, configuredAvatarSettings, deviceClass, deviceSettings, sessionLocale, localeServices,
      mode: resolvedMode, reason: resolvedReason, avatar: avatarSettings, localeAvatar } = await resolveCallOutput(startingCharacter);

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
    setConversationLayout(conversationLayoutFor(deviceClass, resolvedMode));
    callModeRef.current = { mode: resolvedMode === "streaming_avatar" ? "streaming_avatar" : "tts", avatarFallback: false };
    rescueLifetimeRef.current = new AbortController();
    const pinnedGameplay = getGameplaySettings();
    incrementalOutputEnabledRef.current = pinnedGameplay.VOICE_INCREMENTAL_OUTPUT === true;
    handsFreeSettingsRef.current = normalizeHandsFreeSettings(pinnedGameplay.VOICE_HANDS_FREE);
    setHandsFreeEnabled(handsFreeSettingsRef.current.enabled);
    const technicalExpiry = Date.now() + TECHNICAL_RESUME_SECONDS * 1000;
    // Settings pinned at call start; the voices are described once the profiles arrive.
    const recordStartedAt = new Date();
    const recordLlm = getLLMSettings();
    // French keeps its record unchanged; another language is described with its services.
    const recordLocale = sessionLocale === DEFAULT_LOCALE ? {} : { locale: sessionLocale, localeServices };
    const describeVoices = (profiles: Awaited<typeof recordProfiles>) => Object.fromEntries(recordCharacters.map((character, index) => [
      character,
      describeCurrentEffectiveVoice(deviceClass, character, profiles[index], { deviceServices: deviceSettings, configuredOutput: outputSettings.mode, avatar: configuredAvatarSettings, ...recordLocale }),
    ])) as unknown as Parameters<typeof buildSessionEffectiveSettings>[0]["voices"];
    const sid = await createPRD4Session(
      state.userRoleProfile,
      startingCharacter,
      {
        diagnostic_trace_enabled: diagnosticTraceEnabled,
        output_mode: resolvedMode,
        streaming_avatar_provider:
          resolvedMode === "streaming_avatar" ? avatarSettings.activeProvider : null,
        resume_expires_at: new Date(technicalExpiry).toISOString(),
        active_character: startingCharacter,
      } as never,
    );
    // Soleure lot 1: the server seat decides video (declared station), voice, or busy. Limits off
    // or a failed check: the call goes on exactly as resolved above.
    const seat = await acquireConversationSeat(sid, resolvedMode === "streaming_avatar");
    const seatMode = seatCallMode(seat, resolvedMode);
    if (seatMode.busy) {
      void endPRD4Session(sid, 'seats_full', [], 0);
      trackEvent("prd4_seat_refused", { session_id: sid, character: startingCharacter, reason: seat.reason, occupancy: seat.occupancy });
      throw new SeatsFullError(startingCharacter, sid, seat.retryAfterSeconds);
    }
    const outputMode = seatMode.mode;
    const outputModeReason: OutputModeReason = outputMode === resolvedMode ? resolvedReason : "seat_voice";
    if (outputMode !== resolvedMode) {
      setConversationLayout(conversationLayoutFor(deviceClass, outputMode));
      callModeRef.current = { mode: "tts", avatarFallback: false };
      void updatePRD4StreamingAvatar(sid, { output_mode: "tts", streaming_avatar_provider: null,
        streaming_avatar_fallback_reason: `seat_${seat.reason}` });
    }
    void withTimeout("session_effective_settings_profiles", recordProfiles, 10_000)
      .catch(() => recordCharacters.map(() => null) as Awaited<typeof recordProfiles>)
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
    if (!current()) {
      void releaseConversationSeat("abandoned_before_answer");
      void endPRD4Session(sid, 'abandoned_before_answer', [], 0);
      return;
    }
    sessionIdRef.current = sid;
    setUsageSession(sid);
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
      locale: sessionLocale,
      avatar_locale_voice: outputMode === "streaming_avatar" ? localeAvatar?.voice ?? null : null,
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

    await openCallOutput({ sid, character: startingCharacter, mode: outputMode, avatarSettings, roomsClosed, current,
      voiceReason: outputMode === resolvedMode ? resolvedReason : `seat_${seat.reason}` });
  }, [
    openCallOutput,
    resolveCallOutput,
    state.hasSeenFilm,
    state.teaserSeen,
    state.userRoleProfile,
  ]);

  /**
   * Second call and later ones of the same experience (grid or call shortcut): same video rule as the
   * first call, in the same session. The previous room is closed before this one opens.
   */
  const startGridPreparation = useCallback(() => {
    const ticket: NonNullable<typeof gridPreparationRef.current> = { ready: Promise.resolve(), seat: null, busy: null, expired: false };
    const generation = callGenerationRef.current;
    const sid = sessionIdRef.current;
    const character = startingCharacterRef.current;
    const roomsClosed = roomGateRef.current.settled();
    const live = () => callGenerationRef.current === generation && !endedRef.current && sessionIdRef.current === sid;
    const current = () => live() && !ticket.expired;
    const prepare = async () => {
      if (!sid) return;
      // Also waits for an abandoned preparation, so it never gives back the seat of this call.
      await roomsClosed;
      if (!current()) return;
      const call = await resolveCallOutput(character);
      if (!current()) return;
      // Hanging up gave the seat back: each call of the same experience asks for one again.
      ticket.seat = acquireConversationSeat(sid, call.mode === "streaming_avatar");
      const seat = await ticket.seat;
      if (!live()) { await releaseConversationSeat("abandoned_before_answer"); return; }
      if (ticket.expired) return;
      const { mode, busy } = seatCallMode(seat, call.mode);
      if (busy) { ticket.busy = seat; return; }
      avatarRoomCharacterRef.current = character;
      setAvatarRoomCharacter(character);
      setConversationLayout(conversationLayoutFor(call.deviceClass, mode));
      if (mode === "streaming_avatar") {
        callModeRef.current = { mode, avatarFallback: callModeRef.current.mode === mode && callModeRef.current.avatarFallback };
        // The session columns describe its latest video call. The provider is written by the server with the new
        // room: it still needs the previous one to close it.
        await updatePRD4StreamingAvatar(sid, { output_mode: mode, streaming_avatar_connect_ms: null,
          streaming_avatar_first_frame_ms: null, streaming_avatar_first_speech_ms: null, streaming_avatar_fallback_reason: null });
        if (!current()) return;
      }
      await openCallOutput({ sid, character, mode, avatarSettings: call.avatar, roomsClosed, current,
        voiceReason: mode === call.mode ? call.reason : `seat_${seat.reason}` });
    };
    ticket.ready = prepare();
    ticket.ready.catch((error) => console.error("[PRD4] grid call preparation failed", error));
    roomGateRef.current.track(ticket.ready);
    gridPreparationRef.current = ticket;
    return ticket;
  }, [openCallOutput, resolveCallOutput]);

  // Known early, so that the click on a character reaches the browser's question without waiting.
  useEffect(() => { void readMicPermission(); }, []);

  const leaveMicGate = useCallback(() => {
    micGateRunRef.current += 1;
    setMicGate(null);
    micGateDoneRef.current?.();
    micGateDoneRef.current = null;
  }, []);

  /**
   * Runs `go` once the microphone is allowed. Called from a click; nothing is reserved before the answer.
   * Resolves when `go` has ended, or when the player gives up.
   */
  const withMicReady = useCallback((go: () => void | Promise<void>): Promise<void> => {
    leaveMicGate();
    return new Promise((resolve) => {
      const run = () => {
        micGateDoneRef.current = null;
        void Promise.resolve(go()).catch((error) => console.error("[PRD4] action after the microphone check failed", error)).then(resolve);
      };
      const attempt = () => {
        const id = ++micGateRunRef.current;
        const check = ensureMicBeforeCall();
        setMicGate(check ? { error: null, retry: attempt } : null);
        if (!check) { run(); return; }
        void check.then((result) => {
          if (micGateRunRef.current !== id) { if ("stream" in result) stopMicStream(result.stream); return; }
          if ("error" in result) {
            trackEvent("prd4_mic_gate_blocked", { session_id: sessionIdRef.current, kind: result.error.kind, error_name: result.error.name });
            setMicGate({ error: result.error, retry: attempt });
            return;
          }
          // Sound first, then the microphone: Safari lets a page that captures play without a click.
          void unlockAudioPlayback().catch(() => { /* the next gesture retries */ });
          setMicGate(null);
          run();
          window.setTimeout(() => stopMicStream(result.stream), MIC_GATE_RELEASE_MS);
        });
      };
      micGateDoneRef.current = resolve;
      attempt();
    });
  }, [leaveMicGate]);
  // Another screen (start, end, restart): a pending answer no longer starts anything.
  useEffect(() => { leaveMicGate(); }, [leaveMicGate, state.phase]);

  const beginCall = useCallback((character: RuntimeCharacter, profile: CharacterRuntimeReadiness | null) => {
    if (gridSelectionLockRef.current || closeWriteRef.current || callSaveIssueRef.current) return;
    gridSelectionLockRef.current = true;
    gridCallRef.current = Boolean(sessionIdRef.current);
    endedRef.current = false;
    startingCharacterRef.current = character;
    activeCharacterRef.current = character;
    activeCharacterContextRef.current = null;
    selectedProfileRef.current = profile;
    selectedEncounterFrameRef.current = profile?.situationSummary ?? null;
    setActivePortraitUrl(profile?.portraitUrl ?? null);
    setSelectedCharacter(character);
    setPhase("calling_max");
    if (gridCallRef.current) { startGridPreparation(); return; }
    callPreparationRef.current = prepareCall().catch((error) => {
      console.error("[PRD4] call preparation failed", error);
      throw error;
    });
    roomGateRef.current.track(callPreparationRef.current);
  }, [prepareCall, setPhase, setSelectedCharacter, startGridPreparation]);

  // Every call goes through here: grid, shortcut of the call screen, busy line.
  const handleSelectCharacter = useCallback((character: RuntimeCharacter, profile: CharacterRuntimeReadiness | null) => {
    if (gridSelectionLockRef.current || closeWriteRef.current || callSaveIssueRef.current) return;
    void withMicReady(() => beginCall(character, profile));
  }, [beginCall, withMicReady]);

  // Video and extract rules (back-office) live in refs: every path that opens a session in this page, new or
  // resumed, must load them, or extracts stay off and cinematics are never laid over the reply. Never awaited.
  const loadSessionVideoSettings = useCallback(() => {
    void loadVideoTriggerSettingsFromDB()
      .then((s) => {
        videoTriggerSettingsRef.current = s;
        setCinematicTestMode(s.LIVE_TEST_MODE === true);
      })
      .catch(() => { videoTriggerSettingsRef.current = videoTriggerDefaults; setCinematicTestMode(false); });
    void loadExtractSettingsFromDB()
      .then((s) => { extractSettingsRef.current = s; })
      .catch(() => { extractSettingsRef.current = extractDefaults; });
  }, []);

  const handleResumeCall = useCallback(async () => {
    if (!resumableSession) return;
    const freshHandoff = await readHandoffSnapshot(resumableSession.id).catch(() => null);
    if (!freshHandoff) {
      toast({ title: sessionUiText("notice.resumeUnavailableTitle"), description: sessionUiText("notice.resumeCheckText"), variant: 'destructive' });
      return;
    }
    if (Date.parse(resumableSession.resume_expires_at) <= Date.now()) {
      setResumableSession(null); toast({ title: sessionUiText("notice.resumeExpiredTitle") }); return;
    }
    let resumedSnapshot = freshHandoff;
    const pendingClose = readPendingCallClose(resumableSession.id);
    if (pendingClose && !currentCall(freshHandoff.conversation_log)?.callClose) {
      if (!canApplyPendingClose(freshHandoff, pendingClose)) {
        toast({ title: sessionUiText("notice.sessionChangedTitle"), description: sessionUiText("notice.reloadPageText"), variant: 'destructive' }); return;
      }
      try {
        resumedSnapshot = await writeHandoffSnapshot(freshHandoff,
          freshCallState(freshHandoff, freshHandoff.active_character, pendingClose.callId), undefined,
          closedCallHistory(freshHandoff.conversation_log, pendingClose));
        clearPendingCallClose(resumableSession.id);
      } catch { toast({ title: sessionUiText("notice.closeNotSavedTitle"), description: sessionUiText("notice.retryResumeText"), variant: 'destructive' }); return; }
    }
    const session = { ...resumableSession, ...resumedSnapshot };
    // A resumed call keeps the language it started with.
    localePickedRef.current = true;
    void fetchSessionLocale(session.id).then((locale) => {
      if (!locale) return;
      setSessionLocale(locale);
      setSelectedLocale(locale);
      void loadCharacterLines(locale);
      void loadVideoTexts(locale);
    });
    incrementalOutputEnabledRef.current = session.conversation_memory.incrementalOutputEnabled === true;
    const preset = session.conversation_memory.voicePreset;
    handsFreeSettingsRef.current = normalizeHandsFreeSettings(preset?.handsFree ?? { ...getGameplaySettings().VOICE_HANDS_FREE, interruptionStrategy: "text" });
    setHandsFreeEnabled(handsFreeSettingsRef.current.enabled);
    cleanupAudio();
    const now = Date.now();
    const cycleTime = callTime(session.conversation_log, now);
    if (currentCall(session.conversation_log) && !cycleTime) {
      toast({ title: sessionUiText("notice.resumeUnavailableTitle"), description: sessionUiText("notice.callTimeUnknownText"), variant: 'destructive' }); return;
    }
    const timerWindow = cycleTime ?? resolveResumeTimerWindow(session.started_at, session.resume_expires_at, now);
    if (!timerWindow) {
      setResumableSession(null);
      return;
    }
    const { configuredDurationSeconds, elapsedSeconds, remainingSeconds } = timerWindow;
    // A resumed call (often after a reload) must also play the database settings.
    loadSessionVideoSettings();
    await ensureExperienceSettings({ sessionContext: "resume" });
    const profile = await getCharacterRuntimeProfile(session.active_character).catch(() => null);
    const characterContext = toCharacterExecutionContext(profile);
    if (!profile?.ready || !characterContext || !await listedInExperience(session.id, session.active_character, profile)) {
      toast({
        title: sessionUiText("notice.characterUnavailableTitle"),
        description: sessionUiText("notice.resumeSheetText"),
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
    setUsageSession(session.id);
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
    startingCharacterRef.current = session.active_character;
    setSelectedCharacter(session.active_character);
    const handoffSnapshot = resumedSnapshot;
    handoffSnapshotRef.current = handoffSnapshot;
    // Second gate at the source (in the reducer): advice from a GM whose pinned version turned
    // speech guidance off is never queued, even if a later lookup times out.
    gmCarryOverRef.current = gmCarryOverReducer(gmCarryOverRef.current, {
      type: "session_resumed", latestGm, postTurnLog: session.gm_post_turn_log,
    });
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
    setMaxSubtitle(stripEndCallMarker(lastCharacterReply?.content ?? ""));
    setUserSubtitle(lastUser?.content ?? "");
    if (cycleTime?.paused) {
      endedRef.current = true;
      setPhase('character_select');
    }
    if (remainingSeconds <= 0) { void finalizeAndEnd('timeout_configured_duration'); return; }
    setResumableSession(null);
    trackEvent("prd4_session_resumed", {
      session_id: session.id,
      remaining_seconds: remainingSeconds,
      turns: safeConversationLog.filter((message) => message.role === "user").length,
    });
  }, [cleanupAudio, finalizeAndEnd, loadSessionVideoSettings, restoreConversation, resumableSession, setSelectedCharacter, setPhase, timer]);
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
    callShortcutThresholdRef.current = normalizeCallShortcutExchanges(gameplaySettings.CALL_SHORTCUT_AFTER_EXCHANGES);
    farewellPhrasesRef.current = normalizeCallFarewellPhrases(gameplaySettings.CALL_FAREWELL_PHRASES);
    questionnaireModeRef.current = gameplaySettings.QUESTIONNAIRE_MODE;
    setWhoIsWho(gameplaySettings.SHOW_WHO_IS_WHO);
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
      if (error instanceof SeatsFullError) {
        // Every voice place is taken: the waiting screen says when to call again.
        callPreparationRef.current = null;
        gridSelectionLockRef.current = false;
        gridCallRef.current = false;
        endedRef.current = true;
        setBusyLine({ sessionId: error.sessionId, retryAfterSeconds: error.retryAfterSeconds });
        setPhase("line_busy");
        initialGreetingRef.current = null;
        return;
      }
      if (!sessionIdRef.current) {
        toast({
          title: sessionUiText("notice.callBusyTitle"),
          description: sessionUiText("notice.sessionNotOpenedText"),
          variant: "destructive",
        });
        setPhase("calling_max");
        initialGreetingRef.current = null;
        return;
      }
      await activateTTSFallback(message);
    }
    if (!isCurrent()) return;

    setOpeningPending(true);
    setPhase("conversation_max");
    endedRef.current = false;
    conversationRef.current = [];
    turnLatenciesRef.current = [];
    sessionDurationRef.current = 0;
    triggeredVideoIdsRef.current = [];
    watchedVideosRef.current = [];
    lastVideoTurnRef.current = -Infinity;
    lastVideoDayRef.current = null;
    lastExtractTurnRef.current = -Infinity;
    extractMetaRef.current = null;
    pendingPostVideoContextRef.current = null;
    const startingCharacter = startingCharacterRef.current;
    const profile = await getCharacterRuntimeProfile(startingCharacter).catch(() => null);
    if (!isCurrent()) return;
    const characterContext = toCharacterExecutionContext(profile);
    const listed = await listedInExperience(sessionIdRef.current, startingCharacter, profile);
    if (!isCurrent()) return;
    if (!profile?.ready || !characterContext || !listed) {
      toast({
        title: sessionUiText("notice.characterUnavailableTitle"),
        description: sessionUiText("notice.noDialogueText"),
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
    gmCarryOverRef.current = gmCarryOverReducer(gmCarryOverRef.current, { type: "session_started" });
    setSelectedCharacter(startingCharacter);
    dispatchCinematicRef.current({ type: "cancel" }, "reset");
    setActiveVideo(null);

    loadSessionVideoSettings();
    // Le réglage admin est relu au démarrage pour éviter un cache public obsolète.
    timer.reset(configuredDuration);
    timer.start();
    trackEvent("prd4_session_duration_loaded", { duration_seconds: configuredDuration });

    // Réplique d'ouverture du personnage actif (scriptée pour amorcer), dans la langue de la session.
    if (getSessionLocale() !== DEFAULT_LOCALE) {
      // Lot M6: read by the video selectors later in the call; never waited for.
      void loadVideoTexts();
      await loadCharacterLines();
      if (!isCurrent()) return;
    }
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
      toast({ title: sessionUiText("notice.callNotOpenedTitle"), description: sessionUiText("notice.saveUnavailableText"), variant: 'destructive' });
      return;
    }
    if (!isCurrent()) return;
    timer.reset(configuredDuration); timer.start();
    openingCommitRef.current = null;
    conversationRef.current = [openingMsg];
    holdForGreeting(controller);
    setOpeningPending(false);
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
      releaseGreeting(controller);
      if (activeOutputControllerRef.current === controller) activeOutputControllerRef.current = null;
    }
    if (!isCurrent()) return;

    setAudioState("idle");
  }, [
    activateTTSFallback,
    addMessage,
    cleanupAudio,
    loadSessionVideoSettings,
    holdForGreeting,
    releaseGreeting,
    prepareCall,
    renderResponseText,
    setAudioState,
    setOpeningPending,
    setPhase,
    setSelectedCharacter,
    timer,
  ]);


  const beginInputTelemetry = useCallback((mode: "push_to_talk" | "hands_free", micOpen?: MicOpenTrigger) => {
    inputTelemetryRef.current?.finish("cancelled");
    const turnIndex = conversationRef.current.filter((message) => message.role === "user").length + 1;
    const runtime = getRuntimeContext();
    const telemetry = createVoiceTurnV2({
      session_id: sessionIdRef.current, turn_id: createVoiceTurnId(sessionIdRef.current, turnIndex), turn_index: turnIndex,
      character: activeCharacterRef.current, environment_id: runtime.environmentId, context_type: runtime.contextType,
      input_mode: mode, latency_origin: "capture_start", ...(micOpen ? { mic_open: micOpen, mic_state: { browser: detectBrowserFamily().browser_name, permission: knownMicPermission(), level: "untested" as const } } : {}),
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
  // Lot 4: whether the chosen video was warmed, and how long before the choice (journal of the turn).
  const prewarmField = (videoId: string, decidedAt: number) => videoTriggerSettingsRef.current.PRELOAD === true
    ? { prewarm: cinematicPrewarmRef.current.status(videoId, decidedAt) } : {};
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
      stopSouvenirPrefetchRef.current();
      acousticRef.current?.reset(); acousticVoiceRef.current = false;
      lastTranscriptRef.current = ""; discardedPrefixRef.current = ""; rejectedWordsRef.current = null;
      if (!isProcessingRef.current) finishInputTelemetry("cancelled");
      setUserSubtitle("");
    }
    if (heldBefore && !heldAfter) {
      // Listening reopens on a clean transcript; nothing said during the hold counts.
      lastTranscriptRef.current = ""; discardedPrefixRef.current = ""; rejectedWordsRef.current = null;
      setUserSubtitle("");
      if (handsFreeListeningRef.current && !handsFreeFinalizingRef.current && !isProcessingRef.current && !greetingHoldRef.current) sttRef.current?.resume();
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
          presentation: next.presentation, ...prewarmField(video.id, next.decidedAt),
          // Overlay: what the attenuation really did on this device (mode, iOS, read-back, context).
          ...(next.presentation === "overlay" ? { audio: cinematicPlayerRef.current?.getAudioDiagnostics() } : {}) },
      });
      if (next.presentation === "interrupt") setActiveVideo(video);
    }
    if (startedShowing) overlayReplyEndedAtRef.current = next.phase === "overlay_showing" && next.outlivedReply ? performance.now() : null;
    // Overlay cinematic played to its end: the reply it illustrated is over, the video goes on.
    if (previous.phase === "overlay_showing" && next.phase === "overlay_showing" && !previous.outlivedReply && next.outlivedReply) {
      overlayReplyEndedAtRef.current = performance.now();
      trackEvent("prd4_video_outlived_reply", { session_id: sid, video_id: video.id, reason: reason ?? event.type,
        visible_ms: previous.startedAt == null ? null : Math.round(performance.now() - previous.startedAt) });
    }
    // Overlay: the video leaves the screen (end of media, error, skip; film extracts also with the reply).
    if (previous.phase === "overlay_showing" && next.phase === "overlay_closing") {
      const outcome = next.outcome ?? "completed";
      const partial = !cinematicOutcomeComplete(outcome);
      // Seen alongside the reply: remembered (partially when cut), no post-video bridge needed.
      if (outcome !== "error") {
        watchedVideosRef.current = rememberWatchedVideo(watchedVideosRef.current,
          { ...watchedVideoFrom(video, meta?.turnIndex ?? null, partial), confidence: meta?.confidence ?? null });
      }
      if (extractMetaRef.current?.videoId === video.id) extractMetaRef.current = null;
      const now = performance.now();
      const visibleMs = previous.startedAt == null ? null : Math.round(now - previous.startedAt);
      // Real length of the media (Notion « Durée (s) » is only an estimate): seen / length measures the cut.
      const mediaDurationMs = cinematicPlayerRef.current?.getMediaDurationMs() ?? null;
      const replyEndedAt = overlayReplyEndedAtRef.current;
      const afterReplyMs = replyEndedAt == null ? null : Math.max(0, Math.round(now - replyEndedAt));
      overlayReplyEndedAtRef.current = null;
      trackEvent("prd4_video_completed", { session_id: sid, video_id: video.id, skipped: partial, outcome,
        played_ms: visibleMs, media_duration_ms: mediaDurationMs, after_reply_ms: afterReplyMs, presentation: "overlay" });
      if (sid) void appendExperienceEvent({
        sessionId: sid,
        eventKey: `cinematic-${outcome === "skipped" ? "skipped" : "completed"}:${video.id}`,
        eventType: outcome === "skipped" ? "cinematic_skipped" : "cinematic_completed",
        turnId: meta?.turnId ?? null,
        turnIndex: meta?.turnIndex ?? null,
        character: activeCharacterRef.current,
        payload: { videoId: video.id, skipped: partial, outcome, presentation: "overlay", visibleMs, mediaDurationMs,
          afterReplyMs, playsToEnd: previous.playsToEnd },
      });
    }
    if (cinematicShowsVideo(previous) && !cinematicShowsVideo(next)) setActiveVideo(null);

    if (cinematicDroppedBeforePlayback(previous, next)) {
      const skipped = event.type === "skip";
      const stage = previous.phase;
      const report = overlayStartReport(previous, performance.now(), cinematicOverlayStartDeadlineMs(videoNature(video) === "extract"));
      // Lot 5: how much media the player held when the start was dropped (0 = nothing arrived, ≥ 4 = it was ready).
      const startReport = report ? { ...report, bufferedAheadS: cinematicPlayerRef.current?.getBufferedAheadSeconds() ?? null } : report;
      trackEvent("prd4_video_cancelled", { session_id: sid, video_id: video.id, stage, reason: skipped ? "skipped" : reason ?? event.type,
        ...(startReport ?? {}),
        presentation: previous.phase !== "idle" ? previous.presentation : null });
      if (!skipped) {
        // Never shown: the director may offer it again later.
        triggeredVideoIdsRef.current = triggeredVideoIdsRef.current.filter((id) => id !== video.id);
        if (meta) {
          lastVideoTurnRef.current = meta.previousLastVideoTurn;
          lastVideoDayRef.current = meta.previousLastVideoDay;
        }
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
          : { blockedReason: "transition_cancelled", videoId: video.id, stage, reason: reason ?? event.type, ...(startReport ?? {}),
            ...(previous.phase !== "idle" ? prewarmField(video.id, previous.decidedAt) : {}) },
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
  const overlayDeadlineMs = cinematicOverlayStartDeadlineMs(cinematic.phase !== "idle" && videoNature(cinematic.video) === "extract");
  useEffect(() => {
    if (overlayWaitingSince == null) return;
    const remaining = Math.max(0, overlayDeadlineMs - (performance.now() - overlayWaitingSince));
    const id = window.setTimeout(() => dispatchCinematicRef.current({ type: "start_deadline" }, "overlay_start_deadline"), remaining);
    return () => window.clearTimeout(id);
  }, [overlayWaitingSince, overlayDeadlineMs]);

  // Overlay: a chosen video still cold or half warmed must not share the bandwidth with the warming downloads.
  useEffect(() => {
    const current = cinematicRef.current;
    if (overlayWaitingSince == null || current.phase === "idle") return;
    if (cinematicPrewarmRef.current.status(current.video.id, current.decidedAt).state !== "warm") cinematicPrewarmRef.current.stopDownloads();
  }, [overlayWaitingSince]);

  // Overlay: follows the reply it illustrates. Audible → may show; anything else (end,
  // interruption by the player, failure) → back to the character.
  const overlayRunning = cinematic.phase === "overlay_waiting" || cinematic.phase === "overlay_showing";
  useEffect(() => {
    if (!overlayRunning) return;
    if (state.audioState === "max_speaking") dispatchCinematicRef.current({ type: "reply_speaking", at: performance.now() });
    // Silence is the normal end of the reply; anything else (the player speaks) drops a video not yet shown.
    else if (state.audioState !== "max_thinking") dispatchCinematicRef.current(
      { type: state.audioState === "idle" ? "reply_ended" : "turn_abandoned" }, `reply_${state.audioState}`);
  }, [overlayRunning, state.audioState]);

  // An overlay cinematic playing on to its end never outlives the call: hang-up, end of session or the
  // switch to another character drop it at once (the player is no longer shown outside the call).
  const overlayOutsideCall = state.phase !== "conversation_max" && cinematic.phase !== "idle" && cinematic.presentation === "overlay";
  useEffect(() => {
    if (overlayOutsideCall) dispatchCinematicRef.current({ type: "cancel" }, "call_left");
  }, [overlayOutsideCall]);

  // « Il attend la fin »: the cinematic has left the screen, the waiting extract starts or is dropped by its own checks.
  useEffect(() => {
    if (cinematic.phase === "idle") waitingExtractRef.current?.(state.phase === "conversation_max");
  }, [cinematic, state.phase]);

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
        toast({ title: sessionUiText("notice.turnTooLongTitle"), description: sessionUiText("notice.speakAgainText"), variant: "destructive" });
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
          : turnController.signal.reason === HANDOFF_WRITE_FAILED ? "failed"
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
      let handoffLease: ReturnType<HandoffCoordinator['bind']> | null = null;
      /** Latency lot 2: the turn's own handoff write, run beside the model; every delivery waits for it. */
      let handoffGate: HandoffDeliveryGate<PRD4StreamEvent, HandoffSnapshot> | null = null;
      let handoffWriteFailure: unknown = null;
      const handoffStreamTarget = { forward: (_event: PRD4StreamEvent) => {} };
      let responseMessage: ConversationMessage | null = null;
      /** Speech lot 11: keeps what a failing model already handed to the voice. */
      let recordFailedReply: (() => void) | null = null;
      const owningSessionId = sessionIdRef.current;
      const owningCallGeneration = callGenerationRef.current;
      const persistTurnConversation = () => {
        if (!turnHandoffSnapshot || !turnHandoffState || sessionIdRef.current !== owningSessionId
          || endedRef.current || callGenerationRef.current !== owningCallGeneration) return;
        void writeHandoffSnapshot(handoffSnapshotRef.current ?? turnHandoffSnapshot,
          parseHandoffState(handoffSnapshotRef.current?.pending_handoff) ?? turnHandoffState, undefined, conversationRef.current)
          .catch(error => { if (!(error instanceof HandoffConflictError)) console.warn('[PRD4] conversation persistence failed', error); });
      };
      const persistReceipt = (receipt: ResponseDeliveryReceipt, writeConversation = true) => {
        if (endedRef.current || callGenerationRef.current !== owningCallGeneration) return;
        if (turnController.signal.reason === "player-barge-in") receipt = { ...receipt, cutByPlayer: true };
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
        if (writeConversation && owningSessionId && sessionIdRef.current === owningSessionId) {
          persistTurnConversation();
        }
        if (receipt.status === 'completed') refreshCallShortcutRef.current();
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
            sourceCharacter: turnCharacter, orchestrationVersionId: expected.orchestration_version_id, turnId, turnIndex });
          turnHandoffState.sourceCallId ??= sourceCallId(expected);
          handoffLease = handoffCoordinatorRef.current.bind(sid, turnHandoffState.sourceCallId, turnCharacter,
            expected.orchestration_version_id, turnHandoffState.revision);
          const write = writeOwnHandoffSnapshot(expected, turnHandoffState, conversationRef.current).then(saved => {
            // Kept even when the turn was abandoned meanwhile: the row has changed, the next turn must start from it.
            if (sessionIdRef.current === sid && callGenerationRef.current === owningCallGeneration) handoffSnapshotRef.current = saved;
            return saved;
          });
          // The next write (next turn, call close, transfer) still waits for this one: order is kept.
          handoffWriteRef.current = write;
          const handoffSpan = (name: string, from: number, to: number, status: 'ok' | 'failed' = 'ok') => ({ name,
            start_ms: Math.max(0, from - handoffWaitStartedAt), end_ms: Math.max(0, to - handoffWaitStartedAt), status });
          // Latency lot 2: the write runs beside the model; the gate holds every delivery until it succeeded.
          // A failed or refused write stops the turn before anything is heard, as when it was awaited here.
          const ownWrite = write.finally(() => { if (handoffWriteRef.current === write) handoffWriteRef.current = null; })
            .then(saved => {
              turnHandoffSnapshot = saved;
              return saved;
            }, error => {
              handoffWriteFailure = error;
              if (isCurrentTurn()) turnController.abort(HANDOFF_WRITE_FAILED);
              throw error;
            });
          ownWrite.catch(() => undefined);
          const gate = createHandoffDeliveryGate<PRD4StreamEvent, HandoffSnapshot>(ownWrite, event => handoffStreamTarget.forward(event));
          handoffGate = gate;
          // Lots T1/T2: the wait before the model (previous write still pending, snapshot read). Measured on
          // c293829f: the slow turns waited for the previous GM post-turn (see analyse_latence_tavus_20261119.md).
          const handoffWaitEndedAt = performance.now();
          telemetry.server({ request_id: `${turnId}:handoff-wait`, clock: 'client_monotonic', client_origin_at: handoffWaitStartedAt,
            spans: [handoffSpan('pre_turn_handoff_wait', handoffWaitStartedAt, handoffWaitEndedAt),
              handoffSpan('pre_turn_handoff_prior_write', handoffWaitStartedAt, handoffPriorWriteEndedAt),
              handoffSpan('pre_turn_handoff_read', handoffPriorWriteEndedAt, handoffReadEndedAt)] });
          // The own write, out of the model's path, and how long a ready reply waited for it (lot 2).
          void gate.ready.then(() => 'ok' as const, () => 'failed' as const).then(status => {
            const writeEndedAt = performance.now();
            const held = gate.heldMs();
            telemetry.server({ request_id: `${turnId}:handoff-write`, clock: 'client_monotonic', client_origin_at: handoffWaitStartedAt,
              spans: [handoffSpan('pre_turn_handoff_own_write', handoffReadEndedAt, writeEndedAt, status),
                ...(held === null ? [] : [handoffSpan('pre_turn_handoff_delivery_hold', writeEndedAt - held, writeEndedAt)])] });
          });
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
        const gmGuidanceParts = selectGmGuidanceParts(gmCarryOverRef.current);
        const gmGuidance = joinGuidanceParts(gmGuidanceParts);
        // Consommation one-shot : un état de parole périmé ne survit pas à son tour.
        const gmSpeechState = selectGmSpeechState(gmCarryOverRef.current);
        gmCarryOverRef.current = gmCarryOverReducer(gmCarryOverRef.current, { type: "turn_started" });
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
            previousEmotionalState: selectEmotionalState(gmCarryOverRef.current), userMessage: userText,
            pacing: pacingFor(turnCharacter, turnId) });
          streamedVoice = prepareStreamedVoiceTurn({ characterKey: turnCharacter, voiceId,
            resolveSpeechPerformance: (state, text) => {
              const intent = derivePerformanceIntent({ text, characterKey: turnCharacter,
                speechState: state, rugosite: speechRuntimeForVoice.rugosite, validSpeechStates: speechRuntimeForVoice.states,
                speechSettings: speechSettingsForVoice, previousEmotionalState: selectEmotionalState(gmCarryOverRef.current),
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
        // Never when Gradium's progressive voice runs.
        let avatarPlaybackAt: number | null = null;
        let latePlaybackStart: (() => void) | null = null;
        let avatarStream: StreamedOutputSink | null = null;
        const streamingOutput = responseOutputRef.current;
        const outputStreamMode = chooseOutputStreamMode({ gradiumIncremental: Boolean(streamedVoice), held: false,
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
        // « Film pas vu : les extraits d'abord » (`UNSEEN_BALANCE`, off by default): read from the videos shown so far.
        const balanceBlock = (videos: VideoTriggerRow[]) => unseenBalanceBlock(videoTriggerSettingsRef.current, {
          path: experiencePathFromFilmAnswer(hasSeenFilmRef.current), extractsEnabled: extractSettingsRef.current.ENABLED, userTurn: turnIndex,
          ...shownByNature(videos, triggeredVideoIdsRef.current), lastCinematicTurn: lastVideoTurnRef.current, lastExtractTurn: lastExtractTurnRef.current });
        const turnInput = {
          onSpeechRuntimeReady: (value: { rugosite: number; states: string[] }) => { speechRuntimeForVoice = value; },
          // Lot 4 (« PRELOAD », off by default): the souvenirs given to the character are known before the reply is
          // written; their cinematics are warmed now, so the one the souvenir level picks starts without a cold load.
          onMemoriesSent: (refs: string[]) => {
            const rules = videoTriggerSettingsRef.current;
            if (rules.PRELOAD !== true || (rules.MEMORY_LINK !== true && rules.TOLD_MOMENT !== true) || cinematicPresentationFrom(rules.PRESENTATION) !== "overlay") return;
            if (!isCurrentTurn() || cinematicRef.current.phase !== "idle") return;
            const last = Number.isFinite(lastVideoTurnRef.current) ? lastVideoTurnRef.current : null;
            const own = ownMemoryRefs(refs, turnCharacter);
            // Same spacing rule as the guard, the shorter one included while the story continues (lot 5).
            const spacing = effectiveCinematicSpacing(rules, { previous: lastVideoDayRef.current, current: toldDay(own) });
            if (!spacingAllowsCinematic({ turnIndex, lastVideoTurn: last, minBetween: spacing.minBetween,
              minBeforeFirst: rules.MIN_TURNS_BEFORE_FIRST })) return;
            if (!own.length) return;
            void getVideoTriggersCached().then((videos) => {
              if (!isCurrentTurn() || balanceBlock(videos)) return;
              cinematicPrewarmRef.current.warm(turnId, memoryPrewarmCandidates(videos, { ownRefs: own, played: triggeredVideoIdsRef.current }), "memories");
            }).catch(() => { /* warming is optional */ });
          },
          sessionId: sessionIdRef.current,
          souvenirPrefetch: souvenirPrefetchRef.current ?? undefined,
          handoffDelivery,
          postTurnSignal: handoffLease?.postTurnSignal,
          conversationHistory: priorConversation,
          userMessage: userText,
          userRole: userRoleRef.current,
          hasSeenFilm: hasSeenFilmRef.current,
          userPostureRaw: userPostureRef.current?.raw ?? null,
          timeElapsedSeconds: elapsed,
          characterContext: turnCharacterContext,
          triggeredVideoIds: triggeredVideoIdsRef.current,
          postVideoContext,
          watchedVideos: formatWatchedVideos(watchedVideosRef.current) || undefined,
          gmGuidance,
          gmGuidanceParts,
          gmTopicsCovered: selectTopicsCovered(gmCarryOverRef.current),
          gmSpeechState,
          characterStateLogged: selectCharacterState(gmCarryOverRef.current, activeCharacterRef.current),
          sheetCompression: sheetCompressionFor(sheetCompressionRef.current, turnCharacterContext.characterKey),
          referenceLines: referenceBlocksRef.current[turnCharacterContext.characterKey],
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
        // Speech lot 10: a streamed reply cut while the model still writes gets its receipt at once, so its
        // message stays right after the player's sentence; the heard segments complete it once silent.
        const cutSink = avatarStream;
        const recordUnfinishedReply = (failed: boolean) => {
          const render = cutSink?.render;
          if (!cutSink || !render) return;
          const byPlayer = turnController.signal.reason === "player-barge-in";
          const soft = byPlayer && softCutRef.current;
          const cutAt = performance.now();
          // Nothing audible while Max was still « thinking »: the player goes on, their sentences are merged.
          if (earlyFirstPlaybackAt == null && cancelledPlayerTurnRef.current === userMsg.timestamp) return;
          const audibleUntil = (at: number) => earlyFirstPlaybackAt == null ? 0 : at - earlyFirstPlaybackAt;
          const identity = { turnId, turnIndex, character: turnCharacter, byPlayer, failed };
          const first = cutStreamedReceipt({ ...identity, written: cutSink.written, audibleMs: soft ? undefined : audibleUntil(cutAt) });
          if (!first) return;
          persistReceipt(first);
          void render.then(output => {
            const final = cutStreamedReceipt({ ...identity, written: cutSink.written, output,
              audibleMs: audibleUntil(soft ? performance.now() : cutAt) });
            // Once the conversation went on, the newer turn writes the conversation log.
            if (final) persistReceipt(final, conversationRef.current.at(-1)?.delivery?.turnId === turnId);
          }).catch(() => { /* the receipt written at the cut stays */ });
        };
        const recordCutReply = () => recordUnfinishedReply(false);
        recordFailedReply = () => recordUnfinishedReply(true);
        if (cutSink) turnController.signal.addEventListener("abort", recordCutReply, { once: true });
        const deliverStreamEvent = (event: PRD4StreamEvent) => {
          streamSink?.onEvent(event);
          if (isCurrentTurn() && event.type === 'segment') {
            lastCharacterTextRef.current += ` ${event.text}`;
          }
        };
        handoffStreamTarget.forward = deliverStreamEvent;
        const result = streamSink
          ? await streamPRD4Turn(turnInput, event => handoffGate ? handoffGate.push(event) : deliverStreamEvent(event),
              streamSink.delivery)
          : await processPRD4Turn(turnInput);
        // Latency lot 2: nothing of this turn is delivered (batch render, receipt, transfer) before its handoff write.
        if (handoffGate) await handoffGate.ready;
        // The model finished: from here the receipt of the whole reply is written after its voice.
        turnController.signal.removeEventListener("abort", recordCutReply);

        if (!isCurrentTurn()) return;
        streamGenerationComplete = true;

        if (processingWatchdogRef.current) {
          window.clearTimeout(processingWatchdogRef.current);
          processingWatchdogRef.current = null;
        }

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
            ...(result.endCallSignal ? { end_call_signal: true as const } : {}),
          },
        }, activeCharacterRef.current);
        // The character wants to hang up: recorded only, whether the call ends is an editorial choice not made yet.
        if (result.endCallSignal) trackEvent("prd4_end_call_signal", {
          session_id: sessionIdRef.current, turn_id: turnId, turn_index: turnIndex, character: activeCharacterRef.current });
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
        let outputStoppedAt: number | null = null;
        outputController.signal.addEventListener("abort", () => { outputStoppedAt = performance.now(); }, { once: true });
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
            title: sessionUiText("notice.voiceTooLongTitle"),
            description: sessionUiText("notice.replyStaysText"),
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
        // Cinematics-souvenirs lot 5 (« RECOUNT_SPACING », off by default): the day told this turn, for the shorter spacing.
        // « L'image suit le moment raconté » (« TOLD_MOMENT », off by default): the day is that of the moment told. Until it is
        // known, the spacing is read at its shortest (same stretch of story), then checked again with the real day.
        const toldMomentOn = toldMomentActive(videoTriggerSettingsRef.current);
        let turnToldDay = toldMomentOn ? lastVideoDayRef.current
          : toldDay(ownMemoryRefs((result.sentMemories ?? []).map((memory) => memory.ref), turnCharacter));
        // One question to the model for the whole turn, shared by the extract and the cinematic, asked only when one may play.
        let toldMomentAsked: Promise<ToldMoment> | null = null;
        const askToldMoment = () => toldMomentAsked ??= (async () => {
          const videos = await withTimeout('told_moment_videos', getVideoTriggersCached(), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => []);
          const told = await identifyToldMoment({
            replyText: result.maxResponse,
            userMessage: userText,
            characterName: characterDisplayName(turnCharacter),
            moments: storyMoments(localizeVideoTexts(videos), turnCharacter, result.sentMemories ?? []),
            signal: outputController.signal,
            timeoutMs: extractSelectionTimeoutMs(estimatedRemainingSpeechMs(result.maxResponse, firstPlaybackAt, performance.now())),
          }, async (messages, options) => (await callLLMWithUsage(messages, {
            model: getLLMSettings().LLM_MODEL_GM,
            temperature: 0,
            max_tokens: TOLD_MOMENT_MAX_TOKENS,
            reasoning: false,
            disableReasoning: true,
            timeoutMs: options.timeoutMs,
            signal: options.signal,
            feature_key: "prd4_told_moment",
            session_id: sessionIdRef.current ?? undefined,
          })).content);
          turnToldDay = toldMomentDay(told);
          return told;
        })();
        const guardDirector = (decision: ExperienceDirectorDecisionV1,
          director: { config: PRD4PostTurnEvaluation["orchestration_config"]; versionId: string | null | undefined },
          videos: VideoTriggerRow[]) => {
          const directorConfig = director.config;
          const settings = videoTriggerSettingsRef.current;
          const spacing = effectiveCinematicSpacing(settings, { previous: lastVideoDayRef.current, current: turnToldDay });
          return validateDirectorDecision(decision, {
            configPublished: Boolean(director.versionId && directorConfig),
            currentCharacter: activeCharacterRef.current,
            userTurn: turnIndex,
            completedExchanges: completedCallExchanges(conversationRef.current, turnCharacter),
            playedVideoIds: triggeredVideoIdsRef.current,
            availableVideoIds: videos.filter((video) => Boolean(video.video_url)).map((video) => video.id),
            eligibleVideoIds: selectEligibleVideos(videos, {
              currentCharacter: activeCharacterRef.current,
              playedVideoIds: triggeredVideoIdsRef.current,
            }).map((video) => video.id),
            lastVideoTurn: Number.isFinite(lastVideoTurnRef.current) ? lastVideoTurnRef.current : null,
            minimumVideoTurn: settings.ENABLED ? settings.MIN_TURNS_BEFORE_FIRST : Number.MAX_SAFE_INTEGER,
            minimumTurnsBetweenVideos: spacing.minBetween,
            maximumVideosPerSession: settings.MAX_PER_SESSION,
            cinematicsEnabled: directorConfig?.editor.allowCinematics ?? true,
            resultIsCurrent: isCurrentTurn(),
            balanceBlock: balanceBlock(videos),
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
            eventType: "cinematic_blocked",
            turnId,
            turnIndex,
            character: activeCharacterRef.current,
            orchestrationVersionId: ev.orchestration_version_id,
            payload: { blockedReason: guarded.blockedReason, action: guarded.recommendedAction, ...extra },
          });
        };

        const presentation = cinematicPresentationFrom(videoTriggerSettingsRef.current.PRESENTATION);
        // « Film pas vu » : the extract chosen for this reply goes before any transformed video.
        const extractClaim = createExtractTurnClaim(extractSettingsRef.current.ENABLED && Boolean(result.maxResponse.trim()));
        // Reserved at decision time: a waiting video is never offered twice and counts for spacing
        // (the same counters for both presentations).
        const reserveCinematic = (video: VideoTriggerRow, decision: { reason: string | null; confidence: number | null;
          orchestrationVersionId: string | null; source: string; latencyMs?: number; extra?: Record<string, unknown> }) => {
          const sid = sessionIdRef.current;
          cinematicMetaRef.current = { turnId, turnIndex, reason: decision.reason, confidence: decision.confidence,
            orchestrationVersionId: decision.orchestrationVersionId, previousLastVideoTurn: lastVideoTurnRef.current,
            previousLastVideoDay: lastVideoDayRef.current };
          triggeredVideoIdsRef.current = [...triggeredVideoIdsRef.current, video.id];
          lastVideoTurnRef.current = turnIndex;
          lastVideoDayRef.current = turnToldDay;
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
            if (await extractClaim.claimed) return;
            const videos = await withTimeout('director_videos', getVideoTriggersCached(), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => []);
            if (!isCurrentTurn()) return;
            const guarded = guardDirector({
              labels: ev.labels ?? { themes: [], topics: [], intentions: [] },
              nextTurnGuidance: ev.next_turn_guidance || null,
              memoryDelta: ev.memory_delta ?? null,
              action: ev.action,
            }, { config: ev.orchestration_config, versionId: ev.orchestration_version_id }, videos);
            const triggerSettings = videoTriggerSettingsRef.current;
            const eligible = selectEligibleVideos(videos, {
              currentCharacter: activeCharacterRef.current,
              playedVideoIds: triggeredVideoIdsRef.current,
            });
            const excluded = videos.filter((video) => Boolean(video.video_url)).flatMap((video) => {
              const guard = guardDirector({
                labels: ev.labels ?? { themes: [], topics: [], intentions: [] },
                nextTurnGuidance: null,
                memoryDelta: null,
                action: { type: "cinematic", videoId: video.id, reason: "journal", confidence: 1 },
              }, { config: ev.orchestration_config, versionId: ev.orchestration_version_id }, videos);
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
            if (!result.maxResponse.trim()) return;
            // A cinematic still playing to its end (cinematics lot 1): no new selection until it is over.
            if (cinematicRef.current.phase !== "idle") {
              if (cinematicRef.current.presentation === "overlay") logOverlaySkip("overlay_cinematic_playing", { mechanism: "overlay",
                videoId: cinematicRef.current.video.id, phase: cinematicRef.current.phase });
              return;
            }
            // Cinematics illustrate the memories being told: a reply about the past does not hold them back.
            const switches = videoTriggerSettingsRef.current;
            const plan = planCinematicTurn({ switches, userText, replyText: result.maxResponse,
              path: experiencePathFromFilmAnswer(hasSeenFilmRef.current) });
            const videos = await withTimeout('overlay_videos', getVideoTriggersCached(), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => []);
            const noLabels = { themes: [], topics: [], intentions: [] };
            const guardVideo = (video: VideoTriggerRow) => guardDirector({ labels: noLabels, nextTurnGuidance: null, memoryDelta: null,
              action: { type: "cinematic", videoId: video.id, reason: "overlay", confidence: 1 } }, director, videos);
            const allowed = (video: VideoTriggerRow) => guardVideo(video).accepted;
            // Frequency, eligibility and played videos first: no selection call when nothing may play.
            const playable = videos.filter((video) => Boolean(video.video_url));
            const guardedPlayable = playable.map((video) => ({ video, guard: guardVideo(video) }));
            const accepted = guardedPlayable.filter((entry) => entry.guard.accepted).map((entry) => entry.video);
            const excluded = guardedPlayable
              .filter((entry) => !entry.guard.accepted)
              .map((entry) => ({ id: entry.video.id, reason: entry.guard.blockedReason ?? "unknown" }));
            // Cinematics-souvenirs lot 3 (« MEMORY_LINK », off by default): souvenir link first, chronological guard, ambiance bound to the character.
            const memoryPlan = plan.memoryLink
              ? planMemoryCinematics(localizeVideoTexts(accepted), { character: turnCharacter, sentRefs: (result.sentMemories ?? []).map((memory) => memory.ref),
                replyText: result.maxResponse, characterName: characterDisplayName(turnCharacter) })
              : null;
            const memoryFields = (level: MemoryLinkLevel | null = null, refusal?: string | null) =>
              memoryPlan ? memoryLinkJournal(memoryPlan, level, refusal) : {};
            // Lot M6: the selector and its link check read the video texts in the session language; the id maps back to `candidates`.
            // « TOLD_MOMENT »: the selector only keeps the videos of no precise moment, and the ambiances.
            const selectorCandidates = plan.toldMoment ? toldAmbianceCandidates(localizeVideoTexts(accepted), turnCharacter, plan.ambiance)
              : memoryPlan ? memorySelectorCandidates(memoryPlan, plan.ambiance) : localizeVideoTexts(accepted);
            const ordered = orderOverlayCandidates(selectorCandidates, result.maxResponse);
            let told: ToldMoment | null = null;
            let toldPick: { video: VideoTriggerRow; ref: string } | null = null;
            // A moment told without image of its own where a general one may still come (present state, or fallback).
            let generalOverMoment: "standing_only" | "fallback" | null = null;
            const toldFields = (level: string | null = null, refusal?: string | null) => told ? { ...toldMomentJournal(told, toldPick?.ref),
              memoryLink: { level, toldDay: toldMomentDay(told), ...(refusal ? { refusal } : {}),
                refs: [...new Set([...toldRefs(told), ...ownMemoryRefs((result.sentMemories ?? []).map((memory) => memory.ref), turnCharacter)])].slice(0, 8) } } : {};
            const overlayJournal = (linkDetail?: string | null) => ({
              ...journalFor("overlay", toldPick ? [toldPick.video, ...ordered] : ordered, excluded, linkDetail), ...memoryFields(), ...toldFields(),
              ...(generalOverMoment ? { generalOverMoment } : {}) });
            // When no general image came after all, the turn stays « moment told without image » (journal and admin list).
            const logNoImage = (blockedReason: string, payload: Record<string, unknown>) => logOverlaySkip(
              generalOverMoment ? "overlay_told_moment_no_image" : blockedReason,
              generalOverMoment ? { ...payload, generalImage: blockedReason } : payload);
            const logNoAllowedVideo = () => {
              // Lot 2: a turn kept free by the backoffice rules (first video, spacing, maximum) is visible.
              const guardReasons: Record<string, number> = {};
              for (const entry of excluded) guardReasons[entry.reason] = (guardReasons[entry.reason] ?? 0) + 1;
              const mainReason = Object.entries(guardReasons).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "no_video";
              const rules = videoTriggerSettingsRef.current;
              logOverlaySkip("overlay_no_allowed_video", { guardReason: mainReason, guardReasons, videos: playable.length,
                // The backoffice rules as applied this turn, to check the spacing against the settings.
                rules: { minTurnsBeforeFirst: rules.MIN_TURNS_BEFORE_FIRST, minTurnsBetween: rules.MIN_TURNS_BETWEEN,
                  maxPerSession: rules.MAX_PER_SESSION, lastVideoTurn: Number.isFinite(lastVideoTurnRef.current) ? lastVideoTurnRef.current : null,
                  played: triggeredVideoIdsRef.current.length,
                  ...recountSpacingJournal(rules, { previous: lastVideoDayRef.current, current: turnToldDay }) }, ...overlayJournal() });
            };
            if (!accepted.length) { logNoAllowedVideo(); return; }
            const before = replyStillAhead();
            if (!before.inFlight || !before.enough) {
              logOverlaySkip(before.inFlight ? "overlay_reply_too_short" : "overlay_reply_over", { remainingSpeechMs: before.remainingSpeechMs, ...overlayJournal() });
              return;
            }
            const llm = getLLMSettings();
            const selectorModel = llm.LLM_MODEL_GM;
            const timeoutMs = overlaySelectionTimeoutMs(before.remainingSpeechMs,
              OVERLAY_MIN_REMAINING_SPEECH_MS + CINEMATIC_OVERLAY_REVEAL_MS);
            const souvenir = memoryPlan?.souvenir ?? null;
            const askSelector = () => selectOverlayVideo({
              replyText: result.maxResponse,
              userMessage: userText,
              characterName: characterDisplayName(turnCharacter),
              candidates: selectorCandidates,
              recentExchanges: recentOverlayExchanges(conversationRef.current, { userMessage: userText, replyText: result.maxResponse }),
              signal: outputController.signal,
              timeoutMs,
              ambiance: plan.ambiance,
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
            // « TOLD_MOMENT »: both questions leave together, so a reply telling no moment is not decided later than before.
            let selectorRun: Promise<OverlaySelection> | null = null;
            if (plan.toldMoment) {
              selectorRun = selectorCandidates.length ? askSelector() : null;
              told = await askToldMoment();
              // The day told is known now: the spacing is read again.
              for (const entry of accepted.filter((video) => !allowed(video))) excluded.push({ id: entry.id, reason: guardVideo(entry).blockedReason ?? "unknown" });
              const stillAllowed = accepted.filter(allowed);
              if (!stillAllowed.length) { logNoAllowedVideo(); return; }
              toldPick = toldCinematic(told, stillAllowed);
              // Lot 2: a moment told without any image to show, or a recognition that failed, brings no general image,
              // except a present state (« aujourd'hui », « permanent ») or the fallback after a quiet stretch.
              const general = toldPick ? null : generalImageReason(told, { enabled: videoTriggerSettingsRef.current.TOLD_MOMENT_FALLBACK === true,
                turnIndex, lastCinematicTurn: Number.isFinite(lastVideoTurnRef.current) ? lastVideoTurnRef.current : null });
              if (general === "standing_only" || general === "fallback") generalOverMoment = general;
              if (!toldPick && !general) {
                logOverlaySkip(await extractClaim.claimed ? "overlay_extract_priority" : told.status === "told" ? "overlay_told_moment_no_image" : "overlay_told_moment_unknown",
                  { selectionMs: told.latencyMs, ...overlayJournal() });
                return;
              }
            }
            // Lot 4 (« PRELOAD »): the souvenir chosen, else the selector's best candidates, start warming while it thinks.
            if (videoTriggerSettingsRef.current.PRELOAD === true) {
              const byId = new Map(accepted.map((video) => [video.id, video]));
              const warmList = toldPick ? [toldPick.video] : souvenir ? [souvenir.video] : ordered.map((candidate) => byId.get(candidate.id)).filter((video): video is VideoTriggerRow => Boolean(video));
              cinematicPrewarmRef.current.warm(turnId, warmList, "candidates");
            }
            // Level « souvenir »: decided by the code, no selector call.
            const selection: OverlaySelection = toldPick && told?.status === "told"
              ? { status: "selected", videoId: toldPick.video.id, confidence: told.confidence, reason: `moment ${toldPick.ref}`, replyCue: told.replyCue,
                videoCue: toldPick.ref, latencyMs: told.latencyMs }
              : souvenir
              ? { status: "selected", videoId: souvenir.video.id, confidence: 1, reason: `souvenir ${souvenir.ref}`, replyCue: "", videoCue: souvenir.ref, latencyMs: 0 }
              : selectorCandidates.length ? await (selectorRun ?? askSelector()) : { status: "no_candidates", latencyMs: 0 };
            if (selection.status !== "selected") {
              logNoImage(`overlay_selection_${selection.status}`, { selectionMs: selection.latencyMs, detail: selection.detail ?? null,
                timeoutMs, model: selectorModel, ...overlayJournal(selection.status === "weak_link" ? selection.detail ?? null : null) });
              return;
            }
            const memoryLevel = !memoryPlan ? null : souvenir ? { ok: true as const, level: "souvenir" as const } : memoryLevelOfSelection(memoryPlan, selection);
            if (memoryLevel && "reason" in memoryLevel) {
              logOverlaySkip("overlay_memory_link_refused", { videoId: selection.videoId, selectionMs: selection.latencyMs,
                ...journalFor("overlay", ordered, excluded), ...memoryFields(null, memoryLevel.reason) });
              return;
            }
            const video = accepted.find((candidate) => candidate.id === selection.videoId) ?? null;
            const toldLevel = !plan.toldMoment || toldPick || !video ? null : toldAmbianceLevel(video, turnCharacter, selection.link);
            if (toldLevel && "reason" in toldLevel) {
              logNoImage("overlay_memory_link_refused", { videoId: selection.videoId, selectionMs: selection.latencyMs,
                ...journalFor("overlay", ordered, excluded), ...toldFields(null, toldLevel.reason) });
              return;
            }
            const levelFields = plan.toldMoment ? toldFields(toldPick ? "moment" : toldLevel && "level" in toldLevel ? toldLevel.level : null)
              : memoryLevel && "level" in memoryLevel ? memoryFields(memoryLevel.level) : {};
            // Bounded by the extract selection's own timeout.
            if (await extractClaim.claimed) {
              logOverlaySkip("overlay_extract_priority", { videoId: selection.videoId, selectionMs: selection.latencyMs, ...overlayJournal() });
              return;
            }
            const after = replyStillAhead();
            if (!video || !after.inFlight || !after.enough || cinematicRef.current.phase !== "idle" || !allowed(video)) {
              logNoImage(!after.inFlight ? "overlay_reply_over" : "overlay_reply_too_short",
                { videoId: selection.videoId, selectionMs: selection.latencyMs, remainingSpeechMs: after.remainingSpeechMs, ...overlayJournal() });
              return;
            }
            reserveCinematic(video, { reason: selection.reason || null, confidence: selection.confidence,
              orchestrationVersionId: director.versionId, source: toldPick ? "told_moment" : souvenir ? "memory_link" : "overlay_selector", latencyMs: selection.latencyMs,
              extra: { replyCue: selection.replyCue, videoCue: selection.videoCue, timeoutMs, model: souvenir ? null : selectorModel,
                ...(selection.link ? { link: selection.link } : {}), ...overlayJournal(), ...levelFields } });
            const startOverlay = () => dispatchCinematicRef.current({
              type: "decided",
              video,
              at: performance.now(),
              presentation,
              // Ulrich, 10 Dec 2026: once shown, the cinematic is played to its end, after the reply if need be.
              playsToEnd: true,
              replySpeaking: audioStateRef.current === "max_speaking",
              conversationBusy: true,
              playerSpeaking: false,
            });
            // Lot 12, « Cinématique à la phrase repère » (off by default): taken now, held by the reservation above,
            // dispatched once the cue sentence is said (lot 14: end of the sentence, never before the voice), checked again then.
            const cueAligned = videoTriggerSettingsRef.current.OVERLAY_CUE_ALIGNED === true;
            const cueDelay = (speechStartedAt: number | null, now: number) => cueStartDelayMs({ replyText: result.maxResponse,
              replyCue: selection.replyCue, extraNames: [characterDisplayName(turnCharacter)], speechStartedAt, now });
            if (!cueAligned || !selection.replyCue || cueStartsNow(cueDelay(firstPlaybackAt, performance.now()), firstPlaybackAt)) { startOverlay(); return; }
            const skipCueOverlay = (waitMs: number, reason = "overlay_cue_wait_lost") => {
              const late = replyStillAhead();
              if (isCurrentTurn() && late.inFlight && late.enough && cinematicRef.current.phase === "idle" && activeCharacterRef.current === turnCharacter) {
                if (firstPlaybackAt != null) { startOverlay(); return; }
              }
              // Never shown: the video may be offered again, its spacing is given back.
              triggeredVideoIdsRef.current = triggeredVideoIdsRef.current.filter((id) => id !== video.id);
              if (cinematicMetaRef.current?.turnId === turnId) {
                lastVideoTurnRef.current = cinematicMetaRef.current.previousLastVideoTurn;
                lastVideoDayRef.current = cinematicMetaRef.current.previousLastVideoDay;
                cinematicMetaRef.current = null;
              }
              logOverlaySkip(!late.inFlight ? "overlay_reply_over" : late.enough ? reason : "overlay_reply_too_short",
                { videoId: video.id, waitedForCueMs: waitMs, remainingSpeechMs: late.remainingSpeechMs, ...overlayJournal() });
            };
            scheduleCueStart({ delayMs: cueDelay, speechStartedAt: () => firstPlaybackAt, now: () => performance.now(),
              fire: (waitMs) => skipCueOverlay(waitMs), onVoiceTimeout: (waitMs) => skipCueOverlay(waitMs, "overlay_voice_not_audible") });
          })().catch((cinematicError) => console.warn("[PRD4] overlay cinematic ignored:", cinematicError));
        }

        // Film extracts (« film pas vu »): their own selection, settings and playback, in parallel with
        // the cinematics, which wait for this decision (extractClaim). Decided while the reply is still
        // ahead; a late decision, another turn, character or video in progress drops it (the extract
        // itself never waits). Spoken → after the reply with its own sound; silent → laid over the voice.
        // « Film pas vu » with extracts switched off leaves a line in the journal; the « film vu » path stays silent.
        const extractsSwitchedOff = !extractSettingsRef.current.ENABLED
          && experiencePathFromFilmAnswer(hasSeenFilmRef.current) === "unseen";
        if ((extractSettingsRef.current.ENABLED || extractsSwitchedOff) && result.maxResponse.trim()) void (async () => {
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
          if (extractsSwitchedOff) { logExtractSkip("extracts_disabled"); return; }
          const replyAhead = () => {
            const audio = audioStateRef.current;
            const inFlight = isCurrentTurn() && activeOutputControllerRef.current === outputController && !outputController.signal.aborted
              && (audio === "max_thinking" || audio === "max_speaking");
            return { inFlight, remainingSpeechMs: estimatedRemainingSpeechMs(result.maxResponse, firstPlaybackAt, performance.now()) };
          };
          const videos = await withTimeout('extract_videos', getVideoTriggersCached(), HANDOFF_DEPENDENCY_TIMEOUT_MS).catch(() => []);
          // Lot 18: one souvenir, one code. Only the souvenirs sent to the called character for this very reply.
          const memories = extractMemoriesInPlay(result.sentMemories, turnCharacter);
          const memoryRefs = memories.map((memory) => memory.ref);
          // « TOLD_MOMENT »: every moment of the character that has an extract is in play, sent this turn or not.
          const linkRefs = toldMomentOn ? ownMemoryRefs(videos.flatMap((video) => video.memory_refs ?? []), turnCharacter) : memoryRefs;
          let toldMoment: ToldMoment | null = null;
          const memoryFields = (offered: readonly ExtractVideo[], told?: string | null, videoId?: string | null) => ({ ...extractMemoryJournal({
            refsInPlay: memoryRefs, told, videoId,
            linked: offered.map((video) => ({ id: video.id, refs: extractSharedMemoryRefs(video, linkRefs) })),
          }), ...(toldMoment ? toldMomentJournal(toldMoment, told) : {}) });
          // Lot M6: candidates, ranking, selection and link check read the texts in the session language;
          // the chosen extract is played and told to the character from its own (French) row.
          const selectorVideos = localizeVideoTexts(videos) as ExtractVideo[];
          const gate = selectExtractCandidates(selectorVideos, {
            path: experiencePathFromFilmAnswer(hasSeenFilmRef.current),
            character: turnCharacter,
            shownVideoIds: triggeredVideoIdsRef.current,
            settings: extractSettingsRef.current,
            userTurn: turnIndex,
            lastExtractTurn: Number.isFinite(lastExtractTurnRef.current) ? lastExtractTurnRef.current : null,
            memoryRefs: linkRefs,
            userMessage: userText,
          });
          const extractExcluded = (videos as ExtractVideo[]).flatMap((video) => {
            const usability = extractUsability(video, {
              character: turnCharacter,
              shownVideoIds: triggeredVideoIdsRef.current,
              requireVerifiedTranscript: extractSettingsRef.current.REQUIRE_VERIFIED_TRANSCRIPT,
            });
            if (usability === "not_extract") return [];
            if (usability !== "usable") return [{ id: video.id, reason: usability }];
            return extractSharedMemoryRefs(video, linkRefs).length ? [] : [{ id: video.id, reason: "no_memory_link" }];
          });
          if ("reason" in gate) {
            // Silent for paths and settings that simply do not apply; visible when usable extracts exist but are held back.
            if (gate.reason !== "extract_film_seen_path") {
              logExtractSkip(gate.reason, { skipped: gate.skippedByReason, ...journalFor("extract", [], extractExcluded), ...memoryFields([]) });
            }
            return;
          }
          const extractJournal = (told?: string | null, videoId?: string | null) => ({
            ...journalFor("extract", gate.candidates, extractExcluded), ...memoryFields(gate.candidates, told, videoId) });
          // « Il attend la fin » (Ulrich, 17 Dec 2026): a cinematic on screen no longer loses the extract, it starts once the screen is free.
          const mayWait = () => toldMomentOn && extractMayWaitForScreen(cinematicRef.current);
          if (cinematicRef.current.phase !== "idle" && !mayWait()) { logExtractSkip("extract_video_overlap", extractJournal()); return; }
          const before = replyAhead();
          if (!before.inFlight) { logExtractSkip("extract_reply_over", { remainingSpeechMs: before.remainingSpeechMs, ...extractJournal() }); return; }
          const llm = getLLMSettings();
          const selectorModel = llm.LLM_MODEL_GM;
          const timeoutMs = extractSelectionTimeoutMs(before.remainingSpeechMs);
          if (toldMomentOn) toldMoment = await askToldMoment();
          const selection: ExtractSelection = toldMoment
            ? toldExtractSelection(toldMoment, gate.candidates, extractSettingsRef.current.PLACEMENT)
            : await selectExtract({
            replyText: result.maxResponse,
            userMessage: userText,
            characterName: characterDisplayName(turnCharacter),
            memories,
            candidates: gate.candidates,
            placement: extractSettingsRef.current.PLACEMENT,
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
              timeoutMs, model: selectorModel, ...extractJournal(selection.memoryRef ?? null) });
            return;
          }
          const video = gate.candidates.some((candidate) => candidate.id === selection.videoId)
            ? (videos as ExtractVideo[]).find((candidate) => candidate.id === selection.videoId) ?? null : null;
          const after = replyAhead();
          const blocked = !video ? "extract_unknown_video" : extractDecisionBlockedReason({
            turnIsCurrent: isCurrentTurn(),
            replyInFlight: after.inFlight,
            sameCharacter: activeCharacterRef.current === turnCharacter,
            transitionIdle: cinematicRef.current.phase === "idle" || mayWait(),
            alreadyShown: triggeredVideoIdsRef.current.includes(video.id),
            enoughSpeechForOverlay: mayWait() || overlayHasTimeToShow(after.remainingSpeechMs),
            presentation: selection.presentation,
          });
          if (!video || blocked) {
            logExtractSkip(blocked ?? "extract_unknown_video", { videoId: selection.videoId, selectionMs: selection.latencyMs, remainingSpeechMs: after.remainingSpeechMs, ...extractJournal(selection.memoryRef, selection.videoId) });
            return;
          }
          const takeExtract = (shownAs: CinematicPresentation, waitedForScreenMs: number | null = null) => {
            // Reserved at decision time: never offered twice, counted for the extracts' own spacing.
            extractMetaRef.current = { videoId: video.id, question: userText, previousLastExtractTurn: lastExtractTurnRef.current };
            cinematicMetaRef.current = { turnId, turnIndex, reason: selection.reason || null, confidence: selection.confidence,
              orchestrationVersionId: director.versionId ?? null, previousLastVideoTurn: lastVideoTurnRef.current,
              previousLastVideoDay: lastVideoDayRef.current };
            triggeredVideoIdsRef.current = [...triggeredVideoIdsRef.current, video.id];
            lastExtractTurnRef.current = turnIndex;
            trackEvent("prd4_video_recommended", { session_id: sid, turn_id: turnId, video_id: video.id, confidence: selection.confidence,
              presentation: shownAs, source: "extract_selector" });
            if (sid) void appendExperienceEvent({
              sessionId: sid,
              eventKey: `cinematic-recommended:${turnId}`,
              eventType: "cinematic_recommended",
              turnId,
              turnIndex,
              character: activeCharacterRef.current,
              orchestrationVersionId: director.versionId,
              payload: { videoId: video.id, reason: selection.reason, confidence: selection.confidence, presentation: shownAs,
                source: "extract_selector", dialogue: video.dialogue ?? null, selectionMs: selection.latencyMs,
                replyCue: selection.replyCue, timeoutMs, model: selectorModel,
                ...(video.after_reply ? { afterReplyBox: true } : {}),
                ...(waitedForScreenMs != null ? { waitedForScreenMs } : {}),
                ...extractJournal(selection.memoryRef, video.id) },
            });
            const startExtract = () => dispatchCinematicRef.current({
              type: "decided",
              video: video as unknown as VideoTriggerRow,
              at: performance.now(),
              presentation: shownAs,
              replySpeaking: audioStateRef.current === "max_speaking",
              // After a wait, the reply may be over: the extract then starts at once.
              conversationBusy: waitedForScreenMs == null || isProcessingRef.current,
              playerSpeaking: false,
            });
            // Lot 11, « À la phrase repère »: taken now, held by the reservation above, dispatched once the cue sentence is
            // said (lot 14: end of the sentence, never before the voice), checked again when the time comes.
            const cueAligned = extractSettingsRef.current.PLACEMENT === "cue" && shownAs === "overlay";
            const cueDelay = (speechStartedAt: number | null, now: number) => cueStartDelayMs({ replyText: result.maxResponse,
              replyCue: selection.replyCue, extraNames: [characterDisplayName(turnCharacter)], speechStartedAt, now });
            if (!cueAligned || cueStartsNow(cueDelay(firstPlaybackAt, performance.now()), firstPlaybackAt)) {
              startExtract();
              extractClaim.settle(true);
              return;
            }
            extractClaim.settle(true);
            const skipCueExtract = (waitMs: number, voiceTimedOut = false) => {
              const late = replyAhead();
              const lateBlocked = extractDecisionBlockedReason({
                turnIsCurrent: isCurrentTurn(),
                replyInFlight: late.inFlight,
                sameCharacter: activeCharacterRef.current === turnCharacter,
                transitionIdle: cinematicRef.current.phase === "idle",
                alreadyShown: false,
                enoughSpeechForOverlay: overlayHasTimeToShow(late.remainingSpeechMs),
                presentation: "overlay",
              });
              if (!lateBlocked && firstPlaybackAt != null) { startExtract(); return; }
              // Never shown: the extract may be offered again, its spacing is given back.
              triggeredVideoIdsRef.current = triggeredVideoIdsRef.current.filter((id) => id !== video.id);
              if (extractMetaRef.current?.videoId === video.id) {
                lastExtractTurnRef.current = extractMetaRef.current.previousLastExtractTurn;
                extractMetaRef.current = null;
              }
              const skipReason = voiceTimedOut && !lateBlocked ? "extract_voice_not_audible" : lateBlocked ?? "extract_cue_wait_lost";
              logExtractSkip(skipReason, { videoId: video.id, waitedForCueMs: waitMs, remainingSpeechMs: late.remainingSpeechMs, ...extractJournal(selection.memoryRef, video.id) });
            };
            scheduleCueStart({ delayMs: cueDelay, speechStartedAt: () => firstPlaybackAt, now: () => performance.now(),
              fire: (waitMs) => skipCueExtract(waitMs), onVoiceTimeout: (waitMs) => skipCueExtract(waitMs, true) });
          };
          if (cinematicRef.current.phase === "idle") { takeExtract(selection.presentation); return; }
          // Nothing is reserved while it waits: a dropped extract stays available, and the cinematic on screen keeps its own journal.
          extractClaim.settle(true);
          const heldAt = performance.now();
          const release = (inCall: boolean) => {
            if (waitingExtractRef.current === release) waitingExtractRef.current = null;
            const late = replyAhead();
            const audio = audioStateRef.current;
            const waitedMs = Math.round(performance.now() - heldAt);
            const start = waitedExtractStart({
              turnIsCurrent: inCall && isCurrentTurn() && !outputController.signal.aborted,
              sameCharacter: activeCharacterRef.current === turnCharacter,
              playerSpeaking: audio === "user_speaking" || audio === "user_finalizing" || handsFreeTimerRef.current !== null
                || handsFreeFinalizingRef.current || acousticVoiceRef.current,
              screenFree: cinematicRef.current.phase === "idle",
              alreadyShown: triggeredVideoIdsRef.current.includes(video.id),
              enoughReplyLeft: late.inFlight && overlayHasTimeToShow(late.remainingSpeechMs),
              presentation: selection.presentation,
            });
            if ("blocked" in start) {
              logExtractSkip(start.blocked, { videoId: video.id, waitedForScreenMs: waitedMs, ...extractJournal(selection.memoryRef, video.id) });
              return;
            }
            takeExtract(start.presentation, waitedMs);
          };
          // An older extract still waiting belongs to a past turn: its own checks drop it.
          waitingExtractRef.current?.(true);
          waitingExtractRef.current = release;
        })().catch((extractError) => console.warn("[PRD4] extract selection ignored:", extractError))
          .finally(() => extractClaim.settle(false));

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
          // Coupure nette : même règle avec les segments de voix joués en entier, quand la sortie les connaît.
          const cut = !soft && !complete ? heardPrefix(result.maxResponse, outputResult.heardSegments ?? []) : null;
          const heard = soft ?? cut;
          persistReceipt({ turnId, turnIndex, character: turnCharacter, intent: null, generated: result.maxResponse,
            delivered: heard ? heard.delivered : complete ? result.maxResponse : '',
            uncertain: heard ? heard.uncertain : complete ? '' : result.maxResponse, privateContinuation: '',
            status: soft ? (!soft.delivered ? 'cancelled' : soft.uncertain ? 'interrupted' : 'completed') : complete ? 'completed' : outputResult.status === 'cancelled' ? 'cancelled' : 'failed',
            scheduledSamples: null, playedSamples: null, sampleRate: null,
            // How long a cut batch output was audible; a soft stop goes on until the queue is silent.
            ...(!complete ? { audibleMs: firstPlaybackAt == null ? 0
              : Math.max(0, Math.round((soft ? performance.now() : outputStoppedAt ?? performance.now()) - firstPlaybackAt)) } : {}) });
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
          // A late result (a more recent turn has started) changes nothing; the character state delta
          // was already checked against character and source turn.
          const current = isCurrentTurn();
          gmCarryOverRef.current = gmCarryOverReducer(gmCarryOverRef.current, { type: "gm_post_turn", result: ev, current });
          if (!current) return;
          const gmExecuted = ev.execution_status === "executed";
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
          const decision: ExperienceDirectorDecisionV1 = {
            labels: gmExecuted ? ev.labels ?? { themes: [], topics: [], intentions: [] } : { themes: [], topics: [], intentions: [] },
            nextTurnGuidance: gmExecuted ? ev.next_turn_guidance || null : null,
            memoryDelta: gmExecuted ? ev.memory_delta ?? null : null,
            action: gmExecuted ? ev.action ?? { type: 'none' as const } : { type: 'none' },
          };
          if (!isCurrentTurn()) return;
          const guarded = guardDirector(decision, { config: ev.orchestration_config, versionId: ev.orchestration_version_id }, []);
          const sid = sessionIdRef.current;
          logDirectorBlocked(guarded, ev);

          if (guarded.action.type === "end") {
            const minimumClosureSeconds = getSessionMinimumClosureSeconds(configuredSessionDurationRef.current);
            if (!directorMayEndAfter(userText, farewellPhrasesRef.current)) {
              // A farewell is a normal line: the character answers it, the player hangs up themselves.
              trackEvent("prd4_farewell_end_blocked", { session_id: sid, elapsed_seconds: elapsed });
            } else if (elapsed >= minimumClosureSeconds && !endedRef.current) {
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
        const handoffWriteFailed = turnController.signal.reason === HANDOFF_WRITE_FAILED;
        telemetry.finish(turnController.signal.aborted && !handoffWriteFailed ? "cancelled" : "failed");
        if ((turnController.signal.aborted && !handoffWriteFailed) || activeTurnSequenceRef.current !== turnSequence) return;
        console.error("[PRD4] turn failed:", handoffWriteFailed ? handoffWriteFailure : err);
        // Speech lot 11: a model failing after the voice started leaves its receipt, like a cut (lot 10).
        if (!streamGenerationComplete) recordFailedReply?.();
        const diagnosticFailure = diagnosticTraceEnabledRef.current && !streamedVoice && !responseReceipt;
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
          title: diagnosticFailure ? sessionUiText("notice.traceNotSavedTitle") : sessionUiText("notice.conversationErrorTitle"),
          description: diagnosticFailure ? sessionUiText("notice.replyNotSentText") : sessionUiText("notice.retry"),
          variant: "destructive",
        });
      } finally {
        handoffGate?.dispose();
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
    stopSouvenirPrefetchRef.current();
    detectorRef.current?.stop(); detectorRef.current = null;
    acousticRef.current?.reset(); acousticVoiceRef.current = false;
    lastTranscriptRef.current = ""; discardedPrefixRef.current = ""; rejectedWordsRef.current = null;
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
          if (sessionIdRef.current) recordVoiceError({ session_id: sessionIdRef.current, component: "stt",
            provider: getConfiguredSTTServiceInfo().serviceName, error_type: "stt_error", error_message: err.message, recoverable: true });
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
          setUserSubtitle(sessionUiText("notice.micRetrySubtitle"));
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
        onPhraseSoFar: () => { if (sttRef.current === stt) phraseSoFarRef.current(); },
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
    if (endedRef.current || openingPendingRef.current || cinematicHoldsInput(cinematicRef.current)) return;
    if (commentRef.current) return; // voice comment open: the conversation microphone stays off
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
      initialStream = navigator.mediaDevices?.getUserMedia(micConstraints(true));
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
      toast({ title: sessionUiText(micError.titleKey), description: sessionUiText(micError.descriptionKey), variant: "destructive" });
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
    // A voice comment only cuts the microphone: the reply being spoken goes on (lot 3, revised).
    const hold = conversationMicHold({ videoPlaying: Boolean(activeVideo), inConversation: state.phase === "conversation_max", commentOpen: commentActive });
    handsFreeBlockedRef.current = hold.blocked;
    if (handsFreeBlockedRef.current) {
      finishInputTelemetry("cancelled");
      if (handsFreeTimerRef.current) clearTimeout(handsFreeTimerRef.current);
      handsFreeTimerRef.current = null;
      stopSouvenirPrefetchRef.current();
      acousticRef.current?.reset(); acousticVoiceRef.current = false;
      discardedPrefixRef.current = ""; lastTranscriptRef.current = ""; rejectedWordsRef.current = null;
      if (handsFreeListeningRef.current) {
        handsFreeNeedsRearmRef.current = true;
        teardownSTT();
        if (hold.abandonTurn) {
          activeTurnSequenceRef.current++;
          activeTurnControllerRef.current?.abort("capture-interlude");
          activeOutputControllerRef.current?.abort("capture-interlude");
          isProcessingRef.current = false;
        }
      }
    } else if (handsFreeNeedsRearmRef.current && handsFreeListeningRef.current) {
      handsFreeNeedsRearmRef.current = false;
      handsFreeListeningRef.current = false;
      void rearmHandsFreeRef.current();
    }
  }, [activeVideo, commentActive, finishInputTelemetry, state.phase, teardownSTT]);

  // ---- Commentaire vocal (mode test cinématiques, lot 3) ---------------------------
  const resumeTimerAfterComment = useCallback(() => {
    if (!commentPausedTimerRef.current) return;
    commentPausedTimerRef.current = false;
    if (!endedRef.current && phaseRef.current === "conversation_max") timerRef.current.start();
  }, []);

  const openComment = useCallback(() => {
    const sid = sessionIdRef.current;
    if (!sid || commentRef.current || endedRef.current || phaseRef.current !== "conversation_max") return;
    const rated = liveRatingTarget({ testMode: true, sessionId: sid, cinematic: cinematicRef.current, meta: cinematicMetaRef.current });
    const context = commentContext({
      sessionId: sid,
      log: conversationRef.current,
      onScreen: rated ? { videoId: rated.videoId, extract: rated.nature === "extract", turnIndex: rated.turnIndex, turnId: rated.turnId,
        positionMs: cinematicPlayerRef.current?.getCurrentTimeMs() ?? null } : null,
      turnCinematic: turnCinematicRef.current,
    });
    // From the gesture (iOS): the comment microphone is allowed now, its STT session opens after the reply.
    commentDictationRef.current.enable();
    setComment({ phase: "waiting_reply", choice: defaultCommentChoice(context), text: "", context });
    trackEvent("prd4_cinematic_comment_opened", { session_id: sid, turn_index: context.turnIndex, has_video: Boolean(context.videoId) });
  }, [setComment]);

  // The reply has ended: the dictation opens and the session clock stops until the comment is saved.
  useEffect(() => {
    if (comment?.phase !== "waiting_reply" || replyBusy(state.audioState)) return;
    const settle = window.setTimeout(() => {
      if (commentRef.current?.phase !== "waiting_reply" || replyBusy(audioStateRef.current) || endedRef.current) return;
      if (!commentPausedTimerRef.current && timerRef.current.isRunning) {
        timerRef.current.pause();
        commentPausedTimerRef.current = true;
      }
      setComment((current) => current?.phase === "waiting_reply" ? { ...current, phase: "dictating" } : current);
      void commentDictationRef.current.listen();
    }, COMMENT_REPLY_SETTLE_MS);
    return () => window.clearTimeout(settle);
  }, [comment?.phase, setComment, state.audioState]);

  const closeComment = useCallback(() => {
    commentDictationRef.current.close();
    setComment(null);
    resumeTimerAfterComment(); // the hands-free effect gives the conversation microphone back
  }, [resumeTimerAfterComment, setComment]);

  const saveCurrentComment = useCallback(async () => {
    const current = commentRef.current;
    if (!current || current.phase === "saving") return;
    setComment({ ...current, phase: "saving" });
    const tail = await commentDictationRef.current.finish({ hidden: true }).catch(() => "");
    const latest = commentRef.current;
    if (!latest) return; // flushed by a hang-up meanwhile
    const row = buildCommentRow({ context: latest.context, choice: latest.choice, text: joinDictation(latest.text, tail) });
    void saveComment(row);
    trackEvent("prd4_cinematic_comment_saved", { session_id: latest.context.sessionId, kind: row?.kind ?? "empty", chars: row?.comment_text?.length ?? 0 });
    closeComment();
  }, [closeComment, setComment]);

  const cancelComment = useCallback(() => {
    const current = commentRef.current;
    if (!current || current.phase === "saving") return;
    trackEvent("prd4_cinematic_comment_cancelled", { session_id: current.context.sessionId });
    closeComment();
  }, [closeComment]);

  // Hang-up or leaving the call while commenting: what was already dictated (and the words on screen) is saved.
  flushCommentRef.current = (reason) => {
    const current = commentRef.current;
    if (!current) return;
    const seen = commentDictationRef.current.partial;
    void saveComment(buildCommentRow({ context: current.context, choice: current.choice, text: joinDictation(current.text, seen), interruptedBy: reason }));
    commentDictationRef.current.close();
    commentPausedTimerRef.current = false;
    setComment(null);
  };
  useEffect(() => {
    if (state.phase !== "conversation_max" && commentRef.current) flushCommentRef.current("leave");
  }, [state.phase]);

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
    softCutRef.current = softInterrupted;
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
    // The rule lives in handsFreeVoice.ts: a voice still heard never ends the turn (bounded against noise),
    // and with `endOfSpeechFrom: "voice"` the silence counts from the real end of the voice.
    const step = endOfTurnStep({
      now: performance.now(), text: handsFreeWordsTextRef.current, settings: handsFreeSettingsRef.current,
      detector: detectorRef.current !== null, voiceActive: acousticVoiceRef.current,
      voiceEndAt: lastVoicedAtRef.current - SPEECH_HANGOVER_MS, wordsAt: handsFreeWordsAtRef.current,
    });
    if ("waitMs" in step) {
      handsFreeTimerRef.current = window.setTimeout(() => void finalizeHandsFreeUtterance(), step.waitMs);
      return;
    }
    inputTelemetryRef.current?.endOfSpeech({ from: step.from, needed_ms: step.neededMs, forced: step.forced });
    // Measure only: when the player's voice stopped, if the detector heard it for this turn.
    if (Number.isFinite(lastVoicedAtRef.current)) {
      inputTelemetryRef.current?.observe("voice_end", lastVoicedAtRef.current - SPEECH_HANGOVER_MS);
      lastVoicedAtRef.current = Number.NEGATIVE_INFINITY;
    }
    handsFreeFinalizingRef.current = true;
    // An early search not started yet would only ask for a text the finalisation may complete.
    souvenirPrefetchWaitRef.current?.();
    souvenirPrefetchWaitRef.current = null;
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
    if (!rawText.trim() || greetingHoldRef.current || handsFreeBlockedRef.current || cinematicHoldsInput(cinematicRef.current)) return;
    // Le micro livre de la parole : le budget de reprise automatique est rendu.
    micRecoveryRef.current.reset(); micGaveUpRef.current = false;
    let text = rawText;
    if (isFinal) {
      if (isProcessingRef.current) return;
      text = withoutRejectedPrefix(text, discardedPrefixRef.current);
      lastTranscriptRef.current = ""; discardedPrefixRef.current = ""; rejectedWordsRef.current = null;
      if (!text.trim()) return;
      endLatencySegment(sttLatencySegmentRef.current); sttLatencySegmentRef.current = null;
      setUserSubtitle(text); void processTurn(text); return;
    }
    const changed = recognizedWordsChanged(lastTranscriptRef.current, text);
    if (isProcessingRef.current) {
      const newWords = withoutRejectedPrefix(text, lastTranscriptRef.current);
      // The end of the sentence just answered, before any of the reply was heard: it goes back to its turn.
      const continues = changed && continuesUnheardTurn({ heardText: newWords, settings,
        replyHeard: audioStateRef.current !== "max_thinking" || conversationRef.current.at(-1)?.role !== "user",
        voiceSinceDecision: Number.isFinite(lastVoicedAtRef.current) });
      const refused = () => {
        if (changed) rejectedWordsRef.current = { text, at: performance.now() };
        lastTranscriptRef.current = text;
      };
      const acoustic = settings.interruptionStrategy === "acoustic_confirmed" && detectorRef.current && streamedVoiceRef.current?.reversibleOutput;
      if (continues) {
        acousticRef.current?.reset();
        interruptCharacter();
      } else if (acoustic) {
        if (!acousticRef.current?.transcript(text, performance.now())) { refused(); return; }
        discardedPrefixRef.current = text.endsWith(confirmedTextRef.current) ? text.slice(0, text.length - confirmedTextRef.current.length) : "";
        text = confirmedTextRef.current;
      } else {
        if (!shouldBargeIn(text, lastCharacterTextRef.current, settings)) { refused(); return; }
        interruptCharacter();
      }
      rejectedWordsRef.current = null;
    } else {
      // A new sentence after the reply: words refused well before it are not its beginning.
      if (changed) {
        discardedPrefixRef.current ||= staleRejectedWords(rejectedWordsRef.current, performance.now());
        rejectedWordsRef.current = null;
      }
      text = withoutRejectedPrefix(text, discardedPrefixRef.current);
    }
    lastTranscriptRef.current = rawText;
    if (text.trim()) souvenirPrefetchTextRef.current = text;
    if (!changed || !text.trim()) return;
    if (!inputTelemetryRef.current) beginInputTelemetry("hands_free");
    setUserSubtitle(text); setAudioState("user_speaking");
    // Words delivered while the turn is being finalised end the same spoken block: the early search is kept,
    // the turn compares it with its own. Otherwise, other words mean it no longer asks the right question.
    const finalizing = handsFreeFinalizingRef.current;
    if (!finalizing) {
      souvenirPrefetchWaitRef.current?.();
      souvenirPrefetchWaitRef.current = null;
      if (handsFreeTimerRef.current) souvenirPrefetchRef.current?.cancel("text_changed"); else souvenirPrefetchRef.current?.reset();
    }
    if (handsFreeTimerRef.current) window.clearTimeout(handsFreeTimerRef.current);
    const endDelayMs = endOfSpeechDelayMs(text, settings);
    const wordsAt = performance.now();
    handsFreeWordsAtRef.current = wordsAt; handsFreeWordsTextRef.current = text;
    const step = endOfTurnStep({ now: wordsAt, text, settings, detector: detectorRef.current !== null,
      voiceActive: acousticVoiceRef.current, voiceEndAt: lastVoicedAtRef.current - SPEECH_HANGOVER_MS, wordsAt });
    handsFreeTimerRef.current = window.setTimeout(() => void finalizeHandsFreeUtterance(), "waitMs" in step ? step.waitMs : 0);
    if (finalizing) return;
    // The detector and the service settle the phrase on silence: nothing is searched on a provisional text.
    if (detectorRef.current && sttRef.current?.requestPhraseSoFar) { souvenirPrefetchRef.current?.note("voice_active"); return; }
    // Same lead before the decision whether or not the sentence sounds unfinished; never while the voice is heard.
    souvenirPrefetchWaitRef.current = startAfterSilence(
      SOUVENIR_PREFETCH_STABLE_MS + Math.max(0, endDelayMs - settings.endOfSpeechMs),
      () => acousticVoiceRef.current ? 0 : performance.now() - lastVoicedAtRef.current,
      () => { souvenirPrefetchWaitRef.current = null; startSouvenirPrefetchRef.current(); },
      (reason) => souvenirPrefetchRef.current?.note(reason));
  };

  startSouvenirPrefetchRef.current = () => {
    const context = activeCharacterContextRef.current;
    const sid = sessionIdRef.current;
    if (!sid || isProcessingRef.current || endedRef.current || handsFreeBlockedRef.current || !handsFreeListeningRef.current) {
      souvenirPrefetchRef.current?.note("busy"); return;
    }
    if (!context || context.characterKey !== activeCharacterRef.current) {
      souvenirPrefetchRef.current?.note("no_context"); return;
    }
    try {
      const latest = souvenirPrefetchTextRef.current;
      const continued = continueCancelledPlayerTurn(conversationRef.current, cancelledPlayerTurnRef.current, latest);
      souvenirPrefetchRef.current?.start(buildLiveSouvenirSearch({
        conversationHistory: sliceConversationForCharacter(continued?.messages ?? conversationRef.current, activeCharacterRef.current),
        userMessage: continued?.text ?? latest, characterContext: context }), sid);
    } catch { souvenirPrefetchRef.current?.note("build_error"); /* the turn searches as usual */ }
  };

  phraseAskRef.current = () => {
    if (isProcessingRef.current || handsFreeFinalizingRef.current || !sttRef.current?.requestPhraseSoFar) return;
    souvenirPrefetchRef.current?.note("awaiting_phrase");
    sttRef.current.requestPhraseSoFar();
  };

  phraseSoFarRef.current = () => {
    // No turn open or closing: the answer belongs to nothing the player is saying.
    if (handsFreeTimerRef.current === null && !handsFreeFinalizingRef.current) return;
    if (acousticVoiceRef.current) { souvenirPrefetchRef.current?.note("voice_active"); return; }
    startSouvenirPrefetchRef.current();
  };

  // `trigger`: who opens the microphone (telemetry only). The button passes "player", the automatic opening
  // "auto"; every re-opening after a video, a comment or a lost microphone keeps the default "rearm".
  const handleToggleHandsFree = useCallback(async (trigger: MicOpenTrigger = "rearm") => {
    if (endedRef.current || openingPendingRef.current) return;
    closeMicSilent();
    const opening = ++handsFreeOpeningRef.current;
    if (handsFreeListeningRef.current) {
      handsFreeStartingRef.current = false;
      setMicOpening(false);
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
    setMicOpening(true);
    // The greeting keeps its own audio state while the microphone opens beside it.
    const showMicState = (next: "idle" | "mic_starting") => { if (!greetingHoldRef.current) setAudioState(next); };
    // One automatic attempt per call: any opening, failed or not, counts as it.
    autoOpenMemoryRef.current = noteMicOpened(autoOpenMemoryRef.current, currentCall(conversationRef.current)?.callStart?.id ?? null);
    beginInputTelemetry("hands_free", trigger);
    try {
      initialStream = navigator.mediaDevices?.getUserMedia(micConstraints({
        echoCancellation: true, noiseSuppression: true, autoGainControl: true,
      }));
      initialStream?.catch(() => { /* handled by createSTT */ });
      showMicState("mic_starting");
      setUserSubtitle("");
      handsFreeListeningRef.current = true;
      const stt = await createSTT(initialStream);
      stt.setManualMode(true); // application-owned end of speech
      if (greetingHoldRef.current) stt.pause();
      const stream = stt.getStream?.();
      micLevelRef.current = new MicLevelTracker();
      micSilentSinceRef.current = null;
      if (stream) {
        // Always listening for voice: in text mode it only gates the end of speech.
        const detector = await createLocalSpeechDetector(stream, (voiced, at) => {
          if (sttRef.current !== stt || !handsFreeListeningRef.current || handsFreeBlockedRef.current || greetingHoldRef.current
            || cinematicHoldsInput(cinematicRef.current)) return;
          acousticVoiceRef.current = voiced;
          if (voiced) lastVoicedAtRef.current = at;
          voiceStopRef.current?.signal(voiced, at);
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
        }, (rms, speechLike) => { if (sttRef.current === stt) noteMicLevelRef.current(rms, speechLike); }).catch(() => null);
        if (sttRef.current !== stt || endedRef.current) { detector?.stop(); return; }
        detectorRef.current = detector;

      }
      preloadRescueRef.current(activeCharacterRef.current, activeVoiceIdRef.current ?? undefined, activeTTSProviderIdRef.current ?? undefined);
      setHandsFreeListening(true);
      if (!isProcessingRef.current) showMicState("idle");
      trackEvent("prd4_hands_free_started", { session_id: sessionIdRef.current, trigger, ...handsFreeSettingsRef.current });
    } catch (err) {
      void initialStream?.then((stream) => stream.getTracks().forEach((track) => track.stop())).catch(() => {});
      if (err instanceof Error && err.name === "StaleCaptureError") {
        // Capture remplacée pendant son ouverture (changement de tour, transfert…) :
        // sans micro et sans relance en attente, la reprise doit être reprogrammée.
        if (handsFreeOpeningRef.current === opening && !endedRef.current && handsFreeListeningRef.current && !sttRef.current && !handsFreeNeedsRearmRef.current) {
          handsFreeListeningRef.current = false;
          setHandsFreeListening(false);
          scheduleMicRecoveryRef.current("stale_capture");
        }
        return;
      }
      const micError = describeMicStartError(err);
      inputTelemetryRef.current?.captureError({ kind: micError.kind, name: micError.name, message: micError.message });
      finishInputTelemetry("failed");
      trackEvent("prd4_mic_start_failed", { session_id: sessionIdRef.current, mode: "hands_free", trigger, kind: micError.kind, error_name: micError.name });
      console.warn("[PRD4] hands-free start failed:", err);
      handsFreeListeningRef.current = false;
      setHandsFreeListening(false);
      teardownSTT();
      incrementPttError();
      showMicState("idle");
      // Une réouverture automatique qui échoue est retentée avant d'alerter le joueur.
      // A refused permission or a browser without capture will not recover by itself.
      if (micRecoveryRef.current.attempts === 0 || micError.kind === "permission" || micError.kind === "unsupported") {
        toast({ title: sessionUiText(micError.titleKey), description: sessionUiText(micError.descriptionKey), variant: "destructive" });
      } else scheduleMicRecoveryRef.current("rearm_failed");
    } finally {
      if (handsFreeOpeningRef.current === opening) { handsFreeStartingRef.current = false; setMicOpening(false); }
    }
  }, [closeMicSilent, beginInputTelemetry, createSTT, finishInputTelemetry, incrementPttError, setAudioState, teardownSTT]);

  rearmHandsFreeRef.current = () => handleToggleHandsFree("rearm");

  noteMicLevelRef.current = (rms, speechLike) => {
    const tracker = micLevelRef.current;
    tracker.push(rms, speechLike);
    inputTelemetryRef.current?.micLevel(tracker.verdict);
    if (tracker.verdict !== "silent") {
      closeMicSilent();
      return;
    }
    const now = performance.now();
    micSilentSinceRef.current ??= now;
    const callId = currentCall(conversationRef.current)?.callStart?.id ?? null;
    if (now - micSilentSinceRef.current < MIC_SILENT_NOTICE_MS || micSilentShownCallRef.current === callId) return;
    micSilentShownCallRef.current = callId;
    setMicVerified(false);
    micSilentVisibleRef.current = true;
    setMicSilent(true);
    trackEvent("prd4_mic_silent", { session_id: sessionIdRef.current });
  };
  /** Another microphone chosen during the call: the capture is reopened on it. */
  const switchCallMic = () => {
    closeMicSilent();
    // A video or a comment holds the microphone: it reopens on the new one afterwards.
    if (handsFreeBlockedRef.current || cinematicHoldsInput(cinematicRef.current)) return;
    micSilentShownCallRef.current = null; // the new one is checked too
    micRecoveryRef.current.reset(); micGaveUpRef.current = false;
    if (handsFreeListeningRef.current) void handleToggleHandsFree("player");
    void handleToggleHandsFree("player");
  };

  // Micro ouvert d'office (C1, lot 1): once per call, as soon as it starts, when nothing holds the microphone.
  useEffect(() => {
    const inCall = state.phase === "conversation_max" && !endedRef.current;
    const held = conversationMicHold({ videoPlaying: Boolean(activeVideo), inConversation: state.phase === "conversation_max", commentOpen: commentActive }).blocked
      || cinematicHoldsInput(cinematic);
    if (!shouldAutoOpenMic({
      handsFree: handsFreeEnabled, inCall, callId: currentCall(conversationRef.current)?.callStart?.id ?? null,
      openingPending, held,
      listeningOrStarting: handsFreeListening || handsFreeListeningRef.current || handsFreeStartingRef.current || handsFreeNeedsRearmRef.current,
      memory: autoOpenMemoryRef.current,
    })) return;
    micRecoveryRef.current.reset(); micGaveUpRef.current = false;
    void handleToggleHandsFree("auto");
  }, [activeVideo, cinematic, commentActive, handleToggleHandsFree, handsFreeEnabled, handsFreeListening, openingPending, state.phase]);

  scheduleMicRecoveryRef.current = (reason: string) => {
    if (endedRef.current) return false;
    if (micRecoveryTimerRef.current) return true;
    const delay = micRecoveryRef.current.next();
    if (delay === null) {
      if (!micGaveUpRef.current) {
        micGaveUpRef.current = true;
        trackEvent("prd4_mic_recovery_failed", { session_id: sessionIdRef.current, reason });
        toast({ title: sessionUiText("notice.micReactivateTitle"), description: sessionUiText("notice.micCutText"), variant: "destructive" });
      }
      return false;
    }
    trackEvent("prd4_mic_recovery", { session_id: sessionIdRef.current, reason, attempt: micRecoveryRef.current.attempts, delay_ms: delay });
    setUserSubtitle(sessionUiText("notice.micReconnecting"));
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
      clearPendingCallClose(sid); updateCallSaveIssue(null); return;
    }
    if (!canApplyPendingClose(expected, pending)) throw new HandoffConflictError();
    const history = closedCallHistory(conversationRef.current, pending);
    const saved = await writeOwnHandoffSnapshot(expected,
      freshCallState(expected, expected.active_character, pending.callId), history);
    if (generation !== callGenerationRef.current || sid !== sessionIdRef.current) return;
    handoffSnapshotRef.current = saved;
    conversationRef.current = history;
    clearPendingCallClose(sid);
    updateCallSaveIssue(null);
    void appendExperienceEvent({ sessionId: sid, eventKey: `call-closed:${pending.callId}`,
      eventType: 'call_closed', character: expected.active_character, orchestrationVersionId: saved.orchestration_version_id,
      payload: { callId: pending.callId, reason: pending.reason, abrupt: pending.abrupt === true, remainingSeconds: pending.remainingSeconds,
        durationSeconds: Math.max(0, Math.floor((pending.at - (currentCall(history)?.callStart?.startedAt ?? pending.at)) / 1000)) } });
  }, [updateCallSaveIssue]);

  const retryClosedCall = useCallback(() => {
    if (closeWriteRef.current) return;
    const write = persistClosedCall().catch(error => {
      updateCallSaveIssue(error instanceof HandoffConflictError ? sessionUiText("notice.sessionChangedReload")
        : sessionUiText("notice.closeNotSavedRetry"));
    }).finally(() => { if (closeWriteRef.current === write) closeWriteRef.current = null; });
    closeWriteRef.current = write;
  }, [persistClosedCall, updateCallSaveIssue]);

  // « Terminer l'appel », the call shortcut and the ringing screen's hang-up. Only a call the player was in
  // (conversation screen) can end abruptly: hanging up while it rings, the timer, a reload or the network never do.
  const handleHangUp = useCallback(() => {
    if (endedRef.current) return;
    flushCommentRef.current("hangup"); // lot 3: the words already dictated are kept
    closeOkRef.current = true;
    endedRef.current = true; // retire all async owners before stopping providers
    const remaining = timerRef.current.pause();
    const snapshot = handoffSnapshotRef.current;
    const call = currentCall(conversationRef.current);
    // Read before cleanup: only the player's committed sentences count, never a late reply.
    const abrupt = phaseRef.current === 'conversation_max'
      && selectIsAbruptCallLeave(callStateFromHistory(conversationRef.current), farewellPhrasesRef.current);
    cleanupAudio();
    setActiveVideo(null);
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
      reason: 'user_hangup', abrupt, revision: parseHandoffState(snapshot?.pending_handoff)?.revision ?? null };
    try { if (!openingCommit) savePendingCallClose(sid, close); }
    catch { closeOkRef.current = false; updateCallSaveIssue(sessionUiText("notice.localSaveUnavailable")); return; }
    updateCallSaveIssue(sessionUiText("notice.savingClose"));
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
      closeOkRef.current = false;
      if (generation !== callGenerationRef.current || sid !== sessionIdRef.current) return;
      updateCallSaveIssue(error instanceof HandoffConflictError ? sessionUiText("notice.sessionChangedReload")
        : sessionUiText("notice.closeNotSavedRetry"));
    }).finally(() => { if (closeWriteRef.current === write) closeWriteRef.current = null; });
    closeWriteRef.current = write;
  }, [cleanupAudio, persistClosedCall, setAudioState, setPhase, updateCallSaveIssue]);

  // Call shortcut: computed once per call, when the exchange threshold is first reached.
  const refreshCallShortcut = useCallback(() => {
    const sid = sessionIdRef.current;
    const character = activeCharacterRef.current;
    const history = conversationRef.current;
    const callId = currentCall(history)?.callStart?.id ?? null;
    const threshold = callShortcutThresholdRef.current;
    if (!sid || !callId || endedRef.current || shortcutCallIdRef.current === callId) return;
    if (completedCallExchanges(history, character) < threshold) return;
    shortcutCallIdRef.current = callId;
    const generation = callGenerationRef.current;
    void (async () => {
      const [runtime, ...readiness] = await Promise.all([
        fetchPinnedDirectorRuntime(sid),
        ...CALLABLE_CHARACTERS.map(candidate => getCharacterRuntimeReadiness(candidate).catch(() => null)),
      ]);
      if (endedRef.current || generation !== callGenerationRef.current || sessionIdRef.current !== sid) return;
      setShortcutTargets(callShortcutTargets({
        current: character, history: conversationRef.current, threshold,
        activeCharacters: runtime.config?.activeCharacters,
        readiness: Object.fromEntries(CALLABLE_CHARACTERS.map((candidate, index) => [candidate, readiness[index]])),
      }));
    })().catch(() => { if (shortcutCallIdRef.current === callId) shortcutCallIdRef.current = null; });
  }, []);
  useEffect(() => {
    if (state.phase === 'conversation_max') refreshCallShortcut();
  }, [refreshCallShortcut, state.conversationLog, state.phase, state.selectedCharacter]);
  refreshCallShortcutRef.current = refreshCallShortcut;

  // A click closes this call exactly like « Terminer l'appel », then goes through the chosen character's call screen.
  const selectCharacterRef = useRef(handleSelectCharacter);
  selectCharacterRef.current = handleSelectCharacter;
  const handleCallShortcut = useCallback((target: RuntimeCharacter) => {
    if (endedRef.current || !shortcutTargets.includes(target)) return;
    handleHangUp();
    void (async () => {
      await closeWriteRef.current?.catch(() => undefined);
      // A failed close leaves its message on the grid; the player retries there.
      if (!closeOkRef.current) return;
      const profile = await getCharacterRuntimeReadiness(target).catch(() => null);
      selectCharacterRef.current(target, profile);
    })();
  }, [handleHangUp, shortcutTargets]);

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
      const ticket = gridPreparationRef.current ?? startGridPreparation();
      try {
        await withTimeout("grid_call_room", ticket.ready,
          Math.max(avatarSettingsRef.current.fallbackTimeoutMs, avatarConnectBudgetMs(avatarSettingsRef.current)));
      } catch (error) {
        if (!current()) return;
        // Too slow: the call goes on in voice, a room still opening closes by itself.
        ticket.expired = true;
        const seat = await (ticket.seat ?? acquireConversationSeat(sid, false));
        if (!current()) { if (!ticket.seat) void releaseConversationSeat("abandoned_before_answer"); return; }
        if (seatCallMode(seat, "tts").busy) ticket.busy = seat;
        else {
          callVideoRecordRef.current ??= startCallVideoRecord({ sessionId: sid, character: target, provider: null });
          await activateTTSFallback(error instanceof Error ? error.message : String(error));
        }
      }
      if (!current()) return;
      if (ticket.busy) {
        trackEvent("prd4_seat_refused", { session_id: sid, character: target, reason: ticket.busy.reason, occupancy: ticket.busy.occupancy });
        endedRef.current = true;
        gridCallRef.current = false;
        setBusyLine({ sessionId: sid, retryAfterSeconds: ticket.busy.retryAfterSeconds });
        setPhase("line_busy");
        return;
      }
      const [snapshot, profile, runtime] = await withTimeout('grid_call', Promise.all([
        readHandoffSnapshot(sid), getCharacterRuntimeProfile(target), fetchPinnedDirectorRuntime(sid),
      ]), HANDOFF_DEPENDENCY_TIMEOUT_MS);
      if (!current()) return;
      const time = callTime(snapshot.conversation_log);
      const context = toCharacterExecutionContext(profile);
      if (!profile?.enabled || !profile.ready || !context || !runtime.config?.activeCharacters.includes(target)
        || runtime.versionId !== snapshot.orchestration_version_id) throw new Error(sessionUiText("notice.characterNotInExperience"));
      if (!time?.paused || readPendingCallClose(sid)) throw new HandoffConflictError();
      if (time.remainingSeconds <= 0) { void finalizeAndEnd('timeout_configured_duration'); return; }
      const call = newCall(time.configuredDurationSeconds, time.remainingSeconds);
      if (getSessionLocale() !== DEFAULT_LOCALE) await loadCharacterLines();
      if (!current()) return;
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
      gmCarryOverRef.current = gmCarryOverReducer(gmCarryOverRef.current, { type: 'call_opened' }); pendingPostVideoContextRef.current = null;
      addMessage(opening); setUserSubtitle(''); setMaxSubtitle(text);
      holdForGreeting(controller);
      // Committed now: the live avatar needs its <video> element before its first line.
      flushSync(() => setPhase('conversation_max'));
      setAudioState(responseOutputRef.current?.mode === 'streaming_avatar' ? 'max_thinking' : 'max_speaking');
      timerRef.current.reset(time.remainingSeconds); timerRef.current.start();
      void appendExperienceEvent({ sessionId: sid, eventKey: `call-opened:${call.id}`, eventType: 'call_opened',
        character: target, orchestrationVersionId: saved.orchestration_version_id,
        payload: { callId: call.id, source: 'grid', remainingSeconds: time.remainingSeconds,
          returning: hasSpokenWithCharacter(snapshot.conversation_log, target) } });
      activeOutputControllerRef.current = controller;
      const output = await renderResponseText(text, { turnId, turnIndex, characterKey: target,
        voiceId: profile.ttsVoiceId ?? undefined, providerId: asTTSProviderId(profile.ttsProvider) ?? undefined,
        signal: controller.signal, cacheOpening: true });
      // Said: the player is heard at once, without waiting for the save below.
      releaseGreeting(controller);
      if (!current()) return;
      opening.delivery = greetingDelivery(turnId, turnIndex, target, text, output);
      handoffSnapshotRef.current = await writeHandoffSnapshot(saved, next, undefined, history, controller.signal);
      if (!current()) return;
      setAudioState('idle');
      if (output.status !== 'played') toast({ title: sessionUiText("notice.voiceTitle"), description: sessionUiText("notice.callOpenText"), variant: 'destructive' });
    } catch (error) {
      if (!current()) return;
      if (committed) {
        setAudioState('idle');
        toast({ title: sessionUiText("notice.openSaveCheckTitle"), description: sessionUiText("notice.reloadBeforeText"), variant: 'destructive' });
      } else {
        openingCommitRef.current = null;
        cleanupAudio(); endedRef.current = true; timerRef.current.pause(); setPhase('character_select');
        toast({ title: sessionUiText("notice.callUnavailableTitle"), description: playerErrorText(error, sessionUiText), variant: 'destructive' });
      }
    } finally {
      releaseGreeting(controller);
      if (initialGreetingRef.current === controller) initialGreetingRef.current = null;
      if (activeOutputControllerRef.current === controller) activeOutputControllerRef.current = null;
      gridSelectionLockRef.current = false;
    }
  };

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
  const ownQuestionnaireContext = useMemo(() => {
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
  // An empty session opened only to answer: the answers are about the last real conversation (C10).
  const [conversationalContext, setConversationalContext] = useState<ConversationalSessionContext | null>(null);
  useEffect(() => {
    setConversationalContext(null);
    if (!ownQuestionnaireContext) return;
    let active = true;
    void resolveQuestionnaireContext(ownQuestionnaireContext).then((context) => { if (active) setConversationalContext(context); });
    return () => { active = false; };
  }, [ownQuestionnaireContext]);
  // Back-office questions, read once at the opening (cached or default ones when the database is slow).
  const [conversationalQuestions, setConversationalQuestions] = useState<(QuestionnaireQuestionsSettings & { videoPlan: VideoQuestion[] }) | null>(null);
  useEffect(() => {
    setConversationalQuestions(null);
    if (!conversationalContext) return;
    let active = true;
    void withTimeout("questionnaire questions", loadQuestionnaireQuestionsSettingsFromDB(), 2000)
      .catch(() => getQuestionnaireQuestionsSettings())
      // Non-French session: the questions are shown in its language (lot M8); French is untouched.
      .then(async (settings) => {
        const locale = getSessionLocale();
        const sid = conversationalContext.session_id;
        // Same list as `session_context.cinematics`: film extracts and cinematics, each once.
        // The videos of this page are not those of an earlier conversation: no question about them there.
        const watched = conversationalContext.filled_from_session_id ? [] : watchedVideosRef.current;
        const seen: SeenVideo[] = watched.map((video) => ({
          id: video.id,
          partial: conversationalContext.cinematics.find((entry) => entry.id === video.id)?.partial ?? video.partial,
          confidence: video.confidence ?? null,
          rating: liveRatingRef.current.scoreFor(`${sid}:${video.turn ?? "na"}:${video.id}`),
        }));
        const [facts] = await Promise.all([
          // Slow or unreadable catalogue: the videos are named by their place in the call only.
          seen.length && settings.videoQuestions
            ? withTimeout("questionnaire videos", getVideoTriggersCached(), 2000).catch(() => [])
            : Promise.resolve([]),
          locale !== DEFAULT_LOCALE ? loadQuestionnaireLines(locale) : Promise.resolve(),
        ]);
        return {
          ...localizeQuestionnaireQuestions(questionsForSeenVideos(settings, seen.length), locale),
          videoPlan: planVideoQuestions({ count: settings.videoQuestions, seen, facts, locale }),
        };
      })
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
          const result = await saveConversationalQuestionnaire(sessionIdRef.current, data, ownQuestionnaireContext ?? undefined);
          // The Notion row already exists (« En cours »): mark it « Complété »
          // unless the payload itself is invalid.
          if (result.saved === true || (result.saved === false && result.reason !== "invalid")) void conversationalSync()?.push(result.data ?? data);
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
    [setPhase, requestNews, conversationalSync, ownQuestionnaireContext],
  );

  const handleRestart = useCallback(() => {
    cleanupAudio();
    reset();
    setTechnicalExpiresAt(null); updateCallSaveIssue(null);
    setNewsletterRequested(false);
    gridSelectionLockRef.current = false; gridCallRef.current = false;
    closeWriteRef.current = null; openingCommitRef.current = null;
    introductionReviewRef.current = false;
    setUserSubtitle("");
    setMaxSubtitle("");
    sessionIdRef.current = null;
    setUsageSession(null);
    conversationRef.current = [];
    turnLatenciesRef.current = [];
    sessionDurationRef.current = 0;
    triggeredVideoIdsRef.current = [];
    watchedVideosRef.current = [];
    lastExtractTurnRef.current = -Infinity;
    extractMetaRef.current = null;
    pendingPostVideoContextRef.current = null;
    gmCarryOverRef.current = gmCarryOverReducer(gmCarryOverRef.current, { type: "session_reset" });
    activeCharacterRef.current = "max";
    activeCharacterContextRef.current = null;
    activeVoiceIdRef.current = null;
    activeTTSProviderIdRef.current = null;
    handoffSnapshotRef.current = null;
    setShortcutTargets([]); shortcutCallIdRef.current = null;

    startingCharacterRef.current = "max";
    callModeRef.current = { mode: "tts", avatarFallback: false };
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
  }, [cleanupAudio, reset, updateCallSaveIssue]);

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
        { ...watchedVideoFrom(activeVideo, cinematicMetaRef.current?.turnIndex ?? null, skipped,
          extractMeta && activeVideo.dialogue === "spoken" ? { transcription: activeVideo.transcription } : undefined),
          confidence: cinematicMetaRef.current?.confidence ?? null });
    }
    if (extractMetaRef.current?.videoId === activeVideo.id) extractMetaRef.current = null;
    const visibleMs = transition.startedAt == null ? null : Math.round(performance.now() - transition.startedAt);
    const mediaDurationMs = cinematicPlayerRef.current?.getMediaDurationMs() ?? null;
    trackEvent("prd4_video_completed", {
      session_id: sessionIdRef.current,
      video_id: activeVideo.id,
      skipped,
      outcome,
      played_ms: visibleMs,
      media_duration_ms: mediaDurationMs,
    });
    if (sessionIdRef.current) void appendExperienceEvent({
      sessionId: sessionIdRef.current,
      eventKey: `cinematic-${skipped ? "skipped" : "completed"}:${activeVideo.id}`,
      eventType: skipped ? "cinematic_skipped" : "cinematic_completed",
      character: activeCharacterRef.current,
      payload: { videoId: activeVideo.id, skipped, outcome, presentation: "interrupt", visibleMs, mediaDurationMs },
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
          onResume={() => withMicReady(handleResumeCall)}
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
    case "film_card":
      screen = (
        <FilmCardScreen
          answer={state.hasSeenFilm === "vu" ? "vu" : "pas_vu"}
          onContinue={() => leaveFilmCard("character_select")}
          onBack={filmCardReview ? undefined : () => leaveFilmCard("film_question")}
        />
      );
      break;
    case "transition_max":
      screen = <TransitionScreen onContinue={handleAnswered} />;
      break;
    case "character_select":
      screen = (
        <>
        {callSaveIssue ? <div role="status" className="fixed top-4 left-4 right-4 z-50 rounded bg-background p-4 text-center">
          <p>{callSaveIssue}</p>
          <button className="underline" onClick={retryClosedCall}>{sessionUiText("notice.retryClose")}</button>
        </div> : null}
        <CharacterSelectScreen
          sessionId={sessionIdRef.current}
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
      screen = <CallingMaxScreen handsFree={handsFreeEnabled} character={startingCharacterRef.current} situation={selectedEncounterFrameRef.current} portraitUrl={activePortraitUrl} onAnswered={handleAnswered}
        // Ava can be refused when she picks up (the Game Master list): the player must be able to go back.
        onHangUp={gridCallRef.current || needsExperienceProof(startingCharacterRef.current) ? handleHangUp : undefined} />;
      break;
    case "line_busy":
      screen = busyLine ? (
        <LineBusyScreen
          key={busyLine.sessionId}
          character={startingCharacterRef.current}
          portraitUrl={activePortraitUrl}
          retryAfterSeconds={busyLine.retryAfterSeconds}
          checkLine={() => checkConversationLine(busyLine.sessionId)}
          onCall={() => handleSelectCharacter(startingCharacterRef.current, selectedProfileRef.current)}
          onBack={() => setPhase("character_select")}
        />
      ) : null;
      break;
    case "conversation_max":
      screen = (
        <>
          {!activeVideo?.video_url ? (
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
              openingPending={openingPending}
              micOpening={micOpening}
              onToggleHandsFree={() => {
                micRecoveryRef.current.reset(); micGaveUpRef.current = false;
                // The player's own cut holds until the next call.
                if (handsFreeListeningRef.current) autoOpenMemoryRef.current = noteMicCutByPlayer(autoOpenMemoryRef.current, currentCall(conversationRef.current)?.callStart?.id ?? null);
                void handleToggleHandsFree("player");
              }}
              onHangUp={handleHangUp}
              streamingAvatarActive={streamingAvatarActive}
              streamingAvatarState={streamingAvatarState}
              attachAvatarMedia={attachAvatarMedia}
              avatarVideoFit={avatarVideoFit}
              avatarCharacter={avatarRoomCharacter}
              activeCharacter={state.selectedCharacter}
              portraitUrl={activePortraitUrl}
              shortcutCharacters={shortcutTargets}
              onCallCharacter={handleCallShortcut}
              inputHeld={cinematicHoldsInput(cinematic) || (handsFreeEnabled && greetingHeld)}
              cinematicAnnounced={cinematicAnnounced}
              onIgnoreCinematic={() => dispatchCinematicRef.current({ type: "skip" })}
              cinematicOverlay={cinematicOverlayVisible(cinematic)}
              whoIsWho={whoIsWho}
            />
          ) : null}
          <LatencyOverlay enabled={latencyOverlayEnabled} segments={latencySegments} currentTurn={latencyCurrentTurn} />
        </>
      );
      break;
    case "end_session":
      screen = null; // transient: the layout effect above moves on before paint
      break;
    case "questionnaire":
      screen = ownQuestionnaireContext ? (conversationalContext && conversationalQuestions &&
        <ConversationalQuestionnaire
          questions={conversationalQuestions.questions}
          complementary={conversationalQuestions}
          videoQuestions={conversationalQuestions.videoPlan}
          sessionContext={conversationalContext}
          requestFollowUp={requestQuestionnaireFollowUp}
          requestScore={(request, signal) => requestQuestionnaireScore(request, ownQuestionnaireContext.session_id, signal)}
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
  // Closing (cinematics lot 1): the element keeps playing while it fades and its sound ramps down.
  const overlayFading = cinematicOverlayFading(cinematic);
  const overlayActive = state.phase === "conversation_max" && (cinematicOverlayActive(cinematic) || overlayFading)
    && cinematic.phase !== "idle" && Boolean(cinematic.video.video_url);
  const overlayHidden = overlayActive && cinematic.phase === "overlay_waiting";
  const overlayVideoUrl = overlayActive ? cinematic.video.video_url : null;
  const cinematicVideoUrl = interludeActive && activeVideo?.video_url
    ? activeVideo.video_url
    : overlayVideoUrl ?? preloadCinematicUrl ?? teaserVideoUrl(selectedLocale);
  const endOverlayVideo = (outcome: "completed" | "error") => dispatchCinematicRef.current({ type: "video_ended", outcome });
  const testModeShown = cinematicTestMode && state.phase === "conversation_max";
  const ratingTarget = testModeShown
    ? liveRatingTarget({ testMode: true, sessionId: sessionIdRef.current, cinematic, meta: cinematicMetaRef.current })
    : null;
  if (ratingTarget && turnCinematicRef.current?.videoId !== ratingTarget.videoId) {
    // Kept for a comment given after the video ended, in the same turn (lot 3).
    turnCinematicRef.current = { turnIndex: ratingTarget.turnIndex, videoId: ratingTarget.videoId, extract: ratingTarget.nature === "extract", positionMs: null };
  }
  // Told moment lot 4: a video that left the screen without a score can still be rated, the last one first.
  if (ratingTarget && cinematic.phase !== "idle") liveRatingRef.current.noteShowing(ratingTarget, cinematic.video.title);
  const pendingRatings = testModeShown && !ratingTarget ? liveRatingRef.current.pending(sessionIdRef.current) : [];
  const lateRating = pendingRatings[0] ?? null;
  const rateCinematic = (score: CinematicRatingScore) => {
    const sid = sessionIdRef.current;
    if (sid && lateRating) {
      if (liveRatingRef.current.rateLate({ sessionId: sid, target: lateRating.target, score, log: state.conversationLog })) setLiveRatingTick((tick) => tick + 1);
      return;
    }
    if (!sid || !ratingTarget) return;
    // Read at tap time: the current target guards a tap that lands after the video ended.
    const current = liveRatingTarget({ testMode: cinematicTestMode, sessionId: sid, cinematic: cinematicRef.current, meta: cinematicMetaRef.current });
    const row = liveRatingRef.current.rate({ sessionId: sid, target: ratingTarget, current, score,
      positionMs: cinematicPlayerRef.current?.getCurrentTimeMs() ?? null, log: state.conversationLog });
    if (row) setLiveRatingTick((tick) => tick + 1);
  };

  return (
    <>
      {/* A single persistent native element is used for every cinematic. The
          initial "Commencer" gesture authorizes audible playback on this exact
          element; later videos only replace its HLS source. */}
      <GumletVideoPlayer
        ref={cinematicPlayerRef}
        videoUrl={cinematicVideoUrl}
        prewarmed={overlayActive
          && cinematicPrewarmRef.current.status(cinematic.video.id, cinematic.decidedAt).state === "warm"}
        onComplete={interludeActive ? () => finishActiveVideo("completed") : overlayActive ? () => endOverlayVideo("completed") : handleTeaserContinue}
        onSkip={interludeActive ? () => finishActiveVideo("skipped") : handleTeaserSkip}
        onError={interludeActive ? () => finishActiveVideo("error") : overlayActive ? () => endOverlayVideo("error") : undefined}
        onReady={teaserActive || state.phase === "welcome" ? () => setTeaserPlayerReady(true) : undefined}
        onPlaying={overlayActive ? () => dispatchCinematicRef.current({ type: "media_started", at: performance.now() }) : undefined}
        active={cinematicActive || overlayActive}
        muted={overlayHidden
          || cinematicSilencedOnPhone(getDeviceClass(), videoTriggerSettingsRef.current.MUTE_CINEMATICS_ON_SMARTPHONE, overlayActive || interludeActive)}
        volume={overlayActive ? overlayVideoVolume(videoTriggerSettingsRef.current.OVERLAY_VIDEO_GAIN_DB) : 1}
        allowFullscreen={!overlayActive}
        fadeOutMs={overlayActive && overlayFading ? CINEMATIC_OVERLAY_CLOSE_MS : 0}
        startBufferDeadline={cinematic.phase === "overlay_waiting" ? overlayStartBufferDeadline(cinematic.decidedAt, overlayDeadlineMs) : null}
        showSkip={teaserActive || (interludeActive && cinematic.phase === "playing")}
        touchFirst={touchFirst}
        videoMode={effectiveSmartphoneVideoMode(getDeviceClass(), videoTriggerSettingsRef.current.SMARTPHONE_VIDEO_MODE)}
        panStart={smartphonePanStartFrom(videoTriggerSettingsRef.current.SMARTPHONE_PAN_START)}
      />
      {/* Lot M3b: every player screen reads its texts in the session language. */}
      <UiTextProvider locale={selectedLocale} environmentId={getRuntimeContext().environmentId}>
        {screen}
        {micGate ? <MicGate error={micGate.error} onRetry={micGate.retry} onBack={leaveMicGate} /> : null}
        {micSilent && state.phase === "conversation_max" && handsFreeListening && !activeVideo && !commentActive && !cinematicHoldsInput(cinematic)
          ? <MicSilentNotice current={streamMicId(sttRef.current?.getStream?.())} onPick={switchCallMic} onClose={closeMicSilent} /> : null}
      </UiTextProvider>
      <CinematicLiveRating
        active={testModeShown}
        rating={ratingTarget != null}
        extract={ratingTarget?.nature === "extract"}
        selected={liveRatingRef.current.scoreFor(ratingTarget?.showingKey)}
        onRate={rateCinematic}
        onComment={openComment}
        commentOpen={commentActive}
        late={lateRating ? { title: lateRating.title, extract: lateRating.target.nature === "extract", others: pendingRatings.length - 1 } : null}
        onDismissLate={lateRating ? () => { liveRatingRef.current.dismiss(lateRating.target.showingKey); setLiveRatingTick((tick) => tick + 1); } : undefined}
      />
      {testModeShown && comment ? (
        <CinematicCommentPanel
          phase={comment.phase}
          choice={comment.choice}
          text={comment.text}
          partial={commentDictation.partial}
          error={commentDictation.error}
          hasVideo={Boolean(comment.context.videoId)}
          extract={comment.context.extract === true}
          onChoice={(choice) => setComment((current) => current ? { ...current, choice } : current)}
          onText={(text) => setComment((current) => current ? { ...current, text } : current)}
          onSave={() => void saveCurrentComment()}
          onCancel={cancelComment}
          onRetryMic={() => { commentDictation.enable(); void commentDictation.listen(); }}
        />
      ) : null}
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

import type { RuntimeCharacter } from "./conversationMemory";
export type GamePhase =
  | "welcome"
  | "ab_choice"
  | "onboarding_a"
  | "onboarding_b"
  | "intro_video"
  | "character_select"
  | "ringing"
  | "conversation"
  | "video_trigger"
  | "gate"
  | "game_over"
  | "questionnaire"
  | "thanks";

// ============================================================================
// PRD4 — Nouveau parcours (mai 2026)
// La machine à états ExperiencePhase coexiste avec GamePhase le temps de la
// migration. Voir docs/plan_prd4_implementation.md
// ============================================================================

export type ExperiencePhase =
  | "welcome"
  | "film_question"
  | "film_card"
  | "teaser"
  | "volunteer_briefing"
  | "character_select"
  | "calling_max"
  | "line_busy"
  | "posture_capture"
  | "transition_max"
  | "conversation_max"
  | "end_session"
  | "questionnaire"
  | "thanks";

export type ProximityLevel =
  | "proche"
  | "connu"
  | "institutionnel"
  | "inconnu"
  | "menaçant";

export interface UserRoleProfile {
  raw_input: string;
  summary_for_user: string;
  summary_for_max: string;
  relationship_to_family: string;
  age: string;
  gender: string;
  proximity_level: string;
  intent: string;
  created_by_system: boolean;
  created_at: string;
}

export type FilmAnswer = "vu" | "pas_vu" | "rappel";

export type UserPostureMode = "voice" | "surprise";

export interface UserPosture {
  raw: string;
  mode: UserPostureMode;
}

export interface ExperienceState {
  phase: ExperiencePhase;
  hasSeenFilm: FilmAnswer | null;
  teaserSeen: boolean;
  teaserSkipped: boolean;
  userRoleProfile: UserRoleProfile | null;
  userPosture: UserPosture | null;
  selectedCharacter: RuntimeCharacter;
  conversationLog: ConversationMessage[];
  turnCount: number;
  pttErrors: number;
  audioState: AudioState;
  endReason: string | null;
}

export type OnboardingVariant = "A" | "B";
export type VoiceModality = "micro_ouvert" | "push_to_talk";

export type AudioState = "idle" | "mic_starting" | "user_speaking" | "user_finalizing" | "max_thinking" | "max_speaking";

export interface VideoTrigger {
  id: string;
  title: string;
  type: "intro" | "interlude" | "mid_conversation";
  themes: string[];
  /** Texte d'attente joué pendant la transition (legacy, optionnel). */
  placeholder_text?: string;
  priority: number;
  transition_style: string;
  /** Contexte injecté dans Max après la vidéo pour qu'il puisse y faire référence. */
  post_video_context: string | null;
  /** Synonyme `Contexte` (Notion). Identique à `post_video_context`. */
  context?: string | null;
  /** Description objective de ce qui se passe dans la vidéo (utile au GM pour décider). */
  description?: string | null;
  duration_seconds?: number;
  video_url?: string | null;
  /** ID Notion source (présent si la vidéo provient de la base Vidéos AVA). */
  notion_id?: string | null;
}

export interface GameState {
  phase: GamePhase;
  trustLevel: number;
  triggeredIds: string[];
  questionCount: number;
  audioState: AudioState;
  conversationLog: ConversationMessage[];
  gameOverReason: string | null;
  currentTrigger: VideoTrigger | null;
  variant: OnboardingVariant | null;
  voiceModality: VoiceModality | null;
  character: string;
}

export interface ConversationMessage {
  delivery?: import("@/services/responseDelivery").ResponseDeliveryReceipt;
  role: "user" | RuntimeCharacter;
  content: string;
  timestamp: number;
  /** Character whose isolated conversation this turn belongs to. */
  spokenWith?: RuntimeCharacter;
  /** Factual provenance of an executed phone transfer; contains no private speech. */
  callStart?: import('@/services/callCycle').CallStart;
  callClose?: import('@/services/callCycle').CallClose;
  callTransfer?: { from: RuntimeCharacter; returning: boolean };
  /** Anti-hallucination validation trace, only present on Max messages that went through the validator. */
  validation?: ConversationValidationTrace;
  /** Per-step latency timings (ms) and last blocker, only on Max messages. */
  pipeline?: ConversationPipelineTimings;
  /** Si le Game Master pre-turn est tombé en fallback, on garde la raison pour debug. */
  gmFallback?: GameMasterFallbackInfo | null;
  /** Labels GM (thèmes/sujets/intentions) — attachés au message utilisateur après évaluation post-turn. */
  labels?: PRD4TurnLabels | null;
}

/** Labels conversationnels produits par le GM PRD4 après chaque tour (≤4 au total, vides si pas évident). */
export interface PRD4TurnLabels {
  themes: string[];
  topics: string[];
  intentions: string[];
  /** Closed lists from the video vocabulary. Absent on logs written before lot 2. */
  emotions?: string[];
  stakes?: string[];
}

/** Souvenirs lot 1 — what the character received at this turn, without any prompt text. */
export interface PromptSectionsDigest {
  variant: string;
  systemChars: number;
  limitChars: number;
  sections: Array<{ key: string; chars: number; included: boolean; truncated?: boolean; reason?: string }>;
  /** Ids of the souvenirs sent whole (optimized_v3). */
  souvenirs?: string[];
  /** References (« max:J-1.11 ») of those souvenirs, in search rank order. Absent on older turns. */
  souvenirRefs?: string[];
  /** Budget warning codes (souvenirs_evinces, memoire_evincee, canon_evince…). */
  warnings?: string[];
}

export interface ConversationPipelineTimings {
  /** Souvenirs lot 1 — sections and souvenirs actually sent to the character. */
  prompt?: PromptSectionsDigest;
  stt_ms?: number;
  /** Explicit STT service finalization latency. Old Gamilab `stt_ms` values may include user speaking time. */
  stt_service_ms?: number;
  rag_ms?: number;
  gm_pre_ms?: number;
  max_ms?: number;
  validator_ms?: number;
  /** TTS latency until audio playback starts. Playback duration is tracked separately in voice telemetry. */
  tts_ms?: number;
  /** Explicit TTS service latency for new sessions. Old `tts_ms` values may include full audio playback. */
  tts_first_playback_ms?: number;
  /** Video render → provider speech start, or elapsed wait before a failed attempt. Includes provider TTS. */
  video_ms?: number;
  video_status?: import("@/services/streamingAvatar/types").VideoLatencyObservation["status"];
  gm_post_ms?: number;
  /** GM post-tour runs after playback and never contributes to player wait. */
  gm_post_status?: "executed" | "failed" | "invalid" | "not_measured";
  total_ms?: number;
  /** Event used as the start of the user-perceived wait. */
  latency_origin?: "ptt_finalized" | "transcript_final" | "text_submitted" | "legacy_service_sum";
  /** Whether a real playback callback was observed for the first sound. */
  first_sound_status?: "measured" | "failed" | "not_measured";
  /** Step name flagged as the bottleneck/blocker for this turn, or null if all steps OK. */
  blocker?: string | null;
  /** The model asked to hang up (`[END_CALL]`, removed from the reply). Technical trace: nothing ends the call. */
  end_call_signal?: true;
  /** Optional non-sensitive service metadata per latency segment. */
  segmentServices?: Record<string, {
    serviceProvider?: string;
    serviceName?: string;
    model?: string;
    mode?: string;
    endpointType?: string;
  }>;
}

export interface MaxTurnKnowledgeContext {
  allowedFacts?: string[];
  activeMemories?: string[];
  hypotheses?: string[];
  forbiddenTopics?: string[];
  blockedAssertions?: string[];
}

export interface MaxConstraintCheckResult {
  compliant: boolean;
  summary: string;
  violations: string[];
  safe_points: string[];
}

export type GameMasterFallbackKind =
  | "timeout"
  | "no_json"
  | "llm_error"
  | "orchestrator_error";

export interface GameMasterFallbackInfo {
  kind: GameMasterFallbackKind;
  reason: string;
  /** ms écoulés avant fallback (utile pour timeout) */
  elapsed_ms?: number;
  /** Seuil de timeout configuré au moment du fallback (ms) */
  timeout_ms?: number;
  /** Modèle LLM utilisé pour le pre-turn quand le fallback s'est déclenché */
  model?: string;
  /** Extrait du message d'erreur brut (200 premiers caractères) — utile pour llm_error / orchestrator_error */
  error_excerpt?: string;
}

export interface GameMasterTurnBrief {
  response_mode: string;
  openness_level: number;
  emotional_state: string;
  conversation_goal: string;
  reveal_budget: number;
  allowed_knowledge: string[];
  forbidden_topics: string[];
  blocked_assertions: string[];
  style_instructions: string[];
  trigger_hint: string | null;
  notes: string;
  /** Présent uniquement si le brief vient d'un fail-soft (timeout, parsing JSON, erreur LLM…) */
  fallback?: GameMasterFallbackInfo | null;
}

export interface GameMasterResponse {
  trust_delta: number;
  trigger_video_id: string | null;
  game_over: boolean;
  game_over_reason: string | null;
  gate_reached: boolean;
  moderation_flag: boolean;
  notes: string;
}

export interface ConversationValidationTrace {
  attempts: number;
  regenerated: boolean;
  finalStatus: "passed" | "fallback";
  reports: Array<{
    attempt: number;
    response: string;
    compliant: boolean;
    summary: string;
    violations: string[];
    safe_points: string[];
  }>;
}

export interface ConversationPipelineTrace {
  updatedAt?: string;
  userMessage?: string;
  ragContext?: string;
  preTurnBrief?: GameMasterTurnBrief;
  finalResponse?: string;
  validation?: ConversationValidationTrace;
}

export type {
  ConversationTurnTraceRow,
  ConversationTurnTrace,
  ConversationTurnTraceV1,
  ConversationTurnTraceV2,
  LLMCallDiagnosticTrace,
  LLMCallDiagnosticTraceV2,
  MaxPromptAssemblyTrace,
  TraceTextReference,
  TraceMessage,
} from "./conversationTrace";

export type {
  ConversationDepth,
  ConversationMemoryDelta,
  ConversationMemoryItem,
  ConversationMemoryV1,
  ConversationRelationshipState,
  CharacterMemoryItemV2,
  CharacterScopedMemory,
  RuntimeCharacter,
} from "./conversationMemory";

export type {
  CharacterRelationshipPolicy,
  RelationshipEvidence,
  RelationshipState,
  RelationshipStateProposal,
  RelationshipTier,
  RelationshipTopicRule,
  RelationshipTransitionAudit,
  TopicOpenness,
  TurnRelationshipDirective,
} from "./relationship";

export interface QuestionnaireData {
  // 1 — Global
  experience_rating: number;
  experience_word: string;
  nps: number;
  // 2 — Game Master (onboarding & cadrage)
  gm_clarity: number;             // 1-5 — clarté du cadrage
  gm_role_understood: "oui" | "non" | "partiellement";
  gm_immersion_intro: number;     // 1-5
  // 3A — Variante A (co-création)
  a_cocreation_engaged?: number;  // 1-5
  a_cocreation_natural?: number;  // 1-5
  a_cocreation_freeform?: string;
  // 3B — Variante B (narrateur omniscient)
  b_narrator_immersive?: number;  // 1-5
  b_narrator_freeform?: string;
  // 4 — Voix & modalité
  voice_naturalness: number;      // 1-5 voix Max
  voice_gm_naturalness: number;   // 1-5 voix GM
  voice_modality_comfort: number; // 1-5 confort modalité reçue
  // sous-bloc PTT (uniquement si push_to_talk)
  ptt_button_clear?: number;      // 1-5
  ptt_release_issues?: "aucun" | "parfois" | "souvent";
  // 5 — Latence détail
  latency_perceived: "fluide" | "acceptable" | "genante";
  latency_moments?: string;
  // 6 — Immersion / mécanique (legacy)
  immersion_story: number;
  immersion_natural: number;
  mechanic_listening: number;
  mechanic_latency: "pas_du_tout" | "un_peu" | "beaucoup";
  narration_understood: "oui" | "non" | "partiellement";
  narration_continue: number;
  value_pay: "oui" | "non" | "peut_etre";
  value_price: string;
  value_format: string;
  open_feedback: string;
  // 7 — Contact
  contact_name: string;
  contact_email: string;
  opt_in_feedback: boolean;
  opt_in_updates: boolean;
}

export interface Settings {
  TIMEOUT_SECONDS: number;
  LLM_MODEL: string;
  TTS_VOICE_ID: string;
  RAG_TOP_K: number;
  VIDEO_PLACEHOLDER_DURATION: number;
  DEEPGRAM_LANGUAGE: string;
}

/** PRD4 — évaluation post-tour produite après chaque réponse du personnage actif. */
export interface PRD4PostTurnEvaluation {
  engagement_delta: number;
  confusion_detected: boolean;
  role_usage_quality: "low" | "medium" | "high" | "unknown";
  topics_covered: string[];
  transition_recommended: boolean;
  cinematic_hint: string | null;
  next_turn_guidance: string;
  /** État de parole proposé pour le prochain tour (nom exact de la fiche, null si aucun). */
  next_speech_state?: string | null;
  /** État de parole déclaré par le personnage dans son en-tête privé ce tour. */
  speech_state_played?: string | null;
  speech_rugosite?: number;
  speech_settings_version?: string | null;
  speech_relationship_tier?: "contact" | "link" | "trust" | null;
  speech_hope_arc_stage?: "contact" | "link" | "trust" | null;
  end_recommended: boolean;
  moderation_flag: boolean;
  notes: string;
  /** ID du trigger vidéo à jouer après la réponse du personnage (null si aucun). */
  trigger_video_id?: string | null;
  /** Labels conversationnels extraits du message utilisateur (max 4 total). */
  labels?: PRD4TurnLabels | null;
  /** Renseignés côté client après l'appel LLM. */
  turn_index?: number;
  latency_ms?: number;
  model?: string;
  prompt_version?: string | null;
  max_tokens?: number;
  created_at?: string;
  /** Distinguishes a valid GM result from a parse failure or runtime failure. */
  execution_status?: "executed" | "invalid" | "failed" | "skipped";
  /** Technical classification kept separate from the parent voice-turn status. */
  execution_reason?:
    | "executed"
    | "parent_aborted"
    | "client_timeout"
    | "http_error"
    | "invalid_json"
    | "incomplete_schema"
    | "relationship_invalid"
    | "persistence_failed"
    | "runtime_error"
    /** GM mode "off": the post-turn GM was deliberately not called. */
    | "gm_off";
  /** Bounded technical metadata only: no raw response, quotes or transcript. */
  validation_issues?: Array<{
    code: "json_unreadable" | "json_syntax_restored" | "example_topic_ignored" | "schema_incomplete" | "unknown_speech_state"
      /** Historical codes of the removed character passage; still present in old session events. */
      | "handoff_assessment_missing" | "handoff_assessment_invalid" | "handoff_proof_rejected"
      | "handoff_proof_recovered"
      | import("@/services/characterState").StateDeltaIssue;
    missing_fields?: string[];
    reason?: string;
    /** json_unreadable only: bounded shape of the output, never its text. */
    output_shape?: import("@/agents/gmJsonOutput").GmOutputShape;
    finish_reason?: string | null;
    output_chars?: number;
    completion_tokens?: number | null;
  }>;
  /** Personnage du tour, attribué par le runtime et jamais par le modèle. */
  character_key?: RuntimeCharacter;
  /** Delta mémoire produit dans le même appel GM, sans appel LLM supplémentaire. */
  memory_delta?: import("./conversationMemory").ConversationMemoryDelta | null;
  /** État persistant obtenu après fusion optimiste du delta. */
  memory_after?: import("./conversationMemory").ConversationMemoryV1 | null;
  /** Décision relationnelle acceptée ou refusée par le moteur déterministe. */
  relationship_transition?: import("./relationship").RelationshipTransitionAudit | null;
  /** Structured Experience Director action. The deterministic guard may replace it with none. */
  action?: DirectorAction;
  /** Historical: no longer produced (the character passage was removed); old session events may carry it. */
  player_switch_request?: {
    targetCharacter: RuntimeCharacter;
    stance: "accept" | "object" | "defer";
  } | null;
  /** Historical: no longer produced (the character passage was removed); old session events may carry it. */
  handoff_assessment?: unknown;
  orchestration_version_id?: string | null;
  /** Configuration publiée qui a produit cette décision, pour les garde-fous runtime. */
  orchestration_config?: ExperienceDirectorConfig | null;
  /**
   * GM speech guidance switch of the pinned version: "off" means next_turn_guidance
   * and next_speech_state were logged but not sent to the character. Absent = on.
   */
  speech_guidance?: "on" | "off";
  /** GM mode of the pinned version (off / light / full). Absent on entries logged before lot C. */
  gm_mode?: GmMode;
  /** Exact text the GM handed to the character for THIS turn (from the previous post-turn). */
  injected?: GmInjectedToCharacter;
  /** Lot D — state radar the character played with at THIS turn (null/absent: no state profile). */
  character_state_used?: import("@/services/characterState").StateLevels | null;
  /** Lot D — state after the validated GM delta, applied from the next turn. */
  character_state_after?: import("@/services/characterState").StateLevels | null;
  /** Lot D — signed changes actually applied after step and bounds. */
  character_state_applied?: Partial<Record<import("@/services/characterState").StateAxis, number>> | null;
}

export type GmMode = "off" | "light" | "full";

export interface GmInjectedToCharacter {
  /** Guidance string injected into the character prompt; empty when nothing was sent. */
  text: string;
  /** GM proposed speech state sent to the character, if any. */
  speechState: string | null;
  /** Topics already covered, sent with the guidance. */
  topicsCovered: string[];
}

export type PriorityKey = "narrative_continuity" | "player_engagement" | "safety" | "pace";
export type PriorityLevel = 0 | 1 | 2 | 3;
export type PriorityLevels = Record<PriorityKey, PriorityLevel>;

export interface ExperienceDirectorEditorConfig {
  tone: "discreet" | "balanced" | "directive";
  guidanceLength: "short" | "balanced" | "detailed";
  /**
   * Analysis priorities as 0–3 levels (0 ignored, 1 light, 2 normal, 3 top
   * priority). Safety is floored at 1. Replaces the legacy `priorities` list.
   */
  priorityLevels: PriorityLevels;
  allowCinematics: boolean;
  /**
   * How much the GM acts on the call, fixed for the session (pinned version).
   * full = everything (historical behaviour); light = the GM runs but its speech
   * guidance (advice, speech state, covered topics) is not sent to the character;
   * off = no post-turn GM call at all. Absent = full. The legacy boolean
   * `speechGuidance: false` is read as light.
   */
  gmMode: GmMode;
  /**
   * Time cues in the character prompt (elapsed time, turn, start/middle/end
   * phase). `false` removes them. Absent = true (historical behaviour).
   */
  characterTimeCues: boolean;
  customInstructions: string;
  /** Enjeux, promesse et règles méta du projet, rédigés dans l'app (remplace la fiche Notion GM). */
  projectContext: string;
  /** Questions narratives encore non tranchées, signalées au GM comme à traiter prudemment. */
  openQuestions: string[];
  guardrails: ExperienceDirectorGuardrails;
}

export interface ExperienceDirectorGuardrails {
  /** Faux statut revendiqué (policier, psychologue…) : le GM ajoute une consigne au tour suivant. */
  falseStatusGuidance: boolean;
  /** Tolérance avant recadrage puis proposition de fin d'appel quand la conversation déraille. */
  derailTolerance: "low" | "medium" | "high";
  /** Vitesse à laquelle le personnage s'ouvre au fil de l'appel. */
  opennessPace: "slow" | "balanced" | "fast";
}

/** Cadre commun (rôle bénévole, parcours, posture) partagé par GM et personnages. */
export interface ExperienceFrameConfig {
  /** Désactivé = comportement historique, aucun bloc injecté. */
  enabled: boolean;
  frameText: string;
  exposureSeen: string;
  exposureUnseen: string;
  posture: "reserved" | "open";
  postureNotes: string;
  /**
   * Lot F: règle d'expérience (pas un fait de personnage) « l'appel attendu a lieu maintenant »,
   * envoyée au personnage et au GM même quand le cadre est désactivé. Vide = rien n'est envoyé.
   */
  callPresentText: string;
}

export interface ExperienceDirectorConfig {
  schemaVersion: 1 | 2;
  directorTimeoutMs: number;
  editor: ExperienceDirectorEditorConfig;
  frame?: ExperienceFrameConfig;
  /** Sous-ensemble des personnages actifs du registre. Absent = tous les actifs. */
  activeCharacters?: string[];
}

export type DirectorAction =
  | { type: "none" }
  | { type: "cinematic"; videoId: string; reason: string; confidence: number }
  | { type: "end"; reason: string };

export interface ExperienceDirectorDecisionV1 {
  labels: PRD4TurnLabels;
  nextTurnGuidance: string | null;
  memoryDelta: import("./conversationMemory").ConversationMemoryDelta | null;
  action: DirectorAction;
}

// ============================================================================
// PRD4 §14 — Nouveau questionnaire (mai 2026)
// ============================================================================

export interface QuestionnairePRD4Answers {
  q1_film_seen: "oui" | "non";
  q2_teaser_helpful: number | null; // 1-5, null si teaser non vu
  q3_role_clarity: number;
  q4_role_summary_accuracy: number;
  q5_ptt_clarity: number;
  q6_max_used_role: number;
  q7_max_credible: number;
  q8_want_other_characters: number;
  q8b_next_character_wanted: "emma" | "ava" | "leo" | "max" | "aucun";
  q9_duration_feeling: "trop_court" | "juste" | "trop_long";
  q10_open_feedback: string;
  contact_email: string;
  opt_in_updates: boolean;
  opt_in_feedback: boolean;
}

export interface QuestionnairePRD4Technical {
  session_id: string | null;
  submitted_at: string;
  duration_seconds: number;
  teaser_seen: boolean;
  teaser_skipped: boolean;
  role_profile: UserRoleProfile | null;
  active_character: string;
  turn_count: number;
  avg_latency_ms: number | null;
  max_latency_ms: number | null;
  ptt_errors: number;
  transcript_available: boolean;
  ava_start_variant?: string | null;
  has_seen_film?: string | null;
  user_posture_raw?: string | null;
  user_posture_mode?: string | null;
  onboarding_duration_ms?: number | null;
}

export interface QuestionnairePRD4Data {
  version: "prd4";
  answers: QuestionnairePRD4Answers;
  technical: QuestionnairePRD4Technical;
}

// ============================================================================
// Questionnaire conversationnel de fin d'expérience (plan du 8 novembre 2026)
// ============================================================================

/**
 * `conversational-v2` steps 1–6 (task « Mise à jour questionnaire », lot 1).
 * The first five are the radar axes; `wrap_up` (Bilan) stays off the radar.
 */
export type ConversationalDimensionKey =
  | "start_role"
  | "interface"
  | "characters"
  | "immersion"
  | "technical"
  | "wrap_up";

/** 1–5 confirmed by the participant; `null` = not rated, never a default value. */
export type ConversationalScore = 1 | 2 | 3 | 4 | 5 | null;

export interface DimensionAnswer {
  /** Question text as displayed. */
  question: string;
  /** Validated transcript of the answer. */
  answer: string;
  follow_up: { question: string; answer: string } | null;
  /**
   * Questions really asked about videos seen (contextual lot 1), in order. When stored, `follow_up` also carries them
   * (`withVideoFollowUp`), so the admin, the exports and Notion read them without a new column.
   */
  video_questions?: Array<{ video_id: string; reason: "doubtful" | "worked"; question: string; answer: string }>;
  score: ConversationalScore;
  /**
   * How the validated score was given: tapped, a spoken score confirmed, the
   * model's proposal confirmed (✓) or adjusted (− / +). `null` = not rated.
   */
  score_source: "touch" | "voice_confirmed" | "ai_confirmed" | "ai_adjusted" | null;
  /** Typed comment on the score, no longer asked since v2 lot 7: kept to read older answers. */
  score_comment?: string | null;
  /** Score proposed by the model before validation (« … note IA »), kept apart to measure corrections. */
  ai_score: ConversationalScore;
  /** Model confidence 0–1 for `ai_score`; null when nothing was inferred. */
  ai_confidence: number | null;
}

/** Quick choices (steps 0 and 6). Values are the exact Notion option names. */
export type ConversationalAgeRange = "< 18" | "18–25" | "26–35" | "36–50" | "51–65" | "65+";
export type ConversationalFamiliarity = "Jamais" | "Parfois" | "Souvent";
export type ConversationalDurationFeeling = "Trop court" | "Juste" | "Trop long";

export interface ConversationalQuickChoices {
  /** Step 0. */
  age: ConversationalAgeRange | null;
  familiarity: ConversationalFamiliarity | null;
  /** Step 6. */
  duration: ConversationalDurationFeeling | null;
  /** « Recommanderiez-vous l'expérience à un proche ? » 1–5, null = not answered. */
  recommendation: ConversationalScore;
  /** The former step 7 (« Usage et suite », removed on 30.11.2026): only present on older answers. */
  usage_contexts?: string[];
  global_opinion?: string | null;
  willing_to_pay?: string | null;
  amount?: string | null;
  last_word?: string | null;
}

/** Facts known from the session itself: never asked as questions. */
export interface ConversationalSessionContext {
  session_id: string | null;
  /** Set when the answers were given from a later, empty session: `session_id` is then the conversation they are about. */
  filled_from_session_id?: string;
  film: FilmAnswer | null;
  teaser: { seen: boolean; skipped: boolean };
  starting_character: RuntimeCharacter;
  /** Characters who actually spoke during the session, in first-reply order. */
  characters_called: Array<RuntimeCharacter>;
  /** Every change of speaking character (Max ↔ Emma), in order. */
  handoffs: Array<{ from: RuntimeCharacter; to: RuntimeCharacter; returning: boolean }>;
  /** Cinematics triggered by the director; `partial` when skipped during playback. */
  cinematics: Array<{ id: string; partial: boolean }>;
  duration_seconds: number;
  turn_count: number;
  avg_latency_ms: number | null;
  max_latency_ms: number | null;
  mic_errors: number;
  hands_free: boolean;
  end_reason: string | null;
  device_class: "smartphone" | "tablet" | "desktop";
  call_mode: "streaming_avatar" | "tts";
  /** Avatar video fell back to voice-only during the session. */
  avatar_fallback: boolean;
  role_profile: UserRoleProfile | null;
  posture: UserPosture | null;
  transcript_available: boolean;
}

/**
 * Saved progressively: `in_progress` from the opening (after the privacy
 * notice), updated after each validated answer, `completed` once validated.
 */
export type ConversationalQuestionnaireStatus = "in_progress" | "completed";

/** What is sent while the questionnaire is still open (never stored in `sessions`). */
export interface QuestionnaireConversationalProgress {
  version: "conversational-v2";
  status: "in_progress";
  started_at: string;
  /** Number (0–6) of the last fully validated step; null = none yet (just opened). */
  last_step: number | null;
  dimensions: Record<ConversationalDimensionKey, DimensionAnswer>;
  choices: ConversationalQuickChoices;
  session_context: ConversationalSessionContext;
}

export interface QuestionnaireConversationalData {
  version: "conversational-v2";
  status: "completed";
  started_at: string;
  last_step: number;
  submitted_at: string;
  dimensions: Record<ConversationalDimensionKey, DimensionAnswer>;
  choices: ConversationalQuickChoices;
  summary: { text: string; edited_by_user: boolean; validated_at: string };
  consent: { transcript_storage: true; contact_email?: string; opt_in_updates: boolean; opt_in_feedback: boolean };
  session_context: ConversationalSessionContext;
}

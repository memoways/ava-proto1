/**
 * Conversational end-of-experience questionnaire — data model (lot 1).
 *
 * Plan: docs/plan_questionnaire_conversationnel.md. Everything the session
 * already knows (film, characters called, handoffs, duration, latencies,
 * device, call mode…) is collected here as `session_context` and is never
 * turned into a question. A score is 1–5 confirmed by the participant or
 * `null` (not rated); there is no default score.
 */
import type {
  ConversationalAgeRange,
  ConversationalDimensionKey,
  ConversationalDurationFeeling,
  ConversationalFamiliarity,
  ConversationalPriceRange,
  ConversationalQuickChoices,
  ConversationalUsageContext,
  ConversationalWillingToPay,
  ConversationalScore,
  ConversationalSessionContext,
  ConversationMessage,
  DimensionAnswer,
  FilmAnswer,
  QuestionnaireConversationalData,
  QuestionnaireConversationalProgress,
  UserPosture,
  UserRoleProfile,
} from "@/types";

export const CONVERSATIONAL_VERSION = "conversational-v2" as const;

/** Open steps 1–6 in order; step 0 (profile) and step 7 (usage) are quick choices. */
export const CONVERSATIONAL_DIMENSIONS: readonly ConversationalDimensionKey[] = [
  "start_role",
  "interface",
  "characters",
  "immersion",
  "technical",
  "wrap_up",
];

/** The five radar axes; « Bilan » (`wrap_up`) is kept off the radar. */
export const RADAR_DIMENSIONS: readonly ConversationalDimensionKey[] = [
  "start_role",
  "interface",
  "characters",
  "immersion",
  "technical",
];

/** Steps 0–7: profile, six open steps, usage. */
export const TOTAL_STEPS = 7;

/** Quick-choice options: the exact option names of the Notion base « Questionnaire AVA ». */
export const AGE_OPTIONS: readonly ConversationalAgeRange[] = ["< 18", "18–25", "26–35", "36–50", "51–65", "65+"];
export const FAMILIARITY_OPTIONS: readonly ConversationalFamiliarity[] = ["Jamais", "Parfois", "Souvent"];
export const DURATION_OPTIONS: readonly ConversationalDurationFeeling[] = ["Trop court", "Juste", "Trop long"];
export const USAGE_CONTEXT_OPTIONS: readonly ConversationalUsageContext[] = [
  "Téléphone après le film",
  "Station dédiée en festival",
  "Chez soi",
  "Autre",
];
export const WILLING_TO_PAY_OPTIONS: readonly ConversationalWillingToPay[] = ["Non", "Peut-être", "Oui"];
export const PRICE_OPTIONS: readonly ConversationalPriceRange[] = ["0–5 CHF", "5–15 CHF", "15–30 CHF", "30+ CHF"];

/**
 * « Points à couvrir » per open step (Notion task), most important first. The
 * follow-up only asks about the most important point the answer leaves out.
 */
export const COVERAGE_POINTS: Record<ConversationalDimensionKey, readonly string[]> = {
  start_role: ["contexte apporté par la vidéo d'introduction", "clarté du rôle de bénévole", "utilité du rôle pour entrer dans l'histoire"],
  interface: ["moment d'hésitation ou de blocage", "contrôles et micro intuitifs", "lisibilité des consignes à l'écran"],
  characters: [
    "crédibilité des personnages, avec un exemple",
    "rythme (silences, temps de réponse, coupures de parole)",
    "scènes du film (à-propos, fréquence)",
    "impression de découvrir quelque chose ou de tourner en rond",
  ],
  immersion: ["émotions ressenties", "moment marquant", "malaise éventuel et pourquoi", "oubli de l'IA et ce qu'on en a pensé"],
  technical: ["bugs, blocages et relances de l'expérience", "image et son", "temps de chargement et de réponse"],
  wrap_up: ["ce qui a été le plus aimé", "ce qui a été le moins aimé", "la priorité de correction"],
};

export function emptyQuickChoices(): ConversationalQuickChoices {
  return {
    age: null,
    familiarity: null,
    duration: null,
    recommendation: null,
    usage_contexts: [],
    willing_to_pay: null,
    amount: null,
    last_word: null,
  };
}

/** Keeps only known option names; the amount only when paying is « Peut-être » or « Oui ». */
export function normalizeQuickChoices(value: Partial<ConversationalQuickChoices> | null | undefined): ConversationalQuickChoices {
  const pick = <T extends string>(options: readonly T[], raw: unknown): T | null =>
    typeof raw === "string" && (options as readonly string[]).includes(raw) ? (raw as T) : null;
  const willing = pick(WILLING_TO_PAY_OPTIONS, value?.willing_to_pay);
  const contexts = Array.isArray(value?.usage_contexts)
    ? USAGE_CONTEXT_OPTIONS.filter((option) => value!.usage_contexts!.includes(option))
    : [];
  const lastWord = typeof value?.last_word === "string" ? value.last_word.trim() : "";
  return {
    age: pick(AGE_OPTIONS, value?.age),
    familiarity: pick(FAMILIARITY_OPTIONS, value?.familiarity),
    duration: pick(DURATION_OPTIONS, value?.duration),
    recommendation: normalizeScore(value?.recommendation),
    usage_contexts: contexts,
    willing_to_pay: willing,
    amount: willing === "Peut-être" || willing === "Oui" ? pick(PRICE_OPTIONS, value?.amount) : null,
    last_word: lastWord || null,
  };
}

type SpeakingCharacter = "max" | "emma";

export interface SessionContextInput {
  sessionId: string | null;
  film: FilmAnswer | null;
  teaserSeen: boolean;
  teaserSkipped: boolean;
  startingCharacter: SpeakingCharacter;
  /** Full conversation log (`conversationRef`), the reliable source of who spoke. */
  conversation: readonly ConversationMessage[];
  /** Cinematics actually shown (watched video memory). */
  watchedVideos: ReadonlyArray<{ id: string; partial: boolean }>;
  durationSeconds: number;
  turnLatenciesMs: readonly number[];
  micErrors: number;
  handsFree: boolean;
  endReason: string | null;
  deviceClass: ConversationalSessionContext["device_class"];
  callMode: ConversationalSessionContext["call_mode"];
  avatarFallback: boolean;
  roleProfile: UserRoleProfile | null;
  posture: UserPosture | null;
}

function speakerOf(message: ConversationMessage): SpeakingCharacter | null {
  if (message.role !== "max" && message.role !== "emma") return null;
  return message.content.trim() ? message.role : null;
}

/** Pure: builds the session facts from the experience state and conversation log. */
export function buildSessionContext(input: SessionContextInput): ConversationalSessionContext {
  const charactersCalled: SpeakingCharacter[] = [];
  const handoffs: ConversationalSessionContext["handoffs"] = [];
  let previous: SpeakingCharacter | null = null;
  for (const message of input.conversation) {
    const speaker = speakerOf(message);
    if (!speaker) continue;
    if (previous && speaker !== previous) {
      handoffs.push({ from: previous, to: speaker, returning: charactersCalled.includes(speaker) });
    }
    if (!charactersCalled.includes(speaker)) charactersCalled.push(speaker);
    previous = speaker;
  }

  const latencies = input.turnLatenciesMs.filter((value) => Number.isFinite(value) && value >= 0);
  const cinematics: ConversationalSessionContext["cinematics"] = [];
  for (const video of input.watchedVideos) {
    const existing = cinematics.find((entry) => entry.id === video.id);
    if (existing) existing.partial = existing.partial && video.partial;
    else cinematics.push({ id: video.id, partial: video.partial });
  }

  return {
    session_id: input.sessionId,
    film: input.film,
    teaser: { seen: input.teaserSeen, skipped: input.teaserSkipped },
    starting_character: input.startingCharacter,
    characters_called: charactersCalled,
    handoffs,
    cinematics,
    duration_seconds: Math.max(0, Math.round(input.durationSeconds)),
    turn_count: input.conversation.filter((message) => message.role === "user").length,
    avg_latency_ms: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null,
    max_latency_ms: latencies.length ? Math.max(...latencies) : null,
    mic_errors: Math.max(0, input.micErrors),
    hands_free: input.handsFree,
    end_reason: input.endReason,
    device_class: input.deviceClass,
    call_mode: input.callMode,
    avatar_fallback: input.avatarFallback,
    role_profile: input.roleProfile,
    posture: input.posture,
    transcript_available: input.conversation.length > 0,
  };
}

/** A score is an integer 1–5; anything else (0, 6, 2.5, "", undefined…) is "not rated". */
export function normalizeScore(value: unknown): ConversationalScore {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5
    ? (value as ConversationalScore)
    : null;
}

/**
 * Main open question per step (Notion task « Mise à jour questionnaire »,
 * vouvoiement). The session context is never turned into a question.
 */
export function baseDimensionQuestions(
  _context?: Pick<ConversationalSessionContext, "characters_called">,
): Record<ConversationalDimensionKey, string> {
  return {
    start_role:
      "Racontez-nous vos premières minutes : la vidéo d'introduction vous a-t-elle donné assez de contexte, ni trop ni trop peu ? Et votre rôle de bénévole de la cellule était-il clair, vous a-t-il aidé à entrer dans l'histoire ?",
    interface:
      "Comment s'est passée la prise en main ? Navigation, boutons, micro, consignes à l'écran : qu'est-ce qui était évident, et à quel moment avez-vous hésité ou ne saviez-vous plus quoi faire ?",
    characters:
      "Parlez-nous de vos échanges : les personnages vous ont-ils paru crédibles et cohérents ? Le rythme était-il naturel ? Les souvenirs et scènes du film arrivaient-ils au bon moment ? Aviez-vous l'impression de découvrir quelque chose, ou de tourner en rond ?",
    immersion:
      "Qu'avez-vous ressenti pendant l'expérience ? Un moment vous a-t-il marqué, en bien ou en mal, ou mis mal à l'aise ? Avez-vous parfois oublié que vous parliez à une IA ?",
    technical:
      "Côté technique, quelque chose vous a-t-il gêné ? Un bug, un blocage, une expérience à relancer, l'image ou le son (lèvres, saccades, voix robotique, écho), le temps de réponse des personnages ?",
    wrap_up:
      "Pour finir : ce que vous avez le plus aimé, le moins aimé, et la chose à corriger en priorité ?",
  };
}

export function emptyDimensionAnswer(question: string): DimensionAnswer {
  return {
    question,
    answer: "",
    follow_up: null,
    score: null,
    score_source: null,
    score_comment: null,
    ai_score: null,
    ai_confidence: null,
  };
}

/** Returns the list of problems; an empty list means the payload can be stored. */
export function validateConversationalQuestionnaire(data: QuestionnaireConversationalData): string[] {
  const errors: string[] = [];
  if (data.version !== CONVERSATIONAL_VERSION) errors.push("version");
  if (data.status !== "completed") errors.push("status");
  for (const key of CONVERSATIONAL_DIMENSIONS) {
    const dimension = data.dimensions?.[key];
    if (!dimension) { errors.push(`dimensions.${key}: missing`); continue; }
    if (dimension.score !== null && normalizeScore(dimension.score) === null) errors.push(`dimensions.${key}.score`);
    if (dimension.score === null && dimension.score_source !== null) errors.push(`dimensions.${key}.score_source`);
    if (dimension.score !== null && dimension.score_source === null) errors.push(`dimensions.${key}.score_source`);
    if (dimension.ai_score != null && normalizeScore(dimension.ai_score) === null) errors.push(`dimensions.${key}.ai_score`);
  }
  if (!data.choices) errors.push("choices");
  if (!data.summary?.validated_at) errors.push("summary.validated_at");
  if (data.consent?.transcript_storage !== true) errors.push("consent.transcript_storage");
  if (!data.session_context) errors.push("session_context");
  return errors;
}

/** Dimension scores for the radar: not-rated dimensions are kept apart, never 0. */
export function radarScores(data: QuestionnaireConversationalData): {
  rated: Partial<Record<ConversationalDimensionKey, 1 | 2 | 3 | 4 | 5>>;
  notRated: ConversationalDimensionKey[];
} {
  const rated: Partial<Record<ConversationalDimensionKey, 1 | 2 | 3 | 4 | 5>> = {};
  const notRated: ConversationalDimensionKey[] = [];
  for (const key of RADAR_DIMENSIONS) {
    const score = normalizeScore(data.dimensions[key]?.score);
    if (score === null) notRated.push(key);
    else rated[key] = score;
  }
  return { rated, notRated };
}

/** Only `conversational-v2`: older `conversational-v1` answers keep the generic admin view. */
export function isConversationalQuestionnaire(value: unknown): value is QuestionnaireConversationalData {
  return !!value && typeof value === "object" && (value as { version?: unknown }).version === CONVERSATIONAL_VERSION;
}

/** Number (0–7) of the last validated step, null when none (« Dernière étape »). */
export function lastValidatedStep(step: number | null): number | null {
  if (step === null || !Number.isFinite(step) || step < 0) return null;
  return Math.min(TOTAL_STEPS, Math.floor(step));
}

/** Snapshot sent after each validated answer while the questionnaire is open. */
export function buildProgressQuestionnaire(
  dimensions: Record<ConversationalDimensionKey, DimensionAnswer>,
  context: ConversationalSessionContext,
  startedAt: string,
  lastStep: number | null,
  choices: ConversationalQuickChoices = emptyQuickChoices(),
): QuestionnaireConversationalProgress {
  return {
    version: CONVERSATIONAL_VERSION,
    status: "in_progress",
    started_at: startedAt,
    last_step: lastValidatedStep(lastStep),
    dimensions,
    choices,
    session_context: context,
  };
}

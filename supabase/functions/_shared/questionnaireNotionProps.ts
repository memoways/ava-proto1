/**
 * Pure Notion property mapping for `sync-questionnaire`. Kept free of
 * Deno/network code so Vitest covers it. Base « Questionnaire AVA »
 * 31d62322e595804795cbca5bf679d053, schema cleaned on 27.11.2026: only the
 * columns listed in the task « Mise à jour questionnaire » exist, and the
 * code writes nothing else (no PRD1–3 columns, no replaced PRD4 questions,
 * no conversational-v1 dimension columns). Builders use readable column
 * names; `resolveNotionProperties` turns them into property IDs (lot 6).
 */

function numProp(value: number | undefined | null) {
  return value != null && Number.isFinite(value) ? { number: value } : null;
}
function textProp(value: string | undefined | null) {
  return value ? { rich_text: [{ text: { content: String(value).slice(0, 1900) } }] } : null;
}

interface PRD4AnswersPayload {
  q1_film_seen?: string;
  q2_teaser_helpful?: number | null;
  q3_role_clarity?: number;
  q4_role_summary_accuracy?: number;
  q5_ptt_clarity?: number;
  q5b_ptt_frustration?: number;
  q6_max_used_role?: number;
  q7_max_credible?: number;
  q8_want_other_characters?: number;
  q8b_next_character_wanted?: string;
  q9_duration_feeling?: string;
  q10_open_feedback?: string;
  contact_email?: string;
  opt_in_updates?: boolean;
  opt_in_feedback?: boolean;
  latency_perceived?: string;
  latency_moments?: string;
  moment_marquant?: string;
  feedback_libre?: string;
  ptt_comment?: string;
}

interface PRD4TechnicalPayload {
  submitted_at?: string;
  teaser_seen?: boolean;
  teaser_skipped?: boolean;
  role_profile?: unknown;
  active_character?: string;
  duration_seconds?: number;
  turn_count?: number;
  avg_latency_ms?: number | null;
  max_latency_ms?: number | null;
  ptt_errors?: number;
  user_speech_seconds?: number;
  max_speech_seconds?: number;
  transcript_available?: boolean;
}

interface ConversationalDimensionPayload {
  question?: string;
  answer?: string;
  follow_up?: { question?: string; answer?: string } | null;
  score?: unknown;
  score_source?: string | null;
  score_comment?: string | null;
  ai_score?: unknown;
  ai_confidence?: number | null;
}

interface ConversationalChoicesPayload {
  age?: string | null;
  familiarity?: string | null;
  duration?: string | null;
  recommendation?: unknown;
  usage_contexts?: unknown;
  willing_to_pay?: string | null;
  amount?: string | null;
  last_word?: string | null;
}

interface ConversationalContextPayload {
  film?: string | null;
  teaser?: { seen?: boolean; skipped?: boolean };
  starting_character?: string;
  characters_called?: string[];
  handoffs?: unknown[];
  duration_seconds?: number;
  turn_count?: number;
  avg_latency_ms?: number | null;
  max_latency_ms?: number | null;
  mic_errors?: number;
  end_reason?: string | null;
  device_class?: string;
  call_mode?: string;
  avatar_fallback?: boolean;
  role_profile?: unknown;
  transcript_available?: boolean;
}

interface QuestionnairePayload {
  version?: string;
  /** conversational-v2: `in_progress` while open, `completed` once validated. */
  status?: string;
  started_at?: string;
  last_step?: number;
  answers?: PRD4AnswersPayload;
  technical?: PRD4TechnicalPayload;
  submitted_at?: string;
  dimensions?: Record<string, ConversationalDimensionPayload | undefined>;
  choices?: ConversationalChoicesPayload;
  summary?: { text?: string; edited_by_user?: boolean; validated_at?: string };
  consent?: { contact_email?: string; opt_in_updates?: boolean; opt_in_feedback?: boolean };
  session_context?: ConversationalContextPayload;
}

export interface SyncQuestionnairePayload {
  sessionId?: string;
  questionnaire?: QuestionnairePayload;
  trustLevel?: number;
  durationSeconds?: number;
  gameOverReason?: string | null;
  variant?: string | null;
  voiceModality?: string | null;
}

export type NotionProperties = Record<string, unknown>;

// ============================================================================
// Columns written by property ID (stable when a column is renamed in Notion)
// ============================================================================
/**
 * Readable column name used by the builders → Notion property ID and the
 * names the column had before (lot 6, 29.11.2026: « PRD4 » / « Conv »
 * prefixes removed). At send time `resolveNotionProperties` keys every value
 * by the column's property ID, read in the live schema: a renamed column keeps
 * receiving its values. IDs come from the schema of « Questionnaire AVA »
 * (collection 31d62322-e595-8036-af64-000b1236aaf2); a column without a known
 * ID is found by its current or former name, then written by its ID.
 */
export const QUESTIONNAIRE_COLUMNS: Record<string, { id?: string; formerNames?: string[] }> = {
  "Nom": { id: "title" },
  "Session ID": {},
  "Date soumission": {},
  "Statut questionnaire": { id: "Dn~^" },
  "Dernière étape": {},
  "Version du questionnaire": { id: "g}q{", formerNames: ["Conv Version"] },
  "Âge": { id: "ILcm" },
  "Familiarité interactif": { id: "bR;F" },
  "Démarrage note": {}, "Démarrage note IA": {}, "Démarrage verbatim": {},
  "Interface note": {}, "Interface note IA": {}, "Interface verbatim": {},
  "Personnages note": {}, "Personnages note IA": {}, "Personnages verbatim": {},
  "Immersion note": {}, "Immersion note IA": {}, "Immersion verbatim": {},
  "Technique note": {}, "Technique note IA": {}, "Technique verbatim": {},
  "Global note": {}, "Global note IA": {}, "Bilan verbatim": {},
  "Durée ressentie": { id: "?D;b" },
  "Recommandation": {},
  "Contexte d'usage": { id: "p`ti" },
  "Prêt à payer": { id: "D~|P" },
  "Montant": { id: "FFFU" },
  "Dernier mot": {},
  "Synthèse": { formerNames: ["Conv Synthèse"] },
  "Email": { formerNames: ["PRD4 Email contact"] },
  "Veut des nouvelles": { formerNames: ["PRD4 Être tenu au courant"] },
  "Accepte d'être recontacté": { formerNames: ["PRD4 Contact feedback détaillé"] },
  "Film vu avant": { id: "Chan", formerNames: ["PRD4 A vu le film"] },
  "Rappel du film affiché": { formerNames: ["PRD4 Teaser vu"] },
  "Rappel du film passé": { formerNames: ["PRD4 Teaser skippé"] },
  "Durée de session (s)": { formerNames: ["PRD4 Durée réelle secondes"] },
  "Nombre de répliques": { formerNames: ["PRD4 Nb tours"] },
  "Temps de réponse moyen (ms)": { formerNames: ["PRD4 Latence moyenne ms"] },
  "Temps de réponse max (ms)": { formerNames: ["PRD4 Latence max ms"] },
  "Erreurs micro": { formerNames: ["PRD4 Erreurs PTT"] },
  "Ancien : durée de parole Max (s)": { formerNames: ["PRD4 Durée parole Max s"] },
  "Ancien : durée de parole participant (s)": { formerNames: ["PRD4 Durée parole utilisateur s"] },
  "Transcription disponible": { formerNames: ["PRD4 Transcript disponible"] },
  "Raison de fin": { formerNames: ["PRD4 Raison fin"] },
  "Appareil": { id: "PRtm", formerNames: ["Conv Appareil"] },
  "Mode d'appel": { id: "{woN", formerNames: ["Conv Mode appel"] },
  "Personnages appelés": { id: "[th|", formerNames: ["Conv Personnages appelés"] },
  "Passages Max ↔ Emma": { formerNames: ["Conv Passages"] },
};

/** One column of the live schema (`GET /v1/databases/{id}` → properties). */
export interface NotionSchemaProperty {
  id: string;
  name: string;
}

/** Property ID of a readable column in the live schema, or null if absent. */
export function notionPropertyId(column: string, schema: NotionSchemaProperty[]): string | null {
  const entry = QUESTIONNAIRE_COLUMNS[column];
  if (entry?.id && schema.some((property) => property.id === entry.id)) return entry.id;
  for (const name of [column, ...(entry?.formerNames ?? [])]) {
    const found = schema.find((property) => property.name === name);
    if (found) return found.id;
  }
  return null;
}

export interface ResolvedNotionProperties {
  /** Values keyed by property ID, ready for the Notion API. */
  properties: NotionProperties;
  /** Readable columns absent from the base (not written). */
  skipped: string[];
  /** Readable column → property ID actually used. */
  ids: Record<string, string>;
}

/**
 * Keys the builders' values by property ID. Without a readable schema (fetch
 * failed), falls back to the known ID, else the readable name.
 */
export function resolveNotionProperties(props: NotionProperties, schema: NotionSchemaProperty[] | null): ResolvedNotionProperties {
  const properties: NotionProperties = {};
  const skipped: string[] = [];
  const ids: Record<string, string> = {};
  for (const [column, value] of Object.entries(props)) {
    const id = schema?.length ? notionPropertyId(column, schema) : QUESTIONNAIRE_COLUMNS[column]?.id ?? column;
    if (!id) { skipped.push(column); continue; }
    properties[id] = value;
    ids[column] = id;
  }
  return { properties, skipped, ids };
}

/** Session ID used to find the row again (idempotent upsert). */
export function questionnaireSessionId(payload: SyncQuestionnairePayload): string | null {
  const id = typeof payload?.sessionId === "string" ? payload.sessionId.trim() : "";
  return id || null;
}

function sessionSuffix(sessionId: string | undefined): string {
  return sessionId?.trim().slice(0, 8) || "session";
}

function identityProps(prefix: string, payload: SyncQuestionnairePayload, date: string, title?: string): NotionProperties {
  const { sessionId } = payload;
  const props: NotionProperties = {};
  props["Nom"] = { title: [{ text: { content: title ?? `${prefix} ${sessionSuffix(sessionId)}` } }] };
  const id = textProp(sessionId);
  if (id) props["Session ID"] = id;
  props["Date soumission"] = { date: { start: date } };
  return props;
}

/** Older questionnaires without a version: identification only (their columns are gone). */
export function buildLegacyProps(payload: SyncQuestionnairePayload): NotionProperties {
  return identityProps("Session", payload, new Date().toISOString());
}

// ============================================================================
// PRD4 form — only the columns that still exist
// ============================================================================
const PRD4_DURATION_MAP: Record<string, string> = {
  trop_court: "Trop court",
  juste: "Juste",
  trop_long: "Trop long",
};

export function buildPRD4Props(payload: SyncQuestionnairePayload): NotionProperties {
  const { questionnaire } = payload;
  const a = questionnaire?.answers || {};
  const t = questionnaire?.technical || {};
  const props = identityProps("PRD4", payload, t.submitted_at || new Date().toISOString());
  const set = (key: string, value: unknown) => { if (value != null) props[key] = value; };

  set("Film vu avant", a.q1_film_seen ? { select: { name: a.q1_film_seen === "oui" ? "Oui" : "Non" } } : null);
  set("Rappel du film affiché", { checkbox: !!t.teaser_seen });
  set("Rappel du film passé", { checkbox: !!t.teaser_skipped });
  set(
    "Durée ressentie",
    a.q9_duration_feeling && PRD4_DURATION_MAP[a.q9_duration_feeling]
      ? { select: { name: PRD4_DURATION_MAP[a.q9_duration_feeling] } }
      : null,
  );
  set("Dernier mot", textProp(a.q10_open_feedback));

  if (a.contact_email) props["Email"] = { email: a.contact_email };
  props["Veut des nouvelles"] = { checkbox: !!a.opt_in_updates };
  props["Accepte d'être recontacté"] = { checkbox: !!a.opt_in_feedback };

  set("Durée de session (s)", numProp(t.duration_seconds));
  set("Nombre de répliques", numProp(t.turn_count));
  set("Temps de réponse moyen (ms)", numProp(t.avg_latency_ms));
  set("Temps de réponse max (ms)", numProp(t.max_latency_ms));
  set("Erreurs micro", numProp(t.ptt_errors));
  set("Ancien : durée de parole participant (s)", numProp(t.user_speech_seconds));
  set("Ancien : durée de parole Max (s)", numProp(t.max_speech_seconds));
  set("Transcription disponible", { checkbox: !!t.transcript_available });
  set("Raison de fin", textProp(payload.gameOverReason));
  return props;
}

// ============================================================================
// conversational-v2 mapping (task « Mise à jour questionnaire », lots 1–2)
// ============================================================================
export const CONVERSATIONAL_VERSION_V2 = "conversational-v2";

/** Step key → Notion column prefix (« <prefix> note », « <prefix> note IA »). */
export const CONVERSATIONAL_SCORE_COLUMNS: Record<string, string> = {
  start_role: "Démarrage note",
  interface: "Interface note",
  characters: "Personnages note",
  immersion: "Immersion note",
  technical: "Technique note",
  wrap_up: "Global note",
};
export const CONVERSATIONAL_VERBATIM_COLUMNS: Record<string, string> = {
  start_role: "Démarrage verbatim",
  interface: "Interface verbatim",
  characters: "Personnages verbatim",
  immersion: "Immersion verbatim",
  technical: "Technique verbatim",
  wrap_up: "Bilan verbatim",
};
/** Exact option names of the Notion selects (anything else is not written). */
export const CONVERSATIONAL_CHOICE_OPTIONS = {
  age: ["< 18", "18–25", "26–35", "36–50", "51–65", "65+"],
  familiarity: ["Jamais", "Parfois", "Souvent"],
  duration: ["Trop court", "Juste", "Trop long"],
  usage_contexts: ["Téléphone après le film", "Station dédiée en festival", "Chez soi", "Autre"],
  willing_to_pay: ["Non", "Peut-être", "Oui"],
  amount: ["0–5 CHF", "5–15 CHF", "15–30 CHF", "30+ CHF"],
} as const;

function selectProp(options: readonly string[], value: unknown) {
  return typeof value === "string" && options.includes(value) ? { select: { name: value } } : null;
}

const STATUS_LABELS: Record<string, string> = { in_progress: "En cours", completed: "Complété" };
const DEVICE_LABELS: Record<string, string> = { smartphone: "Smartphone", tablet: "Tablette", desktop: "Desktop" };
const CHARACTER_LABELS: Record<string, string> = { max: "Max", emma: "Emma" };

/** Only an integer 1–5 is a score; null, 0 or anything else leaves the cell empty. */
export function conversationalScore(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
}

/** Notion caps one rich_text item at 2000 characters: split long verbatims. */
function longTextProp(value: string | undefined | null) {
  const text = value?.trim();
  if (!text) return null;
  const chunks: { text: { content: string } }[] = [];
  for (let i = 0; i < text.length && chunks.length < 50; i += 1900) chunks.push({ text: { content: text.slice(i, i + 1900) } });
  return { rich_text: chunks };
}

/** Answer, then « Relance — … » and its answer, then the comment on the score. */
function dimensionVerbatim(d: ConversationalDimensionPayload | undefined): string | null {
  if (!d) return null;
  const parts: string[] = [];
  if (d.answer?.trim()) parts.push(d.answer.trim());
  if (d.follow_up?.answer?.trim()) parts.push(`Relance — ${d.follow_up.question?.trim() ?? ""}\n${d.follow_up.answer.trim()}`);
  if (d.score_comment?.trim()) parts.push(`Note — ${d.score_comment.trim()}`);
  return parts.length ? parts.join("\n\n") : null;
}

function callModeLabel(c: ConversationalContextPayload): string | null {
  if (c.call_mode === "streaming_avatar") return c.avatar_fallback ? "Avatar puis voix (repli)" : "Avatar vidéo";
  if (c.call_mode === "tts") return "Voix seule";
  return null;
}

// ============================================================================
// Readable row title (« Nom »), rebuilt on every progressive update
// ============================================================================
export const CONVERSATIONAL_TITLE_MAX = 100;
const TITLE_SEPARATOR = " · ";

/** « 29.11.2026 14:05 » in Europe/Zurich, or null for an unreadable date. */
export function zurichDateTime(iso: string | undefined | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("fr-CH", {
    timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.day}.${parts.month}.${parts.year} ${parts.hour}:${parts.minute}`;
}

/** Validated global score, else the mean of the validated scores (« moy. 3,5/5 »). */
function titleScore(dims: Record<string, ConversationalDimensionPayload | undefined>): string | null {
  const global = conversationalScore(dims.wrap_up?.score);
  if (global != null) return `Global ${global}/5`;
  const scores = Object.keys(CONVERSATIONAL_SCORE_COLUMNS)
    .map((key) => conversationalScore(dims[key]?.score))
    .filter((value): value is number => value != null);
  if (!scores.length) return null;
  const mean = Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 10) / 10;
  return `moy. ${String(mean).replace(".", ",")}/5`;
}

/**
 * The participant's own words, cleaned for a title: no email, link or phone
 * number (contact never goes in the title), quotes and line breaks removed.
 */
export function titleExcerptSource(text: string | undefined | null): string {
  return (text ?? "")
    .replace(/\S+@\S+/g, " ")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ")
    .replace(/\+?\d[\d\s()./-]{6,}\d/g, " ")
    .replace(/[«»"“”„]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cut on a word boundary and end with « … » when shortened; empty if too little room. */
function truncateWords(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max < 8) return "";
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const base = (space >= max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.!?–-]+$/, "");
  return base ? `${base}…` : "";
}

/**
 * « 29.11.2026 14:05 · En cours · Global 4/5 · Smartphone · 26–35 · « mots du
 * bilan… » · abcdef12 ». Built only from the answers (no model call), at most
 * CONVERSATIONAL_TITLE_MAX characters, always ending with the session suffix.
 */
export function conversationalTitle(payload: SyncQuestionnairePayload): string {
  const q = payload?.questionnaire;
  const dims = q?.dimensions || {};
  const ch = q?.choices || {};
  const c = q?.session_context || {};
  const suffix = sessionSuffix(payload?.sessionId);
  const head = [
    zurichDateTime(q?.started_at) ?? zurichDateTime(q?.submitted_at) ?? "Questionnaire",
    q?.status === "completed" ? null : STATUS_LABELS.in_progress,
    titleScore(dims),
    c.device_class ? DEVICE_LABELS[c.device_class] ?? null : null,
    selectProp(CONVERSATIONAL_CHOICE_OPTIONS.age, ch.age) ? ch.age as string : null,
  ].filter((part): part is string => !!part);

  const fixed = [...head, suffix].join(TITLE_SEPARATOR);
  const source = titleExcerptSource(dims.wrap_up?.answer) || titleExcerptSource(ch.last_word);
  // Room left for « « excerpt » » plus one separator.
  const room = CONVERSATIONAL_TITLE_MAX - fixed.length - TITLE_SEPARATOR.length - 4;
  const excerpt = source ? truncateWords(source, room) : "";
  const parts = excerpt ? [...head, `« ${excerpt} »`, suffix] : [...head, suffix];
  return parts.join(TITLE_SEPARATOR).slice(0, CONVERSATIONAL_TITLE_MAX);
}

export function buildConversationalProps(payload: SyncQuestionnairePayload): NotionProperties {
  const { questionnaire } = payload;
  const c = questionnaire?.session_context || {};
  const dims = questionnaire?.dimensions || {};
  const completed = questionnaire?.status === "completed";
  const date = (completed ? questionnaire?.submitted_at : questionnaire?.started_at) || new Date().toISOString();
  const props = identityProps("Conv", payload, date, conversationalTitle(payload));
  const set = (key: string, value: unknown) => { if (value != null) props[key] = value; };

  // Progress.
  set("Statut questionnaire", { select: { name: STATUS_LABELS[completed ? "completed" : "in_progress"] } });
  // 0 = profile validated; absent (null) = just opened, nothing validated yet.
  const lastStep = typeof questionnaire?.last_step === "number" && Number.isFinite(questionnaire.last_step)
    ? Math.max(0, Math.min(7, Math.round(questionnaire.last_step)))
    : null;
  set("Dernière étape", numProp(lastStep));
  set("Version du questionnaire", { select: { name: CONVERSATIONAL_VERSION_V2 } });

  // Steps 1–6. A null score writes nothing (« non évalué », never 0). The
  // model's proposal goes to « … note IA », apart from the validated score.
  for (const [key, column] of Object.entries(CONVERSATIONAL_SCORE_COLUMNS)) {
    set(column, numProp(conversationalScore(dims[key]?.score)));
    set(`${column} IA`, numProp(conversationalScore(dims[key]?.ai_score)));
    set(CONVERSATIONAL_VERBATIM_COLUMNS[key], longTextProp(dimensionVerbatim(dims[key])));
  }

  // Quick choices (steps 0, 6, 7): exact option names only.
  const ch = questionnaire?.choices || {};
  const opts = CONVERSATIONAL_CHOICE_OPTIONS;
  set("Âge", selectProp(opts.age, ch.age));
  set("Familiarité interactif", selectProp(opts.familiarity, ch.familiarity));
  set("Durée ressentie", selectProp(opts.duration, ch.duration));
  set("Recommandation", numProp(conversationalScore(ch.recommendation)));
  const contexts = Array.isArray(ch.usage_contexts)
    ? opts.usage_contexts.filter((option) => (ch.usage_contexts as unknown[]).includes(option))
    : [];
  if (contexts.length) set("Contexte d'usage", { multi_select: contexts.map((name) => ({ name })) });
  set("Prêt à payer", selectProp(opts.willing_to_pay, ch.willing_to_pay));
  if (ch.willing_to_pay === "Peut-être" || ch.willing_to_pay === "Oui") set("Montant", selectProp(opts.amount, ch.amount));
  set("Dernier mot", longTextProp(ch.last_word));

  // End: validated summary and contact, only once the participant sent it.
  if (completed) {
    const consent = questionnaire?.consent || {};
    set("Synthèse", longTextProp(questionnaire?.summary?.text));
    if (consent.contact_email) props["Email"] = { email: consent.contact_email };
    props["Veut des nouvelles"] = { checkbox: !!consent.opt_in_updates };
    props["Accepte d'être recontacté"] = { checkbox: !!consent.opt_in_feedback };
  }

  // Session facts (automatic, never asked).
  if (c.film === "vu" || c.film === "rappel") set("Film vu avant", { select: { name: "Oui" } });
  else if (c.film === "pas_vu") set("Film vu avant", { select: { name: "Non" } });
  set("Rappel du film affiché", { checkbox: !!c.teaser?.seen });
  set("Rappel du film passé", { checkbox: !!c.teaser?.skipped });
  set("Durée de session (s)", numProp(c.duration_seconds));
  set("Nombre de répliques", numProp(c.turn_count));
  set("Temps de réponse moyen (ms)", numProp(c.avg_latency_ms));
  set("Temps de réponse max (ms)", numProp(c.max_latency_ms));
  set("Erreurs micro", numProp(c.mic_errors));
  set("Transcription disponible", { checkbox: !!c.transcript_available });
  set("Raison de fin", textProp(c.end_reason ?? payload.gameOverReason));
  set("Appareil", c.device_class && DEVICE_LABELS[c.device_class] ? { select: { name: DEVICE_LABELS[c.device_class] } } : null);
  const mode = callModeLabel(c);
  set("Mode d'appel", mode ? { select: { name: mode } } : null);
  const called = (c.characters_called || []).map((id) => CHARACTER_LABELS[id]).filter(Boolean);
  if (called.length) set("Personnages appelés", { multi_select: called.map((name) => ({ name })) });
  if (Array.isArray(c.handoffs)) set("Passages Max ↔ Emma", numProp(c.handoffs.length));

  return props;
}

/** Whether the row is found again by Session ID and updated (progressive save). */
export function isProgressiveQuestionnaire(payload: SyncQuestionnairePayload): boolean {
  return payload?.questionnaire?.version === CONVERSATIONAL_VERSION_V2;
}

/**
 * Version routing: `conversational-v2`, `prd4`, anything else (legacy or the
 * retired `conversational-v1`) → identification only.
 */
export function buildQuestionnaireProps(payload: SyncQuestionnairePayload): NotionProperties {
  const version = payload?.questionnaire?.version;
  if (version === CONVERSATIONAL_VERSION_V2) return buildConversationalProps(payload);
  if (version === "prd4") return buildPRD4Props(payload);
  return buildLegacyProps(payload);
}

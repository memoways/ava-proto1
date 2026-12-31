/**
 * Structured cinematic feedback and production lists (cinematics plan, lot 4, 11 Dec 2026).
 *
 * Reads `cinematic_feedback` (live ratings and dictated comments from lots 2-3, after-the-call rows written from the
 * admin) and turns them into two work lists for production (Romed): cinematics « à refaire » and cinematics
 * « à produire ». A dictated comment can be structured by a model through proxy-llm, only on an admin's action, with
 * the cost shown first; the answer is a draft that a human edits and validates. Nothing is ever written without that
 * validation, and a row is never modified in place: the validated version is a new `source: 'admin'` row pointing
 * back at the original (`structured.source_id`).
 *
 * Nothing here reaches a character, the Game Master or `conversation_log`.
 */
import type { MissedCatalogVideo, MissedTurnEvent } from "@/services/cinematicMissedExplanation";
import { supabase } from "@/integrations/supabase/client";
import { callLLM } from "@/services/openRouterLLM";
import {
  CINEMATIC_RATING_LABELS,
  isCinematicRatingScore,
  type CinematicFeedbackInsert,
  type CinematicRatingScore,
} from "@/services/cinematicLiveRating";

// ── Rows ───────────────────────────────────────────────────────────────────

/** A `cinematic_feedback` row with everything the board needs. */
export interface FeedbackRecord {
  id: string;
  session_id: string;
  turn_index: number | null;
  turn_id?: string | null;
  video_id: string | null;
  source: string;
  kind: string;
  score: number | null;
  video_position_ms: number | null;
  reply_excerpt?: string | null;
  user_excerpt?: string | null;
  comment_text?: string | null;
  structured?: Record<string, unknown> | null;
  /** Who gave the feedback (auth user); filled by the database on every insert. */
  rater?: string | null;
  created_at: string;
}

export const FEEDBACK_COLUMNS =
  "id, session_id, turn_index, turn_id, video_id, source, kind, score, video_position_ms, reply_excerpt, user_excerpt, comment_text, structured, rater, created_at";

/**
 * A choice made on the « Retours cinématiques » page (action, « traité »), stored as an appended admin row
 * (cinematics-as-memories plan, lot 1). It is never a tester's feedback: every count and list leaves it out.
 */
export const BOARD_DECISION_KIND = "board_decision";

export function isBoardDecision(row: Pick<FeedbackRecord, "structured">): boolean {
  return row.structured?.kind === BOARD_DECISION_KIND;
}

/** The original a validated version points at; null for an original row. */
export function sourceIdOf(row: Pick<FeedbackRecord, "structured">): string | null {
  const value = row.structured?.source_id;
  return typeof value === "string" && value ? value : null;
}

function ordered<T extends { created_at: string; id: string }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

// ── Structure ──────────────────────────────────────────────────────────────

export const FEEDBACK_TYPES = ["good", "improve", "redo", "off_topic", "missing"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_TYPE_LABELS: Record<FeedbackType, string> = {
  good: "bien",
  improve: "à améliorer",
  redo: "à refaire",
  off_topic: "hors sujet ici",
  missing: "manquante",
};

export const CHANGE_AREAS = ["prompt", "acting", "framing", "duration", "sound"] as const;
export type ChangeArea = (typeof CHANGE_AREAS)[number];

export const CHANGE_AREA_LABELS: Record<ChangeArea, string> = {
  prompt: "prompt de génération",
  acting: "jeu",
  framing: "cadrage",
  duration: "durée",
  sound: "son",
};

export const MISSING_FIELDS = ["scene", "characters", "place", "film_moment", "emotion", "dialogue_line"] as const;
export type MissingField = (typeof MISSING_FIELDS)[number];

export const MISSING_FIELD_LABELS: Record<MissingField, string> = {
  scene: "scène",
  characters: "personnages",
  place: "lieu",
  film_moment: "moment du film",
  emotion: "émotion",
  dialogue_line: "phrase du dialogue qui l'appelle",
};

/** What a human validated for one comment. Empty strings mean « not said ». */
export interface StructuredFeedback {
  type: FeedbackType;
  works: string;
  fails: string;
  changes: Record<ChangeArea, string>;
  /** Only meaningful when `type` is `missing`. */
  missing: Record<MissingField, string>;
}

function emptyRecord<K extends string>(keys: readonly K[]): Record<K, string> {
  return Object.fromEntries(keys.map((key) => [key, ""])) as Record<K, string>;
}

/** Starting point for a manual structure: the type follows what the tester chose live. */
export function emptyStructure(row: Pick<FeedbackRecord, "kind" | "structured">): StructuredFeedback {
  const type: FeedbackType = row.kind === "missed" ? "missing" : row.structured?.kind === "off_topic" ? "off_topic" : "improve";
  return { type, works: "", fails: "", changes: emptyRecord(CHANGE_AREAS), missing: emptyRecord(MISSING_FIELDS) };
}

function cleanText(value: unknown, max = 600): string {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** Pure: a structure from any object (model answer or stored row), or null when it is not one. */
export function normalizeStructure(value: unknown): StructuredFeedback | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const object = value as Record<string, unknown>;
  const type = object.type;
  if (typeof type !== "string" || !(FEEDBACK_TYPES as readonly string[]).includes(type)) return null;
  const changesIn = object.changes && typeof object.changes === "object" ? object.changes as Record<string, unknown> : {};
  const missingIn = object.missing && typeof object.missing === "object" ? object.missing as Record<string, unknown> : {};
  return {
    type: type as FeedbackType,
    works: cleanText(object.works),
    fails: cleanText(object.fails),
    changes: Object.fromEntries(CHANGE_AREAS.map((area) => [area, cleanText(changesIn[area])])) as Record<ChangeArea, string>,
    missing: Object.fromEntries(MISSING_FIELDS.map((field) => [field, cleanText(missingIn[field])])) as Record<MissingField, string>,
  };
}

/** The structure a validated version carries; null on an original row. */
export function validatedStructure(row: Pick<FeedbackRecord, "structured">): StructuredFeedback | null {
  return sourceIdOf(row) ? normalizeStructure(row.structured?.validated) : null;
}

// ── Current view of each comment ───────────────────────────────────────────

/** A dictated or typed comment as the board shows it: the original text, plus its latest validated structure. */
export interface FeedbackItem {
  original: FeedbackRecord;
  /** The latest validated version, if any. */
  version: FeedbackRecord | null;
  structure: StructuredFeedback | null;
  /** Text as validated (an admin may correct the dictation), else the original text. */
  text: string;
}

/**
 * Pure: comments and missed moments, each with its latest validated version. Versions never appear as items of
 * their own; a version whose original is not in `rows` is ignored.
 */
export function feedbackItems(rows: readonly FeedbackRecord[]): FeedbackItem[] {
  const originals = ordered(rows).filter((row) => (row.kind === "comment" || row.kind === "missed") && !sourceIdOf(row));
  const latest = new Map<string, FeedbackRecord>();
  for (const row of ordered(rows)) {
    const sourceId = sourceIdOf(row);
    if (sourceId && validatedStructure(row)) latest.set(sourceId, row);
  }
  return originals.map((original) => {
    const version = latest.get(original.id) ?? null;
    const text = cleanText(version?.comment_text ?? original.comment_text, 4000);
    return { original, version, structure: version ? validatedStructure(version) : null, text };
  });
}

// ── Ratings ────────────────────────────────────────────────────────────────

export interface ShowingRating {
  sessionId: string;
  videoId: string;
  score: CinematicRatingScore;
  source: string;
  at: string;
}

/**
 * Pure: one score per showing (session × video, a cinematic plays once per session). The latest tap wins, live or
 * after the call: an after-the-call rating revises the live one rather than counting twice.
 */
export function showingRatings(rows: readonly FeedbackRecord[]): Map<string, ShowingRating> {
  const latest = new Map<string, ShowingRating>();
  for (const row of ordered(rows)) {
    if (row.kind !== "rating" || !row.video_id || !isCinematicRatingScore(row.score)) continue;
    latest.set(`${row.session_id}:${row.video_id}`, {
      sessionId: row.session_id, videoId: row.video_id, score: row.score, source: row.source, at: row.created_at,
    });
  }
  return latest;
}

/**
 * Pure: the rows about a film extract apart from the others, so the two averages never mix. Known from the catalogue (an
 * after-the-call rating carries no nature) or from the row itself (a live rating of a video since removed).
 */
export function splitExtractRows(rows: readonly FeedbackRecord[], catalog: readonly Pick<BoardVideo, "id" | "nature">[]): { cinematics: FeedbackRecord[]; extracts: FeedbackRecord[] } {
  const extractIds = new Set(catalog.filter((video) => video.nature === "extract").map((video) => video.id));
  const isExtract = (row: FeedbackRecord) => Boolean(row.video_id) && (extractIds.has(row.video_id!) || row.structured?.nature === "extract");
  return { cinematics: rows.filter((row) => !isExtract(row)), extracts: rows.filter(isExtract) };
}

/** Latest after-the-call rating per session × video (for the journal line). */
export function latestAdminRatings(rows: readonly FeedbackRecord[]): Map<string, ShowingRating> {
  return showingRatings(rows.filter((row) => row.source === "admin"));
}

export function adminRatingLine(rating: ShowingRating | null | undefined): string | null {
  if (!rating) return null;
  return `Note après coup : ${rating.score}/5 · ${CINEMATIC_RATING_LABELS[rating.score]}`;
}

// ── Admin rows (never an update) ───────────────────────────────────────────

export interface TurnTarget {
  sessionId: string;
  turnIndex: number | null;
  turnId: string | null;
  videoId: string | null;
  replyExcerpt: string | null;
  userExcerpt: string | null;
}

function base(target: TurnTarget): Pick<CinematicFeedbackInsert, "session_id" | "turn_index" | "turn_id" | "reply_excerpt" | "user_excerpt" | "source"> {
  return {
    session_id: target.sessionId,
    turn_index: target.turnIndex,
    turn_id: target.turnId,
    reply_excerpt: target.replyExcerpt,
    user_excerpt: target.userExcerpt,
    source: "admin",
  };
}

/** Pure: a rating given after the call on a played cinematic. */
export function buildAdminRating(target: TurnTarget, score: number): CinematicFeedbackInsert | null {
  if (!target.videoId || !isCinematicRatingScore(score)) return null;
  return { ...base(target), video_id: target.videoId, kind: "rating", score, video_position_ms: null, comment_text: null, structured: { after_call: true } };
}

/** Pure: a comment after the call on a played cinematic. */
export function buildAdminComment(target: TurnTarget, text: string): CinematicFeedbackInsert | null {
  const clean = cleanText(text, 4000);
  if (!target.videoId || !clean) return null;
  return { ...base(target), video_id: target.videoId, kind: "comment", score: null, video_position_ms: null, comment_text: clean, structured: { kind: "this_cinematic", after_call: true } };
}

/** Pure: « il en fallait une ici » on a turn without video; the description is optional. */
export function buildAdminMissed(target: TurnTarget, text: string): CinematicFeedbackInsert {
  const clean = cleanText(text, 4000);
  return { ...base(target), video_id: null, kind: "missed", score: null, video_position_ms: null, comment_text: clean || null, structured: { kind: "missed_here", after_call: true } };
}

/**
 * Pure: the validated version of a comment, as a NEW row. The original is read, never changed; the version keeps
 * its kind, session, turn, video and excerpts, and points back with `structured.source_id`.
 */
export function buildValidatedVersion(input: {
  original: FeedbackRecord;
  structure: StructuredFeedback;
  text?: string;
  origin: "llm_draft" | "manual";
  model?: string | null;
}): CinematicFeedbackInsert {
  const { original } = input;
  const root = sourceIdOf(original) ?? original.id;
  const structure = normalizeStructure(input.structure);
  if (!structure) throw new Error("Structure invalide : rien n'est enregistré.");
  const text = cleanText(input.text ?? original.comment_text, 4000);
  return {
    session_id: original.session_id,
    turn_index: original.turn_index,
    turn_id: original.turn_id ?? null,
    video_id: original.kind === "missed" ? null : original.video_id,
    source: "admin",
    kind: original.kind === "missed" ? "missed" : "comment",
    score: null,
    video_position_ms: original.video_position_ms,
    reply_excerpt: original.reply_excerpt ?? null,
    user_excerpt: original.user_excerpt ?? null,
    comment_text: text || null,
    structured: {
      kind: original.structured?.kind ?? (original.kind === "missed" ? "missed_here" : "this_cinematic"),
      source_id: root,
      validated: structure,
      structured_by: input.origin,
      ...(input.model ? { model: input.model } : {}),
    },
  };
}

export type AdminFeedbackWriter = (row: CinematicFeedbackInsert) => Promise<void>;

/** Admin write: append only; an error is thrown so the admin sees it (an admin not in the named members is refused). */
export const supabaseAdminFeedbackWriter: AdminFeedbackWriter = async (row) => {
  if (row.source !== "admin") throw new Error("Écriture admin seulement.");
  const { error } = await supabase.from("cinematic_feedback" as never).insert(row as never);
  if (error) throw new Error(error.message);
};

// ── LLM drafts (never saved by themselves) ─────────────────────────────────

export const STRUCTURING_MODEL = "openai/gpt-5.6-luna";
/** USD per million tokens (same catalogue read as the translation drafts, 26 Nov 2026). */
export const STRUCTURING_PRICE = { input: 0.2, output: 1.2 } as const;
export const MAX_STRUCTURING_ITEMS = 30;
export const MAX_STRUCTURING_COST_USD = 0.05;
const PROMPT_CHARS = 1800;
const ANSWER_TOKENS = 450;
const CHARS_PER_TOKEN = 3.5;

export interface StructuringEstimate {
  items: number;
  calls: number;
  costUsd: number;
  allowed: boolean;
  reason: string | null;
}

function itemChars(item: FeedbackItem): number {
  const row = item.original;
  return item.text.length + String(row.reply_excerpt ?? "").length + String(row.user_excerpt ?? "").length + 80;
}

/** Pure: one call per comment, cost doubled (a failed call may be retried by hand). */
export function estimateStructuring(items: readonly FeedbackItem[]): StructuringEstimate {
  const inputTokens = items.reduce((sum, item) => sum + Math.ceil((PROMPT_CHARS + itemChars(item)) / CHARS_PER_TOKEN), 0);
  const outputTokens = items.length * ANSWER_TOKENS;
  const costUsd = 2 * ((inputTokens * STRUCTURING_PRICE.input + outputTokens * STRUCTURING_PRICE.output) / 1e6);
  const reason = items.length === 0
    ? "Aucun commentaire sélectionné."
    : items.length > MAX_STRUCTURING_ITEMS
      ? `Plus de ${MAX_STRUCTURING_ITEMS} commentaires : réduire la sélection.`
      : costUsd > MAX_STRUCTURING_COST_USD
        ? `Coût estimé au-delà de ${MAX_STRUCTURING_COST_USD} $ : accord d'Ulrich avec le montant nécessaire.`
        : null;
  return { items: items.length, calls: items.length, costUsd, allowed: reason === null, reason };
}

const STRING = { type: "string" } as const;

export function structuringResponseFormat() {
  return {
    type: "json_schema",
    json_schema: {
      name: "cinematic_feedback",
      strict: true,
      schema: {
        type: "object",
        properties: {
          type: { type: "string", enum: [...FEEDBACK_TYPES] },
          works: STRING,
          fails: STRING,
          changes: { type: "object", properties: Object.fromEntries(CHANGE_AREAS.map((area) => [area, STRING])), required: [...CHANGE_AREAS], additionalProperties: false },
          missing: { type: "object", properties: Object.fromEntries(MISSING_FIELDS.map((field) => [field, STRING])), required: [...MISSING_FIELDS], additionalProperties: false },
        },
        required: ["type", "works", "fails", "changes", "missing"],
        additionalProperties: false,
      },
    },
  } as const;
}

export function buildStructuringMessages(item: FeedbackItem, videoTitle: string | null) {
  const row = item.original;
  const system = [
    "You file feedback from a tester of « Où est Ava ? », an interactive film in which players phone the film's characters while short cinematics illustrate some replies.",
    "The tester spoke the comment aloud in French; it is a raw transcription with hesitations. Write every field in short, plain French, using only what the tester said: never invent a scene, a fix or an opinion. Leave a field empty (\"\") when the tester said nothing about it.",
    "type: good (works as is), improve (keep, change details), redo (regenerate), off_topic (fine video, wrong moment), missing (a cinematic was missing at this turn).",
    "works / fails: what works and what does not. changes: what to change, by area: prompt (generation prompt or content), acting, framing, duration, sound.",
    "missing (only for a missing cinematic): scene, characters, place, film_moment (when in the film), emotion, dialogue_line (the sentence of the character's reply that calls for it, copied from the reply).",
  ].join("\n");
  const user = {
    tester_choice: row.kind === "missed" ? "missing_here" : row.structured?.kind ?? "this_cinematic",
    comment: item.text,
    cinematic_shown: row.kind === "missed" ? null : videoTitle,
    player_said: row.user_excerpt ?? null,
    character_reply: row.reply_excerpt ?? null,
  };
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: JSON.stringify(user) },
  ];
}

/** Pure: the model answer as a draft, or null when unusable. */
export function parseStructuredDraft(raw: string): StructuredFeedback | null {
  try {
    return normalizeStructure(JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "")));
  } catch {
    return null;
  }
}

export interface StructuringDraft {
  originalId: string;
  structure: StructuredFeedback | null;
  error: string | null;
}

/**
 * Drafts only: calls the model for each comment and returns the drafts in memory. It never writes anything; a draft
 * reaches the table only through `buildValidatedVersion` after a human validates it.
 */
export async function generateStructuredDrafts(
  items: readonly FeedbackItem[],
  titles: ReadonlyMap<string, string>,
  llm: typeof callLLM = callLLM,
): Promise<StructuringDraft[]> {
  const estimate = estimateStructuring(items);
  if (!estimate.allowed) throw new Error(estimate.reason ?? "Structuration refusée.");
  const drafts: StructuringDraft[] = [];
  for (const item of items) {
    try {
      const raw = await llm(buildStructuringMessages(item, item.original.video_id ? titles.get(item.original.video_id) ?? null : null), {
        model: STRUCTURING_MODEL,
        temperature: 0.2,
        max_tokens: 900,
        timeoutMs: 45_000,
        reasoning: false,
        response_format: structuringResponseFormat(),
        feature_key: "cinematic_feedback_structuring",
      });
      const structure = parseStructuredDraft(raw);
      drafts.push({ originalId: item.original.id, structure, error: structure ? null : "réponse illisible" });
    } catch (error) {
      drafts.push({ originalId: item.original.id, structure: null, error: error instanceof Error ? error.message : "appel impossible" });
    }
  }
  return drafts;
}

// ── Work lists ─────────────────────────────────────────────────────────────

export interface CinematicWorkRow {
  videoId: string;
  title: string;
  /** Rated showings (one score per session). */
  ratings: number;
  average: number | null;
  zeros: number;
  offTopic: number;
  comments: number;
  /** Validated change requests grouped by area. */
  changes: Record<ChangeArea, string[]>;
  works: string[];
  fails: string[];
  /** Raw comments not yet structured. */
  unstructured: string[];
  redo: boolean;
}

/** Below this average, or with any 0 or a validated « à refaire », a cinematic goes to « à refaire ». */
export const REDO_AVERAGE_BELOW = 3;

/** Pure: per cinematic, average, zeros and grouped change requests; « à refaire » first. */
export function cinematicWorkList(rows: readonly FeedbackRecord[], titles: ReadonlyMap<string, string>): CinematicWorkRow[] {
  const byVideo = new Map<string, CinematicWorkRow>();
  const get = (videoId: string): CinematicWorkRow => {
    let entry = byVideo.get(videoId);
    if (!entry) {
      entry = {
        videoId, title: titles.get(videoId) ?? videoId, ratings: 0, average: null, zeros: 0, offTopic: 0, comments: 0,
        changes: Object.fromEntries(CHANGE_AREAS.map((area) => [area, []])) as unknown as Record<ChangeArea, string[]>,
        works: [], fails: [], unstructured: [], redo: false,
      };
      byVideo.set(videoId, entry);
    }
    return entry;
  };
  const sums = new Map<string, number>();
  for (const rating of showingRatings(rows).values()) {
    const entry = get(rating.videoId);
    entry.ratings += 1;
    if (rating.score === 0) entry.zeros += 1;
    sums.set(rating.videoId, (sums.get(rating.videoId) ?? 0) + rating.score);
  }
  const validatedRedo = new Set<string>();
  for (const item of feedbackItems(rows)) {
    const videoId = item.original.video_id;
    if (!videoId || item.original.kind !== "comment") continue;
    const entry = get(videoId);
    entry.comments += 1;
    const structure = item.structure;
    const offTopic = structure ? structure.type === "off_topic" : item.original.structured?.kind === "off_topic";
    if (offTopic) entry.offTopic += 1;
    if (!structure) {
      if (item.text) entry.unstructured.push(item.text);
      continue;
    }
    if (structure.type === "redo") validatedRedo.add(videoId);
    if (structure.works) entry.works.push(structure.works);
    if (structure.fails) entry.fails.push(structure.fails);
    for (const area of CHANGE_AREAS) if (structure.changes[area]) entry.changes[area].push(structure.changes[area]);
  }
  for (const entry of byVideo.values()) {
    const sum = sums.get(entry.videoId);
    entry.average = entry.ratings > 0 && sum != null ? Math.round((sum / entry.ratings) * 10) / 10 : null;
    entry.redo = entry.zeros > 0 || validatedRedo.has(entry.videoId) || (entry.average != null && entry.average < REDO_AVERAGE_BELOW);
  }
  return [...byVideo.values()].sort((a, b) =>
    Number(b.redo) - Number(a.redo)
    || (a.average ?? 6) - (b.average ?? 6)
    || b.zeros - a.zeros
    || a.title.localeCompare(b.title, "fr"));
}

export interface MissingOccurrence {
  originalId: string;
  sessionId: string;
  turnIndex: number | null;
  text: string;
  replyExcerpt: string | null;
  userExcerpt: string | null;
  structure: StructuredFeedback | null;
  at: string;
}

export interface MissingGroup {
  /** Best description of the scene: a validated scene, else the first words of the comment. */
  label: string;
  occurrences: MissingOccurrence[];
  /** Merged fields of the validated structures (distinct values). */
  fields: Record<MissingField, string[]>;
}

const STOPWORDS = new Set([
  "alors", "aussi", "avec", "avoir", "cette", "comme", "dans", "donc", "elle", "elles", "enfin", "est-ce", "faire",
  "faut", "faudrait", "être", "ici", "il", "ils", "leur", "mais", "même", "moment", "nous", "par", "pas", "peut",
  "peut-être", "plus", "pour", "quand", "que", "quel", "quelle", "qui", "rajouter", "sans", "semble", "sont", "sous",
  "tout", "très", "une", "vers", "voilà", "vous", "cinématique", "cinématiques", "séquence", "scène", "pense", "cela",
  "existe", "devrait", "pourrait", "mettre", "ajouter", "manquait", "fallait", "jouer", "joue",
  // Words every « il manque une vidéo » comment shares (lot 1 of the memories plan: they merged the collapsed shelter
  // and the scene in front of the chalet).
  "manque", "manquer", "clairement", "vidéo", "vidéos", "vidéo-là", "moment-là", "cette", "aurait", "présenté",
  "présentée", "faudrait", "illustrer", "bien", "puis", "après", "encore", "fait",
]);

/** Pure: content words used to compare two missing scenes (lower case, accents kept, 4 letters or more). */
export function sceneWords(text: string): Set<string> {
  const words = text.toLowerCase().normalize("NFC").match(/[\p{L}][\p{L}'-]*/gu) ?? [];
  const out = new Set<string>();
  for (let word of words) {
    word = word.replace(/^[ldjmnstc]'/u, "").replace(/'$/, "");
    if (word.length < 4 || STOPWORDS.has(word)) continue;
    out.add(word.endsWith("s") && word.length > 4 ? word.slice(0, -1) : word);
  }
  return out;
}

export function sceneSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

/** Two missing scenes share at least this part of the shorter description's words. */
export const SIMILAR_SCENE_THRESHOLD = 0.5;
/** …and at least this many words, so a single common word never merges two scenes. */
export const SIMILAR_SCENE_MIN_SHARED = 2;

function sameMoment(a: MissingOccurrence, b: MissingOccurrence): boolean {
  return a.sessionId === b.sessionId && a.turnIndex === b.turnIndex;
}

/** Two turns of one call are two moments of the story: they are never the same scene to produce. */
function sameCallOtherTurn(a: MissingOccurrence, b: MissingOccurrence): boolean {
  return a.sessionId === b.sessionId && !sameMoment(a, b);
}

/** A person alone is not a scene (Peter appears in many). */
const STORY_NAMES = new Set(["max", "emma", "léo", "leo", "ava", "mona", "peter", "anne", "agotha", "philippe", "karine", "louise"]);

/** A word both testers used that both characters also said (« l'hôtel »): the same place of the story. */
function sharedSpokenWord(a: MissingOccurrence, b: MissingOccurrence, wordsA: Set<string>, wordsB: Set<string>): boolean {
  if (!a.replyExcerpt || !b.replyExcerpt) return false;
  const replyA = sceneWords(a.replyExcerpt);
  const replyB = sceneWords(b.replyExcerpt);
  for (const word of wordsA) if (word.length >= 5 && !STORY_NAMES.has(word) && wordsB.has(word) && replyA.has(word) && replyB.has(word)) return true;
  return false;
}

function sceneText(occurrence: MissingOccurrence): string {
  const missing = occurrence.structure?.missing;
  const structured = missing ? [missing.scene, missing.place, missing.characters, missing.film_moment].filter(Boolean).join(" ") : "";
  return structured || occurrence.text;
}

function sharedCount(a: Set<string>, b: Set<string>): number {
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared;
}

function shortLabel(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= 90 ? clean : `${clean.slice(0, 89).trimEnd()}…`;
}

/**
 * Pure: missing cinematics, grouped when their scenes look alike (validated scene first, else the comment), or when
 * both testers name a place or person both characters spoke of. Two turns of the same call are never merged.
 */
export function missingWorkList(rows: readonly FeedbackRecord[]): MissingGroup[] {
  const occurrences: MissingOccurrence[] = feedbackItems(rows)
    .filter((item) => item.original.kind === "missed" || item.structure?.type === "missing")
    .map((item) => ({
      originalId: item.original.id,
      sessionId: item.original.session_id,
      turnIndex: item.original.turn_index,
      text: item.text,
      replyExcerpt: item.original.reply_excerpt ?? null,
      userExcerpt: item.original.user_excerpt ?? null,
      structure: item.structure,
      at: item.original.created_at,
    }));
  const words = occurrences.map((occurrence) => sceneWords(sceneText(occurrence)));
  const parent = occurrences.map((_, index) => index);
  const find = (index: number): number => (parent[index] === index ? index : (parent[index] = find(parent[index])));
  for (let i = 0; i < occurrences.length; i += 1) {
    for (let j = i + 1; j < occurrences.length; j += 1) {
      if (sameCallOtherTurn(occurrences[i], occurrences[j])) continue;
      const alike = sharedCount(words[i], words[j]) >= SIMILAR_SCENE_MIN_SHARED && sceneSimilarity(words[i], words[j]) >= SIMILAR_SCENE_THRESHOLD;
      if (alike || sharedSpokenWord(occurrences[i], occurrences[j], words[i], words[j])) {
        parent[find(j)] = find(i);
      }
    }
  }
  const groups = new Map<number, MissingOccurrence[]>();
  occurrences.forEach((occurrence, index) => {
    const root = find(index);
    groups.set(root, [...(groups.get(root) ?? []), occurrence]);
  });
  return [...groups.values()]
    .map((members) => {
      const fields = Object.fromEntries(MISSING_FIELDS.map((field) => [field, [] as string[]])) as Record<MissingField, string[]>;
      for (const member of members) {
        for (const field of MISSING_FIELDS) {
          const value = member.structure?.missing[field];
          if (value && !fields[field].includes(value)) fields[field].push(value);
        }
      }
      const scene = fields.scene[0];
      return { label: shortLabel(scene || members[0].text || "Scène non décrite"), occurrences: members, fields };
    })
    .sort((a, b) => b.occurrences.length - a.occurrences.length || a.label.localeCompare(b.label, "fr"));
}

// ── Exports for production ─────────────────────────────────────────────────

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV with « ; » (opens directly in a French spreadsheet). */
export function toCsv(header: readonly string[], rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(";")).join("\n");
}

function formatAverage(value: number | null): string {
  return value == null ? "" : value.toFixed(1).replace(".", ",");
}

export function cinematicWorkCsv(list: readonly CinematicWorkRow[]): string {
  return toCsv(
    ["Cinématique", "À refaire", "Note moyenne", "Notes", "Nombre de 0", "Hors sujet", "Commentaires",
      ...CHANGE_AREAS.map((area) => `À changer : ${CHANGE_AREA_LABELS[area]}`), "Ce qui marche", "Ce qui ne marche pas", "Commentaires non structurés"],
    list.map((row) => [
      row.title, row.redo ? "oui" : "non", formatAverage(row.average), row.ratings, row.zeros, row.offTopic, row.comments,
      ...CHANGE_AREAS.map((area) => row.changes[area].join(" | ")), row.works.join(" | "), row.fails.join(" | "), row.unstructured.join(" | "),
    ]),
  );
}

export function missingWorkCsv(groups: readonly MissingGroup[], sessionTitles: ReadonlyMap<string, string> = new Map()): string {
  return toCsv(
    ["Scène à produire", "Occurrences", ...MISSING_FIELDS.map((field) => MISSING_FIELD_LABELS[field]), "Commentaires", "Sessions"],
    groups.map((group) => [
      group.label, group.occurrences.length,
      ...MISSING_FIELDS.map((field) => group.fields[field].join(" | ")),
      group.occurrences.map((occurrence) => occurrence.text).filter(Boolean).join(" | "),
      [...new Set(group.occurrences.map((occurrence) => sessionTitles.get(occurrence.sessionId) ?? occurrence.sessionId))].join(" | "),
    ]),
  );
}

export function productionMarkdown(input: {
  cinematics: readonly CinematicWorkRow[];
  missing: readonly MissingGroup[];
  sessionTitles?: ReadonlyMap<string, string>;
  generatedAt: Date;
  periodLabel: string;
}): string {
  const titles = input.sessionTitles ?? new Map<string, string>();
  const date = input.generatedAt.toISOString().slice(0, 10);
  const lines: string[] = [
    "# Cinématiques AVA : carnet de production",
    "",
    `Retours du mode test et de l'admin, ${input.periodLabel}, extrait le ${date}. Échelle : 0 contresens, 1 gratuite, 2 faible, 3 acceptable, 4 juste, 5 renforce vraiment le moment.`,
    "",
    "## À refaire",
    "",
  ];
  const redo = input.cinematics.filter((row) => row.redo);
  if (redo.length === 0) lines.push("Aucune cinématique à refaire pour l'instant.", "");
  for (const row of redo) {
    lines.push(`### ${row.title}`, "");
    lines.push(`- Note moyenne : ${row.average == null ? "pas de note" : `${formatAverage(row.average)}/5`} (${row.ratings} note${row.ratings > 1 ? "s" : ""}, ${row.zeros} × 0)`);
    if (row.offTopic) lines.push(`- Hors sujet à ce moment : ${row.offTopic} fois`);
    for (const area of CHANGE_AREAS) if (row.changes[area].length) lines.push(`- À changer (${CHANGE_AREA_LABELS[area]}) : ${row.changes[area].join(" ; ")}`);
    if (row.fails.length) lines.push(`- Ce qui ne marche pas : ${row.fails.join(" ; ")}`);
    if (row.works.length) lines.push(`- Ce qui marche : ${row.works.join(" ; ")}`);
    for (const text of row.unstructured) lines.push(`- Commentaire brut : « ${text} »`);
    lines.push("");
  }
  const kept = input.cinematics.filter((row) => !row.redo);
  if (kept.length) {
    lines.push("## Autres cinématiques notées", "", "| Cinématique | Note moyenne | Notes | 0 |", "| --- | --- | --- | --- |");
    for (const row of kept) lines.push(`| ${row.title.replace(/\|/g, "/")} | ${formatAverage(row.average) || "—"} | ${row.ratings} | ${row.zeros} |`);
    lines.push("");
  }
  lines.push("## À produire", "");
  if (input.missing.length === 0) lines.push("Aucune scène manquante signalée.", "");
  for (const group of input.missing) {
    lines.push(`### ${group.label} (${group.occurrences.length} occurrence${group.occurrences.length > 1 ? "s" : ""})`, "");
    for (const field of MISSING_FIELDS) if (group.fields[field].length) lines.push(`- ${MISSING_FIELD_LABELS[field]} : ${group.fields[field].join(" ; ")}`);
    for (const occurrence of group.occurrences) {
      const where = `${titles.get(occurrence.sessionId) ?? occurrence.sessionId}${occurrence.turnIndex != null ? `, tour ${occurrence.turnIndex}` : ""}`;
      lines.push(`- ${where} : ${occurrence.text ? `« ${occurrence.text} »` : "sans description"}${occurrence.replyExcerpt ? ` — réplique : « ${occurrence.replyExcerpt} »` : ""}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

// ── Loading ────────────────────────────────────────────────────────────────

interface Result<T> { data: T[] | null; error: { message: string } | null }

interface SessionMetaRow {
  id: string;
  environment_id?: string | null;
  started_at?: string | null;
  name?: string | null;
  personnage_appele?: string | null;
  started_by_user_id?: string | null;
  user_id?: string | null;
}

export interface BoardVideo { id: string; title: string; characters?: string[] | null; nature?: string | null; memory_refs?: string[] | null; notion_id?: string | null }

/** Journal line of a turn as read for the missed-moment explanation (lot 4); JSON paths keep the read small. */
interface MissedEventRow {
  session_id: string;
  turn_index: number | null;
  event_type: string;
  blocked: string | null;
  video: string | null;
  stage: string | null;
  start_missing: string | null;
  general_image?: string | null;
  guard_reasons: Record<string, number> | null;
  rules: MissedTurnEvent["rules"];
  memory_refs: string[] | null;
}

export interface FeedbackBoardReader {
  feedback(sinceIso: string): Promise<Result<FeedbackRecord>>;
  sessions(ids: string[]): Promise<Result<SessionMetaRow>>;
  videos(): Promise<Result<BoardVideo>>;
  /** Names of the admin members (Ulrich, Romed, Benoît…); optional, a refused read leaves the ids. */
  people?(): Promise<Result<{ user_id: string; display_name: string | null }>>;
  /** Journal lines of these sessions (lot 4); optional, a refused read leaves the cards without explanation. */
  turnEvents?(sessionIds: string[]): Promise<Result<MissedEventRow>>;
}

export interface BoardSession {
  title: string;
  environment: string | null;
  startedAt: string | null;
  /** Character called in this session (« max », « emma »), when known. */
  character?: string | null;
  /** Who started the call: the tester, when a row has no rater. */
  startedBy?: string | null;
}

export interface FeedbackBoard {
  rows: FeedbackRecord[];
  titles: Map<string, string>;
  sessions: Map<string, BoardSession>;
  /** Cinematics (not film extracts) with the characters they may play for (absent when unreadable). */
  videos?: BoardVideo[];
  /** user id → display name. */
  people?: Map<string, string>;
  /** Every video, film extracts included, with its souvenirs (lot 4: « existe / à créer »). */
  catalog?: MissedCatalogVideo[];
  /** Journal lines of the sessions with a missed moment (lot 4). */
  turnEvents?: MissedTurnEvent[];
  error: string | null;
  /** Zero rows may also mean a read blocked by the access rules. */
  zeroRows: boolean;
}

export function supabaseFeedbackBoardReader(client: typeof supabase = supabase): FeedbackBoardReader {
  return {
    feedback: (sinceIso) => (client.from("cinematic_feedback" as never) as unknown as {
      select: (columns: string) => { gte: (column: string, value: string) => { order: (column: string, options: { ascending: boolean }) => { limit: (count: number) => Promise<Result<FeedbackRecord>> } } };
    }).select(FEEDBACK_COLUMNS).gte("created_at", sinceIso).order("created_at", { ascending: true }).limit(5000),
    sessions: (ids) => (client.from("sessions" as never) as unknown as {
      select: (columns: string) => { in: (column: string, values: string[]) => Promise<Result<SessionMetaRow>> };
    }).select("id, environment_id, started_at, name, personnage_appele, started_by_user_id, user_id").in("id", ids),
    videos: () => (client.from("video_triggers" as never) as unknown as {
      select: (columns: string) => Promise<Result<BoardVideo>>;
    }).select("id, title, characters, nature, memory_refs, notion_id"),
    people: () => (client.from("admin_users" as never) as unknown as {
      select: (columns: string) => Promise<Result<{ user_id: string; display_name: string | null }>>;
    }).select("user_id, display_name"),
    turnEvents: (ids) => (client.from("experience_events" as never) as unknown as {
      select: (columns: string) => { in: (column: string, values: string[]) => { in: (column: string, values: string[]) => { limit: (count: number) => Promise<Result<MissedEventRow>> } } };
    }).select("session_id, turn_index, event_type, blocked:payload->>blockedReason, video:payload->>videoId, stage:payload->>stage, "
      + "start_missing:payload->>startMissing, general_image:payload->>generalImage, guard_reasons:payload->guardReasons, rules:payload->rules, memory_refs:payload->memoryLink->refs")
      .in("session_id", ids).in("event_type", ["cinematic_blocked", "cinematic_recommended", "cinematic_played"]).limit(5000),
  };
}

function sessionLabel(row: { started_at?: string | null; name?: string | null } | undefined, sessionId: string): string {
  if (row?.name?.trim()) return row.name.trim();
  const date = row?.started_at ? new Date(row.started_at) : null;
  const when = date && !Number.isNaN(date.getTime())
    ? date.toLocaleString("fr-CH", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })
    : sessionId.slice(0, 8);
  return `Session du ${when}`;
}

/** Supabase query builders are thenables without `.catch`: await them inside a try. */
async function settle<T>(read: () => PromiseLike<Result<T>>): Promise<Result<T>> {
  try {
    return await read();
  } catch (error) {
    return { data: null, error: { message: error instanceof Error ? error.message : "lecture impossible" } };
  }
}

export async function loadFeedbackBoard(options: { sinceDays: number; now?: Date; reader?: FeedbackBoardReader }): Promise<FeedbackBoard> {
  const reader = options.reader ?? supabaseFeedbackBoardReader();
  const now = options.now ?? new Date();
  const sinceIso = new Date(now.getTime() - options.sinceDays * 24 * 60 * 60 * 1000).toISOString();
  const feedback = await settle(() => reader.feedback(sinceIso));
  if (feedback.error) return { rows: [], titles: new Map(), sessions: new Map(), error: feedback.error.message, zeroRows: false };
  const rows = feedback.data ?? [];
  const ids = [...new Set(rows.map((row) => row.session_id))];
  const sessions = new Map<string, BoardSession>();
  const metas = new Map<string, SessionMetaRow>();
  for (let index = 0; index < ids.length; index += 100) {
    const page = await settle(() => reader.sessions(ids.slice(index, index + 100)));
    for (const row of page.data ?? []) metas.set(row.id, row);
  }
  for (const id of ids) {
    const meta = metas.get(id);
    sessions.set(id, {
      title: sessionLabel(meta, id),
      environment: meta?.environment_id ?? null,
      startedAt: meta?.started_at ?? null,
      character: meta?.personnage_appele ?? null,
      startedBy: meta?.started_by_user_id ?? meta?.user_id ?? null,
    });
  }
  const videos = await settle(() => reader.videos());
  const titles = new Map<string, string>((videos.data ?? []).map((video) => [video.id, video.title] as [string, string]));
  const people = new Map<string, string>();
  if (reader.people) {
    const found = await settle(() => reader.people!());
    for (const person of found.data ?? []) if (person.display_name?.trim()) people.set(person.user_id, person.display_name.trim());
  }
  // Film extracts are not cinematics: « l'hôtel » has an extract but no cinematic, so the hotel is still to create.
  const cinematics = videos.data ? videos.data.filter((video) => !video.nature || video.nature === "transformed") : undefined;
  const catalog = videos.data ? videos.data.map((video) => ({ id: video.id, title: video.title, nature: video.nature ?? null, memory_refs: video.memory_refs ?? null })) : undefined;
  let turnEvents: MissedTurnEvent[] | undefined;
  const missedSessions = [...new Set(rows.filter((row) => row.kind === "missed").map((row) => row.session_id))];
  if (reader.turnEvents && missedSessions.length) {
    turnEvents = [];
    for (let index = 0; index < missedSessions.length; index += 50) {
      const page = await settle(() => reader.turnEvents!(missedSessions.slice(index, index + 50)));
      for (const row of page.data ?? []) {
        turnEvents.push({ sessionId: row.session_id, turnIndex: row.turn_index, eventType: row.event_type, blockedReason: row.blocked,
          videoId: row.video, stage: row.stage, startMissing: row.start_missing, generalImage: row.general_image, guardReasons: row.guard_reasons, rules: row.rules,
          memoryRefs: Array.isArray(row.memory_refs) ? row.memory_refs : null });
      }
    }
  }
  return { rows, titles, sessions, videos: cinematics, people, catalog, turnEvents, error: null, zeroRows: rows.length === 0 };
}

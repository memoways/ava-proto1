/**
 * Read-only journal of video decisions (cinematics and extracts).
 *
 * The game keeps writing the same events. This module only shapes what is
 * stored (bounded payload fields) and what the admin tab reads back.
 * Older events, written before these fields existed, still render.
 */
import { supabase } from "@/integrations/supabase/client";
import { autoSessionTitle } from "@/components/admin/sessionTitle";
import { isMissingVideoLabelColumnError } from "../../supabase/functions/_shared/videoVocabulary";
import {
  interpretVocabularyRead,
  isOutsideList,
  vocabularyFromRows,
  type VideoLabelLists,
  type VocabularyLoad,
} from "@/services/videoLabelVocabulary";
import { latestLiveRatings, liveRatingLine, type CinematicFeedbackRow } from "@/services/cinematicLiveRating";
import { adminRatingLine, latestAdminRatings } from "@/services/cinematicFeedbackBoard";
import { attachLiveComments } from "@/services/cinematicComment";

export const VIDEO_DECISION_CANDIDATE_LIMIT = 16;
export const VIDEO_DECISION_TITLE_MAX = 80;
export const VIDEO_DECISION_REPLY_MAX = 300;
export const VIDEO_DECISION_USER_MAX = 200;

export const CINEMATIC_EVENT_TYPES = [
  "cinematic_recommended",
  "cinematic_played",
  "cinematic_completed",
  "cinematic_blocked",
  "cinematic_skipped",
] as const;

export type VideoMechanism = "overlay" | "extract" | "game_master";
/** `cinematic` groups overlay and interrupt cinematics. Extracts stay separate: an extract can also be overlaid. */
export type MechanismFilter = "all" | "cinematic" | "extract";

/** French labels for every blocked reason the three decision paths already emit. */
export const BLOCKED_REASON_LABELS: Record<string, string> = {
  cinematic_cooldown: "espacement trop court",
  cinematic_disabled: "cinématiques désactivées",
  cinematic_unavailable: "vidéo indisponible",
  cinematic_already_played: "déjà jouée",
  cinematic_limit_reached: "maximum de vidéos atteint",
  unseen_extracts_first: "film pas vu : les extraits d'abord",
  unseen_after_video: "film pas vu : trop près de la vidéo précédente",
  ineligible: "hors parcours ou personnage",
  invalid_configuration: "configuration non publiée",
  late_result: "décision trop tardive",
  action_already_pending: "une action est déjà en cours",
  overlay_no_allowed_video: "aucune vidéo autorisée",
  overlay_reply_too_short: "réplique trop courte pour superposer",
  overlay_reply_over: "réplique déjà terminée",
  overlay_extract_priority: "un extrait du film passe devant",
  overlay_past_recount: "récit au passé : pas de cinématique (ancienne règle, retirée le 12 décembre 2026)",
  overlay_cinematic_playing: "une cinématique joue encore jusqu'à sa fin",
  out_of_chronology: "hors chronologie (autre jour que les souvenirs en jeu)",
  extract_no_candidate_in_order: "aucun extrait du bon jour",
  extract_feeling_question: "question sur le ressenti",
  extract_identity_question: "question « qui est ce prénom »",
  overlay_selection_none: "aucune vidéo ne convient",
  overlay_selection_low_confidence: "confiance trop faible",
  overlay_selection_weak_link: "lien trop faible",
  overlay_selection_invalid: "réponse du sélecteur illisible",
  overlay_selection_timeout: "sélecteur trop lent",
  overlay_selection_error: "erreur du sélecteur",
  overlay_selection_no_candidates: "aucun candidat",
  transition_cancelled: "annulée avant la lecture",
  none: "aucune vidéo",
  invalid: "réponse invalide",
  unknown: "motif inconnu",
  no_video: "aucune vidéo disponible",
  extract_first_turn: "trop tôt pour un extrait",
  extract_spacing: "espacement des extraits",
  extract_session_maximum: "maximum d'extraits atteint",
  extract_no_usable_candidate: "aucun extrait utilisable",
  extract_selection_no_extract_for_memory: "aucun extrait pour le souvenir raconté",
  extract_no_linked_candidate: "aucun extrait relié à un souvenir en jeu",
  no_memory_link: "sans lien avec un souvenir en jeu",
  extract_video_overlap: "une vidéo est déjà en cours",
  extract_wait_other_turn: "l'extrait attendait la fin de la cinématique, le joueur a repris la parole avant",
  extract_wait_player_speaking: "l'extrait attendait la fin de la cinématique, le joueur parlait",
  overlay_memory_link_refused: "vidéo d'un autre moment que celui raconté",
  overlay_told_moment_no_image: "moment raconté sans image à montrer : pas d'image générale",
  overlay_told_moment_unknown: "moment raconté non reconnu : pas d'image générale",
  extract_reply_over: "réplique déjà terminée",
  extract_selection_none: "aucun extrait ne convient",
  extract_selection_low_confidence: "confiance trop faible",
  extract_selection_weak_link: "lien trop faible",
  extract_selection_no_complement: "l'extrait n'apporte rien de plus",
  extract_selection_invalid: "réponse du sélecteur illisible",
  extract_selection_timeout: "sélecteur trop lent",
  extract_selection_error: "erreur du sélecteur",
  extract_selection_no_candidates: "aucun candidat",
  extract_unknown_video: "extrait inconnu",
  extract_other_turn: "le tour a changé",
  extract_other_character: "le personnage a changé",
  extract_already_shown: "extrait déjà montré",
  extract_reply_too_short: "réplique trop courte",
  extract_film_seen_path: "parcours film déjà vu",
  extracts_disabled: "extraits désactivés",
  not_extract: "pas un extrait",
  no_media: "média absent",
  other_character: "réservé à un autre personnage",
  already_shown: "déjà montré",
  transcript_unreliable: "transcription non vérifiée",
  cinematic_skipped: "lecture passée",
};

/** How a cinematic that reached the screen ended (`cinematic_completed.outcome`). */
export const CINEMATIC_OUTCOME_LABELS: Record<string, string> = {
  completed: "vue jusqu'au bout",
  played_after_reply: "vue jusqu'au bout, après la réplique",
  reply_ended: "coupée à la fin de la réplique",
  skipped: "passée",
  error: "erreur de lecture",
};

const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;

/**
 * One line for the end of a played cinematic: outcome, then time seen against the real media
 * length when both were logged (cinematics lot 1), « 9,8 s sur 10,0 s (98 %) ». Null when absent.
 */
export function cinematicCompletionLabel(payload: Record<string, unknown> | null | undefined): string | null {
  if (!payload) return null;
  const outcome = asString(payload.outcome);
  const visibleMs = asNumber(payload.visibleMs);
  const mediaDurationMs = asNumber(payload.mediaDurationMs);
  const parts: string[] = [];
  if (outcome) parts.push(CINEMATIC_OUTCOME_LABELS[outcome] ?? outcome);
  if (visibleMs != null && mediaDurationMs != null && mediaDurationMs > 0) {
    parts.push(`${seconds(visibleMs)} sur ${seconds(mediaDurationMs)} (${Math.round((visibleMs / mediaDurationMs) * 100)} %)`);
  } else if (visibleMs != null) {
    parts.push(`vue ${seconds(visibleMs)}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Details attached to a weak link (`selection.detail`) and to invalid selector answers. */
export const LINK_DETAIL_LABELS: Record<string, string> = {
  name_only: "prénom seul",
  no_reply_cue: "citation absente",
  cue_not_in_reply: "citation absente de la réplique",
  cue_not_in_video: "citation absente de la vidéo",
  no_shared_word: "aucun mot commun",
  no_json: "pas de JSON",
  bad_json: "JSON illisible",
  not_object: "réponse inattendue",
  unknown_video: "vidéo hors liste",
  aborted: "appel interrompu",
  empty_complement: "apport vide",
};

export function reasonLabel(reason: string | null | undefined): string {
  if (!reason) return "motif non précisé";
  return BLOCKED_REASON_LABELS[reason] ?? LINK_DETAIL_LABELS[reason] ?? reason;
}

export function clipDecisionText(text: string | null | undefined, max: number): string {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export interface DecisionCandidate {
  id: string;
  title: string;
}

/**
 * Fields added to `cinematic_recommended` and `cinematic_blocked` payloads.
 * Does not decide anything: callers keep their existing control flow.
 */
export function videoDecisionJournal(input: {
  mechanism: VideoMechanism;
  candidates: readonly { id: string; title?: string | null }[];
  excluded?: readonly { id: string; reason: string | null | undefined }[];
  replyText?: string | null;
  userText?: string | null;
  linkDetail?: string | null;
}): Record<string, unknown> {
  const seen = new Set<string>();
  const unique: DecisionCandidate[] = [];
  for (const video of input.candidates) {
    const id = String(video.id ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    unique.push({ id, title: clipDecisionText(video.title || id, VIDEO_DECISION_TITLE_MAX) });
  }
  const excluded: Record<string, string[]> = {};
  for (const entry of input.excluded ?? []) {
    const id = String(entry.id ?? "").trim();
    if (!id) continue;
    const reason = entry.reason || "unknown";
    const list = excluded[reason] ?? [];
    if (!list.includes(id)) list.push(id);
    excluded[reason] = list;
  }
  const fields: Record<string, unknown> = {
    mechanism: input.mechanism,
    candidates: unique.slice(0, VIDEO_DECISION_CANDIDATE_LIMIT),
    candidateCount: unique.length,
    excluded,
    replyExcerpt: clipDecisionText(input.replyText, VIDEO_DECISION_REPLY_MAX),
    userExcerpt: clipDecisionText(input.userText, VIDEO_DECISION_USER_MAX),
  };
  if (input.linkDetail) fields.linkDetail = input.linkDetail;
  return fields;
}

/**
 * Memory fields of an extract decision: the references sent, the one identified as told, the extracts
 * carrying one of them and, for a decided extract, the shared reference. References only, never any text.
 */
export function extractMemoryJournal(input: {
  refsInPlay: readonly string[];
  told?: string | null;
  linked: readonly { id: string; refs: readonly string[] }[];
  videoId?: string | null;
}): Record<string, unknown> {
  const linked = input.linked.filter((entry) => entry.refs.length > 0);
  return {
    memoryLink: "exact",
    memoryRefs: input.refsInPlay.slice(0, VIDEO_DECISION_CANDIDATE_LIMIT),
    memoryLinkedIds: linked.map((entry) => entry.id).slice(0, VIDEO_DECISION_CANDIDATE_LIMIT),
    ...(input.told ? { memoryTold: input.told } : {}),
    ...(input.videoId ? { memoryLinked: linked.some((entry) => entry.id === input.videoId) } : {}),
  };
}

/** Lot 16: the extract was held to the end of the reply by its own Notion box, not by the general setting. */
export function afterReplyJournalLine(payload: Record<string, unknown>, played: boolean): string | null {
  if (payload.afterReplyBox !== true) return null;
  return played
    ? "Jouée après la réplique : case « Après la réplique » de la vidéo"
    : "Case « Après la réplique » cochée : prévue après la réplique";
}

const TOLD_STATUS_LABELS: Record<string, string> = {
  none: "aucun moment raconté",
  no_candidates: "aucun moment à proposer",
  timeout: "réponse trop lente",
  low_confidence: "pas assez sûr",
  weak_link: "citation introuvable dans la réplique",
  invalid: "réponse illisible",
  error: "erreur du modèle",
};

/** « L'image suit le moment raconté »: which moment the reply told, how long the answer took, whether the extract waited. */
export function toldMomentLine(payload: Record<string, unknown>): string | null {
  const told = payload.toldMoment as { status?: unknown; refs?: unknown; ms?: unknown; illustrated?: unknown; rejectedCue?: unknown } | null | undefined;
  if (!told || typeof told !== "object" || typeof told.status !== "string") return null;
  const refs = Array.isArray(told.refs) ? told.refs.filter((ref): ref is string => typeof ref === "string") : [];
  const answer = told.status === "told" ? `${refs.join(", ")}${told.illustrated === false ? " (sans vidéo)" : ""}` : TOLD_STATUS_LABELS[told.status] ?? told.status;
  const parts = [`Moment raconté : ${answer}${typeof told.rejectedCue === "string" ? ` (« ${told.rejectedCue} »)` : ""}`];
  if (typeof told.ms === "number") parts.push(seconds(told.ms));
  if (payload.generalOverMoment === "standing_only") parts.push("état présent : image générale permise");
  if (payload.generalOverMoment === "fallback") parts.push("repli après 3 échanges sans cinématique : image générale permise");
  if (typeof payload.waitedForScreenMs === "number") parts.push(`a attendu la fin de la cinématique ${seconds(payload.waitedForScreenMs)}`);
  return parts.join(" · ");
}

/** One French line for the admin tab, or null for events written without these fields. */
export function memoryJournalLine(payload: Record<string, unknown>): string | null {
  const mode = payload.memoryLink;
  if (typeof mode !== "string") return null;
  if (mode === "off") return "Souvenirs : lien désactivé";
  const list = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  const refs = list(payload.memoryRefs);
  const parts = [`Souvenirs en jeu : ${refs.length ? refs.join(", ") : "aucun"}`];
  if (refs.length) {
    const count = list(payload.memoryLinkedIds).length;
    parts.push(count ? `${count} extrait${count > 1 ? "s" : ""} relié${count > 1 ? "s" : ""}` : "aucun extrait relié");
  }
  if (typeof payload.memoryTold === "string") parts.push(`souvenir raconté : ${payload.memoryTold}`);
  if (payload.memoryLinked === true) {
    const shared = list(payload.memorySharedRefs);
    parts.push(shared.length ? `extrait choisi relié (${shared.join(", ")})` : "extrait choisi relié");
  }
  else if (payload.memoryLinked === false) parts.push("extrait choisi non relié");
  if (mode === "required") parts.push("réglage : condition");
  return parts.join(" · ");
}

export interface DecisionEventRow {
  id: string;
  session_id: string;
  created_at: string;
  event_type: string;
  turn_id: string | null;
  turn_index: number | null;
  character_key: string | null;
  payload: unknown;
}

export interface VideoCatalogEntry {
  id: string;
  title: string;
  themes: string[];
  characters: string[];
  emotions?: string[] | null;
  stakes?: string[] | null;
  on_screen?: string[] | null;
}

export type LabelDimension = "themes" | "emotions" | "stakes";

export interface GmTurnLabels {
  themes: string[];
  topics: string[];
  intentions: string[];
  emotions: string[];
  stakes: string[];
}

export interface DecisionTurn {
  key: string;
  sessionId: string;
  turnIndex: number | null;
  turnId: string | null;
  character: string | null;
  createdAt: string;
  mechanism: VideoMechanism | "unknown";
  outcome: "played" | "skipped";
  reason: string | null;
  reasonLabel: string;
  videoId: string | null;
  videoTitle: string | null;
  quote: string | null;
  confidence: number | null;
  candidates: DecisionCandidate[];
  candidateCount: number | null;
  /** `titles` follows `videoIds`: current catalogue title, else the title logged with the turn. */
  excluded: { reason: string; label: string; videoIds: string[]; titles: string[] }[];
  replyExcerpt: string | null;
  userExcerpt: string | null;
  linkDetail: string | null;
  /** Memory fields of an extract decision, in one line; absent on other and older events. */
  memoryLine?: string | null;
  /** Set when the video's own « Après la réplique » box decided its timing. */
  afterReplyLine?: string | null;
  /** Live rating given in « Mode test cinématiques » (cinematics lot 2), read-only. */
  liveRatingLine?: string | null;
  liveRatingScore?: number | null;
  /** Voice comments given live on this turn or its cinematic (cinematics lot 3), read-only. */
  liveComments?: string[];
  /** Rating and comments given after the call from this journal (cinematics lot 4). */
  adminRatingLine?: string | null;
  adminRatingScore?: number | null;
  adminComments?: string[];
  themes: string[];
  topics: string[];
  emotions: string[];
  stakes: string[];
  /** True when the event predates the enriched payload. */
  degraded: boolean;
}

export interface DecisionSession {
  sessionId: string;
  /** Same human title as Admin › Données session (`name`, or person · date · characters · length). */
  title: string;
  startedAt: string;
  turns: DecisionTurn[];
  /** Live comments on a turn this journal does not show (lot 3). */
  liveComments?: string[];
  /** After-the-call comments on a turn this journal does not show (lot 4). */
  adminComments?: string[];
}

/** Session columns needed to rebuild the human title. `gm_post_turn_log` stays for the theme join. */
export interface SessionDecisionRow {
  id: string;
  gm_post_turn_log: unknown;
  name?: string | null;
  environment_id?: string | null;
  started_at?: string | null;
  ended_at?: string | null;
  duration_seconds?: number | null;
  game_over_reason?: string | null;
  conversation_log?: unknown;
  tester_label?: string | null;
  test_invitation_id?: string | null;
  personnage_appele?: string | null;
  active_character?: string | null;
}

function sessionDateLabel(iso: string): string {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "date inconnue";
  return date.toLocaleString("fr-CH", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function conversationMessages(value: unknown): Array<{ role?: string; spokenWith?: string; content?: string }> {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is { role?: string; spokenWith?: string; content?: string } => Boolean(item) && typeof item === "object");
}

/** Human session title. A custom name wins. Without a session row, the date stands in — never the id. */
export function decisionSessionTitle(row: SessionDecisionRow | undefined, startedAt: string): string {
  const named = row?.name?.trim();
  if (named) return named;
  if (row?.environment_id) {
    return autoSessionTitle({
      environment_id: row.environment_id,
      started_at: row.started_at ?? (startedAt || null),
      duration_seconds: row.duration_seconds ?? null,
      game_over_reason: row.game_over_reason ?? null,
      ended_at: row.ended_at ?? null,
      conversation_log: conversationMessages(row.conversation_log),
      test_invitation_id: row.test_invitation_id ?? null,
      tester_label: row.tester_label ?? null,
      personnage_appele: row.personnage_appele ?? null,
      active_character: row.active_character ?? null,
    });
  }
  return `Session · ${sessionDateLabel(row?.started_at || startedAt)}`;
}

export interface PlayCount {
  videoId: string;
  title: string;
  plays: number;
  sessions: number;
  lastPlayedAt: string;
}

export interface FlowLink {
  source: string;
  target: string;
  count: number;
  examples: string[];
}

export interface FlowColumn {
  label: string;
  nodes: { name: string; count: number }[];
}

/** One column per played video, in session order. `steps[i]` links column i to column i+1. */
export interface ThemeEvolution {
  columns: FlowColumn[];
  steps: FlowLink[][];
}

export const EMPTY_EVOLUTION: ThemeEvolution = { columns: [], steps: [] };

export interface ThemeFlows {
  toVideos: FlowLink[];
  evolution: ThemeEvolution;
}

export interface CriteriaSummary {
  turns: number;
  played: number;
  skipped: number;
  byReason: { reason: string; label: string; count: number }[];
  confidence: { label: string; count: number }[];
  linkDetails: { detail: string; label: string; count: number }[];
}

export interface VideoDecisionReport {
  sessions: DecisionSession[];
  turns: DecisionTurn[];
  playCounts: PlayCount[];
  themeFlows: ThemeFlows;
  criteria: CriteriaSummary;
  /** A successful read that returned no event row. Access rules can look the same. */
  zeroRows: boolean;
  truncated: boolean;
  error: string | null;
  catalogUnreadable: boolean;
  themesUnreadable: boolean;
  /** Ratings and comments could not be read: a video without a rating may have one. */
  feedbackError?: string | null;
  /** Notion lists when the snapshot was read. Null when it is missing, unreadable, or returned no row. */
  vocabulary: VideoLabelLists | null;
  vocabularyZeroRows: boolean;
  vocabularyUnavailable: boolean;
  vocabularyError: string | null;
  /** Emotion or stake can be chosen once a column or the exported list actually contains a term. */
  labelDimensions: { emotion: boolean; stake: boolean };
}

interface Payload {
  [key: string]: unknown;
}

function asPayload(value: unknown): Payload {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Payload : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean);
}

export function inferMechanism(payload: Payload): VideoMechanism | "unknown" {
  const explicit = asString(payload.mechanism);
  if (explicit === "overlay" || explicit === "extract" || explicit === "game_master") return explicit;
  const source = asString(payload.source);
  if (source === "overlay_selector" || source === "memory_link" || source === "told_moment") return "overlay";
  if (source === "extract_selector") return "extract";
  if (source === "game_master") return "game_master";
  const reason = asString(payload.blockedReason) ?? "";
  if (reason.startsWith("overlay_")) return "overlay";
  if (reason.startsWith("extract_") || reason === "not_extract" || reason === "no_media" || reason === "transcript_unreliable") return "extract";
  if (reason.startsWith("cinematic_") || reason === "ineligible" || reason === "transition_cancelled" || reason === "late_result") return "game_master";
  return "unknown";
}

function candidatesFrom(payload: Payload): { candidates: DecisionCandidate[]; count: number | null; degraded: boolean } {
  const raw = payload.candidates;
  if (Array.isArray(raw)) {
    const candidates: DecisionCandidate[] = [];
    for (const item of raw) {
      if (typeof item === "string" && item.trim()) candidates.push({ id: item.trim(), title: item.trim() });
      else if (item && typeof item === "object") {
        const record = item as Payload;
        const id = asString(record.id);
        if (id) candidates.push({ id, title: asString(record.title) ?? id });
      }
    }
    const count = asNumber(payload.candidateCount) ?? candidates.length;
    return { candidates, count, degraded: false };
  }
  if (typeof raw === "number") return { candidates: [], count: raw, degraded: true };
  return { candidates: [], count: asNumber(payload.candidateCount), degraded: true };
}

function quoteFrom(payload: Payload): string | null {
  const reply = asString(payload.replyCue);
  const video = asString(payload.videoCue);
  if (reply && video) return `« ${reply} » ↔ ${video}`;
  if (reply) return `« ${reply} »`;
  return null;
}

function spacingLabel(reason: string | null, payload: Payload, turnIndex: number | null): string | null {
  if (reason !== "cinematic_cooldown" && reason !== "extract_spacing") return null;
  const rules = payload.rules;
  if (!rules || typeof rules !== "object") return null;
  const last = asNumber((rules as Payload).lastVideoTurn);
  if (last == null || turnIndex == null) return null;
  const gap = turnIndex - last;
  if (gap < 0) return null;
  return `espacement : ${gap} tour${gap > 1 ? "s" : ""} depuis la dernière`;
}

export function decisionReasonLabel(reason: string | null, linkDetail: string | null, payload: Payload, turnIndex: number | null): string {
  // A present state or the fallback had let a general image come: say why none did.
  if (reason === "overlay_told_moment_no_image" && typeof payload.generalImage === "string") {
    return `moment raconté sans image à montrer, et aucune image générale n'est venue : ${reasonLabel(payload.generalImage)}`;
  }
  const spacing = spacingLabel(reason, payload, turnIndex);
  const base = spacing ?? reasonLabel(reason);
  if (linkDetail) return `${reasonLabel(reason)} : ${reasonLabel(linkDetail)}`;
  return base;
}

function excludedFrom(payload: Payload, titleFor: (id: string) => string): DecisionTurn["excluded"] {
  const raw = payload.excluded;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, unknown>)
    .map(([reason, ids]) => {
      const videoIds = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string" && Boolean(id)) : [];
      return { reason, label: reasonLabel(reason), videoIds, titles: videoIds.map(titleFor) };
    })
    .filter((entry) => entry.videoIds.length > 0);
}

interface GmEntry {
  turn_index?: unknown;
  labels?: { themes?: unknown; topics?: unknown; intentions?: unknown; emotions?: unknown; stakes?: unknown };
}

function gmLabels(log: unknown): Map<number, GmTurnLabels> {
  const map = new Map<number, GmTurnLabels>();
  if (!Array.isArray(log)) return map;
  for (const entry of log as GmEntry[]) {
    const index = asNumber(entry?.turn_index);
    if (index == null) continue;
    map.set(index, {
      themes: stringList(entry.labels?.themes),
      topics: stringList(entry.labels?.topics),
      intentions: stringList(entry.labels?.intentions),
      emotions: stringList(entry.labels?.emotions),
      stakes: stringList(entry.labels?.stakes),
    });
  }
  return map;
}

interface TurnBucket {
  sessionId: string;
  turnIndex: number | null;
  turnId: string | null;
  character: string | null;
  createdAt: string;
  mechanism: VideoMechanism | "unknown";
  videoId: string | null;
  payloads: Payload[];
  played: boolean;
  playedAt: string | null;
  blockedReason: string | null;
  skippedOnly: boolean;
}

function turnKey(sessionId: string, turnIndex: number | null, turnId: string | null, mechanism: string, videoId: string | null): string {
  return [sessionId, turnIndex ?? "na", turnId ?? "na", mechanism, videoId ?? "none"].join(":");
}

/**
 * One row per decision on a turn. A played event closes the matching
 * recommendation; a block without a play is a skip. Legacy rows stay readable.
 */
export function groupBySession(
  events: readonly DecisionEventRow[],
  catalog: readonly VideoCatalogEntry[],
  gmLogs: ReadonlyMap<string, unknown>,
): DecisionSession[] {
  const titles = new Map(catalog.map((video) => [video.id, video.title]));
  const buckets = new Map<string, TurnBucket>();
  const playedByTurn = new Map<string, { videoId: string; at: string }[]>();
  /** A video plays once per session: its end is keyed by session and video. */
  const completions = new Map<string, Record<string, unknown>>();

  const ensure = (key: string, seed: Omit<TurnBucket, "payloads" | "played" | "playedAt" | "blockedReason" | "skippedOnly">): TurnBucket => {
    const existing = buckets.get(key);
    if (existing) return existing;
    const created: TurnBucket = { ...seed, payloads: [], played: false, playedAt: null, blockedReason: null, skippedOnly: false };
    buckets.set(key, created);
    return created;
  };

  const ordered = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const event of ordered) {
    const payload = asPayload(event.payload);
    const videoId = asString(payload.videoId);
    const plainKey = `${event.session_id}:${event.turn_index ?? "na"}:${event.turn_id ?? "na"}`;
    if (event.event_type === "cinematic_played" && videoId) {
      const list = playedByTurn.get(plainKey) ?? [];
      list.push({ videoId, at: event.created_at });
      playedByTurn.set(plainKey, list);
      continue;
    }
    if (event.event_type === "cinematic_completed") {
      if (videoId) completions.set(`${event.session_id}:${videoId}`, payload);
      continue;
    }
    if (event.event_type !== "cinematic_recommended" && event.event_type !== "cinematic_blocked" && event.event_type !== "cinematic_skipped") continue;
    const mechanism = inferMechanism(payload);
    const reason = asString(payload.blockedReason);
    const attachCancelled = event.event_type === "cinematic_blocked" && reason === "transition_cancelled" && videoId;
    let bucket: TurnBucket | undefined;
    if (attachCancelled) {
      bucket = [...buckets.values()].find((candidate) =>
        candidate.sessionId === event.session_id
        && candidate.turnIndex === event.turn_index
        && candidate.videoId === videoId);
    }
    if (!bucket) {
      const key = turnKey(event.session_id, event.turn_index, event.turn_id, mechanism, event.event_type === "cinematic_blocked" && !videoId ? null : videoId);
      bucket = ensure(key, {
        sessionId: event.session_id,
        turnIndex: event.turn_index,
        turnId: event.turn_id,
        character: event.character_key,
        createdAt: event.created_at,
        mechanism,
        videoId,
      });
    }
    bucket.payloads.push(payload);
    if (!bucket.character && event.character_key) bucket.character = event.character_key;
    if (videoId) bucket.videoId = videoId;
    if (event.event_type === "cinematic_blocked") bucket.blockedReason = reason ?? bucket.blockedReason;
    if (event.event_type === "cinematic_skipped") bucket.skippedOnly = true;
    if (event.created_at < bucket.createdAt) bucket.createdAt = event.created_at;
  }

  for (const bucket of buckets.values()) {
    const plainKey = `${bucket.sessionId}:${bucket.turnIndex ?? "na"}:${bucket.turnId ?? "na"}`;
    const plays = playedByTurn.get(plainKey) ?? [];
    const match = plays.find((play) => play.videoId === bucket.videoId) ?? (bucket.videoId == null && plays.length === 1 ? plays[0] : undefined);
    if (match && !bucket.blockedReason) {
      bucket.played = true;
      bucket.playedAt = match.at;
      if (!bucket.videoId) bucket.videoId = match.videoId;
    }
  }

  for (const [plainKey, plays] of playedByTurn) {
    for (const play of plays) {
      const claimed = [...buckets.values()].some((bucket) =>
        `${bucket.sessionId}:${bucket.turnIndex ?? "na"}:${bucket.turnId ?? "na"}` === plainKey && bucket.videoId === play.videoId && bucket.played);
      if (claimed) continue;
      const [sessionId, turnIndexRaw, turnIdRaw] = plainKey.split(":");
      const turnIndex = turnIndexRaw === "na" ? null : Number(turnIndexRaw);
      const key = turnKey(sessionId, Number.isFinite(turnIndex) ? turnIndex : null, turnIdRaw === "na" ? null : turnIdRaw, "unknown", play.videoId);
      const bucket = ensure(key, {
        sessionId,
        turnIndex: Number.isFinite(turnIndex) ? turnIndex : null,
        turnId: turnIdRaw === "na" ? null : turnIdRaw,
        character: null,
        createdAt: play.at,
        mechanism: "unknown",
        videoId: play.videoId,
      });
      bucket.played = true;
      bucket.playedAt = play.at;
    }
  }

  const sessions = new Map<string, DecisionTurn[]>();
  for (const bucket of buckets.values()) {
    const labels = bucket.turnIndex == null ? undefined : gmLabels(gmLogs.get(bucket.sessionId)).get(bucket.turnIndex);
    const richest = [...bucket.payloads].reverse().find((payload) => Array.isArray(payload.candidates) || asString(payload.replyCue) || asString(payload.replyExcerpt))
      ?? bucket.payloads[bucket.payloads.length - 1]
      ?? {};
    const parsed = candidatesFrom(richest);
    const linkDetail = asString(richest.linkDetail) ?? (asString(richest.blockedReason)?.endsWith("weak_link") ? asString(richest.detail) : null);
    const replyExcerpt = asString(richest.replyExcerpt);
    const userExcerpt = asString(richest.userExcerpt);
    const confidence = asNumber(richest.confidence);
    const outcome = bucket.played ? "played" as const : "skipped" as const;
    const reason = outcome === "played" ? null : (bucket.blockedReason ?? (bucket.skippedOnly ? "cinematic_skipped" : null));
    const turn: DecisionTurn = {
      key: turnKey(bucket.sessionId, bucket.turnIndex, bucket.turnId, bucket.mechanism, bucket.videoId),
      sessionId: bucket.sessionId,
      turnIndex: bucket.turnIndex,
      turnId: bucket.turnId,
      character: bucket.character,
      createdAt: bucket.playedAt ?? bucket.createdAt,
      mechanism: bucket.mechanism,
      outcome,
      reason,
      reasonLabel: outcome === "played"
        ? ["jouée", bucket.videoId ? cinematicCompletionLabel(completions.get(`${bucket.sessionId}:${bucket.videoId}`)) : null]
          .filter(Boolean).join(" · ")
        : decisionReasonLabel(reason, linkDetail, richest, bucket.turnIndex) + startMissingSuffix(bucket.payloads),
      videoId: bucket.videoId,
      videoTitle: bucket.videoId ? (titles.get(bucket.videoId) ?? bucket.videoId) : null,
      memoryLine: toldMomentLine(richest) ?? memoryJournalLine(richest),
      afterReplyLine: afterReplyJournalLine(richest, bucket.played),
      quote: quoteFrom(richest),
      confidence,
      candidates: parsed.candidates.map((candidate) => ({ ...candidate, title: titles.get(candidate.id) ?? candidate.title })),
      candidateCount: parsed.count,
      excluded: excludedFrom(richest, (id) => titles.get(id)
        ?? parsed.candidates.find((candidate) => candidate.id === id)?.title
        ?? `titre introuvable (${id})`),
      replyExcerpt,
      userExcerpt,
      linkDetail,
      themes: labels?.themes ?? [],
      topics: labels?.topics ?? [],
      emotions: labels?.emotions ?? [],
      stakes: labels?.stakes ?? [],
      degraded: parsed.degraded || (!replyExcerpt && !userExcerpt && !Array.isArray(richest.candidates)),
    };
    const list = sessions.get(bucket.sessionId) ?? [];
    list.push(turn);
    sessions.set(bucket.sessionId, list);
  }

  return [...sessions.entries()]
    .map(([sessionId, turns]) => {
      const startedAt = turns.map((turn) => turn.createdAt).sort()[0] ?? "";
      return {
        sessionId,
        title: decisionSessionTitle(undefined, startedAt),
        startedAt,
        turns: turns.sort((a, b) => (a.turnIndex ?? 0) - (b.turnIndex ?? 0) || a.createdAt.localeCompare(b.createdAt)),
      };
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** Overlay dropped while waiting (memories lot 7): says whether the video or the voice was not ready. */
function startMissingSuffix(payloads: readonly Record<string, unknown>[]): string {
  const dropped = payloads.find((payload) => asString(payload.reason) === "overlay_start_deadline" && asString(payload.startMissing));
  if (!dropped) return "";
  const missing = { media: "vidéo pas prête", voice: "voix pas prête", media_and_voice: "ni vidéo ni voix prêtes" }[asString(dropped.startMissing) ?? ""];
  const seconds = asNumber(dropped.deadlineMs);
  return missing ? ` : ${missing}${seconds ? ` après ${(seconds / 1000).toLocaleString("fr-FR")} s` : ""}` : "";
}

export function playCounts(events: readonly DecisionEventRow[], catalog: readonly VideoCatalogEntry[]): PlayCount[] {
  const titles = new Map(catalog.map((video) => [video.id, video.title]));
  const byVideo = new Map<string, { plays: number; sessions: Set<string>; lastPlayedAt: string }>();
  for (const event of events) {
    if (event.event_type !== "cinematic_played") continue;
    const videoId = asString(asPayload(event.payload).videoId);
    if (!videoId) continue;
    const current = byVideo.get(videoId) ?? { plays: 0, sessions: new Set<string>(), lastPlayedAt: event.created_at };
    current.plays += 1;
    current.sessions.add(event.session_id);
    if (event.created_at > current.lastPlayedAt) current.lastPlayedAt = event.created_at;
    byVideo.set(videoId, current);
  }
  return [...byVideo.entries()]
    .map(([videoId, value]) => ({
      videoId,
      title: titles.get(videoId) ?? videoId,
      plays: value.plays,
      sessions: value.sessions.size,
      lastPlayedAt: value.lastPlayedAt,
    }))
    .sort((a, b) => b.plays - a.plays || a.title.localeCompare(b.title, "fr"));
}

function addFlow(map: Map<string, FlowLink>, source: string, target: string, amount: number, example: string | null) {
  const key = `${source}\u0000${target}`;
  const current = map.get(key) ?? { source, target, count: 0, examples: [] };
  current.count += amount;
  if (example && current.examples.length < 2 && !current.examples.includes(example)) current.examples.push(example);
  map.set(key, current);
}

function flowNodes(map: Map<string, number>): { name: string; count: number }[] {
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"));
}

const DIMENSION_EMPTY: Record<LabelDimension, string> = {
  themes: "(sans thème)",
  emotions: "(sans émotion)",
  stakes: "(sans enjeu)",
};

function dimensionLabels(turn: DecisionTurn, dimension: LabelDimension): string[] {
  if (dimension === "emotions") return turn.emotions ?? [];
  if (dimension === "stakes") return turn.stakes ?? [];
  return turn.themes;
}

function flowSource(label: string, list: readonly string[] | null | undefined): string {
  return list && isOutsideList(label, list) ? `${label} (hors liste)` : label;
}

export function themeFlows(
  sessions: readonly DecisionSession[],
  options?: { dimension?: LabelDimension; vocabulary?: VideoLabelLists | null },
): ThemeFlows {
  const dimension = options?.dimension ?? "themes";
  const list = dimension === "emotions"
    ? options?.vocabulary?.emotions
    : dimension === "stakes"
      ? options?.vocabulary?.stakes
      : options?.vocabulary?.themes;
  const empty = DIMENSION_EMPTY[dimension];
  const toVideos = new Map<string, FlowLink>();
  const columnNodes: Map<string, number>[] = [];
  const stepMaps: Map<string, FlowLink>[] = [];
  const labelsOf = (turn: DecisionTurn) => {
    const labels = dimensionLabels(turn, dimension);
    return (labels.length ? labels : [empty]).map((label) => label === empty ? empty : flowSource(label, list));
  };
  for (const session of sessions) {
    const turns = [...session.turns].sort((a, b) => (a.turnIndex ?? 0) - (b.turnIndex ?? 0) || a.createdAt.localeCompare(b.createdAt));
    const played = turns.filter((turn) => turn.outcome === "played");
    played.forEach((turn, index) => {
      const sources = labelsOf(turn);
      while (columnNodes.length <= index) columnNodes.push(new Map());
      for (const source of sources) columnNodes[index].set(source, (columnNodes[index].get(source) ?? 0) + 1);
      const next = played[index + 1];
      if (!next) return;
      const nextLabels = labelsOf(next);
      const share = 1 / nextLabels.length;
      while (stepMaps.length <= index) stepMaps.push(new Map());
      for (const source of sources) {
        for (const target of nextLabels) addFlow(stepMaps[index], source, target, share, null);
      }
    });
    for (const turn of turns) {
      const sources = labelsOf(turn);
      const target = turn.outcome === "played"
        ? (turn.videoTitle ?? "vidéo")
        : `aucune vidéo (${turn.reasonLabel})`;
      for (const source of sources) addFlow(toVideos, source, target, 1, turn.quote);
    }
  }
  const sortLinks = (map: Map<string, FlowLink>) => [...map.values()].sort((a, b) => b.count - a.count || a.source.localeCompare(b.source, "fr"));
  const steps = columnNodes.slice(0, Math.max(0, columnNodes.length - 1)).map((_, index) => sortLinks(stepMaps[index] ?? new Map()));
  return {
    toVideos: sortLinks(toVideos),
    evolution: {
      columns: columnNodes.map((nodes, index) => ({ label: `Vidéo ${index + 1}`, nodes: flowNodes(nodes) })),
      steps,
    },
  };
}

const CONFIDENCE_BUCKETS: { label: string; test: (value: number) => boolean }[] = [
  { label: "< 0,5", test: (value) => value < 0.5 },
  { label: "0,5 – 0,7", test: (value) => value >= 0.5 && value < 0.7 },
  { label: "0,7 – 0,8", test: (value) => value >= 0.7 && value < 0.8 },
  { label: "0,8 – 0,9", test: (value) => value >= 0.8 && value < 0.9 },
  { label: "≥ 0,9", test: (value) => value >= 0.9 },
];

export function criteriaSummary(turns: readonly DecisionTurn[]): CriteriaSummary {
  const reasons = new Map<string, number>();
  const details = new Map<string, number>();
  const confidence = new Map<string, number>([...CONFIDENCE_BUCKETS.map((bucket) => [bucket.label, 0] as const), ["absente", 0]]);
  let played = 0;
  for (const turn of turns) {
    if (turn.outcome === "played") {
      played += 1;
      if (turn.quote) details.set("quoted_link", (details.get("quoted_link") ?? 0) + 1);
    } else {
      const reason = turn.reason ?? "none";
      reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    }
    if (turn.linkDetail) details.set(turn.linkDetail, (details.get(turn.linkDetail) ?? 0) + 1);
    if (turn.confidence == null) confidence.set("absente", (confidence.get("absente") ?? 0) + 1);
    else {
      const bucket = CONFIDENCE_BUCKETS.find((candidate) => candidate.test(turn.confidence as number));
      const label = bucket?.label ?? "absente";
      confidence.set(label, (confidence.get(label) ?? 0) + 1);
    }
  }
  return {
    turns: turns.length,
    played,
    skipped: turns.length - played,
    byReason: [...reasons.entries()]
      .map(([reason, count]) => ({ reason, label: reasonLabel(reason), count }))
      .sort((a, b) => b.count - a.count),
    confidence: [...confidence.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr")),
    linkDetails: [...details.entries()]
      .map(([detail, count]) => ({ detail, label: detail === "quoted_link" ? "lien cité" : reasonLabel(detail), count }))
      .sort((a, b) => b.count - a.count),
  };
}

function matchesMechanism(mechanism: DecisionTurn["mechanism"], filter: MechanismFilter | undefined): boolean {
  if (!filter || filter === "all") return true;
  if (filter === "extract") return mechanism === "extract";
  return mechanism !== "extract";
}

/** A played cinematic with no rating yet, live or after the call. */
export function isUnratedCinematic(turn: DecisionTurn): boolean {
  return turn.outcome === "played" && turn.mechanism !== "extract" && Boolean(turn.videoId)
    && turn.liveRatingScore == null && turn.adminRatingScore == null;
}

/** Filter « non notées »: only the played cinematics nobody rated yet. */
export function unratedOnly(sessions: readonly DecisionSession[]): DecisionSession[] {
  return sessions
    .map((session) => ({ ...session, turns: session.turns.filter(isUnratedCinematic) }))
    .filter((session) => session.turns.length > 0);
}

export function filterSessions(sessions: readonly DecisionSession[], filter: { mechanism?: MechanismFilter; sessionId?: string | null }): DecisionSession[] {
  return sessions
    .filter((session) => !filter.sessionId || session.sessionId === filter.sessionId)
    .map((session) => ({
      ...session,
      turns: session.turns.filter((turn) => matchesMechanism(turn.mechanism, filter.mechanism)),
    }))
    .filter((session) => session.turns.length > 0);
}

const PAGE = 1000;
const MAX_EVENTS = 5000;

interface QueryResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

interface EventQuery {
  in(column: string, values: readonly string[]): EventQuery;
  gte(column: string, value: string): EventQuery;
  eq(column: string, value: string): EventQuery;
  order(column: string, options: { ascending: boolean }): EventQuery;
  range(from: number, to: number): Promise<QueryResult<DecisionEventRow>>;
}

export interface DecisionReader {
  events(sinceIso: string, sessionId: string | null, from: number, to: number): Promise<QueryResult<DecisionEventRow>>;
  videos(): Promise<QueryResult<VideoCatalogEntry>>;
  sessionLogs(ids: string[]): Promise<QueryResult<SessionDecisionRow>>;
  vocabulary?(): Promise<VocabularyLoad>;
  /** Live ratings of these sessions (`cinematic_feedback`); an error leaves the journal without ratings. */
  feedback?(sessionIds: string[]): Promise<QueryResult<CinematicFeedbackRow>>;
}

export function supabaseDecisionReader(client: typeof supabase = supabase): DecisionReader {
  return {
    events(sinceIso, sessionId, from, to) {
      let query = (client.from("experience_events" as never) as unknown as { select: (columns: string) => EventQuery })
        .select("id, session_id, created_at, event_type, turn_id, turn_index, character_key, payload")
        .in("event_type", CINEMATIC_EVENT_TYPES)
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: true });
      if (sessionId) query = query.eq("session_id", sessionId);
      return query.range(from, to);
    },
    videos() {
      const select = (columns: string) =>
        (client.from("video_triggers" as never) as unknown as { select: (columns: string) => Promise<QueryResult<VideoCatalogEntry>> })
          .select(columns);
      return select("id, title, themes, characters, emotions, stakes, on_screen").then((result) => {
        if (result.error && isMissingVideoLabelColumnError(result.error)) return select("id, title, themes, characters");
        return result;
      });
    },
    async vocabulary() {
      try {
        const { data, error } = await client
          .from("video_label_vocabulary")
          .select("themes, emotions, stakes, on_screen")
          .eq("id", "current")
          .maybeSingle();
        return interpretVocabularyRead({ data, error });
      } catch (error) {
        return {
          lists: null,
          zeroRows: false,
          unavailable: false,
          error: error instanceof Error ? error.message : "lecture impossible",
        };
      }
    },
    feedback(ids) {
      return (client.from("cinematic_feedback" as never) as unknown as {
        select: (columns: string) => { in: (column: string, values: string[]) => Promise<QueryResult<CinematicFeedbackRow>> };
      })
        .select("id, session_id, turn_index, turn_id, video_id, source, kind, score, video_position_ms, reply_excerpt, user_excerpt, comment_text, structured, created_at")
        .in("session_id", ids);
    },
    sessionLogs(ids) {
      const query = (columns: string) =>
        (client.from("sessions" as never) as unknown as { select: (columns: string) => { in: (column: string, values: string[]) => Promise<QueryResult<SessionDecisionRow>> } })
          .select(columns)
          .in("id", ids);
      return query("id, gm_post_turn_log, name, environment_id, started_at, ended_at, duration_seconds, game_over_reason, conversation_log, tester_label, test_invitation_id, personnage_appele, active_character")
        .then((result) => (result.error ? query("id, gm_post_turn_log") : result));
    },
  };
}

function emptyReport(partial: Partial<VideoDecisionReport>): VideoDecisionReport {
  return {
    sessions: [],
    turns: [],
    playCounts: [],
    themeFlows: { toVideos: [], evolution: EMPTY_EVOLUTION },
    criteria: criteriaSummary([]),
    zeroRows: false,
    truncated: false,
    error: null,
    catalogUnreadable: false,
    themesUnreadable: false,
    vocabulary: null,
    vocabularyZeroRows: false,
    vocabularyUnavailable: false,
    vocabularyError: null,
    labelDimensions: { emotion: false, stake: false },
    ...partial,
  };
}

function labelDimensionsFrom(catalog: readonly VideoCatalogEntry[], vocabulary: VideoLabelLists | null): { emotion: boolean; stake: boolean } {
  const filled = (values: readonly string[] | null | undefined) => (values?.length ?? 0) > 0;
  return {
    emotion: filled(vocabulary?.emotions) || catalog.some((video) => filled(video.emotions)),
    stake: filled(vocabulary?.stakes) || catalog.some((video) => filled(video.stakes)),
  };
}

export async function loadVideoDecisions(options: {
  sinceDays: number;
  sessionId?: string | null;
  now?: Date;
  reader?: DecisionReader;
} = { sinceDays: 30 }): Promise<VideoDecisionReport> {
  const reader = options.reader ?? supabaseDecisionReader();
  const now = options.now ?? new Date();
  const sinceIso = new Date(now.getTime() - options.sinceDays * 24 * 60 * 60 * 1000).toISOString();
  const events: DecisionEventRow[] = [];
  let truncated = false;
  for (let from = 0; from < MAX_EVENTS; from += PAGE) {
    const page = await reader.events(sinceIso, options.sessionId ?? null, from, from + PAGE - 1);
    if (page.error) return emptyReport({ error: page.error.message });
    const rows = page.data ?? [];
    events.push(...rows);
    if (rows.length < PAGE) break;
    if (from + PAGE >= MAX_EVENTS) truncated = true;
  }
  if (events.length === 0) return emptyReport({ zeroRows: true, truncated });

  const videos = await reader.videos();
  const catalog = (videos.data ?? []).map((video) => ({
    id: video.id,
    title: video.title,
    themes: video.themes ?? [],
    characters: video.characters ?? [],
    emotions: video.emotions ?? undefined,
    stakes: video.stakes ?? undefined,
    on_screen: video.on_screen ?? undefined,
  }));
  const sessionIds = [...new Set(events.map((event) => event.session_id))];
  const logs = new Map<string, unknown>();
  const metas = new Map<string, SessionDecisionRow>();
  let themesUnreadable = false;
  for (let index = 0; index < sessionIds.length; index += 100) {
    const slice = sessionIds.slice(index, index + 100);
    const page = await reader.sessionLogs(slice);
    if (page.error) {
      themesUnreadable = true;
      break;
    }
    for (const row of page.data ?? []) {
      logs.set(row.id, row.gm_post_turn_log);
      metas.set(row.id, row);
    }
  }
  const { rows: feedbackRows, error: feedbackError } = reader.feedback ? await readFeedback(reader, sessionIds) : { rows: [], error: null };
  const ratings = latestLiveRatings(feedbackRows);
  const grouped = groupBySession(events, catalog, logs);
  const groupedTurns = grouped.flatMap((session) => session.turns);
  const comments = attachLiveComments(groupedTurns, feedbackRows);
  const afterCall = attachLiveComments(groupedTurns, feedbackRows, { source: "admin" });
  const adminRatings = latestAdminRatings(feedbackRows);
  const sessions = grouped.map((session) => ({
    ...session,
    title: decisionSessionTitle(metas.get(session.sessionId), session.startedAt),
    ...(comments.unmatched.get(session.sessionId) ? { liveComments: comments.unmatched.get(session.sessionId) } : {}),
    ...(afterCall.unmatched.get(session.sessionId) ? { adminComments: afterCall.unmatched.get(session.sessionId) } : {}),
    turns: session.turns.map((turn) => {
      const played = turn.outcome === "played" && turn.videoId;
      const rating = played ? ratings.get(`${turn.sessionId}:${turn.videoId}`) : undefined;
      const adminRating = played ? adminRatings.get(`${turn.sessionId}:${turn.videoId}`) : undefined;
      const lines = comments.byTurn.get(turn);
      const adminLines = afterCall.byTurn.get(turn);
      return {
        ...turn,
        ...(rating ? { liveRatingLine: liveRatingLine(rating), liveRatingScore: rating.score } : {}),
        ...(adminRating ? { adminRatingLine: adminRatingLine(adminRating), adminRatingScore: adminRating.score } : {}),
        ...(lines ? { liveComments: lines } : {}),
        ...(adminLines ? { adminComments: adminLines } : {}),
      };
    }),
  }));
  const turns = sessions.flatMap((session) => session.turns);
  const vocabularyLoad: VocabularyLoad = reader.vocabulary
    ? await reader.vocabulary()
    : { lists: null, zeroRows: false, unavailable: true, error: null };
  const vocabulary = vocabularyLoad.zeroRows || vocabularyLoad.error
    ? null
    : (vocabularyLoad.lists ?? vocabularyFromRows(catalog));
  return {
    sessions,
    turns,
    playCounts: playCounts(events, catalog),
    themeFlows: themeFlows(sessions, { vocabulary }),
    criteria: criteriaSummary(turns),
    zeroRows: false,
    truncated,
    error: null,
    catalogUnreadable: Boolean(videos.error) || (catalog.length === 0 && events.some((event) => asString(asPayload(event.payload).videoId))),
    themesUnreadable,
    feedbackError,
    vocabulary,
    vocabularyZeroRows: vocabularyLoad.zeroRows,
    vocabularyUnavailable: vocabularyLoad.unavailable,
    vocabularyError: vocabularyLoad.error,
    labelDimensions: labelDimensionsFrom(catalog, vocabulary),
  };
}

/** Live ratings and comments of the journal's sessions; a missing table or a refused read shows none, and says so. */
async function readFeedback(reader: DecisionReader, sessionIds: string[]): Promise<{ rows: CinematicFeedbackRow[]; error: string | null }> {
  const rows: CinematicFeedbackRow[] = [];
  try {
    for (let index = 0; index < sessionIds.length; index += 100) {
      const page = await reader.feedback!(sessionIds.slice(index, index + 100));
      if (page.error) return { rows: [], error: page.error.message };
      // Choices made on the « Retours cinématiques » page are not testers' feedback.
      rows.push(...(page.data ?? []).filter((row) => (row.structured as { kind?: unknown } | null)?.kind !== "board_decision"));
    }
  } catch (error) {
    return { rows: [], error: error instanceof Error ? error.message : String(error) };
  }
  return { rows, error: null };
}

/** Badge text for a video card. An unreadable journal is not “never played”. */
export function playCountLabel(count: PlayCount | undefined, unreadable: boolean): string {
  if (unreadable) return "lectures non confirmées";
  const plays = count?.plays ?? 0;
  if (plays === 0) return "jamais jouée";
  const sessions = count?.sessions ?? 0;
  return `${plays} lecture${plays > 1 ? "s" : ""} · ${sessions} session${sessions > 1 ? "s" : ""}`;
}

/** Play counts for the video cards. Zero rows are reported instead of “never played”. */
export async function loadPlayCounts(options: { sinceDays?: number; now?: Date; reader?: DecisionReader } = {}): Promise<{
  counts: PlayCount[];
  zeroRows: boolean;
  error: string | null;
}> {
  const report = await loadVideoDecisions({ sinceDays: options.sinceDays ?? 30, now: options.now, reader: options.reader });
  if (report.error) return { counts: [], zeroRows: false, error: report.error };
  return { counts: report.playCounts, zeroRows: report.zeroRows, error: null };
}

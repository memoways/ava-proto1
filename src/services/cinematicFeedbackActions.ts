/**
 * « Retours cinématiques » as actions (cinematics-as-memories plan, lot 1, 12 Dec 2026).
 *
 * Every tester feedback becomes one card per moment of a call (session, turn, the character's line) with an action:
 * - Algorithme : the right video exists, or the one shown came at the wrong moment; the choice must change.
 * - Décrire : the video exists but its sheet keeps it from coming out (reserved to another character…).
 * - Refaire : the video came at the right moment but is badly made (acting, framing, prompt).
 * - Créer : no video shows this moment.
 * The action is proposed without any model only when a rule is sure; otherwise a human chooses. Choices and « Traité »
 * are appended as new `source: 'admin'` rows (`structured.kind = 'board_decision'`), never an update, never a
 * migration. Nothing here changes which video plays, and nothing is written to Notion.
 */
import {
  BOARD_DECISION_KIND,
  CHANGE_AREA_LABELS,
  MISSING_FIELDS,
  MISSING_FIELD_LABELS,
  feedbackItems,
  isBoardDecision,
  missingWorkList,
  showingRatings,
  sourceIdOf,
  type BoardSession,
  type BoardVideo,
  type ChangeArea,
  type FeedbackItem,
  type FeedbackRecord,
  type StructuredFeedback,
} from "@/services/cinematicFeedbackBoard";
import type { MissedAnnotation } from "@/services/cinematicsBench";
import type { CinematicFeedbackInsert } from "@/services/cinematicLiveRating";

// ── Actions ────────────────────────────────────────────────────────────────

export const FEEDBACK_ACTIONS = ["algorithm", "describe", "redo", "create"] as const;
export type FeedbackAction = (typeof FEEDBACK_ACTIONS)[number];

export const ACTION_LABELS: Record<FeedbackAction, string> = {
  algorithm: "Algorithme",
  describe: "Décrire",
  redo: "Refaire",
  create: "Créer",
};

/** What each action means for the team, in production words. */
export const ACTION_HINTS: Record<FeedbackAction, string> = {
  algorithm: "La bonne vidéo existe, ou la vidéo montrée tombait au mauvais moment : c'est le choix de la vidéo qu'il faut corriger.",
  describe: "La vidéo existe, mais sa fiche l'empêche de sortir (personnage, moment, lieu) : il faut compléter la fiche dans « Vidéos AVA ».",
  redo: "La vidéo sort au bon moment, mais elle est ratée (jeu, cadrage, prompt) : à refaire, sans faire rejouer les acteurs.",
  create: "Aucune vidéo ne montre ce moment : à créer.",
};

export const UNDECIDED_LABEL = "À choisir";

// ── Words ──────────────────────────────────────────────────────────────────

/** People of the story: a title or a comment naming only them says nothing about the scene. */
const NAMES = new Set(["max", "emma", "leo", "ava", "mona", "peter", "anne", "agotha", "philippe", "karine", "louise", "biche"]);
const FILLER = new Set([
  "alors", "aussi", "avec", "avoir", "cette", "comme", "dans", "donc", "elle", "elles", "enfin", "faire", "faut",
  "faudrait", "etre", "leur", "mais", "meme", "moment", "moments", "nous", "pour", "quand", "quel", "quelle", "sans",
  "semble", "sont", "sous", "tout", "toute", "tres", "vers", "voila", "vous", "cinematique", "cinematiques", "sequence",
  "scene", "pense", "cela", "existe", "devrait", "pourrait", "mettre", "ajouter", "rajouter", "manquait", "fallait",
  "jouer", "joue", "manque", "manquer", "clairement", "video", "videos", "aurait", "presente", "presentee", "illustrer",
  "quelques", "quelque", "plus", "autre", "autres", "plutot", "maniere", "chose", "choses", "important", "importants",
  "pourquoi", "entre", "encore", "tete", "voit", "ceci",
]);

function fold(word: string): string {
  return word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Pure: comparable stems (accents dropped, elision and plural removed, six letters), without names or filler. */
export function contentStems(text: string, options: { keepNames?: boolean } = {}): Set<string> {
  const out = new Set<string>();
  for (const raw of fold(text).match(/[a-z][a-z'-]*/g) ?? []) {
    for (let word of raw.split("-")) {
      word = word.replace(/^(?:[ldjmnstc]|qu)'/, "").replace(/'$/, "");
      if (word.endsWith("s") && word.length > 4) word = word.slice(0, -1);
      if (word.length < 4 || FILLER.has(word)) continue;
      if (!options.keepNames && NAMES.has(word)) continue;
      out.add(word.slice(0, 6));
    }
  }
  return out;
}

/** The tester says a video for this moment already exists. */
const EXISTS = /\bexist|il y en a une|il y en une|il y a une cin[ée]matique|il y une cin[ée]matique|me semble qu'il y/i;
/** The tester asks for the video to be remade, by what to change (Romed: not by making the actors play again). */
const REDO_WORDS: Array<{ pattern: RegExp; area: ChangeArea }> = [
  { pattern: /\bjeu\b/i, area: "acting" },
  { pattern: /\bcadrage\b|\bcadr[ée]/i, area: "framing" },
  { pattern: /\bprompt\b/i, area: "prompt" },
];

/** Pure: a video may play for a character when its sheet lists that character or « all ». */
export function playsFor(video: Pick<BoardVideo, "characters">, character: string | null | undefined): boolean {
  const characters = (video.characters ?? []).map((name) => name.toLowerCase());
  if (!character || characters.length === 0) return true;
  return characters.includes("all") || characters.includes(character.toLowerCase());
}

/**
 * Pure: the videos a comment names, only when it says one exists. A title is named when at least half of its words
 * that are not a person's name come back in the comment (« la porte de la voiture qui s'ouvre » → « Max avec la
 * voiture qui s'ouvre »). Without « elle existe », nothing is guessed.
 */
export function namedVideos(text: string, catalog: readonly BoardVideo[]): BoardVideo[] {
  if (!EXISTS.test(text)) return [];
  const said = contentStems(text);
  const found: Array<{ video: BoardVideo; ratio: number }> = [];
  for (const video of catalog) {
    const words = contentStems(video.title);
    if (words.size === 0) continue;
    let shared = 0;
    for (const word of words) if (said.has(word)) shared += 1;
    const ratio = shared / words.size;
    if (shared >= 1 && ratio >= 0.5) found.push({ video, ratio });
  }
  const best = Math.max(0, ...found.map((entry) => entry.ratio));
  return found.filter((entry) => entry.ratio === best).map((entry) => entry.video);
}

/** Pure: no title of the catalogue shares a word of the scene with the comment (« l'hôtel » when no video shows it). */
export function noVideoShows(text: string, catalog: readonly BoardVideo[]): boolean {
  const said = contentStems(text);
  if (said.size < 2) return false;
  return !catalog.some((video) => [...contentStems(video.title)].some((word) => said.has(word)));
}

// ── Moments ────────────────────────────────────────────────────────────────

export interface Proposal {
  action: FeedbackAction | null;
  /** Why, in the team's words. */
  reason: string;
}

export interface MomentCard {
  /** `session:turn` (or the row id when the turn is unknown). */
  key: string;
  /** The first feedback of the moment: decisions point at it. */
  anchorId: string;
  sessionId: string;
  turnIndex: number | null;
  turnId: string | null;
  sessionTitle: string;
  environment: string | null;
  /** Character called (« max »), when known. */
  character: string | null;
  replyExcerpt: string | null;
  userExcerpt: string | null;
  /** Who gave the feedback (display names). */
  testers: string[];
  /** Video shown at this moment, if any. */
  videoId: string | null;
  videoTitle: string | null;
  /** Latest score given to the shown video (one per session × video). */
  score: number | null;
  missed: boolean;
  /** Comments and missed-moment descriptions, as validated when they were. */
  texts: string[];
  /** Feedback items (comments, missed moments) of the moment, for the model structuring. */
  items: FeedbackItem[];
  /** Existing videos the tester meant (rules or bench annotation). */
  named: BoardVideo[];
  /** What to change, for « Refaire ». */
  changeArea: ChangeArea | null;
  proposal: Proposal;
  /** Chosen by a human, else the proposal. */
  action: FeedbackAction | null;
  chosenByHuman: boolean;
  handled: boolean;
  /** The missed moment is already in `docs/eval/cinematiques_annotations.json` (or a 0 that the bench reads). */
  onBench: boolean;
  /** Same scene asked elsewhere (other calls), for « Créer ». */
  alsoAsked: Array<{ sessionId: string; turnIndex: number | null }>;
  at: string;
}

export interface CardContext {
  sessions: ReadonlyMap<string, BoardSession>;
  titles: ReadonlyMap<string, string>;
  videos: readonly BoardVideo[];
  people: ReadonlyMap<string, string>;
  annotations?: Readonly<Record<string, MissedAnnotation>>;
}

const TESTER_BY_ENVIRONMENT = /^sandbox-(.+)$/;

/** Pure: who gave a row: the member who wrote it, else who started the call, else the sandbox's owner. */
export function testerOf(row: Pick<FeedbackRecord, "rater" | "session_id">, context: Pick<CardContext, "sessions" | "people">): string {
  const session = context.sessions.get(row.session_id);
  for (const id of [row.rater, session?.startedBy]) {
    const name = id ? context.people.get(id) : null;
    if (name) return name;
  }
  const owner = session?.environment?.match(TESTER_BY_ENVIRONMENT)?.[1];
  if (owner) return owner.charAt(0).toUpperCase() + owner.slice(1);
  return "testeur inconnu";
}

/** Pure: tester feedback (originals), without validated versions and page decisions. */
export function testerRows(rows: readonly FeedbackRecord[]): FeedbackRecord[] {
  return rows.filter((row) => !sourceIdOf(row) && !isBoardDecision(row));
}

function momentKey(row: FeedbackRecord): string {
  return row.turn_index == null ? `${row.session_id}:row:${row.id}` : `${row.session_id}:${row.turn_index}`;
}

/**
 * Pure: the action a rule can propose for sure, else none (« à choisir »). Order: a named video reserved to another
 * character (Décrire), a named existing video or a 0 (Algorithme), acting/framing/prompt (Refaire), a missed moment no
 * video shows (Créer).
 */
export function proposeAction(input: {
  character: string | null;
  texts: readonly string[];
  missed: boolean;
  score: number | null;
  named: readonly BoardVideo[];
  annotation: MissedAnnotation | null;
  catalog: readonly BoardVideo[];
}): Proposal & { changeArea: ChangeArea | null } {
  const text = input.texts.join(" ");
  if (input.named.length) {
    const playable = input.named.filter((video) => playsFor(video, input.character));
    const titles = input.named.map((video) => `« ${video.title} »`).join(", ");
    if (playable.length === 0) {
      const owners = [...new Set(input.named.flatMap((video) => video.characters ?? []))].join(", ");
      return { action: "describe", reason: `La vidéo existe (${titles}) mais sa fiche la réserve à ${owners || "un autre personnage"}.`, changeArea: null };
    }
    return { action: "algorithm", reason: `La vidéo existe : ${playable.map((video) => `« ${video.title} »`).join(", ")}. Elle n'a pas été choisie.`, changeArea: null };
  }
  if (input.score === 0) return { action: "algorithm", reason: "Notée 0 : la vidéo tombait au mauvais moment.", changeArea: null };
  for (const { pattern, area } of REDO_WORDS) {
    if (pattern.test(text)) return { action: "redo", reason: `Le retour parle du ${CHANGE_AREA_LABELS[area]}.`, changeArea: area };
  }
  if (input.missed) {
    if (input.annotation?.missed === "to_produce") return { action: "create", reason: `Aucune vidéo ne montre ce moment (${input.annotation.why}).`, changeArea: null };
    if (!input.annotation && noVideoShows(text, input.catalog)) return { action: "create", reason: "Aucun titre de vidéo ne parle de ce que le testeur décrit.", changeArea: null };
    if (input.annotation?.missed === "any") return { action: null, reason: `Le testeur ne nomme pas de vidéo (${input.annotation.why}).`, changeArea: null };
    return { action: null, reason: "Le testeur ne nomme pas de vidéo existante.", changeArea: null };
  }
  return { action: null, reason: "Aucune règle sûre : à choisir.", changeArea: null };
}

// ── Decisions (appended rows) ──────────────────────────────────────────────

export interface BoardDecision {
  action: FeedbackAction | null;
  handled: boolean;
  at: string;
}

function isAction(value: unknown): value is FeedbackAction {
  return typeof value === "string" && (FEEDBACK_ACTIONS as readonly string[]).includes(value);
}

/** Pure: the latest choice per moment (keyed by the anchor feedback id). */
export function latestDecisions(rows: readonly FeedbackRecord[]): Map<string, BoardDecision> {
  const latest = new Map<string, BoardDecision>();
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  for (const row of sorted) {
    if (!isBoardDecision(row)) continue;
    const anchor = sourceIdOf(row);
    const decision = row.structured?.decision as { action?: unknown; handled?: unknown } | undefined;
    if (!anchor || !decision) continue;
    if (decision.action !== null && !isAction(decision.action)) continue;
    latest.set(anchor, { action: isAction(decision.action) ? decision.action : null, handled: decision.handled === true, at: row.created_at });
  }
  return latest;
}

/**
 * Pure: a choice on the page, as a NEW admin row (the table only accepts rating, comment and missed: it is stored as
 * a comment without text, pointing at the moment's first feedback). Every count leaves it out.
 */
export function buildBoardDecision(card: Pick<MomentCard, "anchorId" | "sessionId" | "turnIndex" | "turnId" | "videoId" | "missed">, decision: { action: FeedbackAction | null; handled: boolean }): CinematicFeedbackInsert {
  if (decision.action !== null && !isAction(decision.action)) throw new Error("Action inconnue : rien n'est enregistré.");
  return {
    session_id: card.sessionId,
    turn_index: card.turnIndex,
    turn_id: card.turnId,
    video_id: card.missed ? null : card.videoId,
    source: "admin",
    kind: "comment",
    score: null,
    video_position_ms: null,
    reply_excerpt: null,
    user_excerpt: null,
    comment_text: null,
    structured: { kind: BOARD_DECISION_KIND, source_id: card.anchorId, decision: { action: decision.action, handled: decision.handled } },
  };
}

// ── Cards ──────────────────────────────────────────────────────────────────

/**
 * Pure: one card per moment that asks for something: a comment, a missed moment or a 0. A good score alone is not an
 * action (it stays in « Analyse »). Newest moments first, handled ones last.
 */
export function momentCards(rows: readonly FeedbackRecord[], context: CardContext): MomentCard[] {
  const originals = testerRows(rows);
  const ratings = showingRatings(rows);
  const items = new Map(feedbackItems(rows).map((item) => [item.original.id, item]));
  const decisions = latestDecisions(rows);
  const byMoment = new Map<string, FeedbackRecord[]>();
  for (const row of [...originals].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))) {
    const key = momentKey(row);
    byMoment.set(key, [...(byMoment.get(key) ?? []), row]);
  }
  const groups = missingWorkList(rows);
  const groupOf = new Map<string, Array<{ sessionId: string; turnIndex: number | null; originalId: string }>>();
  for (const group of groups) for (const occurrence of group.occurrences) groupOf.set(occurrence.originalId, group.occurrences);

  const cards: MomentCard[] = [];
  for (const [key, members] of byMoment) {
    const shown = members.find((row) => row.video_id)?.video_id ?? null;
    const score = shown ? ratings.get(`${members[0].session_id}:${shown}`)?.score ?? null : null;
    const missedRows = members.filter((row) => row.kind === "missed");
    const commentRows = members.filter((row) => row.kind === "comment");
    if (missedRows.length === 0 && commentRows.length === 0 && score !== 0) continue;
    const anchor = members[0];
    const session = context.sessions.get(anchor.session_id);
    const character = session?.character ?? null;
    const momentItems = [...missedRows, ...commentRows].map((row) => items.get(row.id)).filter((item): item is FeedbackItem => Boolean(item));
    const texts = momentItems.map((item) => item.text).filter(Boolean);
    const annotation = missedRows.map((row) => context.annotations?.[row.id]).find(Boolean) ?? null;
    const byId = new Map(context.videos.map((video) => [video.id, video]));
    const named = annotation?.missed === "named"
      ? (annotation.expectedVideoIds ?? []).map((id) => byId.get(id) ?? { id, title: context.titles.get(id) ?? id, characters: null })
      : annotation ? [] : missedRows.length ? namedVideos(texts.join(" "), context.videos) : [];
    const proposal = proposeAction({ character, texts, missed: missedRows.length > 0, score, named, annotation, catalog: context.videos });
    const decision = decisions.get(anchor.id);
    const withText = members.find((row) => row.reply_excerpt) ?? anchor;
    const others = missedRows.flatMap((row) => groupOf.get(row.id) ?? [])
      .filter((occurrence) => !members.some((row) => row.id === occurrence.originalId));
    cards.push({
      key,
      anchorId: anchor.id,
      sessionId: anchor.session_id,
      turnIndex: anchor.turn_index,
      turnId: members.find((row) => row.turn_id)?.turn_id ?? null,
      sessionTitle: session?.title ?? anchor.session_id.slice(0, 8),
      environment: session?.environment ?? null,
      character,
      replyExcerpt: withText.reply_excerpt ?? null,
      userExcerpt: members.find((row) => row.user_excerpt)?.user_excerpt ?? null,
      testers: [...new Set(members.map((row) => testerOf(row, context)))],
      videoId: shown,
      videoTitle: shown ? context.titles.get(shown) ?? shown : null,
      score,
      missed: missedRows.length > 0,
      texts,
      items: momentItems,
      named,
      changeArea: proposal.changeArea,
      proposal: { action: proposal.action, reason: proposal.reason },
      action: decision ? decision.action : proposal.action,
      chosenByHuman: Boolean(decision),
      handled: decision?.handled ?? false,
      onBench: missedRows.some((row) => Boolean(context.annotations?.[row.id])) || score === 0 || (score != null && score <= 1),
      alsoAsked: [...new Map(others.map((occurrence) => [`${occurrence.sessionId}:${occurrence.turnIndex}`, { sessionId: occurrence.sessionId, turnIndex: occurrence.turnIndex }])).values()],
      at: members[members.length - 1].created_at,
    });
  }
  return cards.sort((a, b) => Number(a.handled) - Number(b.handled) || b.at.localeCompare(a.at));
}

// ── L'essentiel ────────────────────────────────────────────────────────────

export interface Essentials {
  feedback: number;
  ratings: number;
  average: number | null;
  wrongMoment: number;
  missed: number;
  toDo: Record<FeedbackAction, number>;
  undecided: number;
  handled: number;
}

/** Pure: what the page says first. Counts are tester feedback only; « à traiter » are the cards not yet handled. */
export function essentials(rows: readonly FeedbackRecord[], cards: readonly MomentCard[]): Essentials {
  const originals = testerRows(rows);
  const scores = [...showingRatings(rows).values()].map((rating) => rating.score);
  const toDo = Object.fromEntries(FEEDBACK_ACTIONS.map((action) => [action, 0])) as Record<FeedbackAction, number>;
  let undecided = 0;
  let handled = 0;
  for (const card of cards) {
    if (card.handled) handled += 1;
    else if (card.action) toDo[card.action] += 1;
    else undecided += 1;
  }
  return {
    feedback: originals.length,
    ratings: scores.length,
    average: scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10 : null,
    wrongMoment: scores.filter((score) => score === 0).length,
    missed: originals.filter((row) => row.kind === "missed").length,
    toDo,
    undecided,
    handled,
  };
}

/** Pure: the rows of the chosen testers, with every page decision and validated version kept. */
export function rowsOfTesters(rows: readonly FeedbackRecord[], testers: ReadonlySet<string> | null, context: Pick<CardContext, "sessions" | "people">): FeedbackRecord[] {
  if (!testers) return [...rows];
  return rows.filter((row) => sourceIdOf(row) || isBoardDecision(row) || testers.has(testerOf(row, context)));
}

// ── Exports ────────────────────────────────────────────────────────────────

function characterName(character: string | null): string {
  if (!character) return "Le personnage";
  return character.charAt(0).toUpperCase() + character.slice(1);
}

function firstSentence(text: string | null, max = 90): string {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  // A sentence ends on . ! or ?; « … » is a hesitation inside the line (« Je me suis… effondré. »).
  const sentence = clean.match(/^.{12,}?[.!?](?=\s|$)/)?.[0] ?? clean;
  return sentence.length <= max ? sentence : `${sentence.slice(0, max - 1).trimEnd()}…`;
}

/** Pure: a card title in the team's words: who speaks and what they say. */
export function cardTitle(card: Pick<MomentCard, "character" | "replyExcerpt" | "videoTitle" | "texts">): string {
  if (card.replyExcerpt) return `${characterName(card.character)} : « ${firstSentence(card.replyExcerpt)} »`;
  if (card.videoTitle) return `Vidéo « ${card.videoTitle} »`;
  return firstSentence(card.texts[0] ?? "Moment sans phrase enregistrée");
}

/** Pure: one entry for `docs/eval/cinematiques_annotations.json`, keyed by the missed feedback id; null when the card has no missed moment. */
export function benchEntry(card: MomentCard, labelledBy: string): { id: string; annotation: MissedAnnotation } | null {
  const missedItem = card.items.find((item) => item.original.kind === "missed");
  if (!missedItem) return null;
  const why = (card.texts[0] ?? cardTitle(card)).slice(0, 160);
  if ((card.action === "algorithm" || card.action === "describe") && card.named.length) {
    return { id: missedItem.original.id, annotation: { missed: "named", expectedVideoIds: card.named.map((video) => video.id), why, labelledBy } };
  }
  if (card.action === "create") return { id: missedItem.original.id, annotation: { missed: "to_produce", why, labelledBy } };
  return { id: missedItem.original.id, annotation: { missed: "any", why, labelledBy } };
}

/** Pure: the entry as it is pasted into the annotations file (one line, like the others). */
export function benchEntryJson(entry: { id: string; annotation: MissedAnnotation }): string {
  return `  ${JSON.stringify(entry.id)}: ${JSON.stringify(entry.annotation).replace(/":/g, "\": ").replace(/,"/g, ", \"").replace(/^\{/, "{ ").replace(/\}$/, " }")}`;
}

/**
 * Pure: a production sheet (« Préparer ») for « Refaire » and « Créer », ready for the future production desk. Export
 * only: the desk's structure is not decided (plan, lot 5).
 */
export function productionSheet(card: MomentCard, generatedAt: Date): string {
  const structure: StructuredFeedback | null = card.items.find((item) => item.structure)?.structure ?? null;
  const where = `${card.sessionTitle}${card.turnIndex != null ? `, tour ${card.turnIndex}` : ""}`;
  const lines = [
    `# ${card.action === "create" ? "Créer" : "Refaire"} : ${cardTitle(card)}`,
    "",
    `- Action : ${card.action ? ACTION_LABELS[card.action] : UNDECIDED_LABEL}`,
    `- Moment : ${where}${card.environment ? ` (${card.environment})` : ""}`,
    `- Retour de : ${card.testers.join(", ")}`,
  ];
  if (card.alsoAsked.length) lines.push(`- Demandé aussi : ${card.alsoAsked.length} autre${card.alsoAsked.length > 1 ? "s" : ""} fois`);
  if (card.replyExcerpt) lines.push(`- Ce que dit ${characterName(card.character)} : « ${card.replyExcerpt} »`);
  if (card.userExcerpt) lines.push(`- Ce que dit le joueur : « ${card.userExcerpt} »`);
  for (const text of card.texts) lines.push(`- Retour : « ${text} »`);
  lines.push("");
  if (card.action === "redo") {
    lines.push("## À refaire", "");
    lines.push(`- Vidéo : ${card.videoTitle ?? "à préciser"}`);
    if (card.score != null) lines.push(`- Note : ${card.score}/5`);
    lines.push(`- À changer : ${card.changeArea ? CHANGE_AREA_LABELS[card.changeArea] : "à préciser"}`);
    lines.push("- Contrainte : sans faire rejouer les acteurs (image source et prompt).");
  } else {
    lines.push("## À créer", "");
    for (const field of MISSING_FIELDS) {
      lines.push(`- ${MISSING_FIELD_LABELS[field]} : ${structure?.missing[field] || "à compléter"}`);
    }
    lines.push("- Jour du film (J-n) : à compléter");
  }
  lines.push("", `Préparé le ${generatedAt.toISOString().slice(0, 10)} depuis la page « Retours cinématiques ».`);
  return lines.join("\n");
}

// ── Analyse ────────────────────────────────────────────────────────────────

/** A decision of the journal, as the analysis needs it (subset of `DecisionTurn`). */
export interface AnalysisTurn {
  mechanism: string;
  outcome: "played" | "skipped";
  reason: string | null;
  reasonLabel: string;
  videoId: string | null;
}

export interface BlockReason { reason: string; label: string; count: number }

/** Pure: why cinematic turns stayed without a video, most frequent first (extracts left out). */
export function cinematicBlockReasons(turns: readonly AnalysisTurn[]): { turns: number; played: number; reasons: BlockReason[] } {
  const cinematic = turns.filter((turn) => turn.mechanism !== "extract");
  const counts = new Map<string, BlockReason>();
  for (const turn of cinematic) {
    if (turn.outcome === "played") continue;
    const reason = turn.reason ?? "none";
    const entry = counts.get(reason) ?? { reason, label: turn.reasonLabel || reason, count: 0 };
    entry.count += 1;
    counts.set(reason, entry);
  }
  return {
    turns: cinematic.length,
    played: cinematic.filter((turn) => turn.outcome === "played").length,
    reasons: [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr")),
  };
}

/** Pure: per cinematic, times played and times set aside with their reasons (only turns that name the video). */
export function perCinematicDecisions(turns: readonly AnalysisTurn[]): Map<string, { played: number; setAside: BlockReason[] }> {
  const out = new Map<string, { played: number; setAside: Map<string, BlockReason> }>();
  for (const turn of turns) {
    if (turn.mechanism === "extract" || !turn.videoId) continue;
    const entry = out.get(turn.videoId) ?? { played: 0, setAside: new Map<string, BlockReason>() };
    if (turn.outcome === "played") entry.played += 1;
    else {
      const reason = turn.reason ?? "none";
      const found = entry.setAside.get(reason) ?? { reason, label: turn.reasonLabel || reason, count: 0 };
      found.count += 1;
      entry.setAside.set(reason, found);
    }
    out.set(turn.videoId, entry);
  }
  return new Map([...out.entries()].map(([id, entry]) => [id, { played: entry.played, setAside: [...entry.setAside.values()].sort((a, b) => b.count - a.count) }]));
}

/** Pure: annotations from the versioned file text; an unreadable file gives none. */
export function parseAnnotations(text: string): Record<string, MissedAnnotation> {
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, MissedAnnotation> : {};
  } catch {
    return {};
  }
}

/**
 * Film extracts as video answers (« film pas vu » path, extracts lot 2).
 *
 * A mechanism of its own, separate from the cinematics (own settings, own
 * candidates, own selection call). One switch, `ExtractSettings.ENABLED`, moves
 * the extracts out of the cinematic pool (see `selectEligibleVideos`).
 *
 * - Candidates: extracts with a media, playable for the character, not shown yet,
 *   with a reliable transcript status (silent, or spoken + verified transcription).
 * - Question: none on a question about the character's feeling, or only about who a first name is (lot 13).
 * - Memories: an extract sharing a reference with a souvenir sent to the called character for this
 *   reply comes first and is marked for the selector. A preference only (or, by setting, a condition):
 *   it never triggers a video by itself.
 * - Link: the question or the reply always shares a concrete word with the extract; high confidence
 *   alone is not enough and vague words (time, thing, day…) never count (5 Dec replay: 3 false
 *   positives; requiring the word inside the quoted cue lost 4 expected extracts out of 16).
 * - Selection: one bounded call as soon as the reply text exists (like the overlay
 *   selector). The question, the recent exchanges and the extracts already shown
 *   are given; what the extract SHOWS (description) and what it SAYS (transcription)
 *   are told apart. A shared theme is not enough: the extract must bring something
 *   the reply does not already say (`complement`), and the reply cue must be a
 *   concrete link.
 * - Presentation: spoken → after the reply, with its own sound (no double speech);
 *   silent → laid over the voice (overlay), unless the general setting or the video's own box
 *   « Après la réplique » (lot 16) makes it wait for the end of the reply.
 * - A decision that arrives late, for another turn, character or call, or while
 *   another video is on, is dropped (`extractDecisionBlockedReason`).
 */
import { extractTranscriptStatus } from "../../supabase/functions/_shared/videoMetadata";
import { asksForAccount } from "@/services/accountRequest";
import type { CinematicPresentation } from "@/services/cinematicTransition";
import type { ExperiencePath } from "@/services/experienceFrame";
import { checkOverlayLink, cueWords, OVERLAY_MIN_CONFIDENCE, overlayShortId, VAGUE_LINK_WORDS, wordIn, wordIndex, type Message } from "@/services/overlayVideoSelector";
import type { ExtractMemoryLink, ExtractPlacement, ExtractSettings } from "@/services/settingsService";
import { capVideoText } from "@/services/videoCandidateLine";
import { videoAvailableForCharacter, videoNature } from "@/services/videoEligibility";
import type { VideoTriggerRow } from "@/services/videoTriggerService";

export const EXTRACT_MAX_CANDIDATES = 12;
export const EXTRACT_SELECTION_MIN_TIMEOUT_MS = 1_500;
export const EXTRACT_SELECTION_MAX_TIMEOUT_MS = 5_000;
export const EXTRACT_SELECTION_TIMEOUT_MS = 3_500;
export const EXTRACT_SELECTOR_MAX_TOKENS = 400; // 160 cut the JSON when the model copied a whole description into videoCue (7 of 24 replays: no_json)
export const EXTRACT_MIN_COMPLEMENT_CHARS = 12;
const LINE_TEXT_MAX_CHARS = 200;
const TRANSCRIPT_MAX_CHARS = 320;
const REPLY_MAX_CHARS = 1_000;
const USER_MAX_CHARS = 300;
const HISTORY_LINE_MAX_CHARS = 220;
const CUE_MAX_CHARS = 120;
const SHOWN_LINE_MAX_CHARS = 140;

export type ExtractVideo = Pick<VideoTriggerRow, "id" | "title" | "nature" | "characters" | "video_url" | "context" | "description"
  | "ai_description" | "themes" | "priority" | "transcription" | "dialogue" | "transcription_verified" | "memory_refs" | "after_reply">;

export type ExtractUsability = "usable" | "not_extract" | "no_media" | "other_character" | "already_shown" | "transcript_unreliable";

/** Why one video cannot be offered right now (the first reason found), or "usable". */
export function extractUsability(
  video: ExtractVideo,
  input: { character: string; shownVideoIds: readonly string[]; requireVerifiedTranscript: boolean },
): ExtractUsability {
  if (videoNature(video) !== "extract") return "not_extract";
  if (!video.video_url) return "no_media";
  if (!videoAvailableForCharacter(video, input.character)) return "other_character";
  if (input.shownVideoIds.includes(video.id)) return "already_shown";
  const status = extractTranscriptStatus(video);
  // « unknown » is never silent; a spoken extract without transcription is never usable.
  if (status === "silent" || status === "spoken_verified") return "usable";
  if (status === "spoken_unverified" && !input.requireVerifiedTranscript) return "usable";
  return "transcript_unreliable";
}

export function extractPresentation(video: Pick<ExtractVideo, "dialogue" | "after_reply">, placement: ExtractPlacement = "during"): CinematicPresentation {
  // The video's own box wins over the general setting (lot 16).
  return video.after_reply || video.dialogue === "spoken" || placement === "after" ? "interrupt" : "overlay";
}

export type ExtractFrequencyBlock = "extracts_disabled" | "extract_first_turn" | "extract_spacing" | "extract_session_maximum";

/** Frequency rules of the extracts themselves (never those of the cinematics). */
export function extractFrequencyBlock(
  settings: ExtractSettings,
  input: { userTurn: number; lastExtractTurn: number | null; extractsShown: number },
): ExtractFrequencyBlock | null {
  if (!settings.ENABLED) return "extracts_disabled";
  if (input.userTurn < settings.MIN_TURNS_BEFORE_FIRST) return "extract_first_turn";
  if (input.lastExtractTurn != null && input.userTurn - input.lastExtractTurn < settings.MIN_TURNS_BETWEEN) return "extract_spacing";
  if (settings.MAX_PER_SESSION > 0 && input.extractsShown >= settings.MAX_PER_SESSION) return "extract_session_maximum";
  return null;
}

// ── Memories in play ─────────────────────────────────────────────────────────

/**
 * References that count for this reply: those of the souvenirs sent to the called character, in search
 * rank order. None when the setting ignores memories.
 */
export function extractMemoryRefsInPlay(sentRefs: readonly string[] | undefined, character: string, mode: ExtractMemoryLink): string[] {
  if (mode === "off") return [];
  const prefix = `${character.trim().toLowerCase()}:`;
  return (sentRefs ?? []).filter((ref) => ref.startsWith(prefix));
}

/** References the extract shares with the memories in play, best search rank first. */
export function extractSharedMemoryRefs(video: Pick<ExtractVideo, "memory_refs">, refsInPlay: readonly string[]): string[] {
  const own = new Set(video.memory_refs ?? []);
  return refsInPlay.filter((ref) => own.has(ref));
}

// ── Chronology (lot 10) ──────────────────────────────────────────────────────

/**
 * « max:J-2.08 » = Max, two days ago, eighth souvenir of that day: the souvenirs (and so the extracts linked to
 * them by Notion « Timeline ») carry the order of the events. Only the day is read: the other prefixes
 * (« M-3 », « permanent », « aujourd'hui ») do not date an event.
 */
const REF_DAY = /^[^:]+:(J-\d+)\.\d+$/i;

export function memoryRefDay(ref: string): string | null {
  const match = REF_DAY.exec(ref.trim());
  return match ? match[1].toUpperCase() : null;
}

export function memoryRefsDays(refs: readonly string[] | undefined): Set<string> {
  return new Set((refs ?? []).map(memoryRefDay).filter((day): day is string => day !== null));
}

/**
 * The extract belongs to another day than every souvenir sent for this reply: it shows an event before or after
 * what the character is telling (call 6e7526f7: the chalet of day -3 shown on a reply about the hotel of day -2).
 * Nothing is judged without a dated souvenir in play or without a dated reference on the extract. `unlessAsked`:
 * the player named the extract's subject in the question itself, which overrides the order.
 */
export function extractOutOfChronology(video: Pick<ExtractVideo, "memory_refs">, refsInPlay: readonly string[], unlessAsked = false): boolean {
  if (unlessAsked) return false;
  const inPlay = memoryRefsDays(refsInPlay);
  const own = memoryRefsDays(video.memory_refs);
  if (!inPlay.size || !own.size) return false;
  return ![...own].some((day) => inPlay.has(day));
}

/** The question names the extract when a word of it is carried by at most three extracts (3 ÷ 3 = 1; a word of seven scores 0.43). */
export const EXTRACT_ASKED_MIN_RELEVANCE = 1;

// ── Questions that call for no extract (lot 13) ──────────────────────────────

/** « Qu'est-ce que ça te fait », « tu te sens comment » : the player asks about the character now, not about a scene. */
const ASKS_FEELING = /(?<![\p{L}])(?:(?:ça|cela)\s+(?:te|vous)\s+(?:fait|rend)(?!\s+(?:penser|dire|rire))|(?:tu\s+te|vous\s+vous)\s+(?:sens|sentez)|(?:te\s+sens-tu|vous\s+sentez-vous|ressens-tu|ressentez-vous)|(?:tu|vous)\s+(?:ressens|ressentez)|(?:ton|votre)\s+ressenti|how do you feel)(?![\p{L}])/iu;

/**
 * The whole question only asks who a first name is (« C'est qui Peter ? »): the reply introduces a person, and the
 * name alone linked an extract of another man (6 Dec replay). Case-sensitive on the name; anything said before or
 * after (« Comment ça Peter est mort, c'est qui Peter ») leaves the extracts offered.
 */
const ASKS_ONLY_WHO = /^(?:(?:[Ee]t|[Mm]ais|[Ee]uh|[Aa]lors|[Oo]k|[Dd]['’]accord|[Oo]uais|[Oo]ui)[\s,.…]+)*(?:(?:[Cc]['’]est qui|[Qq]ui est|[Qq]ui c['’]est)\s+\p{Lu}[\p{L}-]+(?:\s*,?\s*[Dd]éjà)?|\p{Lu}[\p{L}-]+\s*,?\s*c['’]est qui)[\s?.!…]*$/u;

export type ExtractQuestionBlock = "extract_feeling_question" | "extract_identity_question";

/** Deterministic, before any model call. A question that also asks to be told keeps the extracts. */
export function extractQuestionBlock(userMessage: string): ExtractQuestionBlock | null {
  const text = userMessage.trim();
  if (ASKS_ONLY_WHO.test(text)) return "extract_identity_question";
  if (ASKS_FEELING.test(text) && !asksForAccount(text)) return "extract_feeling_question";
  return null;
}

export interface ExtractCandidateInput {
  /** Only the « film pas vu » path (`unseen`) shows extracts. */
  path: ExperiencePath | null | undefined;
  character: string;
  shownVideoIds: readonly string[];
  settings: ExtractSettings;
  userTurn: number;
  lastExtractTurn: number | null;
  /** `extractMemoryRefsInPlay` of this reply: read by the « required » condition and by the chronology. */
  memoryRefs?: readonly string[];
  /** The player's sentence and the called character's names: a subject named in the question overrides the chronology. */
  userMessage?: string;
  extraNames?: readonly string[];
}

export type ExtractCandidates =
  | { ok: true; candidates: ExtractVideo[]; skippedByReason: Record<string, number>; outOfChronologyIds?: string[] }
  | { ok: false; reason: string; skippedByReason: Record<string, number>; outOfChronologyIds?: string[] };

export function selectExtractCandidates(videos: readonly ExtractVideo[], input: ExtractCandidateInput): ExtractCandidates {
  const skippedByReason: Record<string, number> = {};
  if (input.path !== "unseen") return { ok: false, reason: "extract_film_seen_path", skippedByReason };
  const extracts = videos.filter((video) => videoNature(video) === "extract");
  const extractsShown = extracts.filter((video) => input.shownVideoIds.includes(video.id)).length;
  const block = extractFrequencyBlock(input.settings, { userTurn: input.userTurn, lastExtractTurn: input.lastExtractTurn, extractsShown });
  if (block) return { ok: false, reason: block, skippedByReason };
  const questionBlock = input.userMessage ? extractQuestionBlock(input.userMessage) : null;
  if (questionBlock) return { ok: false, reason: questionBlock, skippedByReason };
  const candidates: ExtractVideo[] = [];
  for (const video of extracts) {
    const usability = extractUsability(video, { character: input.character, shownVideoIds: input.shownVideoIds,
      requireVerifiedTranscript: input.settings.REQUIRE_VERIFIED_TRANSCRIPT });
    if (usability === "usable") candidates.push(video);
    else skippedByReason[usability] = (skippedByReason[usability] ?? 0) + 1;
  }
  if (!candidates.length) return { ok: false, reason: "extract_no_usable_candidate", skippedByReason };
  // Chronology: an extract of another day than the souvenirs in play is not offered, unless the question names it.
  const asked = input.userMessage
    ? extractRelevance(candidates, { userMessage: input.userMessage, replyText: "" }, input.extraNames ?? [])
    : new Map<string, number>();
  const inOrder = candidates.filter((video) => !extractOutOfChronology(video, input.memoryRefs ?? [], (asked.get(video.id) ?? 0) >= EXTRACT_ASKED_MIN_RELEVANCE));
  if (inOrder.length < candidates.length) skippedByReason.out_of_chronology = candidates.length - inOrder.length;
  const outOfChronologyIds = candidates.filter((video) => !inOrder.includes(video)).map((video) => video.id);
  if (!inOrder.length) return { ok: false, reason: "extract_no_candidate_in_order", skippedByReason, outOfChronologyIds };
  if (input.settings.MEMORY_LINK !== "required") return { ok: true, candidates: inOrder, skippedByReason, outOfChronologyIds };
  const linked = inOrder.filter((video) => extractSharedMemoryRefs(video, input.memoryRefs ?? []).length > 0);
  if (linked.length < inOrder.length) skippedByReason.no_memory_link = inOrder.length - linked.length;
  if (!linked.length) return { ok: false, reason: "extract_no_linked_candidate", skippedByReason };
  return { ok: true, candidates: linked, skippedByReason, outOfChronologyIds };
}

// ── Selection call ───────────────────────────────────────────────────────────

export interface ExtractExchangeLine { speaker: "player" | "character"; text: string }

export interface ExtractSelectionInput {
  replyText: string;
  userMessage: string;
  characterName: string;
  candidates: ExtractVideo[];
  /** Extracts already shown this session (title and what they brought), so a new one must add something. */
  shown?: ReadonlyArray<{ title: string; summary: string }>;
  recentExchanges?: ExtractExchangeLine[];
  /** Memories in play (`extractMemoryRefsInPlay`): linked extracts come first and are marked. */
  memoryRefs?: readonly string[];
  /** When a silent extract plays (settings); default during the voice. */
  placement?: ExtractPlacement;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type ExtractSelection =
  | { status: "selected"; videoId: string; confidence: number; reason: string; replyCue: string; videoCue: string; complement: string;
    presentation: CinematicPresentation; latencyMs: number }
  | { status: "none" | "low_confidence" | "weak_link" | "no_complement" | "invalid" | "timeout" | "error" | "no_candidates"; latencyMs: number; detail?: string };

export type ExtractSelectorLLM = (messages: Message[], options: { signal?: AbortSignal; timeoutMs: number }) => Promise<string>;

export const EXTRACT_SELECTOR_SYSTEM_PROMPT = `Tu choisis un EXTRAIT DU FILM à montrer au joueur, qui n'a PAS vu le film, en réponse à ce qu'il vient de dire.
Règles :
- Choisis uniquement parmi les EXTRAITS CANDIDATS.
- Pour chaque extrait, « montre » = ce que l'image montre ; « dit » = ce qui est prononcé dans l'extrait (transcription). Ne confonds pas les deux.
- Les extraits sont classés du plus proche au moins proche de la question du joueur. Réponds d'abord à la QUESTION : le lien doit venir de la question ou du début de la réplique (ses deux premières phrases), jamais d'un lieu ou d'un souvenir cité en passant plus loin.
- Il faut un lien CONCRET entre la question du joueur / la réplique du personnage et l'extrait : même lieu, même action, même objet, même événement, même parole. Un prénom seul, un thème commun ou une ambiance ne suffisent pas.
- L'extrait doit APPORTER quelque chose que la réplique ne dit pas déjà (une preuve, un détail, une scène à voir). S'il ne ferait que répéter la réplique, retourne null.
- Ne reprends pas un extrait déjà montré, ni un qui apporte la même chose qu'un extrait déjà montré.
- Si aucun extrait ne convient, retourne null : jamais d'extrait par défaut.
Réponds uniquement en JSON, sans autre texte :
{"videoId": "id de l'extrait (ex. v2)" | null, "confidence": nombre 0..1, "replyCue": "mots exacts de la question du joueur ou de la réplique", "videoCue": "mots de « montre » ou « dit » de l'extrait qui y correspondent", "complement": "ce que l'extrait apporte de plus que la réplique"}
Reste bref : replyCue et videoCue = quelques mots recopiés (moins de 15 mots chacun), jamais la description entière ; complement = une phrase courte.`;

/** Added to the instructions only when at least one candidate carries the mention. */
export const EXTRACT_MEMORY_LINK_RULE = `- « souvenir évoqué » signale un extrait qui montre un souvenir que le personnage avait en tête pour cette réplique. À lien égal, préfère-le. Cette mention ne suffit jamais à choisir : sans lien concret et sans apport, retourne null.`;
const MEMORY_LINK_MENTION = "souvenir évoqué";
const ANSWER_INSTRUCTION = "Réponds uniquement en JSON";

// ── What the question is about (lot 9) ───────────────────────────────────────

/** A word tells extracts apart when few candidates carry it (« homme », « porte » are in most of them). */
export const EXTRACT_SPECIFIC_WORD_MAX_SHARE = 0.25;
export const EXTRACT_SPECIFIC_WORD_MIN_DOCS = 3;
/** Sentences of the reply that may anchor the link (the rest is often a memory quoted in passing). */
export const EXTRACT_ANCHOR_REPLY_SENTENCES = 2;
const QUESTION_WORD_WEIGHT = 3;
const REPLY_START_WORD_WEIGHT = 2;

function extractOwnText(video: ExtractVideo): string {
  return [video.title, video.context, video.description, video.ai_description, video.dialogue === "spoken" ? video.transcription : null]
    .filter(Boolean).join(" ");
}

function sentencesOf(text: string): string[] {
  return text.split(/[.!?…\n]+/).map((part) => part.trim()).filter(Boolean);
}

/** What the heard text may anchor a link on: the question, and the first sentences of the reply. */
export function extractAnchorText(context: { userMessage: string; replyText: string }): string {
  return [context.userMessage, ...sentencesOf(context.replyText).slice(0, EXTRACT_ANCHOR_REPLY_SENTENCES)].join(". ");
}

/** How many of these candidates carry the word (own texts, light inflection allowed). */
export function extractWordFrequency(candidates: readonly ExtractVideo[]): (word: string) => number {
  const indexes = candidates.map((video) => wordIndex(extractOwnText(video)));
  const cache = new Map<string, number>();
  return (word) => {
    let count = cache.get(word);
    if (count === undefined) {
      count = indexes.filter((index) => wordIn(word, index.words, index.stems)).length;
      cache.set(word, count);
    }
    return count;
  };
}

/**
 * Words (normalized) carried by few of these candidates: the only ones that may link a reply to an extract.
 * A word in more than a quarter of the candidates (at least three) is as good as no word.
 */
export function extractSpecificWordTest(candidates: readonly ExtractVideo[]): (word: string) => boolean {
  const limit = Math.max(EXTRACT_SPECIFIC_WORD_MIN_DOCS, Math.floor(candidates.length * EXTRACT_SPECIFIC_WORD_MAX_SHARE));
  const frequency = extractWordFrequency(candidates);
  return (word) => frequency(word) <= limit;
}

/**
 * How close each candidate is to the question, by id: specific words shared with the question (weight 3)
 * or with the first sentences of the reply (2), each divided by how many candidates carry it (a word of one
 * extract says more than a word of five). Zero = no concrete tie. Pure and deterministic: the prompt
 * order, the parse order and the journal all recompute the same ranking.
 */
export function extractRelevance(
  candidates: readonly ExtractVideo[],
  context: { userMessage: string; replyText: string },
  extraNames: readonly string[] = [],
): Map<string, number> {
  const specific = extractSpecificWordTest(candidates);
  const frequency = extractWordFrequency(candidates);
  const fromQuestion = new Set(cueWords(context.userMessage, extraNames).content);
  const fromReply = new Set(sentencesOf(context.replyText).slice(0, EXTRACT_ANCHOR_REPLY_SENTENCES)
    .flatMap((sentence) => cueWords(sentence, extraNames).content));
  const usable = (word: string) => !VAGUE_LINK_WORDS.has(word) && specific(word);
  const scores = new Map<string, number>();
  for (const video of candidates) {
    const index = wordIndex(extractOwnText(video));
    let score = 0;
    for (const word of new Set([...fromQuestion, ...fromReply])) {
      if (!usable(word) || !wordIn(word, index.words, index.stems)) continue;
      score += (fromQuestion.has(word) ? QUESTION_WORD_WEIGHT : REPLY_START_WORD_WEIGHT) / Math.max(1, frequency(word));
    }
    scores.set(video.id, Math.round(score * 100) / 100);
  }
  return scores;
}

/**
 * Candidate order, before the cut: closest to the question first (`relevance`), then extracts linked to a
 * memory in play (best search rank first), then priority, then the catalogue order.
 */
export function orderExtractCandidates(videos: readonly ExtractVideo[], memoryRefs: readonly string[] = [],
  relevance?: ReadonlyMap<string, number>): ExtractVideo[] {
  const rank = (video: ExtractVideo) => {
    const best = extractSharedMemoryRefs(video, memoryRefs)[0];
    return best == null ? memoryRefs.length : memoryRefs.indexOf(best);
  };
  return videos
    .map((video, position) => ({ video, position, rank: rank(video) }))
    .sort((a, b) => (relevance?.get(b.video.id) ?? 0) - (relevance?.get(a.video.id) ?? 0) || a.rank - b.rank
      || (a.video.priority ?? Number.MAX_SAFE_INTEGER) - (b.video.priority ?? Number.MAX_SAFE_INTEGER) || a.position - b.position)
    .slice(0, EXTRACT_MAX_CANDIDATES)
    .map((entry) => entry.video);
}

/** One line: what the extract shows and what it says are two distinct fields. */
export function formatExtractCandidateLine(video: ExtractVideo, shortId: string, memoryLinked = false): string {
  const shows = capVideoText(video.description, LINE_TEXT_MAX_CHARS) || capVideoText(video.ai_description, LINE_TEXT_MAX_CHARS);
  const context = capVideoText(video.context, LINE_TEXT_MAX_CHARS);
  const said = video.dialogue === "spoken" ? capVideoText(video.transcription, TRANSCRIPT_MAX_CHARS) : "";
  const themes = (video.themes ?? []).join(", ") || "—";
  return `- id=${shortId} | titre="${capVideoText(video.title, 80)}" | priorité=${video.priority ?? "?"} | thèmes=[${themes}]`
    + (context ? ` | contexte="${context}"` : "")
    + (shows ? ` | montre="${shows}"` : "")
    + (video.dialogue === "spoken" ? ` | dit="${said}"` : " | dit=(rien : extrait silencieux)")
    + (memoryLinked ? ` | ${MEMORY_LINK_MENTION}` : "");
}

function cap(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

export function buildExtractSelectorMessages(input: Pick<ExtractSelectionInput,
  "replyText" | "userMessage" | "characterName" | "candidates" | "shown" | "recentExchanges" | "memoryRefs">): Message[] {
  const refs = input.memoryRefs ?? [];
  const relevance = extractRelevance(input.candidates, { userMessage: input.userMessage, replyText: input.replyText }, [input.characterName]);
  const ordered = orderExtractCandidates(input.candidates, refs, relevance).map((video) => ({ video, linked: extractSharedMemoryRefs(video, refs).length > 0 }));
  const lines = ordered.map(({ video, linked }, index) => formatExtractCandidateLine(video, overlayShortId(index), linked)).join("\n");
  // No identifier and no memory text reaches the selector: only the mention and how to read it.
  const system = ordered.some((entry) => entry.linked)
    ? EXTRACT_SELECTOR_SYSTEM_PROMPT.replace(ANSWER_INSTRUCTION, `${EXTRACT_MEMORY_LINK_RULE}\n${ANSWER_INSTRUCTION}`)
    : EXTRACT_SELECTOR_SYSTEM_PROMPT;
  const name = input.characterName.toUpperCase();
  const history = (input.recentExchanges ?? []).map((line) =>
    `${line.speaker === "player" ? "JOUEUR" : name} : « ${cap(line.text, HISTORY_LINE_MAX_CHARS)} »`).join("\n");
  const shown = (input.shown ?? []).map((entry) => `- « ${cap(entry.title, 80)} »${entry.summary ? ` : ${cap(entry.summary, SHOWN_LINE_MAX_CHARS)}` : ""}`).join("\n");
  return [
    { role: "system", content: system },
    {
      role: "user",
      content: (history ? `ÉCHANGES PRÉCÉDENTS (contexte) :\n${history}\n\n` : "")
        + (shown ? `EXTRAITS DÉJÀ MONTRÉS :\n${shown}\n\n` : "")
        + `JOUEUR : « ${cap(input.userMessage, USER_MAX_CHARS)} »
RÉPLIQUE DE ${name} (en cours) : « ${cap(input.replyText, REPLY_MAX_CHARS)} »

EXTRAITS CANDIDATS :
${lines}

Retourne le JSON.`,
    },
  ];
}

/** The selection may take as long as the reply is still ahead, within bounds. Unknown speech → default wait. */
export function extractSelectionTimeoutMs(remainingSpeechMs: number | null): number {
  if (remainingSpeechMs == null) return EXTRACT_SELECTION_TIMEOUT_MS;
  return Math.min(EXTRACT_SELECTION_MAX_TIMEOUT_MS, Math.max(EXTRACT_SELECTION_MIN_TIMEOUT_MS, Math.round(remainingSpeechMs)));
}

/**
 * Strict reading of the answer. The link is checked against what the extract shows AND says;
 * the player's question counts as much as the reply for the reply cue.
 * `candidates` in prompt order (orderExtractCandidates with the same memories).
 */
export function parseExtractSelection(
  raw: string,
  candidates: readonly ExtractVideo[],
  context: { replyText: string; userMessage: string },
  extraNames: readonly string[] = [],
  /** `extractSpecificWordTest` of ALL the candidates offered (before the cut). Absent: any concrete word counts. */
  isSpecificWord?: (word: string) => boolean,
  /** Candidates sharing a souvenir sent for this reply: that souvenir is their link, the shared word is not asked of them. */
  memoryLinkedIds: ReadonlySet<string> = new Set(),
): { status: "selected"; videoId: string; confidence: number; reason: string; replyCue: string; videoCue: string; complement: string }
  | { status: "none" | "low_confidence" | "weak_link" | "no_complement" | "invalid"; detail?: string } {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return { status: "invalid", detail: "no_json" };
  let parsed: unknown;
  try { parsed = JSON.parse(match[0]); } catch { return { status: "invalid", detail: "bad_json" }; }
  if (!parsed || typeof parsed !== "object") return { status: "invalid", detail: "not_object" };
  const value = parsed as { videoId?: unknown; confidence?: unknown; replyCue?: unknown; videoCue?: unknown; complement?: unknown };
  if (value.videoId == null || value.videoId === "") return { status: "none" };
  const id = typeof value.videoId === "string" ? value.videoId.trim() : "";
  const video = candidates.find((candidate, index) => overlayShortId(index) === id.toLowerCase() || candidate.id === id);
  if (!video) return { status: "invalid", detail: "unknown_video" };
  const confidence = typeof value.confidence === "number" && Number.isFinite(value.confidence) ? Math.min(1, Math.max(0, value.confidence)) : 0;
  if (confidence < OVERLAY_MIN_CONFIDENCE) return { status: "low_confidence", detail: String(confidence) };
  const replyCue = typeof value.replyCue === "string" ? capVideoText(value.replyCue, CUE_MAX_CHARS) : "";
  const videoCue = typeof value.videoCue === "string" ? capVideoText(value.videoCue, CUE_MAX_CHARS) : "";
  const complement = typeof value.complement === "string" ? capVideoText(value.complement, 200) : "";
  // The cue and the shared word come from the player's question or the first sentences of the reply (lot 9:
  // a place or an action quoted at the end of a reply is often a memory in passing, not the answer).
  const heard = extractAnchorText(context);
  const videoTexts = { title: video.title, context: video.context, description: video.description, ai_description: video.ai_description,
    themes: video.themes, transcription: video.dialogue === "spoken" ? video.transcription : null };
  let link = checkOverlayLink({ replyCue, videoCue, confidence }, heard, videoTexts, extraNames,
    { requireSharedWord: true, isSpecificWord, linkedByMemory: memoryLinkedIds.has(video.id) });
  // Lot 11: « raconte-moi ce qui s'est passé à l'hôtel » is answered over several paragraphs; the moment that shows the
  // extract (« l'homme roux est apparu ») comes after the first two sentences. The cue may then come from the whole reply,
  // but only when a specific word of the player's QUESTION is carried by what the extract shows: the question names the
  // subject, not a place or an action quoted in passing. No souvenir exemption here.
  if ("detail" in link && link.detail === "cue_not_in_reply") {
    // What the extract shows only, not what it says: « je comprends » of the question must not link a dialogue.
    const wide = checkOverlayLink({ replyCue, videoCue, confidence }, `${context.userMessage}. ${context.replyText}`, { ...videoTexts, transcription: null }, extraNames,
      { requireSharedWord: true, isSpecificWord, linkSource: context.userMessage });
    if (wide.ok) link = wide;
  }
  if ("detail" in link) return { status: "weak_link", detail: link.detail };
  if (complement.length < EXTRACT_MIN_COMPLEMENT_CHARS) return { status: "no_complement", detail: "empty_complement" };
  return { status: "selected", videoId: video.id, confidence, reason: `« ${replyCue} » ↔ ${videoCue}`, replyCue, videoCue, complement };
}

export async function selectExtract(input: ExtractSelectionInput, llm: ExtractSelectorLLM, now = () => performance.now()): Promise<ExtractSelection> {
  const startedAt = now();
  const elapsed = () => Math.round(now() - startedAt);
  if (!input.candidates.length || !input.replyText.trim()) return { status: "no_candidates", latencyMs: 0 };
  const timeoutMs = input.timeoutMs ?? EXTRACT_SELECTION_TIMEOUT_MS;
  const controller = new AbortController();
  const abortFromParent = () => controller.abort(input.signal?.reason);
  if (input.signal?.aborted) return { status: "error", latencyMs: 0, detail: "aborted" };
  input.signal?.addEventListener("abort", abortFromParent, { once: true });
  let timer: ReturnType<typeof setTimeout> | null = null;
  const deadline = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => { controller.abort("extract-selection-timeout"); resolve("timeout"); }, timeoutMs);
  });
  try {
    const answer = await Promise.race([llm(buildExtractSelectorMessages(input), { signal: controller.signal, timeoutMs }), deadline]);
    if (answer === "timeout") return { status: "timeout", latencyMs: elapsed() };
    const heardContext = { replyText: input.replyText, userMessage: input.userMessage };
    const relevance = extractRelevance(input.candidates, heardContext, [input.characterName]);
    const ordered = orderExtractCandidates(input.candidates, input.memoryRefs, relevance);
    const linkedIds = new Set(ordered.filter((video) => extractSharedMemoryRefs(video, input.memoryRefs ?? []).length > 0).map((video) => video.id));
    const parsed = parseExtractSelection(answer, ordered, heardContext, [input.characterName], extractSpecificWordTest(input.candidates), linkedIds);
    if (parsed.status !== "selected") return { ...parsed, latencyMs: elapsed() };
    const chosen = ordered.find((video) => video.id === parsed.videoId);
    return { ...parsed, presentation: chosen ? extractPresentation(chosen, input.placement) : "overlay", latencyMs: elapsed() };
  } catch (error) {
    if (controller.signal.reason === "extract-selection-timeout") return { status: "timeout", latencyMs: elapsed() };
    return { status: "error", latencyMs: elapsed(), detail: error instanceof Error ? error.message.slice(0, 120) : "error" };
  } finally {
    if (timer) clearTimeout(timer);
    input.signal?.removeEventListener("abort", abortFromParent);
  }
}

// ── Decision still valid? ────────────────────────────────────────────────────

export interface ExtractDecisionContext {
  /** The turn that was selected for is still the current one (no newer turn, no abort). */
  turnIsCurrent: boolean;
  /** The reply of that turn is still being prepared or spoken. */
  replyInFlight: boolean;
  /** The character on screen is still the one the selection was made for. */
  sameCharacter: boolean;
  /** No other video (cinematic or extract) is waiting or playing. */
  transitionIdle: boolean;
  /** The extract was reserved or shown meanwhile. */
  alreadyShown: boolean;
  /** Silent extracts are laid over the voice: enough speech must remain. */
  enoughSpeechForOverlay: boolean;
  presentation: CinematicPresentation;
}

/** The reason a late or misattached decision is dropped, or null. No waiting, no artificial delay. */
export function extractDecisionBlockedReason(context: ExtractDecisionContext): string | null {
  if (!context.turnIsCurrent) return "extract_other_turn";
  if (!context.sameCharacter) return "extract_other_character";
  if (!context.replyInFlight) return "extract_reply_over";
  if (!context.transitionIdle) return "extract_video_overlap";
  if (context.alreadyShown) return "extract_already_shown";
  if (context.presentation === "overlay" && !context.enoughSpeechForOverlay) return "extract_reply_too_short";
  return null;
}

// ── What the character knows afterwards ──────────────────────────────────────

export const EXTRACT_POST_VIDEO_MAX_CHARS = 900;
export const EXTRACT_SAID_MAX_CHARS = 420;

/**
 * Context for the next turn after an extract was really shown: the question that
 * led to it, what was shown and (spoken) what was said, partial when cut short.
 * Never claims content that was not broadcast.
 */
export function buildExtractPostVideoContext(
  video: Pick<ExtractVideo, "title" | "description" | "ai_description" | "dialogue" | "transcription">,
  options: { question: string; partial: boolean },
): string {
  const shows = capVideoText(video.description, 300) || capVideoText(video.ai_description, 300);
  const said = video.dialogue === "spoken" && !options.partial ? capVideoText(video.transcription, EXTRACT_SAID_MAX_CHARS) : "";
  const lines = [
    `Le joueur vient de voir un extrait du film : « ${capVideoText(video.title, 80)} »${options.partial ? " (interrompu avant la fin)" : ""}.`,
    options.question.trim() ? `Il avait demandé : « ${capVideoText(options.question, 200)} ». Reprends le fil de cette question sans la répéter.` : "",
    shows ? `Ce que l'extrait montrait : ${shows}` : "",
    said ? `Ce qui y était dit : « ${said} »` : "",
    options.partial && video.dialogue === "spoken" ? "Il n'a entendu que le début : ne lui attribue pas la suite." : "",
  ].filter(Boolean);
  const text = lines.join("\n");
  return text.length <= EXTRACT_POST_VIDEO_MAX_CHARS ? text : `${text.slice(0, EXTRACT_POST_VIDEO_MAX_CHARS - 1).trimEnd()}…`;
}

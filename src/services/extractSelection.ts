/**
 * Film extracts as video answers (« film pas vu » path).
 *
 * One souvenir, one code, its extracts (lot 18, Ulrich, 10 December 2026): an extract is shown only
 * when it carries the exact reference of the souvenir the character is telling. No other path exists:
 * no shared word, no paraphrase, no day order, no cinematic pool.
 *
 * - Candidates: extracts with a media, playable for the character, not shown yet, with a reliable
 *   transcript status, whose « Timeline » names one of the souvenirs sent to the character this turn.
 *   None → no model call.
 * - Question: none on a question about the character's feeling, or only about who a first name is.
 * - Identification (the only judgement): one bounded call once the reply text exists, asked which ONE
 *   of the souvenirs sent the reply tells, or none. It never sees the videos.
 * - Choice (code only): the candidate carrying that reference, by priority then catalogue order.
 * - Presentation: spoken → after the reply, with its own sound; silent → laid over the voice, unless
 *   the general setting or the video's own box « Après la réplique » makes it wait.
 * - A decision that arrives late, for another turn, character or call, or while another video is on,
 *   is dropped (`extractDecisionBlockedReason`).
 */
import { extractTranscriptStatus } from "../../supabase/functions/_shared/videoMetadata";
import { asksForAccount } from "@/services/accountRequest";
import { getLexicon } from "@/services/lexicon";
import type { CinematicPresentation } from "@/services/cinematicTransition";
import type { ExperiencePath } from "@/services/experienceFrame";
import { OVERLAY_MIN_CONFIDENCE, type Message } from "@/services/overlayVideoSelector";
import type { ExtractPlacement, ExtractSettings } from "@/services/settingsService";
import { capVideoText } from "@/services/videoCandidateLine";
import { videoAvailableForCharacter, videoNature } from "@/services/videoEligibility";
import type { VideoTriggerRow } from "@/services/videoTriggerService";

export const EXTRACT_SELECTION_MIN_TIMEOUT_MS = 1_500;
export const EXTRACT_SELECTION_MAX_TIMEOUT_MS = 5_000;
export const EXTRACT_SELECTION_TIMEOUT_MS = 3_500;
export const EXTRACT_SELECTOR_MAX_TOKENS = 400;
const MEMORY_TEXT_MAX_CHARS = 1_800;
const REPLY_MAX_CHARS = 1_000;
const USER_MAX_CHARS = 300;
const CUE_MAX_CHARS = 120;
const CUE_MIN_CHARS = 8;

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

/** One souvenir sent to the character for this reply: its code (« max:J-1.11 ») and its text. */
export interface SentMemory { ref: string; text: string }

/** The called character's own souvenirs, in search rank order. */
export function extractMemoriesInPlay(sent: readonly SentMemory[] | undefined, character: string): SentMemory[] {
  const prefix = `${character.trim().toLowerCase()}:`;
  return (sent ?? []).filter((memory) => memory.ref.startsWith(prefix));
}

/** References the extract shares with those given, in their order. */
export function extractSharedMemoryRefs(video: Pick<ExtractVideo, "memory_refs">, refsInPlay: readonly string[]): string[] {
  const own = new Set(video.memory_refs ?? []);
  return refsInPlay.filter((ref) => own.has(ref));
}

/** The extract of one souvenir: lowest priority number first, then catalogue order. Null when none carries it. */
export function extractForMemory(candidates: readonly ExtractVideo[], ref: string): ExtractVideo | null {
  const rank = (video: ExtractVideo) => video.priority ?? Number.MAX_SAFE_INTEGER;
  return candidates.filter((video) => (video.memory_refs ?? []).includes(ref)).sort((x, y) => rank(x) - rank(y))[0] ?? null;
}

// ── Questions that call for no extract (lot 13) ──────────────────────────────

export type ExtractQuestionBlock = "extract_feeling_question" | "extract_identity_question";

/**
 * Deterministic, before any model call. A question that also asks to be told keeps the extracts. Two questions
 * call for none: how the character feels now, and who a first name is when that is the whole question (case-
 * sensitive on the name; 6 Dec replay: the name alone linked an extract of another man). Words in `lexicon/`.
 */
export function extractQuestionBlock(userMessage: string): ExtractQuestionBlock | null {
  const text = userMessage.trim();
  const { asksOnlyWho, asksFeeling } = getLexicon().video;
  if (asksOnlyWho.test(text)) return "extract_identity_question";
  if (asksFeeling.test(text) && !asksForAccount(text)) return "extract_feeling_question";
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
  /** References of `extractMemoriesInPlay` for this reply. */
  memoryRefs: readonly string[];
  userMessage?: string;
}

export type ExtractCandidates =
  | { ok: true; candidates: ExtractVideo[]; skippedByReason: Record<string, number> }
  | { ok: false; reason: string; skippedByReason: Record<string, number> };

export function selectExtractCandidates(videos: readonly ExtractVideo[], input: ExtractCandidateInput): ExtractCandidates {
  const skippedByReason: Record<string, number> = {};
  if (input.path !== "unseen") return { ok: false, reason: "extract_film_seen_path", skippedByReason };
  const extracts = videos.filter((video) => videoNature(video) === "extract");
  const extractsShown = extracts.filter((video) => input.shownVideoIds.includes(video.id)).length;
  const block = extractFrequencyBlock(input.settings, { userTurn: input.userTurn, lastExtractTurn: input.lastExtractTurn, extractsShown });
  if (block) return { ok: false, reason: block, skippedByReason };
  const questionBlock = input.userMessage ? extractQuestionBlock(input.userMessage) : null;
  if (questionBlock) return { ok: false, reason: questionBlock, skippedByReason };
  const usable: ExtractVideo[] = [];
  for (const video of extracts) {
    const usability = extractUsability(video, { character: input.character, shownVideoIds: input.shownVideoIds,
      requireVerifiedTranscript: input.settings.REQUIRE_VERIFIED_TRANSCRIPT });
    if (usability === "usable") usable.push(video);
    else skippedByReason[usability] = (skippedByReason[usability] ?? 0) + 1;
  }
  if (!usable.length) return { ok: false, reason: "extract_no_usable_candidate", skippedByReason };
  const linked = usable.filter((video) => extractSharedMemoryRefs(video, input.memoryRefs).length > 0);
  if (linked.length < usable.length) skippedByReason.no_memory_link = usable.length - linked.length;
  if (!linked.length) return { ok: false, reason: "extract_no_linked_candidate", skippedByReason };
  return { ok: true, candidates: linked, skippedByReason };
}

// ── Which souvenir is being told ─────────────────────────────────────────────

export interface ExtractSelectionInput {
  replyText: string;
  userMessage: string;
  characterName: string;
  /** All the souvenirs sent for this reply, linked to a video or not: the choice is never forced. */
  memories: readonly SentMemory[];
  candidates: ExtractVideo[];
  /** When a silent extract plays (settings); default during the voice. */
  placement?: ExtractPlacement;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type ExtractSelection =
  | { status: "selected"; videoId: string; memoryRef: string; confidence: number; reason: string; replyCue: string;
    presentation: CinematicPresentation; latencyMs: number }
  | { status: "none" | "low_confidence" | "weak_link" | "invalid" | "no_extract_for_memory" | "timeout" | "error" | "no_candidates";
    latencyMs: number; detail?: string; memoryRef?: string };

export type ExtractSelectorLLM = (messages: Message[], options: { signal?: AbortSignal; timeoutMs: number }) => Promise<string>;

export const EXTRACT_MEMORY_SYSTEM_PROMPT = `Tu identifies LE souvenir qu'un personnage est en train de raconter dans sa réplique.
Règles :
- Choisis UN SEUL souvenir de la liste : celui dont la réplique raconte les faits (même moment, même lieu, mêmes personnes, mêmes actions) pour répondre à la question.
- Un même lieu, un même objet, un même prénom ou un même thème ne suffisent pas : ce doit être le même événement.
- Retourne null si la réplique raconte autre chose, ne raconte aucun événement (émotion, opinion, question), ne cite le souvenir qu'en passant, ou mélange plusieurs souvenirs sans qu'un seul domine.
- Dans le doute, retourne null.
Réponds uniquement en JSON, sans autre texte :
{"souvenir": "s1" | null, "confidence": nombre 0..1, "replyCue": "mots exacts de la réplique (moins de 15 mots) où ce souvenir est raconté"}`;

const memoryShortId = (index: number) => `s${index + 1}`;

function cap(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/** No reference and no video reaches the model: only the numbered souvenir texts. */
export function buildExtractSelectorMessages(input: Pick<ExtractSelectionInput, "replyText" | "userMessage" | "characterName" | "memories">): Message[] {
  const name = input.characterName.toUpperCase();
  const memories = input.memories.map((memory, index) => `[${memoryShortId(index)}]\n${cap(memory.text, MEMORY_TEXT_MAX_CHARS)}`).join("\n\n");
  return [
    { role: "system", content: EXTRACT_MEMORY_SYSTEM_PROMPT },
    {
      role: "user",
      content: `JOUEUR : « ${cap(input.userMessage, USER_MAX_CHARS)} »
RÉPLIQUE DE ${name} : « ${cap(input.replyText, REPLY_MAX_CHARS)} »

SOUVENIRS DE ${name} :
${memories}

Retourne le JSON.`,
    },
  ];
}

/** The selection may take as long as the reply is still ahead, within bounds. Unknown speech → default wait. */
export function extractSelectionTimeoutMs(remainingSpeechMs: number | null): number {
  if (remainingSpeechMs == null) return EXTRACT_SELECTION_TIMEOUT_MS;
  return Math.min(EXTRACT_SELECTION_MAX_TIMEOUT_MS, Math.max(EXTRACT_SELECTION_MIN_TIMEOUT_MS, Math.round(remainingSpeechMs)));
}

const comparable = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Strict reading: one listed souvenir, enough confidence, and a quote that really is in the reply. */
export function parseExtractSelection(raw: string, memories: readonly SentMemory[], replyText: string):
  | { status: "identified"; memoryRef: string; confidence: number; replyCue: string }
  | { status: "none" | "low_confidence" | "weak_link" | "invalid"; detail?: string } {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return { status: "invalid", detail: "no_json" };
  let parsed: unknown;
  try { parsed = JSON.parse(match[0]); } catch { return { status: "invalid", detail: "bad_json" }; }
  if (!parsed || typeof parsed !== "object") return { status: "invalid", detail: "not_object" };
  const value = parsed as { souvenir?: unknown; confidence?: unknown; replyCue?: unknown };
  if (value.souvenir == null || value.souvenir === "") return { status: "none" };
  const id = typeof value.souvenir === "string" ? value.souvenir.trim().toLowerCase() : "";
  const memory = memories.find((_, index) => memoryShortId(index) === id);
  if (!memory) return { status: "invalid", detail: "unknown_memory" };
  const confidence = typeof value.confidence === "number" && Number.isFinite(value.confidence) ? Math.min(1, Math.max(0, value.confidence)) : 0;
  if (confidence < OVERLAY_MIN_CONFIDENCE) return { status: "low_confidence", detail: String(confidence) };
  const replyCue = typeof value.replyCue === "string" ? capVideoText(value.replyCue, CUE_MAX_CHARS) : "";
  const cue = comparable(replyCue);
  if (cue.length < CUE_MIN_CHARS || !comparable(replyText).includes(cue)) return { status: "weak_link", detail: "cue_not_in_reply" };
  return { status: "identified", memoryRef: memory.ref, confidence, replyCue };
}

export async function selectExtract(input: ExtractSelectionInput, llm: ExtractSelectorLLM, now = () => performance.now()): Promise<ExtractSelection> {
  const startedAt = now();
  const elapsed = () => Math.round(now() - startedAt);
  if (!input.candidates.length || !input.memories.length || !input.replyText.trim()) return { status: "no_candidates", latencyMs: 0 };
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
    const parsed = parseExtractSelection(answer, input.memories, input.replyText);
    if (parsed.status !== "identified") return { ...parsed, latencyMs: elapsed() };
    const video = extractForMemory(input.candidates, parsed.memoryRef);
    if (!video) return { status: "no_extract_for_memory", memoryRef: parsed.memoryRef, latencyMs: elapsed() };
    return { status: "selected", videoId: video.id, memoryRef: parsed.memoryRef, confidence: parsed.confidence, replyCue: parsed.replyCue,
      reason: `${parsed.memoryRef} · « ${parsed.replyCue} »`, presentation: extractPresentation(video, input.placement), latencyMs: elapsed() };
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

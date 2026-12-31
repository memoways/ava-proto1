/**
 * « L'image suit le moment raconté » (`TOLD_MOMENT` per environment, off by default; rule approved by Ulrich, 17 Dec 2026).
 * Pure: shared by the call (`IndexPRD4`) and the replay bench.
 *
 * One question to the model per reply, in place of the film extracts' own: which moment of the story is being told (two at
 * most), among every moment of the character that has a video, or none. The code then chooses the video:
 *  1. « film pas vu » and an extract of that moment not shown yet: the extract;
 *  2. otherwise the cinematic of that moment;
 *  3. a moment told that has neither to show: no video at all (lot 2, Ulrich, 17 Dec 2026: general images shown over a told
 *     moment were rated 2.58 on average, five out of six wrong in call c729cb8f). Two exceptions (31 Dec 2026, too few
 *     cinematics since lot 2): references « aujourd'hui » or « permanent » only are a present state, not a scene, so general
 *     images stay possible; and with `TOLD_MOMENT_FALLBACK` (per environment, off by default) they are again possible after
 *     three exchanges without a cinematic (`generalImageReason`);
 *  4. no moment told: no video anchored to a moment. Cinematics without souvenir or day keep their own rules, as does an
 *     ambiance link (`toldAmbianceCandidates`).
 * When the recognition fails, nobody knows whether a moment is being told: no general image either (`generalImageAllowed`).
 * A shared word never decides, and the day of the story is the day of the moment told.
 *
 * The souvenir texts of the RAG index are readable by admins only, so a moment is described by what a player's browser
 * already holds: the sheets of its videos, plus the souvenir text when it was sent to the character for this reply. Souvenirs sent
 * without any video are offered too, so a moment that has no image is named as such instead of being forced onto another.
 */
import { cinematicKinds, memoryRefDay } from "../../supabase/functions/_shared/videoMetadata";
import { hasCharacterLink, type MemoryLinkVideo } from "@/services/cinematicMemoryLink";
import { extractForMemory, extractPresentation, type ExtractSelection, type ExtractVideo, type SentMemory } from "@/services/extractSelection";
import { OVERLAY_MIN_CONFIDENCE, type Message } from "@/services/overlayVideoSelector";
import { capVideoText } from "@/services/videoCandidateLine";
import { videoAvailableForCharacter, videoNature } from "@/services/videoEligibility";
import type { ExtractPlacement } from "@/services/settingsService";
import type { VideoTriggerRow } from "@/services/videoTriggerService";

export const TOLD_MOMENT_MAX_TOKENS = 200;
/** Moments kept from one answer: the most detailed first. */
export const TOLD_MOMENT_MAX = 2;
const SHEET_MAX_CHARS = 260;
const SPEECH_MAX_CHARS = 160;
const MEMORY_MAX_CHARS = 480;
const REPLY_MAX_CHARS = 1_000;
const USER_MAX_CHARS = 300;
const CUE_MAX_CHARS = 120;
const CUE_MIN_CHARS = 8;
/** A quote the model shortened: one passage skipped at most, and at least this many words in a row of the reply on one side. */
const CUE_PASSAGE_MIN_WORDS = 5;

export type MomentVideo = Pick<VideoTriggerRow, "id" | "title" | "nature" | "characters" | "video_url" | "memory_refs" | "priority">
  & Partial<Pick<VideoTriggerRow, "context" | "description" | "ai_description" | "transcription">> & { place?: string | null };

/** One moment offered to the model: the souvenirs illustrated by exactly the same videos count as one. */
export interface StoryMoment { refs: string[]; text: string; illustrated: boolean }

const cap = (text: string, max: number) => capVideoText(text.replace(/\s+/g, " ").trim(), max);

function sheetText(video: MomentVideo): string {
  const shows = [video.context, video.description].filter((text): text is string => Boolean(text?.trim())).join(" ") || video.ai_description || "";
  return [video.title?.trim() ?? "", video.place ? `lieu : ${video.place}` : "", shows ? cap(shows, SHEET_MAX_CHARS) : "",
    video.transcription?.trim() ? `paroles : ${cap(video.transcription.replace(/\bVoix \d+\s*:/g, ""), SPEECH_MAX_CHARS)}` : ""].filter(Boolean).join(" — ");
}

/** Every moment of the character that has a video (shown already or not), then the souvenirs sent that have none. */
export function storyMoments(videos: readonly MomentVideo[], character: string, sent: readonly SentMemory[] = []): StoryMoment[] {
  const prefix = `${character.trim().toLowerCase()}:`;
  const byRef = new Map<string, MomentVideo[]>();
  for (const video of videos) {
    if (!video.video_url || !videoAvailableForCharacter(video as VideoTriggerRow, character)) continue;
    for (const ref of video.memory_refs ?? []) if (ref.startsWith(prefix)) byRef.set(ref, [...(byRef.get(ref) ?? []), video]);
  }
  const sentText = new Map(sent.filter((memory) => memory.ref.startsWith(prefix)).map((memory) => [memory.ref, memory.text]));
  const groups = new Map<string, { refs: string[]; videos: MomentVideo[] }>();
  for (const ref of [...byRef.keys()].sort()) {
    const own = byRef.get(ref)!;
    const key = own.map((video) => video.id).sort().join("|");
    const group = groups.get(key) ?? { refs: [], videos: own };
    group.refs.push(ref);
    groups.set(key, group);
  }
  const souvenir = (ref: string) => sentText.has(ref) ? [`souvenir : ${cap(sentText.get(ref)!, MEMORY_MAX_CHARS)}`] : [];
  return [
    ...[...groups.values()].map((group) => ({ refs: group.refs, illustrated: true,
      text: [...group.refs.flatMap(souvenir), ...group.videos.map(sheetText)].join(" / ") })),
    ...[...sentText.keys()].filter((ref) => !byRef.has(ref)).map((ref) => ({ refs: [ref], illustrated: false, text: souvenir(ref)[0] })),
  ];
}

// No example identifier in the expected format: the model copied it as its answer (replay of 17 Dec 2026).
export const TOLD_MOMENT_SYSTEM_PROMPT = `Tu identifies quel moment de l'histoire un personnage est en train de raconter dans sa réplique.
Règles :
- Choisis le moment de la liste dont la réplique raconte les faits (même lieu, mêmes personnes, mêmes actions). La question du joueur aide à comprendre.
- Un même objet (le fusil), un même lieu, un même prénom ou un même thème ne suffisent pas : ce doit être le même événement.
- Si la réplique raconte plusieurs moments, donne-en deux au plus, le plus détaillé d'abord.
- Retourne une liste vide si elle ne raconte aucun événement (état présent, émotion, opinion, question) ou un événement absent de la liste.
Réponds uniquement en JSON : {"replyCue": "mots exacts de la réplique (moins de 15 mots)", "moments": [identifiants recopiés entre crochets], "confidence": 0..1}`;

const momentId = (index: number) => `m${index + 1}`;

export interface ToldMomentInput {
  replyText: string;
  userMessage: string;
  characterName: string;
  moments: readonly StoryMoment[];
  signal?: AbortSignal;
  timeoutMs: number;
}

export function buildToldMomentMessages(input: Pick<ToldMomentInput, "replyText" | "userMessage" | "characterName" | "moments">): Message[] {
  const name = input.characterName.toUpperCase();
  return [
    { role: "system", content: TOLD_MOMENT_SYSTEM_PROMPT },
    { role: "user", content: `MOMENTS DE ${name} :\n${input.moments.map((moment, index) => `[${momentId(index)}] ${moment.text}`).join("\n")}

JOUEUR : « ${cap(input.userMessage, USER_MAX_CHARS)} »
RÉPLIQUE DE ${name} : « ${cap(input.replyText, REPLY_MAX_CHARS)} »

Retourne le JSON.` },
  ];
}

export type ToldMoment =
  | { status: "told"; moments: StoryMoment[]; confidence: number; replyCue: string; latencyMs: number }
  | { status: "none" | "low_confidence" | "weak_link" | "invalid" | "timeout" | "error" | "no_candidates"; latencyMs: number; detail?: string; rejectedCue?: string };

const comparable = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * The passage of the reply the model quoted, or null. Asked for a short quote, the model sometimes skips words in the middle
 * (« À l'hôtel, [...] Anne a saisi une poêle », call c729cb8f, turn 2): accepted when both sides are word for word in the reply,
 * in the same order, and only the longer side is kept, so the quote returned was always really said in one go. A changed, added
 * or moved word, or a second skip, still refuses it.
 */
export function quotedPassage(cue: string, replyText: string): string | null {
  const quote = comparable(cue.replace(/…$/, ""));
  if (quote.length < CUE_MIN_CHARS) return null;
  if (comparable(replyText).includes(quote)) return cue;
  const reply = ` ${comparable(replyText)} `;
  const text = cue.normalize("NFC");
  const words = [...text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)];
  const piece = (from: number, to: number) => text.slice(words[from].index, words[to - 1].index! + words[to - 1][0].length);
  for (let cut = words.length - 1; cut >= 1; cut -= 1) {
    if (Math.max(cut, words.length - cut) < CUE_PASSAGE_MIN_WORDS) continue;
    const start = ` ${comparable(piece(0, cut))} `;
    const at = reply.indexOf(start);
    if (at < 0 || !reply.includes(` ${comparable(piece(cut, words.length))} `, at + start.length - 1)) continue;
    return cut >= words.length - cut ? piece(0, cut) : piece(cut, words.length);
  }
  return null;
}

/** Strict reading: listed moments only, enough confidence, and a quote that really is in the reply. */
export function parseToldMoment(raw: string, moments: readonly StoryMoment[], replyText: string):
  | { status: "told"; moments: StoryMoment[]; confidence: number; replyCue: string }
  | { status: "none" | "low_confidence" | "weak_link" | "invalid"; detail?: string; rejectedCue?: string } {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return { status: "invalid", detail: "no_json" };
  let value: { moments?: unknown; confidence?: unknown; replyCue?: unknown };
  try { value = JSON.parse(match[0]); } catch { return { status: "invalid", detail: "bad_json" }; }
  if (!Array.isArray(value.moments)) return { status: "invalid", detail: "no_moments" };
  if (!value.moments.length) return { status: "none" };
  const ids = value.moments.map((id) => String(id).replace(/[[\]\s]/g, "").toLowerCase());
  const named = [...new Set(ids)].flatMap((id) => moments.find((_, index) => momentId(index) === id) ?? []).slice(0, TOLD_MOMENT_MAX);
  if (!named.length) return { status: "invalid", detail: "unknown_moment" };
  const confidence = typeof value.confidence === "number" && Number.isFinite(value.confidence) ? Math.min(1, Math.max(0, value.confidence)) : 0;
  if (confidence < OVERLAY_MIN_CONFIDENCE) return { status: "low_confidence", detail: String(confidence) };
  const answered = typeof value.replyCue === "string" ? capVideoText(value.replyCue, CUE_MAX_CHARS) : "";
  const replyCue = quotedPassage(answered, replyText);
  if (!replyCue) return { status: "weak_link", detail: "cue_not_in_reply", rejectedCue: answered };
  return { status: "told", moments: named, confidence, replyCue };
}

export type ToldMomentLLM = (messages: Message[], options: { signal?: AbortSignal; timeoutMs: number }) => Promise<string>;

/** One bounded call. Anything unexpected means « no moment told », so no video of a precise moment. */
export async function identifyToldMoment(input: ToldMomentInput, llm: ToldMomentLLM, now = () => performance.now()): Promise<ToldMoment> {
  const startedAt = now();
  const elapsed = () => Math.round(now() - startedAt);
  if (!input.moments.some((moment) => moment.illustrated) || !input.replyText.trim()) return { status: "no_candidates", latencyMs: 0 };
  if (input.signal?.aborted) return { status: "error", latencyMs: 0, detail: "aborted" };
  const controller = new AbortController();
  const abortFromParent = () => controller.abort(input.signal?.reason);
  input.signal?.addEventListener("abort", abortFromParent, { once: true });
  let timer: ReturnType<typeof setTimeout> | null = null;
  const deadline = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => { resolve("timeout"); controller.abort("told-moment-timeout"); }, input.timeoutMs);
  });
  try {
    const answer = await Promise.race([llm(buildToldMomentMessages(input), { signal: controller.signal, timeoutMs: input.timeoutMs }), deadline]);
    if (answer === "timeout") return { status: "timeout", latencyMs: elapsed() };
    return { ...parseToldMoment(answer, input.moments, input.replyText), latencyMs: elapsed() };
  } catch (error) {
    if (controller.signal.reason === "told-moment-timeout") return { status: "timeout", latencyMs: elapsed() };
    return { status: "error", latencyMs: elapsed(), detail: error instanceof Error ? error.message.slice(0, 120) : "error" };
  } finally {
    if (timer) clearTimeout(timer);
    input.signal?.removeEventListener("abort", abortFromParent);
  }
}

export const toldRefs = (told: ToldMoment): string[] => told.status === "told" ? told.moments.flatMap((moment) => moment.refs) : [];

/** The day of the story: that of the moment told, null when none is. */
export function toldMomentDay(told: ToldMoment): string | null {
  return toldRefs(told).map(memoryRefDay).find(Boolean) ?? null;
}

/** The extract of the moments told, in their order, among the extracts this turn may show. */
export function toldExtract(told: ToldMoment, candidates: readonly ExtractVideo[]): { video: ExtractVideo; ref: string } | null {
  for (const ref of toldRefs(told)) {
    const video = extractForMemory(candidates, ref);
    if (video) return { video, ref };
  }
  return null;
}

/** The same answer, in the shape of the extracts' own selection: the rest of their path (timing, journal) does not change. */
export function toldExtractSelection(told: ToldMoment, candidates: readonly ExtractVideo[], placement?: ExtractPlacement): ExtractSelection {
  if (told.status !== "told") return { status: told.status, latencyMs: told.latencyMs, ...(told.detail ? { detail: told.detail } : {}) };
  const extract = toldExtract(told, candidates);
  if (!extract) return { status: "no_extract_for_memory", memoryRef: toldRefs(told)[0], latencyMs: told.latencyMs };
  return { status: "selected", videoId: extract.video.id, memoryRef: extract.ref, confidence: told.confidence, replyCue: told.replyCue,
    reason: `${extract.ref} · « ${told.replyCue} »`, presentation: extractPresentation(extract.video, placement), latencyMs: told.latencyMs };
}

/** The cinematic of the moments told, in their order, among the cinematics the director guards allow. */
export function toldCinematic<T extends MemoryLinkVideo>(told: ToldMoment, allowed: readonly T[]): { video: T; ref: string } | null {
  const rank = (video: T) => video.priority ?? Number.MAX_SAFE_INTEGER;
  for (const ref of toldRefs(told)) {
    const video = allowed.filter((entry) => videoNature(entry) !== "extract" && (entry.memory_refs ?? []).includes(ref)).sort((a, b) => rank(a) - rank(b))[0];
    if (video) return { video, ref };
  }
  return null;
}

/** Exchanges without any cinematic after which the fallback lets a general image come over a moment without image. */
export const TOLD_FALLBACK_QUIET_EXCHANGES = 3;

/** « aujourd'hui » and « permanent » references describe a present state or a lasting fact, never a scene of the story. */
const isStandingRef = (ref: string) => /^(?:permanent|aujourd['’]hui)\./.test(ref.slice(ref.indexOf(":") + 1));

export type GeneralImageReason = "nothing_told" | "standing_only" | "fallback";

export interface GeneralImageFallback {
  /** `TOLD_MOMENT_FALLBACK` */
  enabled: boolean;
  turnIndex: number;
  /** Turn of the last cinematic of the call (extracts excluded); null when none yet. */
  lastCinematicTurn: number | null;
}

/**
 * Why a general image (no souvenir nor day, or an ambiance) may come when the moment told gave no video, or null when it may not:
 *  - `nothing_told`: the model answered that nothing is being told, or there was no moment to ask about;
 *  - `standing_only`: every reference of the moments told is « aujourd'hui » or « permanent » (S- and M- are moments);
 *  - `fallback` (switch on): a moment without image, and the three exchanges before this one had no cinematic.
 * Otherwise the character stays on screen: a moment told without image, and a recognition that failed (doubt, refused quote,
 * unreadable or late answer, error). A wrong video is worse than none.
 */
export function generalImageReason(told: ToldMoment, fallback?: GeneralImageFallback): GeneralImageReason | null {
  if (told.status === "none" || told.status === "no_candidates") return "nothing_told";
  if (told.status !== "told") return null;
  const refs = toldRefs(told);
  if (refs.length && refs.every(isStandingRef)) return "standing_only";
  return fallback?.enabled && fallback.turnIndex - (fallback.lastCinematicTurn ?? 0) > TOLD_FALLBACK_QUIET_EXCHANGES ? "fallback" : null;
}

export function generalImageAllowed(told: ToldMoment, fallback?: GeneralImageFallback): boolean {
  return generalImageReason(told, fallback) !== null;
}

/**
 * Cinematics that need no moment told: those without souvenir nor day (concrete link, as before), plus, when the character
 * feels something now, the ones ticked « Ambiance » that belong to it. A moment's video is never in the list otherwise.
 */
export function toldAmbianceCandidates<T extends MemoryLinkVideo>(allowed: readonly T[], character: string, ambianceAllowed: boolean): T[] {
  return allowed.filter((video) => {
    if (videoNature(video) === "extract") return false;
    const kinds = cinematicKinds(video);
    if (!kinds.includes("souvenir")) return true;
    return ambianceAllowed && kinds.includes("ambiance") && hasCharacterLink(video, character);
  });
}

/** The selector's answer checked against the rule: the level it may claim, or why it is refused. */
export function toldAmbianceLevel(video: MemoryLinkVideo, character: string, link: "ambiance" | undefined):
  { ok: true; level: "illustration" | "ambiance" } | { ok: false; reason: string } {
  const kinds = cinematicKinds(video);
  if (link === "ambiance") return kinds.includes("ambiance") && hasCharacterLink(video, character) ? { ok: true, level: "ambiance" } : { ok: false, reason: "ambiance_not_allowed" };
  return kinds.includes("souvenir") ? { ok: false, reason: "moment_not_told" } : { ok: true, level: "illustration" };
}

/** Compact journal: references only, plus the quote when it was refused (nothing else explains the refusal afterwards). */
export function toldMomentJournal(told: ToldMoment, videoRef?: string | null): Record<string, unknown> {
  return { toldMoment: { status: told.status, refs: toldRefs(told), day: toldMomentDay(told), ms: told.latencyMs,
    ...(told.status === "told" ? { confidence: told.confidence, illustrated: told.moments.some((moment) => moment.illustrated) } : told.detail ? { detail: told.detail } : {}),
    ...("rejectedCue" in told && told.rejectedCue ? { rejectedCue: told.rejectedCue } : {}),
    ...(videoRef ? { videoRef } : {}) } };
}

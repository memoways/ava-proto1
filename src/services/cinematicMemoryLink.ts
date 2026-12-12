/**
 * Cinematics as memory images, lot 3: « souvenir dit ↔ souvenir montré ». Pure: shared by the call
 * (`IndexPRD4`, overlay presentation) and the replay bench. Behind `MEMORY_LINK` (off by default).
 *
 * Three levels of link, from the surest to the weakest:
 *  1. souvenir: the cinematic illustrates a souvenir sent to the character for this reply (same code as the
 *     film extracts, `max:J-1.11`) and the reply echoes it: a concrete word shared with what the team wrote about the
 *     video (title, context, description; never the automatic image description) and rare in the catalogue. A
 *     souvenir sent is not always the one told: « mains » of the automatic description linked a story about the
 *     rifle to « Max perdu devant le mort » (bench of 12 Dec 2026, c206c164 turn 5). No model, decided first.
 *  2. illustration: the concrete link of the overlay selector, unchanged.
 *  3. ambiance: an emotion the character feels now; only a cinematic marked « ambiance » (no anchor, or the box
 *     ticked) and that belongs to the character (named in « Personnages », or one of its souvenirs).
 *
 * Chronological guard, fixed here: an anchored cinematic (souvenir or day) is never shown when its day comes after
 * the day being told (the « bien plus tard » case, session 578ae76f). An anchored cinematic without a known day is
 * only offered to the illustration level. The guard does not apply to an ambiance. Ratings are never read.
 */
import { cinematicFilmDay, cinematicKinds, compareFilmDays, memoryRefDay } from "../../supabase/functions/_shared/videoMetadata";
import { cueWords, wordIn, wordIndex } from "@/services/overlayVideoSelector";
import { videoNature } from "@/services/videoEligibility";
import type { VideoTriggerRow } from "@/services/videoTriggerService";

export type MemoryLinkLevel = "souvenir" | "illustration" | "ambiance";

export type MemoryLinkVideo = Pick<VideoTriggerRow, "id" | "characters" | "memory_refs" | "priority">
  & Partial<Pick<VideoTriggerRow, "nature" | "title" | "context" | "description" | "ai_description">>
  & { film_day?: string | null; ambiance?: boolean | null };

/** The character's own souvenirs among those sent, in search rank order (`max:` for Max). */
export function ownMemoryRefs(sentRefs: readonly string[] | undefined, character: string): string[] {
  const prefix = `${character.trim().toLowerCase()}:`;
  return [...new Set((sentRefs ?? []).filter((ref) => ref.startsWith(prefix)))];
}

/** The day being told: the day of the best ranked dated souvenir of the character. Null when none is dated. */
export function toldDay(ownRefs: readonly string[]): string | null {
  for (const ref of ownRefs) {
    const day = memoryRefDay(ref);
    if (day) return day;
  }
  return null;
}

export type ChronologyVerdict = "free" | "fits" | "later_than_told" | "anchored_no_day" | "told_day_unknown";

/**
 * Chronological guard of one cinematic. « free »: not anchored (abstract ambiance), the guard does not apply.
 * « told_day_unknown »: nothing to compare with, the guard cannot refuse.
 */
export function chronologyVerdict(video: MemoryLinkVideo, told: string | null): ChronologyVerdict {
  if (!cinematicKinds(video).includes("souvenir")) return "free";
  const day = cinematicFilmDay(video);
  if (!day) return "anchored_no_day";
  if (!told) return "told_day_unknown";
  return compareFilmDays(day, told) > 0 ? "later_than_told" : "fits";
}

/** The cinematic belongs to the character: named in « Personnages » (never through « all »), or one of its souvenirs. */
export function hasCharacterLink(video: MemoryLinkVideo, character: string): boolean {
  const name = character.trim().toLowerCase();
  if ((video.characters ?? []).some((entry) => entry.trim().toLowerCase() === name)) return true;
  return (video.memory_refs ?? []).some((ref) => ref.startsWith(`${name}:`));
}

/** What the team wrote about the video: the automatic image description is left out (generic words). */
const videoText = (video: MemoryLinkVideo) => [video.title, video.context, video.description].filter(Boolean).join(" ");

/** A word shared by more videos than this (and by more than this share of them) says nothing about one moment. */
export const ECHO_MAX_VIDEOS = 3;
export const ECHO_MAX_SHARE = 0.1;

/**
 * The reply shares a concrete word (not a first name) with what the team wrote about the video (title, context, description),
 * and that word is rare among `catalogue` (at most 3 videos, or 10 % of them).
 */
export function replyEchoesVideo(video: MemoryLinkVideo, replyText: string, catalogue: readonly MemoryLinkVideo[], extraNames: readonly string[] = []): boolean {
  const index = wordIndex(videoText(video));
  const others = catalogue.map((entry) => wordIndex(videoText(entry)));
  const limit = Math.max(ECHO_MAX_VIDEOS, Math.floor(catalogue.length * ECHO_MAX_SHARE));
  return cueWords(replyText, extraNames).content.some((word) => wordIn(word, index.words, index.stems)
    && others.filter((entry) => wordIn(word, entry.words, entry.stems)).length <= limit);
}

export interface MemoryLinkRefusal { id: string; level: MemoryLinkLevel; reason: string }

export interface MemoryCinematicPlan<T extends MemoryLinkVideo> {
  toldDay: string | null;
  ownRefs: string[];
  /** Decided without any model call; null when no allowed cinematic carries a souvenir sent this turn. */
  souvenir: { video: T; ref: string } | null;
  /** Candidates the selector may link concretely (guard passed or not applicable). */
  illustration: T[];
  /** Candidates the selector may link by ambiance (marked ambiance, character link). */
  ambiance: T[];
  refused: MemoryLinkRefusal[];
}

const rank = (video: MemoryLinkVideo) => video.priority ?? Number.MAX_SAFE_INTEGER;

/** Plan of one turn among the cinematics the director guards already allow. */
export function planMemoryCinematics<T extends MemoryLinkVideo>(candidates: readonly T[], input: { character: string; sentRefs: readonly string[] | undefined; replyText: string; characterName?: string }): MemoryCinematicPlan<T> {
  const cinematics = candidates.filter((video) => videoNature(video) !== "extract");
  const ownRefs = ownMemoryRefs(input.sentRefs, input.character);
  const told = toldDay(ownRefs);
  const refused: MemoryLinkRefusal[] = [];

  let souvenir: MemoryCinematicPlan<T>["souvenir"] = null;
  for (const ref of ownRefs) {
    const carrying = cinematics.filter((video) => (video.memory_refs ?? []).includes(ref)).sort((a, b) => rank(a) - rank(b));
    for (const video of carrying) {
      // The souvenir itself gives the day when no better ranked souvenir is dated.
      const verdict = chronologyVerdict(video, told ?? memoryRefDay(ref));
      if (verdict !== "fits" && verdict !== "free") { refused.push({ id: video.id, level: "souvenir", reason: verdict }); continue; }
      if (!replyEchoesVideo(video, input.replyText, cinematics, input.characterName ? [input.characterName] : [])) {
        refused.push({ id: video.id, level: "souvenir", reason: "not_echoed_by_reply" });
        continue;
      }
      souvenir = { video, ref };
      break;
    }
    if (souvenir) break;
  }

  const illustration: T[] = [];
  for (const video of cinematics) {
    const verdict = chronologyVerdict(video, told);
    if (verdict === "later_than_told") refused.push({ id: video.id, level: "illustration", reason: verdict });
    else illustration.push(video);
  }
  const ambiance = cinematics.filter((video) => cinematicKinds(video).includes("ambiance") && hasCharacterLink(video, input.character));
  return { toldDay: told, ownRefs, souvenir, illustration, ambiance, refused: dedupe(refused) };
}

function dedupe(refusals: MemoryLinkRefusal[]): MemoryLinkRefusal[] {
  const seen = new Set<string>();
  return refusals.filter((entry) => {
    const key = `${entry.id}|${entry.level}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Videos offered to the selector: illustration candidates, plus ambiance ones when an ambiance link is allowed. */
export function memorySelectorCandidates<T extends MemoryLinkVideo>(plan: MemoryCinematicPlan<T>, ambianceAllowed: boolean): T[] {
  if (!ambianceAllowed) return plan.illustration;
  const ids = new Set(plan.illustration.map((video) => video.id));
  return [...plan.illustration, ...plan.ambiance.filter((video) => !ids.has(video.id))];
}

/** The selector's answer checked against the plan: the level it may claim for that video, or why it is refused. */
export function memoryLevelOfSelection(
  plan: MemoryCinematicPlan<MemoryLinkVideo>,
  selection: { videoId: string; link?: "ambiance" },
): { ok: true; level: MemoryLinkLevel } | { ok: false; reason: string } {
  if (selection.link === "ambiance") {
    return plan.ambiance.some((video) => video.id === selection.videoId) ? { ok: true, level: "ambiance" } : { ok: false, reason: "ambiance_not_allowed" };
  }
  return plan.illustration.some((video) => video.id === selection.videoId) ? { ok: true, level: "illustration" } : { ok: false, reason: "later_than_told" };
}

/** Compact journal of the plan, for `experience_events` (refusals capped). */
export function memoryLinkJournal(plan: MemoryCinematicPlan<MemoryLinkVideo>, level: MemoryLinkLevel | null, refusal?: string | null) {
  return {
    memoryLink: {
      level,
      toldDay: plan.toldDay,
      refs: plan.ownRefs.slice(0, 8),
      souvenir: plan.souvenir ? { videoId: plan.souvenir.video.id, ref: plan.souvenir.ref } : null,
      illustration: plan.illustration.length,
      ambiance: plan.ambiance.length,
      refused: plan.refused.slice(0, 8),
      ...(refusal ? { refusal } : {}),
    },
  };
}

/**
 * Cinematic selection rules of lot 7 (plan `docs/plan_cinematiques_justesse_notation.md`), one backoffice switch per
 * correction, all off by default. Pure: shared by the call (`IndexPRD4`) and the replay bench.
 *
 *  - `RECOUNT_REGEX_FIX`: « jamais », « pourrait »… are no longer read as past facts.
 *  - `RECOUNT_ALLOWS_STRONG_LINK`: during an account, a player who has seen the film may get a cinematic that shows
 *    exactly what is said (shared word, high confidence).
 *  - `AMBIANCE_LINK`: a second kind of link, the emotion or stake of the reply against the video's labels.
 *  - `VARIETY_ROTATION`: videos often shown in recent sessions step back, equal ones are shuffled.
 *  - `VARIETY_RATINGS`: testers' average rating moves a video up or down; one repeatedly rated 0 is left out.
 */
import { readPastRecount, type PastRecountReading } from "@/services/pastRecount";
import type { ExperiencePath } from "@/services/experienceFrame";

export interface CinematicSelectionSwitches {
  RECOUNT_REGEX_FIX?: boolean;
  RECOUNT_ALLOWS_STRONG_LINK?: boolean;
  AMBIANCE_LINK?: boolean;
  VARIETY_ROTATION?: boolean;
  VARIETY_RATINGS?: boolean;
}

export interface CinematicTurnPlan {
  recount: PastRecountReading;
  /** No cinematic this turn: the character recounts past facts. */
  held: boolean;
  /** Account in progress but allowed: only a video showing what is said, never an ambiance. */
  strongLinkOnly: boolean;
  /** The selector may also answer with an ambiance link. */
  ambiance: boolean;
}

export function planCinematicTurn(input: {
  switches: CinematicSelectionSwitches;
  userText: string;
  replyText: string;
  path: ExperiencePath | null;
}): CinematicTurnPlan {
  const recount = readPastRecount({ userText: input.userText, replyText: input.replyText,
    fixFalsePositives: input.switches.RECOUNT_REGEX_FIX === true });
  const allowed = recount.holds && input.switches.RECOUNT_ALLOWS_STRONG_LINK === true && input.path === "seen";
  const emotional = recount.feelingSentences > 0 || recount.reason === "player_asks_feeling_now";
  return {
    recount,
    held: recount.holds && !allowed,
    strongLinkOnly: allowed,
    ambiance: input.switches.AMBIANCE_LINK === true && !recount.holds && (input.path === "unseen" || emotional),
  };
}

// ── Variety ────────────────────────────────────────────────────────────────

/** Sessions with a cinematic looked at to count recent showings. */
export const VARIETY_RECENT_SESSIONS = 40;
/** Zeros needed, outnumbering the good ratings, to leave a video out for a character. */
export const VARIETY_ZERO_EXCLUSION = 2;
/** Weight of the most shown video, in shared words with the reply. */
const PLAY_PENALTY_WORDS = 3;
/** Share of the most shown video above which a candidate is marked in the prompt. */
const OFTEN_SHOWN_SHARE = 0.5;
const OFTEN_SHOWN_MIN_PLAYS = 3;

export interface CinematicVideoStats {
  /** Showings in the recent sessions. */
  plays: number;
  /** Sum and number of the latest rating per session. */
  scoreSum: number;
  scoreCount: number;
  /** Per character on the line: zeros and ratings of 4 or 5. */
  zeros?: Record<string, number>;
  good?: Record<string, number>;
}

export interface CinematicStats {
  builtAt: string;
  sessions: number;
  videos: Record<string, CinematicVideoStats>;
}

export const EMPTY_CINEMATIC_STATS: CinematicStats = { builtAt: "", sessions: 0, videos: {} };

export interface StatsPlay { sessionId: string; videoId: string; character: string; at: string }
export interface StatsRating { sessionId: string; videoId: string; score: number }

/** Pure: showings of the most recent sessions that had one, and every rating. Holds no text and no session id. */
export function buildCinematicStats(input: { plays: readonly StatsPlay[]; ratings: readonly StatsRating[]; builtAt: string }): CinematicStats {
  const latest = new Map<string, string>();
  for (const play of input.plays) {
    if (play.at > (latest.get(play.sessionId) ?? "")) latest.set(play.sessionId, play.at);
  }
  const recent = new Set([...latest.entries()].sort((a, b) => b[1].localeCompare(a[1]))
    .slice(0, VARIETY_RECENT_SESSIONS).map(([id]) => id));
  const videos: Record<string, CinematicVideoStats> = {};
  const entry = (id: string) => (videos[id] ??= { plays: 0, scoreSum: 0, scoreCount: 0 });
  for (const play of input.plays) if (recent.has(play.sessionId)) entry(play.videoId).plays += 1;
  const characterOf = new Map(input.plays.map((play) => [`${play.sessionId}:${play.videoId}`, play.character]));
  for (const rating of input.ratings) {
    const stats = entry(rating.videoId);
    stats.scoreSum += rating.score;
    stats.scoreCount += 1;
    const character = characterOf.get(`${rating.sessionId}:${rating.videoId}`);
    if (!character || (rating.score > 0 && rating.score < 4)) continue;
    const bucket = rating.score === 0 ? (stats.zeros ??= {}) : (stats.good ??= {});
    bucket[character] = (bucket[character] ?? 0) + 1;
  }
  return { builtAt: input.builtAt, sessions: recent.size, videos };
}

export interface CandidateRanking {
  /** Added to the number of words shared with the reply (higher comes first). */
  score: (videoId: string) => number;
  /** Order of equal candidates. */
  tieBreak: (videoId: string) => number;
  oftenShown: (videoId: string) => boolean;
}

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) value = Math.imul(value ^ text.charCodeAt(index), 16777619);
  return value >>> 0;
}

/** Null when no variety switch is on: the order stays exactly the previous one. `seed` changes per turn. */
export function candidateRanking(switches: CinematicSelectionSwitches, stats: CinematicStats, seed: string): CandidateRanking | undefined {
  const rotation = switches.VARIETY_ROTATION === true;
  const ratings = switches.VARIETY_RATINGS === true;
  if (!rotation && !ratings) return undefined;
  const max = Math.max(1, ...Object.values(stats.videos).map((video) => video.plays));
  return {
    score: (id) => {
      const video = stats.videos[id];
      if (!video) return 0;
      const penalty = rotation ? PLAY_PENALTY_WORDS * video.plays / max : 0;
      const bonus = ratings && video.scoreCount ? (video.scoreSum / video.scoreCount - 3) / 2 : 0;
      return bonus - penalty;
    },
    tieBreak: (id) => rotation ? hash(`${seed}:${id}`) : 0,
    oftenShown: (id) => {
      const plays = stats.videos[id]?.plays ?? 0;
      return rotation && plays >= OFTEN_SHOWN_MIN_PLAYS && plays >= max * OFTEN_SHOWN_SHARE;
    },
  };
}

/** Videos testers repeatedly rated 0 with this character, removed from the candidates. */
export function withoutRejectedVideos<T extends { id: string }>(videos: readonly T[], switches: CinematicSelectionSwitches, stats: CinematicStats, character: string): T[] {
  if (switches.VARIETY_RATINGS !== true) return [...videos];
  return videos.filter((video) => {
    const zeros = stats.videos[video.id]?.zeros?.[character] ?? 0;
    return zeros < VARIETY_ZERO_EXCLUSION || zeros <= (stats.videos[video.id]?.good?.[character] ?? 0);
  });
}

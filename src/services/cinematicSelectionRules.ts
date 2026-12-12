/**
 * Cinematic selection rules of lot 7 (plan `docs/plan_cinematiques_justesse_notation.md`), one switch per
 * correction. Pure: shared by the call (`IndexPRD4`) and the replay bench.
 *
 *  - `RECOUNT_REGEX_FIX`: « jamais », « pourrait »… are no longer read as past facts.
 *  - `RECOUNT_ALLOWS_STRONG_LINK`: during an account, a player who has seen the film may get a cinematic that shows
 *    exactly what is said (shared word, high confidence).
 *  - `AMBIANCE_LINK`: a second kind of link, the emotion or stake of the reply against the video's labels.
 *
 * Testers' ratings never change what is chosen (Ulrich, 12 Dec 2026): they serve to improve the videos.
 */
import { readPastRecount, type PastRecountReading } from "@/services/pastRecount";
import type { ExperiencePath } from "@/services/experienceFrame";

export interface CinematicSelectionSwitches {
  RECOUNT_REGEX_FIX?: boolean;
  RECOUNT_ALLOWS_STRONG_LINK?: boolean;
  AMBIANCE_LINK?: boolean;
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

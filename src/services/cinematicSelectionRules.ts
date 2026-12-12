/**
 * Cinematic selection options per turn. Pure: shared by the call (`IndexPRD4`) and the replay bench.
 *
 * Cinematics illustrate the memories a character tells, so a reply about the past is the normal case: nothing holds
 * them back for it (Ulrich, 12 Dec 2026). Testers' ratings never change what is chosen: they serve to improve the videos.
 *
 *  - `AMBIANCE_LINK` (off): a second kind of link, the emotion or stake of the reply against the video's labels.
 */
import { getLexicon } from "@/services/lexicon";
import type { ExperiencePath } from "@/services/experienceFrame";

export interface CinematicSelectionSwitches {
  AMBIANCE_LINK?: boolean;
}

export interface CinematicTurnPlan {
  /** The selector may also answer with an ambiance link. */
  ambiance: boolean;
}

export function planCinematicTurn(input: {
  switches: CinematicSelectionSwitches;
  userText: string;
  replyText: string;
  path: ExperiencePath | null;
}): CinematicTurnPlan {
  const { asksFeelingNow, feelingNow } = getLexicon().video;
  const emotional = asksFeelingNow.test(input.userText) || feelingNow.test(input.replyText);
  return { ambiance: input.switches.AMBIANCE_LINK === true && (input.path === "unseen" || emotional) };
}

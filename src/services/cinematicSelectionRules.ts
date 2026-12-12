/**
 * Cinematic selection options per turn. Pure: shared by the call (`IndexPRD4`) and the replay bench.
 *
 * Cinematics illustrate the memories a character tells, so a reply about the past is the normal case: nothing holds
 * them back for it (Ulrich, 12 Dec 2026). Testers' ratings never change what is chosen: they serve to improve the videos.
 *
 *  - `AMBIANCE_LINK` (off): a second kind of link, the emotion or stake of the reply against the video's labels.
 *  - `MEMORY_LINK` (off, cinematics-souvenirs lot 3): souvenir link first, chronological guard, and an ambiance allowed
 *    on both paths when the character feels something now (`src/services/cinematicMemoryLink.ts`). It replaces the
 *    `AMBIANCE_LINK` rule while on.
 */
import { getLexicon } from "@/services/lexicon";
import type { ExperiencePath } from "@/services/experienceFrame";

export interface CinematicSelectionSwitches {
  AMBIANCE_LINK?: boolean;
  MEMORY_LINK?: boolean;
}

export interface CinematicTurnPlan {
  /** The selector may also answer with an ambiance link. */
  ambiance: boolean;
  /** Souvenir link, chronological guard and character-bound ambiance (lot 3). */
  memoryLink: boolean;
}

export function planCinematicTurn(input: {
  switches: CinematicSelectionSwitches;
  userText: string;
  replyText: string;
  path: ExperiencePath | null;
}): CinematicTurnPlan {
  const { asksFeelingNow, feelingNow } = getLexicon().video;
  const emotional = asksFeelingNow.test(input.userText) || feelingNow.test(input.replyText);
  if (input.switches.MEMORY_LINK === true) return { ambiance: emotional, memoryLink: true };
  return { ambiance: input.switches.AMBIANCE_LINK === true && (input.path === "unseen" || emotional), memoryLink: false };
}

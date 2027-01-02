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
 *  - `TOLD_MOMENT` (off, 17 Dec 2026): extracts and cinematics follow the moment the reply tells (`toldMoment.ts`), in overlay
 *    presentation only. It replaces `MEMORY_LINK` while on, with the same ambiance rule.
 *
 * `AMBIANCE_LINK` is not read by the last two: they replace it (Ulrich, 12 Dec 2026: an ambiance is allowed on both paths when
 * the character feels something now). Measured on 2 Jan 2027: ambiances are the best judged choices, the off-topic videos come
 * from the concrete link (docs/constat_ambiance_hors_sujet_20270102.md).
 */
import { getLexicon } from "@/services/lexicon";
import { cinematicPresentationFrom } from "@/services/cinematicTransition";
import type { ExperiencePath } from "@/services/experienceFrame";

export interface CinematicSelectionSwitches {
  AMBIANCE_LINK?: boolean;
  MEMORY_LINK?: boolean;
  TOLD_MOMENT?: boolean;
  PRESENTATION?: unknown;
}

/** One choice for extracts and cinematics, from the moment told: only where the video is laid over the reply. */
export function toldMomentActive(switches: CinematicSelectionSwitches): boolean {
  return switches.TOLD_MOMENT === true && cinematicPresentationFrom(switches.PRESENTATION) === "overlay";
}

export interface CinematicTurnPlan {
  /** The selector may also answer with an ambiance link. */
  ambiance: boolean;
  /** Souvenir link, chronological guard and character-bound ambiance (lot 3). */
  memoryLink: boolean;
  /** The moment told decides (`toldMoment.ts`); absent while the switch is off. */
  toldMoment?: true;
}

export function planCinematicTurn(input: {
  switches: CinematicSelectionSwitches;
  userText: string;
  replyText: string;
  path: ExperiencePath | null;
}): CinematicTurnPlan {
  const { asksFeelingNow, feelingNow } = getLexicon().video;
  const emotional = asksFeelingNow.test(input.userText) || feelingNow.test(input.replyText);
  if (toldMomentActive(input.switches)) return { ambiance: emotional, memoryLink: false, toldMoment: true };
  if (input.switches.MEMORY_LINK === true) return { ambiance: emotional, memoryLink: true };
  return { ambiance: input.switches.AMBIANCE_LINK === true && (input.path === "unseen" || emotional), memoryLink: false };
}

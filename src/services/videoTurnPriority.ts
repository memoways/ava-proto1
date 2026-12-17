import type { CinematicPresentation, CinematicTransitionState } from "@/services/cinematicTransition";
import { videoNature } from "@/services/videoEligibility";
import type { VideoTriggerRow } from "@/services/videoTriggerService";

/**
 * « Film pas vu » : on one reply, a film extract and a transformed video are chosen in parallel.
 * The extract has priority: the transformed video waits for this claim before taking the screen.
 */
export interface ExtractTurnClaim {
  /** True once an extract takes the screen on this turn, false once none will. */
  readonly claimed: Promise<boolean>;
  /** The first call wins; later calls are ignored. */
  settle(taken: boolean): void;
}

export function createExtractTurnClaim(extractsEnabled: boolean): ExtractTurnClaim {
  let resolve: (taken: boolean) => void = () => {};
  const claimed = new Promise<boolean>((done) => { resolve = done; });
  if (!extractsEnabled) resolve(false);
  return { claimed, settle: (taken) => resolve(taken) };
}

/**
 * « Il attend la fin » (Ulrich, 17 Dec 2026, with `TOLD_MOMENT`): an extract chosen while a cinematic is laid over the
 * conversation waits for its end. Never behind another extract, nor behind a video that suspends the conversation.
 */
export function extractMayWaitForScreen(state: CinematicTransitionState<Pick<VideoTriggerRow, "nature">>): boolean {
  return state.phase !== "idle" && state.presentation === "overlay" && videoNature(state.video) !== "extract";
}

export interface WaitedExtractContext {
  /** No newer turn, no interruption, the call goes on. */
  turnIsCurrent: boolean;
  sameCharacter: boolean;
  playerSpeaking: boolean;
  screenFree: boolean;
  alreadyShown: boolean;
  /** The reply is still being spoken, with enough left to lay a silent extract over it. */
  enoughReplyLeft: boolean;
  /** How the extract would have been shown at once. */
  presentation: CinematicPresentation;
}

/** The cinematic has left the screen: how the waiting extract starts, or why it is dropped (it may be offered again). */
export function waitedExtractStart(context: WaitedExtractContext): { presentation: CinematicPresentation } | { blocked: string } {
  if (!context.turnIsCurrent) return { blocked: "extract_wait_other_turn" };
  if (!context.sameCharacter) return { blocked: "extract_other_character" };
  if (context.playerSpeaking) return { blocked: "extract_wait_player_speaking" };
  if (!context.screenFree) return { blocked: "extract_video_overlap" };
  if (context.alreadyShown) return { blocked: "extract_already_shown" };
  // The reply is over, or nearly: the extract plays alone, after it.
  return { presentation: context.presentation === "overlay" && context.enoughReplyLeft ? "overlay" : "interrupt" };
}

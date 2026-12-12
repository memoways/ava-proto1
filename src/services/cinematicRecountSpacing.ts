import { compareFilmDays } from "../../supabase/functions/_shared/videoMetadata";

/**
 * Cinematics-souvenirs lot 5: a shorter spacing while the character keeps telling the same stretch of the story.
 *
 * On 12 Dec 2026 (sandbox-ulrich, session 6c80fb87) the story of the rifle at J-1 went on over turns 2 to 4; the
 * spacing (3 turns) kept turn 4 free although J-1.14 had its cinematic. Behind `RECOUNT_SPACING` (off by default):
 * when the day told this turn is the day told when the last cinematic was decided, or the day right after it, the
 * spacing becomes `MIN_TURNS_BETWEEN_RECOUNT` (never longer than the usual one). Off, or with any day unknown: the
 * usual spacing, unchanged. The first cinematic, the maximum per call and « never twice the same video » do not move.
 */

/** Spacing settings read by this rule (a subset of `VideoTriggerSettings`). */
export interface RecountSpacingSettings {
  MIN_TURNS_BETWEEN: number;
  RECOUNT_SPACING?: boolean;
  MIN_TURNS_BETWEEN_RECOUNT?: number;
}

/** Default shorter spacing: one turn left free between two cinematics of the same stretch of story. */
export const DEFAULT_MIN_TURNS_BETWEEN_RECOUNT = 2;

/**
 * Pure: the day told now continues the day told at the last cinematic — the same day, or the next day of the film
 * (`J-2` then `J-1`). A day going back in time, a jump of several days or an unknown day is not a continuation.
 */
export function recountContinues(previousDay: string | null | undefined, currentDay: string | null | undefined): boolean {
  if (!previousDay || !currentDay) return false;
  const step = compareFilmDays(currentDay, previousDay);
  return step === 0 || step === 1;
}

export interface RecountSpacing {
  /** Spacing applied this turn, in player turns. */
  minBetween: number;
  /** The shorter spacing applies (switch on and the story continues). */
  recount: boolean;
}

/** Pure: the spacing for this turn. Switch off (default) → `MIN_TURNS_BETWEEN` exactly, whatever the days. */
export function effectiveCinematicSpacing(settings: RecountSpacingSettings, days: { previous: string | null | undefined; current: string | null | undefined }): RecountSpacing {
  const usual = settings.MIN_TURNS_BETWEEN;
  if (settings.RECOUNT_SPACING !== true || !recountContinues(days.previous, days.current)) return { minBetween: usual, recount: false };
  const shorter = Number.isFinite(settings.MIN_TURNS_BETWEEN_RECOUNT) ? Math.max(1, Math.round(settings.MIN_TURNS_BETWEEN_RECOUNT as number)) : DEFAULT_MIN_TURNS_BETWEEN_RECOUNT;
  const minBetween = Math.min(usual, shorter);
  return { minBetween, recount: minBetween < usual };
}

/** Journal fields of the rule, only when the switch is on (absent otherwise: the journal stays as before). */
export function recountSpacingJournal(settings: RecountSpacingSettings, days: { previous: string | null | undefined; current: string | null | undefined }) {
  if (settings.RECOUNT_SPACING !== true) return {};
  const spacing = effectiveCinematicSpacing(settings, days);
  return { recountSpacing: { recount: spacing.recount, minBetween: spacing.minBetween, previousDay: days.previous ?? null, currentDay: days.current ?? null } };
}

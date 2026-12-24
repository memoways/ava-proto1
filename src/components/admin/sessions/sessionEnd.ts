/** Reasons written by the game when a session ends (`finalizeAndEnd` in IndexPRD4). */
const END_LABELS: Record<string, string> = {
  timeout_configured_duration: "Temps écoulé",
  user_end_experience: "Raccroché",
  gm_end_recommended: "Fin par le Game Master",
  resume_expired: "Reprise trop tardive",
};

/** In plain words; an unknown reason is shown as it was written. */
export function sessionEndLabel({ ended_at, game_over_reason }: { ended_at: string | null; game_over_reason: string | null }): string {
  if (!ended_at) return "Non terminée";
  return game_over_reason ? END_LABELS[game_over_reason] ?? game_over_reason : "Sans raison notée";
}

export function sessionDuration(seconds: number | null): string {
  if (seconds === null) return "Non mesurée";
  const rounded = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(rounded / 60);
  return minutes ? `${minutes} min ${String(rounded % 60).padStart(2, "0")}` : `${rounded} s`;
}

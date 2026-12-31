import type { VideoTriggerSettings } from "@/services/settingsService";

/**
 * Cinematics-souvenirs lot 5: the visible settings of the « Cinématiques » page, in four groups named like a shoot
 * (choice of the shot, rhythm of the edit, start of the shot, sound). Grouping only: no setting changes value.
 */
export interface CinematicSettingGroup {
  id: "choice" | "rhythm" | "start" | "sound";
  title: string;
  description: string;
  keys: readonly (keyof VideoTriggerSettings)[];
}

export const CINEMATIC_SETTING_GROUPS: readonly CinematicSettingGroup[] = [
  { id: "choice", title: "Le choix du plan", description: "Quelle cinématique, et comment elle entre dans la scène.",
    keys: ["PRESENTATION", "MEMORY_LINK", "TOLD_MOMENT", "TOLD_MOMENT_FALLBACK"] },
  { id: "rhythm", title: "Le rythme du montage", description: "En tours de parole du joueur.",
    keys: ["MIN_TURNS_BEFORE_FIRST", "MIN_TURNS_BETWEEN", "MAX_PER_SESSION", "RECOUNT_SPACING", "MIN_TURNS_BETWEEN_RECOUNT",
      "UNSEEN_BALANCE", "UNSEEN_CINEMATICS_AHEAD", "UNSEEN_MIN_TURNS_AFTER_VIDEO"] },
  { id: "start", title: "Le départ du plan", description: "Ne change pas le choix : quand et à quelle vitesse l'image arrive.",
    keys: ["OVERLAY_CUE_ALIGNED", "PRELOAD"] },
  { id: "sound", title: "Le son", description: "Ne change pas le choix des cinématiques.",
    keys: ["OVERLAY_VIDEO_GAIN_DB", "MUTE_CINEMATICS_ON_SMARTPHONE"] },
];

/** Shown in the header (on / off for the whole environment). */
export const CINEMATIC_HEADER_KEYS: readonly (keyof VideoTriggerSettings)[] = ["ENABLED"];
/** Shown in the « Réglages de test » fold. */
export const CINEMATIC_TEST_KEYS: readonly (keyof VideoTriggerSettings)[] = ["LIVE_TEST_MODE", "SMARTPHONE_VIDEO_MODE", "SMARTPHONE_PAN_START"];
/** Not shown on the page (kept for the replay bench): the old ambiance link, replaced by the souvenir rule. */
export const CINEMATIC_HIDDEN_KEYS: readonly (keyof VideoTriggerSettings)[] = ["AMBIANCE_LINK"];

export function cinematicGroupKeys(id: CinematicSettingGroup["id"]): (keyof VideoTriggerSettings)[] {
  return [...(CINEMATIC_SETTING_GROUPS.find((group) => group.id === id)?.keys ?? [])];
}

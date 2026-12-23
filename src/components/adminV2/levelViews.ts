/** How much of a page is open: the closed levels stay visible, folded on one line. */
export const LEVEL_VIEWS = ["essentiel", "fin", "tout"] as const;
export type LevelView = (typeof LEVEL_VIEWS)[number];

export const LEVEL_VIEW_LABELS: Record<LevelView, string> = { essentiel: "Essentiel", fin: "Réglages fins", tout: "Tout" };

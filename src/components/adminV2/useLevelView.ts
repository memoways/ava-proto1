import { useState } from "react";
import { LEVEL_VIEWS, type LevelView } from "./levelViews";

const KEY = "ava_admin_v2_level";

/** The level of detail, the same on every page and kept in this browser. */
export function useLevelView(): [LevelView, (view: LevelView) => void] {
  const [view, setView] = useState<LevelView>(() => {
    try {
      return LEVEL_VIEWS.find((known) => known === localStorage.getItem(KEY)) ?? "essentiel";
    } catch {
      return "essentiel";
    }
  });
  return [view, (next) => {
    setView(next);
    try { localStorage.setItem(KEY, next); } catch { /* private browsing: kept until the page closes */ }
  }];
}

import { useId, useState, type ReactNode } from "react";
import { LEVEL_VIEW_LABELS, LEVEL_VIEWS, type LevelView } from "./levelViews";

/** « Essentiel · Réglages fins · Tout », at the top of a page. */
export function LevelPicker({ value, onChange }: { value: LevelView; onChange: (view: LevelView) => void }) {
  const name = useId();
  return (
    <div className="adm2-levels" role="radiogroup" aria-label="Niveau de détail">
      {LEVEL_VIEWS.map((view) => (
        <label key={view} className={view === value ? "adm2-level-on" : undefined}>
          <input type="radio" name={name} value={view} checked={view === value} onChange={() => onChange(view)} />
          {LEVEL_VIEW_LABELS[view]}
        </label>
      ))}
    </div>
  );
}

interface FoldProps {
  title: string;
  /** Number of settings inside. */
  count?: number;
  /** What is inside, when it is not settings. */
  note?: string;
  /** Number of them changed and not saved, also read while closed. */
  changed?: number;
  /** Followed when it changes; the person can still open or close the fold. */
  open?: boolean;
  children: ReactNode;
}

/** The only fold of the new admin. Its fields stay mounted: closing loses nothing. */
export function Fold({ title, count, note, changed = 0, open = false, children }: FoldProps) {
  const [shown, setShown] = useState(open);
  const [followed, setFollowed] = useState(open);
  if (followed !== open) {
    setFollowed(open);
    setShown(open);
  }
  return (
    <details className="adm2-fold" open={shown} onToggle={(event) => { if (event.target === event.currentTarget) setShown(event.currentTarget.open); }}>
      <summary>
        <span className="adm2-fold-mark" aria-hidden>›</span>
        <span className="adm2-fold-name">{title}</span>
        <span className="adm2-fold-count">
          {count === undefined ? note : `${count} ${count > 1 ? "réglages" : "réglage"}`}
          {changed > 0 ? <> · <span className="adm2-fold-changed">{changed} {changed > 1 ? "modifiés" : "modifié"}</span></> : null}
        </span>
      </summary>
      {children}
    </details>
  );
}

interface Level {
  count: number;
  changed?: number;
  content: ReactNode;
}

/** A page of settings: the essential ones, then one fold per closed level. */
export function SettingLevels({ view, essential, fine, expert }: { view: LevelView; essential: ReactNode; fine?: Level; expert?: Level }) {
  return (
    <>
      {essential}
      {fine ? <Fold title="Réglages fins" count={fine.count} changed={fine.changed} open={view !== "essentiel"}>{fine.content}</Fold> : null}
      {expert ? <Fold title="Réglages experts" count={expert.count} changed={expert.changed} open={view === "tout"}>{expert.content}</Fold> : null}
    </>
  );
}

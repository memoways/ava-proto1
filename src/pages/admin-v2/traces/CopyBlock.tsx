import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

const asText = (value: unknown): string => (value === null || value === undefined ? "" : typeof value === "string" ? value : JSON.stringify(value, null, 2));

/** A text or an object of the trace, as it was recorded, with its « Copier » button. */
export function CopyBlock({ label, value }: { label: string; value: unknown }) {
  const text = useMemo(() => asText(value), [value]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copié`);
    } catch {
      toast.error("Copie impossible : le navigateur l’a refusée. Sélectionnez le texte à la main.");
    }
  };
  return (
    <div className="adm2-trace-block">
      <div className="adm2-card-head">
        <h3>{label}</h3>
        <button type="button" className="adm2-button adm2-button-quiet" aria-label={`Copier : ${label}`} disabled={!text} onClick={() => void copy()}>Copier</button>
      </div>
      <pre className="adm2-pre adm2-trace-text" tabIndex={text ? 0 : undefined} aria-label={text ? label : undefined}>{text || "—"}</pre>
    </div>
  );
}

/** A fold whose content is only built once opened: the exact texts of a trace are heavy. */
export function LazyFold({ title, note, children }: { title: string; note?: string; children: () => ReactNode }) {
  const [built, setBuilt] = useState(false);
  return (
    <details className="adm2-fold" onToggle={(event) => { if (event.currentTarget.open) setBuilt(true); }}>
      <summary>
        <span className="adm2-fold-mark" aria-hidden>›</span>
        <span className="adm2-fold-name">{title}</span>
        {note ? <span className="adm2-fold-count">{note}</span> : null}
      </summary>
      {built ? children() : null}
    </details>
  );
}

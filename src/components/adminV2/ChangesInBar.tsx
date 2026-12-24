import { useUnsavedDetails } from "@/components/admin/unsaved/context";
import type { SettingForm, ShownChange } from "./settingForm";

interface Props {
  changes: readonly ShownChange[];
  onUndo?: (change: ShownChange) => void;
  onUndoAll?: () => void;
}

export function ChangeList({ changes, onUndo, onUndoAll }: Props) {
  return (
    <details className="adm2-changes">
      <summary>{changes.length > 1 ? `Voir les ${changes.length} changements` : "Voir le changement"}</summary>
      <ul>
        {changes.map((change) => (
          <li key={change.path.join("\u0000")}>
            <span>{change.label}</span>
            <span><del>{change.before}</del> <span aria-hidden>→</span><span className="adm2-only-read"> devient </span> <strong>{change.after}</strong></span>
            {onUndo ? <button type="button" className="adm2-button adm2-button-quiet" aria-label={`Annuler : ${change.label}`} onClick={() => onUndo(change)}>Annuler</button> : null}
          </li>
        ))}
      </ul>
      {onUndoAll ? <button type="button" className="adm2-button" onClick={onUndoAll}>Tout annuler</button> : null}
    </details>
  );
}

/** Lists the changes of a form in the bar of unsaved changes. Draws nothing on the page. */
export function ChangesInBar({ form, disabled = false }: { form: SettingForm; disabled?: boolean }) {
  const changes = disabled ? [] : form.changes();
  useUnsavedDetails(changes.length === 0 ? null : {
    signature: JSON.stringify(changes),
    node: <ChangeList changes={changes} onUndo={({ path }) => form.undo(path)} onUndoAll={form.undoAll} />,
  });
  return null;
}

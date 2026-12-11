import { Button } from "@/components/ui/button";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";

interface Props {
  /** Number of unsaved changes; the bar is absent at zero. */
  changes: number;
  saving?: boolean;
  /** Goes back to the saved values. */
  onReset: () => void;
  onSave: () => void;
  resetLabel?: string;
}

/** Sticky bottom bar of a panel, shown only while it holds unsaved changes. */
export function AdminActionBar({ changes, saving = false, onReset, onSave, resetLabel = "Réinitialiser" }: Props) {
  if (changes <= 0) return null;
  return (
    <div
      className="sticky bottom-3 z-20 flex flex-wrap items-center justify-end gap-3 rounded-lg border border-primary/60 bg-background/95 px-4 py-2 shadow-lg backdrop-blur"
      data-testid="admin-action-bar"
    >
      <p className="mr-auto text-sm font-medium" role="status">
        {changes} {changes > 1 ? "changements non enregistrés" : "changement non enregistré"}
      </p>
      <Button type="button" size="sm" variant="ghost" onClick={onReset} disabled={saving}>{resetLabel}</Button>
      <SaveButton dirty saving={saving} onClick={onSave} />
    </div>
  );
}

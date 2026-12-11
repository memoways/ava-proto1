import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminActionBar } from "@/components/admin/layout/AdminActionBar";

/** What a rules panel receives from the Cinématiques / Extraits screen. */
export interface RulesPanelProps {
  /** Notion synchronisation pill, shown on the right of the header. */
  sync: ReactNode;
  /** End of the screen: the sticky action bar is drawn there, so that it follows the catalogue. */
  barSlot: HTMLElement | null;
}

/** Number of keys whose value differs between two settings objects. */
export function countChangedKeys<T extends object>(current: T, reference: T, keys?: (keyof T)[]): number {
  const list = keys ?? (Object.keys({ ...reference, ...current }) as (keyof T)[]);
  return list.filter((key) => JSON.stringify(current[key]) !== JSON.stringify(reference[key])).length;
}

interface FooterProps {
  barSlot: HTMLElement | null;
  changes: number;
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
  onRestoreDefaults: () => void;
}

/** The defaults button, kept apart, and the sticky bar of the unsaved changes. */
export function RulesFooter({ barSlot, changes, saving, onCancel, onSave, onRestoreDefaults }: FooterProps) {
  return (
    <>
      <div className="flex justify-end">
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={onRestoreDefaults} disabled={saving}
          title="Efface les réglages enregistrés de cet environnement et revient aux valeurs par défaut, immédiatement.">
          Valeurs par défaut
        </Button>
      </div>
      {barSlot ? createPortal(
        <AdminActionBar changes={changes} saving={saving} resetLabel="Annuler les changements" onReset={onCancel} onSave={onSave} />,
        barSlot,
      ) : null}
    </>
  );
}

interface NumberProps {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  onChange: (value: number) => void;
}

export function NumberSetting({ label, hint, value, min = 0, onChange }: NumberProps) {
  return (
    <label className="min-w-0" title={hint}>
      <span className="block text-xs font-medium leading-tight text-muted-foreground">{label}</span>
      <Input
        type="number"
        min={min}
        value={value}
        className="mt-1 h-10"
        onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))}
      />
    </label>
  );
}

import type { ReactNode } from "react";
import { toast } from "sonner";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { NumberInput, SettingField } from "@/components/adminV2/SettingField";
import type { SettingId } from "@/components/adminV2/facts";
import { settingFact } from "@/components/adminV2/facts";
import { changedFields, showValue, type SettingForm } from "@/components/adminV2/settingForm";

/** A count, kept inside its limits like in the current admin. */
export function CountField({ min = 0, max, round = false, ...field }: {
  form: SettingForm; id: SettingId; path: readonly string[]; more?: ReactNode; blocked?: string; min?: number; max?: number; round?: boolean;
}) {
  const { unit } = settingFact(field.id);
  return (
    <SettingField {...field}>
      {({ value, onChange, ...control }) => (
        <>
          <NumberInput {...control} min={min} max={max} step={1} value={value as number}
            onChange={(next) => { if (next !== null) onChange(Math.min(max ?? Infinity, Math.max(min, round ? Math.round(next) : next))); }} />
          <span className="adm2-unit">{unit}</span>
        </>
      )}
    </SettingField>
  );
}

/** « n réglages modifiés par rapport au défaut », nothing when all are at their default. */
export function Modified({ count }: { count: number }) {
  return count > 0 ? <p className="adm2-help">{count > 1 ? `${count} réglages modifiés` : "1 réglage modifié"} par rapport au défaut</p> : null;
}

interface DefaultsProps<T> {
  rules: { saved: T; dirty: boolean; saving: boolean; readSaved: () => Promise<T>; readDefaults: () => Promise<T>; eraseSaved: () => Promise<false | void> };
  form: SettingForm;
  confirm: Confirm;
  /** Said on the button and in the question, when other settings go back too. */
  including?: string;
  /** Name and value of a setting this page does not edit. */
  other?: (name: string, value: unknown) => { label: string; text: string } | null;
  disabled: boolean;
}

/** Erases what this environment saved: asks first, with the list of what goes back. */
export function DefaultsButton<T>({ rules, form, confirm, including, other, disabled }: DefaultsProps<T>) {
  async function ask() {
    let now: T;
    let next: T;
    try {
      // Read again: a colleague may have saved since this page was opened, and that would be erased too.
      [now, next] = await Promise.all([rules.readSaved(), rules.readDefaults()]);
    } catch (error) {
      toast.error(`Réglages enregistrés ou valeurs par défaut non lus : ${(error as Error).message}. Rien n’est effacé.`);
      return;
    }
    const list = changedFields(now, next).map(({ path, value }) => {
      const before = (now as Record<string, unknown>)[path[0]];
      const own = other?.(path[0], before);
      if (own) return `${own.label} : ${own.text} → ${other?.(path[0], value)?.text}`;
      const name = form.names.find(path);
      const show = name?.show ?? showValue;
      return `${name?.label ?? path.join(" › ")} : ${show(before)} → ${show(value)}`;
    });
    if (!(await confirm({
      title: `Revenir aux valeurs par défaut${including ? `, ${including}` : ""} ?`,
      text: [
        list.length > 0 ? `Reviennent en arrière : ${list.join(" ; ")}.` : "Aucune valeur ne change.",
        "Les réglages enregistrés de cet environnement sont effacés tout de suite. Un bac à sable suit ensuite la production.",
        rules.dirty ? "Vos changements non enregistrés de ces règles sont perdus." : "",
      ].filter(Boolean).join(" "),
      action: "Revenir aux valeurs par défaut",
    }))) return;
    await rules.eraseSaved();
  }
  return (
    <button type="button" className="adm2-button adm2-button-quiet" disabled={disabled || rules.saving} onClick={() => void ask()}
      title="Efface les réglages enregistrés de cet environnement et revient aux valeurs par défaut, immédiatement.">
      Valeurs par défaut{including ? ` (${including})` : ""}
    </button>
  );
}

export function RulesUnread({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="adm2-notice adm2-notice-bad">
      Règles non lues ({error}). Ce qui est affiché vient de la copie de ce navigateur ou des valeurs de départ : rien ne dit que c’est ce que voient les joueurs.
    </p>
  ) : null;
}

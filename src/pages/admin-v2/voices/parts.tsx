import { useState } from "react";
import type { SettingId } from "@/components/adminV2/facts";
import { settingFact } from "@/components/adminV2/facts";
import { FactRow, SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";

export interface FieldProps { form: SettingForm; id: SettingId; path: readonly string[]; within: string }

/** A choice shown as cards, each with what it changes. */
export function Picks({ form, id, path, within, options, blocked }: FieldProps & {
  options: ReadonlyArray<{ value: string; label: string; text: string }>; blocked?: string;
}) {
  const current = form.get(path);
  return (
    <FactRow id={id} group stacked changed={form.changed(path)} blocked={blocked}>
      {({ disabled }) => (
        <SettingField bare form={form} id={id} path={path} within={within} options={options} disabled={disabled}>
          {({ value, onChange, ...field }) => (
            <div className="adm2-steps adm2-voice-picks" role="group" aria-label={field["aria-label"]}>
              {options.map((option) => (
                <button key={option.value} type="button" className="adm2-block adm2-pick adm2-voice-pick" disabled={field.disabled} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
                  <b>{option.label}</b><small>{option.text}</small>
                </button>
              ))}
              {options.some((option) => option.value === current) ? null : <p className="adm2-help" role="status">Valeur actuelle, hors liste : {String(current)}</p>}
            </div>
          )}
        </SettingField>
      )}
    </FactRow>
  );
}

/** What is typed stays as typed until the field is left; the draft only gets the value the service accepts. */
function TypedInput<T extends string | number>({ value, clean, onChange, ...field }: {
  value: T; clean: (text: string) => T | null; onChange: (value: T) => void;
  id?: string; type: "text" | "number"; min?: number; max?: number; step?: number; placeholder?: string; disabled?: boolean; "aria-label"?: string; "aria-describedby"?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const read = text === null ? null : clean(text);
  return (
    <input {...field} className="adm2-input" value={text !== null && (read === null || read === value) ? text : value ?? ""}
      onChange={(event) => {
        setText(event.target.value);
        const next = clean(event.target.value);
        if (next !== null) onChange(next);
      }}
      onBlur={() => setText(null)} />
  );
}

export function TypedField({ clean, placeholder, blocked, ...field }: FieldProps & { clean: (text: string) => string; placeholder?: string; blocked?: string }) {
  return (
    <SettingField {...field} blocked={blocked}>
      {({ value, onChange, ...control }) => <TypedInput {...control} type="text" placeholder={placeholder} value={value as string} clean={clean} onChange={onChange} />}
    </SettingField>
  );
}

/** A number kept inside the limits of the inventory, the same as in the current admin. */
export function LimitedNumber(field: FieldProps) {
  const { min = -Infinity, max = Infinity, step, unit } = settingFact(field.id);
  const clean = (text: string) => (text === "" || !Number.isFinite(Number(text)) ? null : Math.max(min, Math.min(max, Number(text))));
  return (
    <SettingField {...field}>
      {({ value, onChange, ...control }) => (
        <>
          <TypedInput {...control} type="number" min={min} max={max} step={step} value={value as number} clean={clean} onChange={onChange} />
          {unit ? <span className="adm2-unit">{unit}</span> : null}
        </>
      )}
    </SettingField>
  );
}

/** A failed reading, always said; the fields only show once the database has answered. */
export function Unread({ name, draft }: { name: string; draft: { error: string | null; ready: boolean } }) {
  if (draft.error) {
    return (
      <p role="alert" className="adm2-notice adm2-notice-bad">
        {name} : réglages non lus ({draft.error}). {draft.ready ? "Ce qui est affiché peut dater." : "Rien ne peut être changé ici. Cliquez sur « Actualiser »."}
      </p>
    );
  }
  return draft.ready ? null : <p className="adm2-help" role="status">{name} : chargement…</p>;
}

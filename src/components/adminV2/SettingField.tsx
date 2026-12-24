import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { settingFact, type SettingFact, type SettingId } from "./facts";
import { SettingRow, type SettingScope } from "./SettingRow";
import { showValue, type SettingForm } from "./settingForm";

export interface FieldOption { value: unknown; label: string; disabled?: boolean }
interface ControlProps { id?: string; disabled?: boolean; "aria-describedby"?: string; "aria-label"?: string }

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Any value may be a choice, « none » included: the list works by position. */
export function SelectInput({ value, options, onChange, ...field }: ControlProps & { value: unknown; options: readonly FieldOption[]; onChange: (value: unknown) => void }) {
  const chosen = options.findIndex((option) => same(option.value, value));
  return (
    <select {...field} className="adm2-input" value={chosen} onChange={(event) => onChange(options[Number(event.target.value)].value)}>
      {chosen < 0 ? <option value={-1} disabled>{showValue(value)} (valeur actuelle)</option> : null}
      {options.map((option, index) => <option key={index} value={index} disabled={option.disabled}>{option.label}</option>)}
    </select>
  );
}

/** Text while typed, number once readable: « 0, » or an emptied field never writes a zero. */
export function NumberInput({ value, onChange, nullable = false, min, max, step = "any", ...field }: ControlProps & {
  value: number | null | undefined; onChange: (value: number | null) => void; nullable?: boolean; min?: number; max?: number; step?: number | "any";
}) {
  const written = value === null || value === undefined ? "" : String(value);
  const [text, setText] = useState(written);
  useEffect(() => { setText((current) => (current !== "" && Number(current) === Number(written) && written !== "" ? current : written)); }, [written]);
  return (
    <input
      {...field}
      className="adm2-input"
      type="number"
      min={min}
      max={max}
      step={step}
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        if (next !== "" && Number.isFinite(Number(next))) onChange(Number(next));
        else if (next === "" && nullable) onChange(null);
      }}
      onBlur={() => setText(written)}
    />
  );
}

/** One item per line. */
export function ListInput({ value, onChange, rows = 4, ...field }: ControlProps & { value: readonly string[]; onChange: (value: string[]) => void; rows?: number }) {
  const read = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
  const [text, setText] = useState(value.join("\n"));
  useEffect(() => { setText((current) => (same(read(current), value) ? current : value.join("\n"))); }, [value]);
  return (
    <textarea {...field} className="adm2-input" rows={rows} spellCheck={false} value={text}
      onChange={(event) => { setText(event.target.value); onChange(read(event.target.value)); }} />
  );
}

interface Props {
  form: SettingForm;
  id: SettingId;
  path: readonly string[];
  /** Choices, in words. */
  options?: readonly FieldOption[];
  /** Whose value it is, when a page shows the setting several times: « Max, smartphone ». */
  of?: string;
  /** Where it is, said only in the list of changes: the language of the page, for instance. */
  within?: string;
  /** Field alone, in a table whose lines and columns already name it. */
  bare?: boolean;
  /** More to say in the « ? », after the text of the inventory. */
  more?: ReactNode;
  blocked?: string;
  disabled?: boolean;
  nullable?: boolean;
  placeholder?: string;
  /** Limits of the current screen, when they depend on another value. */
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  /** Field on its own line, under its name. */
  stacked?: boolean;
  /** How the value is read in the list of changes. */
  show?: (value: unknown) => string;
  /** Another field than the usual one of this type. */
  children?: (field: ControlProps & { value: unknown; onChange: (value: unknown) => void }) => ReactNode;
}

const SCOPES: Record<string, SettingScope> = { shared: "shared", "prod-only": "production", browser: "browser" };

function Control({ fact, value, onChange, field, props }: { fact: SettingFact; value: unknown; onChange: (value: unknown) => void; field: ControlProps; props: Props }) {
  const { options, nullable, placeholder, rows } = props;
  const limits = { min: props.min ?? fact.min, max: props.max ?? fact.max, step: props.step ?? fact.step };
  if (props.children) return <>{props.children({ ...field, value, onChange })}</>;
  if (options) return <SelectInput {...field} value={value} options={options} onChange={onChange} />;
  if (fact.type === "switch") {
    return <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={value === true} onChange={(event) => onChange(event.target.checked)} />;
  }
  if (fact.type === "slider") {
    return (
      <>
        <input {...field} type="range" className="adm2-range" {...limits} value={Number(value ?? limits.min ?? 0)} onChange={(event) => onChange(Number(event.target.value))} />
        <span className="adm2-range-value">{showValue(value)}{fact.unit ? ` ${fact.unit}` : ""}</span>
      </>
    );
  }
  if (fact.type === "number") {
    return <><NumberInput {...field} {...limits} nullable={nullable} value={value as number | null} onChange={onChange} />{fact.unit ? <span className="adm2-unit">{fact.unit}</span> : null}</>;
  }
  if (fact.type === "list") return <ListInput {...field} rows={rows} value={(value as string[] | undefined) ?? []} onChange={onChange} />;
  if (fact.type === "textarea") return <textarea {...field} className="adm2-input" rows={rows ?? 4} placeholder={placeholder} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />;
  if (fact.type === "readonly") return <span {...field}>{showValue(value)}</span>;
  return <input {...field} className="adm2-input" type="text" placeholder={placeholder} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />;
}

interface FactRowProps {
  id: SettingId;
  more?: ReactNode;
  changed?: boolean;
  blocked?: string;
  stacked?: boolean;
  /** The setting is saved at once here, whatever the inventory says of the current screen. */
  immediate?: boolean;
  group?: boolean;
  children: (field: { id: string; disabled: boolean; "aria-describedby"?: string }) => ReactNode;
}

/** The line of one setting, with its name and its help from the inventory. */
export function FactRow({ id, more, changed, blocked, stacked, immediate, group, children }: FactRowProps) {
  const fact = settingFact(id);
  return (
    <SettingRow
      label={fact.label}
      help={<>{fact.help}{more ? <> {more}</> : null}{fact.old ? <> Ancien nom : « {fact.old} ».</> : null}</>}
      scope={fact.scope ? SCOPES[fact.scope] ?? "environment" : "environment"}
      immediate={immediate ?? fact.immediate}
      changed={changed}
      blocked={blocked}
      stacked={stacked ?? (fact.type === "textarea" || fact.type === "list")}
      group={group ?? fact.type === "readonly"}
    >
      {children}
    </SettingRow>
  );
}

/** One setting of the inventory, bound to the draft of its page: its name, help and limits come from there. */
export function SettingField(props: Props) {
  const { form, id, path, of, within, options, show } = props;
  const fact = settingFact(id);
  const label = of ? `${fact.label}, ${of}` : fact.label;
  const { names } = form;
  // No dependency list: the last choices and the last name are the ones the changes are read with.
  useLayoutEffect(() => {
    names.set(path, {
      label: within ? `${label} (${within})` : label,
      show: show ?? ((value) => options?.find((option) => same(option.value, value))?.label ?? `${showValue(value)}${fact.unit && value !== null && value !== undefined && value !== "" ? ` ${fact.unit}` : ""}`),
    });
  });
  const value = form.get(path);
  const onChange = (next: unknown) => form.set(path, next);
  if (props.bare) {
    return <Control fact={fact} value={value} onChange={onChange} props={props} field={{ "aria-label": label, disabled: props.disabled || Boolean(props.blocked) }} />;
  }
  return (
    <FactRow id={id} more={props.more} changed={form.changed(path)} blocked={props.blocked} stacked={props.stacked}>
      {(field) => (
        <Control
          fact={fact}
          value={value}
          onChange={onChange}
          props={props}
          field={fact.type === "readonly" ? {} : { ...field, disabled: field.disabled || props.disabled, ...(of ? { "aria-label": label } : {}) }}
        />
      )}
    </FactRow>
  );
}

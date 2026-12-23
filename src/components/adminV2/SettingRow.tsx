import { useId, type ReactNode } from "react";
import { HelpTip } from "./HelpTip";

/** Where a setting is stored, when it is not the environment shown at the top of the page. */
export type SettingScope = "environment" | "shared" | "production" | "browser";

const SCOPE_TAG: Record<Exclude<SettingScope, "environment">, string> = {
  shared: "Partagé avec la production",
  production: "Production seulement",
  browser: "Dans ce navigateur",
};

interface Props {
  label: string;
  /** What the setting does, in the « ? » bubble. */
  help: ReactNode;
  /** The field; it takes all three: its name, its state, and the notes that explain it. */
  children: (field: { id: string; disabled: boolean; "aria-describedby"?: string }) => ReactNode;
  scope?: SettingScope;
  /** Saved as soon as it is changed, without the save bar. */
  immediate?: boolean;
  /** Changed on the page and not saved yet. */
  changed?: boolean;
  /** Value of production, when it differs from this environment. */
  production?: string;
  /** Why the field cannot be used now: shown under it, never a silent grey field. */
  blocked?: string;
  /** Field on its own line, full width (long text, list). */
  stacked?: boolean;
  /** Several fields or none (choice, read-only text): they are named as a group. */
  group?: boolean;
}

/** One setting per line: name and « ? » on the left, field on the right. */
export function SettingRow({ label, help, children, scope = "environment", immediate, changed, production, blocked, stacked, group }: Props) {
  const id = useId();
  const nameId = `${id}-name`;
  const notes = [changed && `${id}-changed`, blocked && `${id}-blocked`, production !== undefined && `${id}-production`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={["adm2-row", stacked && "adm2-row-stacked", changed && "adm2-row-changed"].filter(Boolean).join(" ")}>
      <div className="adm2-row-name">
        {group ? <span id={nameId}>{label}</span> : <label htmlFor={id}>{label}</label>}
        <HelpTip subject={label}>{help}</HelpTip>
        {scope === "environment" ? null : <span className="adm2-tag adm2-tag-shared">{SCOPE_TAG[scope]}</span>}
        {immediate ? <span className="adm2-tag adm2-tag-watch">Effet immédiat</span> : null}
        {changed ? <span id={`${id}-changed`} className="adm2-only-read">Modifié, pas encore enregistré</span> : null}
      </div>
      <div className="adm2-row-field" role={group ? "group" : undefined} aria-labelledby={group ? nameId : undefined} aria-describedby={group ? notes : undefined}>
        {children({ id, disabled: Boolean(blocked), "aria-describedby": notes })}
      </div>
      {blocked ? <p id={`${id}-blocked`} className="adm2-row-note adm2-row-note-why">{blocked}</p> : null}
      {production === undefined ? null : <p id={`${id}-production`} className="adm2-row-note">Production : {production}</p>}
    </div>
  );
}

/** Settings of one subject. */
export function SettingCard({ title, help, children }: { title: string; help?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className="adm2-card" aria-labelledby={id}>
      <div className="adm2-card-head">
        <h2 id={id}>{title}</h2>
        {help ? <HelpTip subject={title}>{help}</HelpTip> : null}
      </div>
      {children}
    </section>
  );
}

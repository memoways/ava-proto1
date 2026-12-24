import type { ComponentProps } from "react";
import { settingFact } from "@/components/adminV2/facts";
import { Segments } from "@/components/adminV2/Segments";
import { SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { OPEN_QUESTION_MAX_CHARS } from "@/services/experienceOrchestration";
import { getGmSetting, type GmSettingDestination, type GmSettingId } from "@/services/gmSettingsRegistry";
import type { ExperienceDirectorConfig } from "@/types";
import { gmField, levelName, type GmFieldId } from "./gmFields";

const DESTINATIONS: Record<GmSettingDestination, string> = {
  gm_prompt: "Envoyé au Game Master",
  character_prompt: "Envoyé au personnage",
  code: "Appliqué par le jeu",
};

/** Exact text sent for the current value of a setting, or what the game does with it. */
export function SentText({ id, config }: { id: GmSettingId; config: ExperienceDirectorConfig }) {
  // The frame goes word for word to both: said once.
  const fragments = new Map<string, GmSettingDestination[]>();
  for (const { destination, text } of getGmSetting(id).fragment(config)) fragments.set(text, [...(fragments.get(text) ?? []), destination]);
  return (
    <details data-gm-setting={id}>
      <summary>{[...fragments.values()].flat().every((destination) => destination === "code") ? "Effet exact" : "Texte exact envoyé"}</summary>
      {[...fragments].map(([text, destinations]) => (
        <div key={destinations.join()}>
          <p>{destinations.length > 1 ? "Envoyé au personnage et au Game Master" : DESTINATIONS[destinations[0]]}</p>
          <p className="adm2-text-source adm2-pre" tabIndex={0}>{text}</p>
        </div>
      ))}
    </details>
  );
}

/** Length of what will be kept: a longer text is cut when it is saved, as the game does. */
function Limit({ id, value }: { id: GmFieldId; value: unknown }) {
  const { type, max, min } = settingFact(id);
  const say = (text: string, over: boolean) => <p className={over ? "adm2-sent-over" : undefined} role={over ? "status" : undefined}>{text}</p>;
  if (type === "textarea") {
    const { length } = String(value ?? "").trim();
    const over = max !== undefined && length > max;
    return say(`${length} ${max ? `sur ${max} ` : ""}caractères${over ? " : la fin ne sera pas gardée" : ""}`, over);
  }
  if (type === "list") {
    const lines = value as string[];
    const long = lines.some((line) => line.length > OPEN_QUESTION_MAX_CHARS);
    const over = max !== undefined && lines.length > max;
    return say(`${lines.length} sur ${max} questions${over ? " : les dernières ne seront pas gardées" : long ? ` : au-delà de ${OPEN_QUESTION_MAX_CHARS} caractères, la fin d’une ligne ne sera pas gardée` : ""}`, over || long);
  }
  if (type === "number" && min !== undefined && max !== undefined && (Number(value) < min || Number(value) > max)) {
    return say(`De ${min.toLocaleString("fr-CH")} à ${max.toLocaleString("fr-CH")} : la valeur sera ramenée dans ces limites.`, true);
  }
  return null;
}

type Control = ComponentProps<typeof SettingField>["children"];

/** A few choices side by side; priorities with the word of their level; else the usual field. */
function controlOf(id: GmFieldId): Control {
  const { type, label, min, max, step } = settingFact(id);
  if (type === "segment") {
    const options = (gmField(id).options ?? []) as Array<{ value: string; label: string }>;
    return ({ value, onChange, ...field }) => (
      <fieldset {...field} className="adm2-plain"><Segments label={label} options={options} value={String(value)} onChange={onChange} /></fieldset>
    );
  }
  if (type === "slider") {
    return ({ value, onChange, ...field }) => (
      <>
        <input {...field} type="range" className="adm2-range" min={min} max={max} step={step} value={Number(value)} aria-valuetext={levelName(value)}
          onChange={(event) => onChange(Number(event.target.value))} />
        <span className="adm2-range-value">{levelName(value)}</span>
      </>
    );
  }
  return undefined;
}

interface Props extends Omit<ComponentProps<typeof SettingField>, "id" | "path" | "options" | "form" | "children"> {
  form: SettingForm;
  id: GmFieldId;
  config: ExperienceDirectorConfig;
  /** Its exact text, when the registry has one. */
  sent?: GmSettingId;
}

/** One setting of the version, with the exact text it sends. */
export function GmField({ form, id, config, sent, ...field }: Props) {
  const { path, options, show } = gmField(id);
  return (
    <div className="adm2-sent">
      <SettingField form={form} id={id} path={path} options={options} show={show} {...field}>{controlOf(id)}</SettingField>
      <Limit id={id} value={form.get(path)} />
      {sent ? <SentText id={sent} config={config} /> : null}
    </div>
  );
}

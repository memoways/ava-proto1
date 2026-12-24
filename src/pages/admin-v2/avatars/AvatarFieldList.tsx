import { useState } from "react";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { SettingField } from "@/components/adminV2/SettingField";
import { SettingCard } from "@/components/adminV2/SettingRow";
import type { SettingForm } from "@/components/adminV2/settingForm";
import type { StreamingAvatarSettings } from "@/services/streamingAvatar";
import { visibleCount, type AvatarField, type FieldGroup, type VoiceEngines } from "./avatarFields";

interface Common { form: SettingForm; settings: StreamingAvatarSettings }

function Line({ form, settings, field }: Common & { field: AvatarField }) {
  const hint = field.hint?.(settings);
  const { prompt } = field;
  return (
    <>
      <SettingField form={form} id={field.id} path={field.path} options={field.options} more={field.more} blocked={field.blocked?.(settings)}>
        {prompt ? ({ value, onChange, ...control }) => (
          <>
            <textarea {...control} className="adm2-input" rows={4} maxLength={prompt} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />
            <span className="adm2-help">{String(value ?? "").length} / {prompt} caractères</span>
          </>
        ) : undefined}
      </SettingField>
      {hint ? <p className="adm2-help adm2-avatars-hint">{hint}</p> : null}
    </>
  );
}

export function FieldLines({ fields, ...common }: Common & { fields: readonly AvatarField[] }) {
  return <>{fields.filter((field) => !field.hidden?.(common.settings)).map((field) => <Line key={field.id} {...common} field={field} />)}</>;
}

/** One card per subject; a subject without any field now is not shown. */
export function FieldGroups({ groups, ...common }: Common & { groups: readonly FieldGroup[] }) {
  return (
    <>
      {groups.filter(({ fields }) => visibleCount(fields, common.settings) > 0).map(({ title, help, fields }) => (
        <SettingCard key={title} title={title} help={help}><FieldLines {...common} fields={fields} /></SettingCard>
      ))}
    </>
  );
}

/** The engine chosen, then the settings of any engine: looking at another one does not choose it. */
export function VoiceEngineCard({ voice, provider, ...common }: Common & { voice: VoiceEngines; provider: string }) {
  const chosen = String(common.form.get(voice.choice.path));
  const [viewed, setViewed] = useState(chosen in voice.engines ? chosen : Object.keys(voice.engines)[0]);
  const [followed, setFollowed] = useState(chosen);
  if (followed !== chosen) {
    setFollowed(chosen);
    if (chosen in voice.engines) setViewed(chosen);
  }
  const engine = voice.engines[viewed];
  return (
    <section className="adm2-card" aria-label={`Réglages de la voix ${provider}`}>
      <div className="adm2-card-head">
        <h2>Voix de {provider}</h2>
        <HelpTip subject={`Voix de ${provider}`}>Seuls les réglages lus par le moteur choisi sont envoyés. Les autres restent gardés ici.</HelpTip>
      </div>
      <FieldLines {...common} fields={[voice.choice]} />
      <div className="adm2-line adm2-avatars-engines">
        <Segments label="Moteur de voix affiché" value={viewed} onChange={setViewed} options={Object.entries(voice.engines).map(([value, { label }]) => ({ value, label }))} />
        <span className={`adm2-tag ${viewed === chosen ? "adm2-tag-ok" : ""}`}>{viewed === chosen ? `Envoyé à ${provider}` : "Pas envoyé : moteur non choisi"}</span>
      </div>
      <FieldLines key={viewed} {...common} fields={engine.fields} />
      {engine.note ? <p className="adm2-help">{engine.note}</p> : null}
    </section>
  );
}

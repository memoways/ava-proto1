import { useLayoutEffect } from "react";
import type { AuditionBench, BenchCharacter } from "@/components/admin/trials/useAuditionBench";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { NumberInput, SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { proposeSpeechMapping, type SpeechVoiceMapping } from "@/services/tts/speechPerformanceSettings";
import { mappingText } from "./gameRendering";
import { choices, DELIVERIES, EMOTIONS, PAUSES } from "./voiceTrialText";

const FIELDS: ReadonlyArray<{ id: SettingId; field: keyof SpeechVoiceMapping; title: string; words?: Record<string, string> }> = [
  { id: "essais-speech-workshop-jeu-debit", field: "speed", title: "Vitesse" },
  { id: "essais-speech-workshop-jeu-pauses", field: "pauses", title: "Pauses", words: PAUSES },
  { id: "essais-speech-workshop-jeu-maniere", field: "delivery", title: "Manière de parler", words: DELIVERIES },
  { id: "essais-speech-workshop-jeu-emotion", field: "emotion", title: "Émotion", words: EMOTIONS },
  { id: "essais-speech-workshop-jeu-instruction", field: "instruction", title: "Consigne" },
];

interface Props { bench: AuditionBench; form: SettingForm; problem: string | null; editing: boolean; onEdit: () => void; onReload: () => void }

/** The only part of this page that changes the game: how a character speaks in each state. Opens read-only. */
export function GameRenderingView({ bench: { characters, ready }, form, problem, editing, onEdit, onReload }: Props) {
  if (!ready && !problem) return <p role="status" className="adm2-empty">Lecture des fiches et du rendu enregistré…</p>;
  return (
    <>
      <p className="adm2-notice adm2-notice-plain">Cette vue change le jeu de ce bac à sable, seulement après « Enregistrer ». Les essais des deux autres vues n’y touchent pas.</p>
      {problem ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p>{problem}</p>
          {ready ? <button type="button" className="adm2-button" onClick={onReload}>Relire le rendu enregistré</button> : null}
        </div>
      ) : null}
      {ready ? (
        <>
          <section className="adm2-card" aria-label="Rendu par état">
            <div className="adm2-card-head">
              <h2>Rendu par état</h2>
              {editing ? null : <button type="button" className="adm2-button" onClick={onEdit}>Modifier</button>}
            </div>
            {editing ? null : <p className="adm2-help">En lecture seule : cliquez sur « Modifier » pour changer une valeur.</p>}
            <SettingField form={form} id="essais-speech-workshop-jeu-actif" path={["enabled"]} disabled={!editing} />
            {form.get(["enabled"]) === true ? null : <p className="adm2-help">Coupé : les valeurs des tableaux sont gardées, mais le jeu ne les suit pas.</p>}
            <p className="adm2-help">Avec Gradium, seules les pauses agissent, sur le rythme : vitesse, manière, émotion et consigne ne lui sont pas envoyées.</p>
          </section>
          {[...characters].sort((one, two) => Number(two.key === "max") - Number(one.key === "max")).map((character) => <States key={character.key} character={character} form={form} editing={editing} />)}
          <p className="adm2-help">Ava et Léo (inactifs) : leur rendu par état se réglera à leur ouverture dans le jeu.</p>
        </>
      ) : null}
    </>
  );
}

function ReadOnly({ value, words }: { value: unknown; words?: Record<string, string> }) {
  return <>{words?.[String(value)] ?? (typeof value === "number" ? value.toLocaleString("fr-CH") : String(value ?? "") || "Aucune")}</>;
}

function States({ character: { key, name, states }, form, editing }: { character: BenchCharacter; form: SettingForm; editing: boolean }) {
  const { names } = form;
  // A state with nothing saved is one change: it needs a name of its own.
  useLayoutEffect(() => {
    for (const state of states) names.set(["byCharacter", key, state.name], { label: `Rendu « ${state.name} », ${name}`, show: mappingText });
  }, [names, key, name, states]);
  return (
    <section className="adm2-card" aria-label={`Rendu de ${name}`}>
      <div className="adm2-card-head">
        <h2>{name}</h2>
        <HelpTip subject={`Propositions, ${name}`}>Une proposition est calculée d’après la fiche. Tant qu’elle n’est pas enregistrée, le jeu l’ignore. Changer un champ d’une proposition enregistre toute sa ligne ; « Garder » la prend telle quelle.</HelpTip>
      </div>
      {states.length === 0 ? <p className="adm2-empty">Aucun état dans la fiche de {name}.</p> : (
        <div className="adm2-table-scroll">
          <table className="adm2-table adm2-grid-fields">
            <thead>
              <tr>
                <th scope="col">État</th>
                {FIELDS.map(({ id, title }) => {
                  const fact = settingFact(id);
                  return <th key={id} scope="col"><span className="adm2-with-tip">{title}<HelpTip subject={fact.label}>{fact.help}{fact.old ? <> Ancien nom : « {fact.old} ».</> : null}</HelpTip></span></th>;
                })}
              </tr>
            </thead>
            <tbody>
              {states.map((state) => {
                const path = ["byCharacter", key, state.name];
                const proposal = proposeSpeechMapping(state.name, state.description);
                const known = form.get(path) !== undefined;
                const shown: SettingForm = { ...form, get: (wanted) => form.get(wanted) ?? proposal[wanted[wanted.length - 1] as keyof SpeechVoiceMapping] };
                return (
                  <tr key={state.name}>
                    <th scope="row">
                      <span className="adm2-with-tip">{state.name}{state.description ? <HelpTip subject={`état ${state.name}, ${name}`}>{state.description}</HelpTip> : null}</span>
                      {known
                        ? form.changed(path) ? <span className="adm2-tag adm2-tag-watch">À enregistrer</span> : <span className="adm2-tag adm2-tag-ok">Enregistré</span>
                        : (
                          <span className="adm2-with-tip">
                            <span className="adm2-tag">Proposition</span>
                            {editing ? <button type="button" className="adm2-link" aria-label={`Garder la proposition « ${state.name} », ${name}`} onClick={() => form.set(path, proposal)}>Garder</button> : null}
                          </span>
                        )}
                    </th>
                    {FIELDS.map(({ id, field, words }) => (
                      <td key={id} className={known && form.changed([...path, field]) ? "adm2-cell-changed" : undefined}>
                        {editing ? <SettingField form={shown} id={id} path={[...path, field]} of={`« ${state.name} », ${name}`} bare options={words ? choices(words) : undefined}>
                          {field === "speed" ? ({ value, onChange, ...input }) => (
                            <NumberInput {...input} value={value as number} min={0.7} max={1.2} step={0.01} onChange={(next) => { if (next !== null && next >= 0.7 && next <= 1.2) onChange(next); }} />
                          ) : field === "instruction" ? ({ value, onChange, ...input }) => (
                            <input {...input} className="adm2-input adm2-trial-order" type="text" maxLength={70} value={String(value ?? "")} title={String(value ?? "") || undefined} onChange={(event) => onChange(event.target.value)} />
                          ) : undefined}
                        </SettingField> : <ReadOnly value={shown.get([...path, field])} words={words} />}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

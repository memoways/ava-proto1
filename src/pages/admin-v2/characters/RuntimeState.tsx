import { CharacterStateRadar } from "@/components/admin/CharacterStateRadar";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import type { SettingId } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { compileCharacterStateBlock, defaultStateProfile, normalizeStateProfile, STATE_AXES, STATE_AXIS_LABELS, STATE_AXIS_POLES } from "@/services/characterState";
import type { CharacterProps } from "./RuntimeFields";
import { ofName, STEPS } from "./RuntimeText";

export function RuntimeState({ name, entry: { profile }, form, confirm }: CharacterProps & { confirm: Confirm }) {
  const key = profile.character_key;
  const state = normalizeStateProfile(profile.state_profile);
  const path = (...steps: string[]) => [key, "state", ...steps];
  const turn = async (on: boolean, onChange: (value: unknown) => void) => {
    if (on) onChange(defaultStateProfile());
    else if (await confirm({
      title: `Éteindre l’état ${ofName(name)} ?`,
      text: "Ses niveaux, ses limites et ses noms seront effacés à l’enregistrement.",
      action: "Éteindre",
    })) onChange(null);
  };
  return (
    <section className="adm2-card" aria-label="État du personnage">
      <div className="adm2-card-head">
        <h2>État du personnage</h2>
        <HelpTip subject="État du personnage">
          Le Game Master le fait évoluer pas à pas, entre le minimum et le maximum. Avec le Game Master coupé, l’état de départ reste fixe. Aucun appel de modèle en plus.
        </HelpTip>
      </div>
      <SettingField form={form} id="personnages-etat-actif" path={path()} of={name} show={(value) => (value ? "allumé" : "éteint")}>
        {({ value, onChange, ...field }) => (
          <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={Boolean(value)} onChange={(event) => void turn(event.target.checked, onChange)} />
        )}
      </SettingField>
      {!state ? <p className="adm2-help">Éteint : {name} ne reçoit aucun état et le Game Master n’en fait évoluer aucun.</p> : (
        <>
          <div className="adm2-split adm2-split-state">
            <div>
              <p className="adm2-help">Départ de l’appel, de 0 à 5</p>
              {STATE_AXES.map((axis) => (
                <div key={axis} className="adm2-axis">
                  <SettingField form={form} id={`personnages-etat-${axis}-initial` as SettingId} path={path("initial", axis)} of={name} />
                  <p className="adm2-help">0 : {STATE_AXIS_POLES[axis][0]} · 5 : {STATE_AXIS_POLES[axis][1]}</p>
                </div>
              ))}
            </div>
            <div className="adm2-radar">
              <CharacterStateRadar levels={state.initial} profile={state} size={300} label={`État de départ ${ofName(name)} : ${STATE_AXES.map((axis) => `${STATE_AXIS_LABELS[axis]} ${state.initial[axis]}`).join(", ")}`} />
              <p className="adm2-help">En pointillé : minimum et maximum.</p>
            </div>
          </div>
          <SettingField form={form} id="personnages-etat-evolution" path={path("gmCanEvolve")} of={name} />
          <SettingField form={form} id="personnages-etat-pas" path={path("maxStepPerTurn")} of={name} options={STEPS}
            blocked={state.gmCanEvolve ? undefined : "Sans effet : l’état n’évolue pas pendant l’appel."} />
          <SettingField form={form} id="personnages-etat-textes-vecus" path={path("livedTexts")} of={name} />
          <div>
            <Fold title="Limites et nom de chaque trait" count={15} changed={form.count(path("labels"), path("min"), path("max"))}>
              <div className="adm2-table-scroll">
                <table className="adm2-table">
                  <thead><tr><th scope="col">Trait</th><th scope="col">Nom affiché</th><th scope="col">Minimum</th><th scope="col">Maximum</th></tr></thead>
                  <tbody>
                    {STATE_AXES.map((axis) => (
                      <tr key={axis}>
                        <th scope="row">{STATE_AXIS_LABELS[axis]}</th>
                        <td className={form.changed(path("labels", axis)) ? "adm2-cell-changed" : undefined}>
                          <SettingField bare form={form} id={`personnages-etat-${axis}-nom` as SettingId} path={path("labels", axis)} of={name} placeholder={STATE_AXIS_LABELS[axis]} />
                        </td>
                        {(["min", "max"] as const).map((bound) => (
                          <td key={bound} className={form.changed(path(bound, axis)) ? "adm2-cell-changed" : undefined}>
                            <SettingField bare form={form} id={`personnages-etat-${axis}-${bound}` as SettingId} path={path(bound, axis)} of={name} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Fold>
            <Fold title="Envoyé au personnage" note="état de départ, à la première réplique">
              <pre className="adm2-pre adm2-text-source" tabIndex={0} aria-label={`État envoyé à ${name}`}>{compileCharacterStateBlock(state.initial, state)}</pre>
              <p className="adm2-help">
                Fixé pour la partie à la première réplique : un changement ne touche pas les appels déjà commencés. L’état règle l’attitude ; la rugosité règle la forme de la parole.
              </p>
            </Fold>
          </div>
        </>
      )}
    </section>
  );
}

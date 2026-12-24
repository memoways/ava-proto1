import { Link } from "react-router-dom";
import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import { FLARES, INTENSITIES, temperSummary } from "@/components/admin/characters/runtime/temperChoices";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SettingField } from "@/components/adminV2/SettingField";
import { adminTabPath } from "@/services/adminNavigation";
import { getActiveEnvironment } from "@/services/environmentContext";
import { heatedStateName, previewHeatedSequence } from "@/services/tts/speechPacingPreview";
import type { CharacterProps } from "./RuntimeFields";
import { ofName } from "./RuntimeText";

const FLARE_OPTIONS = Object.entries(FLARES).map(([value, { label }]) => ({ value, label }));
const INTENSITY_OPTIONS = INTENSITIES.map((label, value) => ({ value, label: label.replace(" — ", " : ") }));

/** How far the voice may go during the call. Stored in the sandboxes only. */
export function RuntimeTemper({ name, entry: { profile, view }, form, runtime }: CharacterProps) {
  const key = profile.character_key;
  const { speech, temper } = view;
  const path = (field: string) => [key, "temper", field];
  const why = getActiveEnvironment() === "prod" ? "Se règle seulement dans un environnement de test."
      : runtime.speechError ? null : "Lecture…";
  const heated = speech && temper ? heatedStateName(speech, key) : null;
  return (
    <section className="adm2-card" aria-label="Tempérament vocal en jeu">
      <div className="adm2-card-head">
        <h2>Tempérament vocal en jeu</h2>
        <HelpTip subject="Tempérament vocal en jeu">Jusqu’où la voix peut s’emporter pendant l’appel. Le texte des réponses ne change pas. Appliqué au prochain appel, dans cet environnement.</HelpTip>
        {temper ? <span className="adm2-help adm2-push">{temperSummary(temper)}</span> : null}
      </div>
      {speech && temper ? (
        <>
          <SettingField form={form} id="personnages-temper-moments" path={path("flares")} of={name} options={FLARE_OPTIONS} more={FLARES[temper.flares].detail} />
          <SettingField form={form} id="personnages-temper-intensite" path={path("ceiling")} of={name} options={INTENSITY_OPTIONS} />
          {temper.flares === "never" ? null : <SettingField form={form} id="personnages-temper-frequence" path={path("window")} of={name} />}
          <SettingField form={form} id="personnages-temper-montee" path={path("ramp")} of={name} />
          {heated ? (
            <div>
              <p className="adm2-help">Exemple : si {name} choisit l’état « {heated} » à chaque réplique, sa voix donne :</p>
              <ol className="adm2-sequence" aria-label={`Exemple de répliques ${ofName(name)}`}>
                {previewHeatedSequence(speech, key, heated).map((step) => <li key={step.reply}>{step.kind}, intensité {step.intensity}</li>)}
              </ol>
            </div>
          ) : null}
          {closedInGame(key) ? <p className="adm2-help">Préparé d’avance : le jeu ne fait pas encore parler {name}.</p> : null}
          <p className="adm2-help">La manière de s’emporter (émotion, débit, consigne) se règle dans <Link className="adm2-link" to={adminTabPath("speech-workshop")}>Réglages des voix</Link>.</p>
        </>
      ) : why ? <p className="adm2-help">{why}</p>
        : <p className="adm2-notice adm2-notice-bad" role="alert">Tempérament vocal non lu : {runtime.speechError}. Utilisez « Actualiser ».</p>}
    </section>
  );
}

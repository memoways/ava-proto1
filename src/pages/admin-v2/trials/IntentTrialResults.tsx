import { CHARACTER_NAMES, save, type IntentTrialBench } from "@/components/admin/trials/useIntentTrial";
import { HelpTip } from "@/components/adminV2/HelpTip";
import type { LocaleVoiceCharacter } from "@/services/locale";
import { exportIntentResults, INTENT_PROVIDERS, PROVIDER_LABELS, WORKSHOP_INTENTS } from "@/services/tts/speechIntentWorkshop";
import type { IntentTrial } from "@/services/tts/speechWorkshopStore";
import { languageName, plain, when } from "./voiceTrialText";

const SHOWN = 20;

/** What was rated so far in this sandbox, and the way back to one of these trials. */
export function IntentTrialResults({ trial, onResume }: { trial: IntentTrialBench; onResume: (past: IntentTrial) => void }) {
  const { document, storeError, storeReady, table, saving } = trial;
  const trials = document?.intentTrials ?? [];
  const empty = trials.length === 0;
  return (
    <section className="adm2-card" aria-label="Résultats">
      <div className="adm2-card-head">
        <h2>Résultats par émotion et par service</h2>
        <HelpTip subject="Résultats">Moyenne des notes données à l’oreille, sur 5, avec le nombre de notes. Aucune note automatique. Le son n’est pas gardé.</HelpTip>
      </div>
      {storeError ? <p role="alert" className="adm2-notice adm2-notice-bad">{plain(storeError)}</p> : null}
      {!storeReady ? <p role="status" className="adm2-help">{storeError ? "Les essais enregistrés ne sont pas confirmés : rien ne peut être enregistré avant une nouvelle lecture." : "Lecture des essais enregistrés…"}</p> : null}
      {storeReady && empty ? <p className="adm2-empty">Aucun essai noté dans ce bac à sable.</p> : null}
      {empty ? null : (
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th scope="col">Émotion</th>{INTENT_PROVIDERS.map((provider) => <th key={provider} scope="col" className="adm2-number">{PROVIDER_LABELS[provider]}</th>)}</tr></thead>
            <tbody>
              {WORKSHOP_INTENTS.filter(({ id }) => table[id]).map(({ id, label }) => (
                <tr key={id}>
                  <th scope="row">{label}</th>
                  {INTENT_PROVIDERS.map((provider) => {
                    const cell = table[id][provider];
                    return <td key={provider} className="adm2-number">{cell ? <>{cell.mean.toLocaleString("fr-CH")} <small>({cell.count})</small></> : "—"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="adm2-actions">
        <button type="button" className="adm2-button" disabled={saving} onClick={() => void trial.reload()}>Recharger les essais</button>
        <button type="button" className="adm2-button" disabled={empty} onClick={() => save(exportIntentResults(trials, "csv"), "atelier-intentions.csv", "text/csv;charset=utf-8")}>Exporter le tableau (CSV)</button>
        <button type="button" className="adm2-button" disabled={empty} onClick={() => save(exportIntentResults(trials, "json"), "atelier-intentions.json", "application/json")}>Exporter le tableau (JSON)</button>
      </div>
      {empty ? null : (
        <>
          <h3>Derniers essais</h3>
          {trials.length > SHOWN ? <p className="adm2-help">Les {SHOWN} plus récents sur {trials.length}.</p> : null}
          {trials.slice(0, SHOWN).map((past) => <PastTrial key={past.id} past={past} saving={saving} onResume={onResume} />)}
        </>
      )}
    </section>
  );
}

function PastTrial({ past, saving, onResume }: { past: IntentTrial; saving: boolean; onResume: (past: IntentTrial) => void }) {
  const rated = past.cards.filter((card) => card.rating !== null).map((card) => `${PROVIDER_LABELS[card.provider]} ${card.rating}/5`).join(", ");
  return (
    <details className="adm2-changes">
      <summary>{past.intent.label} · {rated}</summary>
      <p className="adm2-help">{when(past.createdAt)} · {CHARACTER_NAMES[past.character as LocaleVoiceCharacter] ?? past.character}, en {languageName(past.locale)} · {past.passage.id === "libre" ? "texte libre" : `passage ${past.passage.id}${past.passage.edited ? ", texte modifié" : ""}`}</p>
      <p>{past.passage.text}</p>
      <ul>
        {past.cards.map((card) => (
          <li key={card.provider}>
            <span>{PROVIDER_LABELS[card.provider]}{card.model ? <small> {card.model}</small> : null}</span>
            <span><strong>{card.rating === null ? "non noté" : `${card.rating}/5`}</strong>{card.off ? ` ${card.off}` : ""}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="adm2-button" disabled={saving} onClick={() => onResume(past)}>Reprendre ce texte et cette émotion</button>
    </details>
  );
}

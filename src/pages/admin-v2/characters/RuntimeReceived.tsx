import { useReceivedPreview } from "@/components/admin/characters/runtime/useReceivedPreview";
import { SHEET_COMPRESSION_LABELS } from "@/agents/sheetCompression";
import type { CharacterProps } from "./RuntimeFields";

const count = (value: number) => value.toLocaleString("fr-CH");
const share = (value: number) => `${Math.round(value * 100)} %`;

const absent = (reason: string | undefined, short: boolean) => (
  reason === "section_vide" ? (short ? "non simulé" : "absent, vide") : `absent${reason ? ` (${reason === "budget_contexte_epuise" ? "manque de place" : reason})` : ""}`
);

/** The exact instructions of the next call, as the game builds them. Nothing is sent to a model, nothing is written. */
export function RuntimeReceived({ name, entry: { profile, view } }: CharacterProps) {
  const preview = useReceivedPreview({
    characterId: view.auto?.characterId, characterName: profile.display_name, stateProfile: profile.state_profile, sheetCompression: view.level,
  });
  const { open, rows, error, warnings, longTurn, question, busy, coverage, replyBlock } = preview;
  return (
    <section className="adm2-card" aria-label={`Ce que reçoit ${name}`}>
      <div className="adm2-card-head">
        <h2>Ce que reçoit {name}</h2>
        <button type="button" className="adm2-button" aria-expanded={open} onClick={() => void preview.toggle()}>{open ? "Masquer" : "Voir les instructions exactes"}</button>
      </div>
      {!open ? <p className="adm2-help">Les instructions de son prochain appel, avec les choix affichés ici. Rien n’est envoyé à un modèle.</p> : (
        <div className="adm2-stack">
          <div className="adm2-actions">
            <label className="adm2-check"><input type="checkbox" checked={longTurn} onChange={(event) => preview.setLongTurn(event.target.checked)} /> Simuler un échange long</label>
            {longTurn ? <input className="adm2-input adm2-input-full" aria-label="Question du joueur simulée" value={question} onChange={(event) => preview.setQuestion(event.target.value)} /> : null}
            <button type="button" className="adm2-button" disabled={busy || (longTurn && !question.trim())} onClick={() => void preview.compile(longTurn)}>{busy ? "Calcul…" : "Recalculer"}</button>
          </div>
          {error ? <p className="adm2-notice adm2-notice-bad" role="alert">{error}</p> : null}
          {rows ? (
            <>
              {warnings.map((warning) => <p key={warning.code} className="adm2-notice adm2-notice-bad" role="alert">{warning.message}</p>)}
              <p className="adm2-help">
                Ordre de priorité : 1 faits de la fiche, 2 cadre, 3 état de l’application, 4 parole du moment.{" "}
                {longTurn
                  ? "Échange long simulé : historique d’environ 1 000 caractères, mémoire pleine, retour d’un autre appel, question saisie, vrais souvenirs."
                  : "Ici l’état de départ et aucun historique : les couches de l’appel ne sont pas simulées. Cochez « Simuler un échange long » pour voir la place qui reste en jeu."}
              </p>
              <p><strong>Instructions :</strong> {preview.summary.replace(" car. sur ", " caractères sur ")}</p>
              {replyBlock ? <p className={replyBlock.tooLong ? "adm2-error" : "adm2-help"}>{replyBlock.text}</p> : null}
              <div className="adm2-stack">
                {coverage ? (
                  <div className="adm2-table-scroll">
                    <p><strong>Part de la fiche envoyée : {share(coverage.value.share)}</strong>{" "}
                      <span className="adm2-help">
                        {count(coverage.value.sentChars)} caractères sur {count(coverage.value.chars)}, niveau « {SHEET_COMPRESSION_LABELS[coverage.level].label} »
                        {coverage.level === view.level ? "" : " (recalculer pour voir le niveau choisi)"}
                      </span>
                    </p>
                    <table className="adm2-table">
                      <thead><tr><th scope="col">Champ de la fiche</th><th scope="col" className="adm2-number">Envoyé</th><th scope="col" className="adm2-number">Part</th></tr></thead>
                      <tbody>
                        {coverage.value.fields.map((field) => (
                          <tr key={field.key}><td>{field.label}</td><td className="adm2-number">{count(field.sentChars)} sur {count(field.chars)}</td><td className="adm2-number">{field.chars ? share(field.sentChars / field.chars) : "vide"}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                <div className="adm2-table-scroll">
                  <p><strong>Tout ce qui est envoyé, dans l’ordre</strong></p>
                  <table className="adm2-table">
                    <thead><tr><th scope="col">Niveau</th><th scope="col">Couche</th><th scope="col">Provenance</th><th scope="col" className="adm2-number">Caractères</th></tr></thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.key}>
                          <td>{row.rank === 0 ? "contrat" : row.rank === 5 ? "contexte" : row.rank}</td><td>{row.label}</td><td>{row.source}</td>
                          <td className="adm2-number">{row.included
                            ? `${count(row.chars)}${row.truncated ? " (coupé)" : ""}`
                            : absent(row.omissionReason, !longTurn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <textarea className="adm2-input adm2-input-full" rows={12} readOnly value={preview.prompt} aria-label={`Instructions reçues par ${name}`} />
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}

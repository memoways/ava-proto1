import { fmtInt, fmtUsd, useTokenCost } from "@/components/admin/latencyBlocking/useTokenCost";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { words } from "./latencyWords";

/** Read only when its tab is open. */
export function TokensView({ sessionIds }: { sessionIds: string[] }) {
  const { groups, totals, loading, error, load, answered, missing, unpriced } = useTokenCost(sessionIds, { counted: true });
  if (!sessionIds.length) return <p className="adm2-empty">Cochez des sessions pour voir leur coût en tokens.</p>;
  const ready = answered && !error;
  return (
    <div className="adm2-stack">
      <div className="adm2-line">
        <p className="adm2-help adm2-with-tip">
          Tokens facturés par OpenRouter pour {words(sessionIds.length, "session cochée").replace(/session cochées/, "sessions cochées")}.
          <HelpTip subject="Coût en tokens">Entrée : texte envoyé au modèle. Sortie : réponse générée. Le coût est celui noté à chaque appel.</HelpTip>
        </p>
        <button type="button" className="adm2-button" disabled={loading} onClick={() => void load()}>{loading ? "Chargement…" : "Rafraîchir les coûts"}</button>
      </div>
      {error && <p className="adm2-notice adm2-notice-bad" role="alert">Erreur chargement tokens : {error}. Le coût de ces sessions n’est pas connu.</p>}
      {!answered && !error && <p className="adm2-help" role="status">Chargement…</p>}
      {ready && missing > 0 && <p className="adm2-notice" role="status">Lecture coupée : {words(missing, "appel")} de plus {missing > 1 ? "ne sont pas comptés" : "n’est pas compté"}. Les chiffres ci-dessous sont des minimums ; cochez moins de sessions pour les avoir tous.</p>}
      {ready && !groups.length && <p className="adm2-empty">Aucun relevé de tokens pour ces sessions.</p>}
      {ready && groups.length > 0 && (
        <>
          <dl className="adm2-lat-totals">
            <div><dt>Coût estimé cumulé</dt><dd>{fmtUsd(totals.cost)}</dd></div>
            <div><dt>Appels LLM</dt><dd>{fmtInt(totals.calls)}</dd></div>
            <div><dt>Tokens entrée</dt><dd>{fmtInt(totals.prompt)}</dd></div>
            <div><dt>Tokens sortie</dt><dd>{fmtInt(totals.completion)}</dd></div>
            <div><dt>Tokens totaux</dt><dd>{fmtInt(totals.total)}</dd></div>
          </dl>
          <p className="adm2-help">
            {fmtInt(Math.round(totals.total / totals.calls))} tokens / appel en moyenne.
            {unpriced > 0 && ` ${words(unpriced, "appel")} sans prix enregistré : le coût ne ${unpriced > 1 ? "les" : "le"} contient pas.`}
          </p>
          <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Tokens par agent et par modèle">
            <table className="adm2-table adm2-lat-table">
              <thead><tr><th>Agent / fonction</th><th>Modèle</th>{["Appels", "Entrée", "Sortie", "Total", "Moy./appel", "Coût"].map((name) => <th key={name} className="adm2-number">{name}</th>)}</tr></thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={group.key}>
                    <th scope="row">{group.feature}</th><td>{group.model}</td>
                    {[fmtInt(group.calls), fmtInt(group.prompt), fmtInt(group.completion), fmtInt(group.total), fmtInt(Math.round(group.total / Math.max(1, group.calls))), fmtUsd(group.cost)]
                      .map((value, index) => <td key={index} className="adm2-number">{value}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

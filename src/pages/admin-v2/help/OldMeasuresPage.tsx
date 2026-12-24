import { Link } from "react-router-dom";
import { useOldMeasures } from "@/components/admin/help/useOldMeasures";
import { Stat } from "@/components/adminV2/Stat";
import { adminSessionPath } from "@/services/adminNavigation";

/** « Anciennes mesures » of the new admin: what the old validator did, when it still ran. */
export default function OldMeasuresPage() {
  const { metrics, lastTrace, loading, error: failure, current, includeSandbox, setIncludeSandbox, load, totals, regenRate, fallbackRate } = useOldMeasures();
  // While another filter loads, the figures held are those of the former one.
  const error = current ? failure : null;
  const known = current && !error;
  const traced = known ? metrics.filter(({ withTrace }) => withTrace > 0) : [];
  // Without one turn analysed there is no rate to give, and « 0 % » would read as a good result.
  const rate = (count: number, percent: number) => (known && totals.withTrace > 0 ? `${count} (${percent} %)` : null);
  return (
    <div className="adm2-stack" data-testid="old-measures-page">
      <p className="adm2-notice adm2-notice-plain">
        <strong>Ancien, ne sert plus au jeu.</strong> Métriques anti-hallucination : régénérations et fallbacks du validateur sur les 50 dernières sessions. Ce contrôle ne tourne plus pendant les parties et n’y laisse plus de trace.
      </p>
      {error ? <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Sessions non lues ({error}).</strong> Aucun chiffre ne peut être donné.</p> : null}
      <div className="adm2-line">
        <label className="adm2-check"><input type="checkbox" checked={includeSandbox} onChange={(event) => setIncludeSandbox(event.target.checked)} />Inclure les sandboxes</label>
        <button type="button" className="adm2-button" disabled={loading} onClick={() => void load()}>{loading ? "Chargement…" : "Rafraîchir"}</button>
      </div>
      <div className="adm2-stats">
        <Stat label="Tours analysés" value={known ? String(totals.withTrace) : null} detail={known ? `${totals.turns} entrées brutes` : null} />
        <Stat label="Régénérations" value={rate(totals.regen, regenRate)} detail="Tours avec retry" />
        <Stat label="Fallbacks" value={rate(totals.fallback, fallbackRate)} detail="Réponse de prudence" help="À surveiller au-delà de 10 % des tours analysés."
          state={known && fallbackRate > 10 ? { tone: "bad", text: "plus de 10 %" } : undefined} />
        <Stat label="Sessions" value={known ? String(metrics.length) : null} detail="50 max" />
      </div>
      <section className="adm2-card" aria-label="Détail par session">
        <h2>Détail par session</h2>
        <p className="adm2-help">Sessions ayant des traces de validation persistées, 30 au plus.</p>
        {traced.length > 0 ? (
          <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Tableau par session">
            <table className="adm2-table">
              <thead>
                <tr><th scope="col">Session</th><th scope="col">Date</th><th scope="col" className="adm2-number">Tours</th><th scope="col" className="adm2-number">Régénérations</th><th scope="col" className="adm2-number">Fallbacks</th></tr>
              </thead>
              <tbody>
                {traced.slice(0, 30).map((metric) => (
                  <tr key={metric.sessionId}>
                    <th scope="row"><Link className="adm2-link adm2-goto" to={adminSessionPath(metric.sessionId)}>{metric.sessionId.slice(0, 8)}…</Link></th>
                    <td>{metric.startedAt ? new Date(metric.startedAt).toLocaleString("fr-CH", { dateStyle: "medium", timeStyle: "short" }) : "—"}</td>
                    <td className="adm2-number">{metric.withTrace}</td>
                    <td className="adm2-number">{metric.regenerated}</td>
                    <td className="adm2-number">{metric.fallbacks > 0 ? <span className="adm2-tag adm2-tag-bad">{metric.fallbacks}</span> : 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="adm2-empty" role="status">
            {error ? "Sessions non lues." : !known ? "Chargement…" : metrics.length === 0 ? "Aucune session." : "Aucune de ces sessions ne contient de trace de validation."}
          </p>
        )}
      </section>
      <section className="adm2-card" aria-label="Dernier tour local">
        <h2>Dernier tour local</h2>
        <p className="adm2-help">Snapshot du validateur enregistré côté navigateur.</p>
        {lastTrace ? (
          <p className="adm2-with-tip">
            <span className="adm2-tag">statut : {lastTrace.finalStatus}</span>
            <span className="adm2-tag">tentatives : {lastTrace.attempts}</span>
            <span className={lastTrace.regenerated ? "adm2-tag adm2-tag-bad" : "adm2-tag"}>régénéré : {lastTrace.regenerated ? "oui" : "non"}</span>
            <span className="adm2-tag">rapports : {lastTrace.reports?.length || 0}</span>
          </p>
        ) : <p className="adm2-empty">Aucune trace locale : le jeu n’en enregistre plus.</p>}
      </section>
    </div>
  );
}

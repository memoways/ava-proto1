import { Link } from "react-router-dom";
import { fmtMs, sortServiceStats, type MetricMode } from "@/components/admin/latencyBlocking/latencyMath";
import type { useLatencyBlocking } from "@/components/admin/latencyBlocking/useLatencyBlocking";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { known, stepName, tracePath, words } from "./latencyWords";

const METRICS: Array<{ value: MetricMode; label: string }> = [{ value: "p50", label: "P50" }, { value: "p95", label: "P95" }];

export function ServicesView({ latency, onOpen }: { latency: ReturnType<typeof useLatencyBlocking>; onOpen: (sessionId: string) => void }) {
  const { serviceStats, serviceMetric, setServiceMetric } = latency;
  const { sorted, topOutliers } = sortServiceStats(serviceStats, serviceMetric);
  if (!sorted.length) return <p className="adm2-empty">Aucun segment enrichi à comparer dans la sélection.</p>;
  return (
    <div className="adm2-stack">
      <div className="adm2-line">
        <p className="adm2-help adm2-with-tip">
          {words(sorted.length, "ligne")}, une par étape et par service, la plus lente en premier.
          <HelpTip subject="Comparaison par segment et service">Cinq étapes sont comparées : écoute, souvenirs, texte, voix et vidéo. Le Game Master et le validateur ne le sont pas. « Budgets dépassés » compte les tours où cette étape est la plus au-delà de son temps visé.</HelpTip>
        </p>
        <Segments label="Mesure principale" options={METRICS} value={serviceMetric} onChange={(value) => setServiceMetric(value as MetricMode)} />
      </div>
      <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Comparaison par segment et service">
        <table className="adm2-table adm2-lat-table">
          <thead><tr><th>Segment</th><th>Service</th><th>Modèle</th><th className="adm2-number">Tours</th><th className="adm2-number">{serviceMetric.toUpperCase()}</th><th className="adm2-number">Moy</th><th className="adm2-number">Max</th><th className="adm2-number">Budgets dépassés</th></tr></thead>
          <tbody>
            {sorted.map((service) => (
              <tr key={`${service.segmentKey}-${service.serviceProvider}-${service.serviceName}-${service.model}-${service.mode}`}>
                <th scope="row">{stepName(service.segmentKey)}</th><td>{known(service.serviceProvider)}</td><td>{known(service.model)}</td>
                <td className="adm2-number">{service.count}</td><td className="adm2-number"><strong>{fmtMs(service[serviceMetric])}</strong></td>
                <td className="adm2-number">{fmtMs(service.avg)}</td><td className="adm2-number">{fmtMs(service.max)}</td>
                <td className="adm2-number">{service.blockageCount} · {(service.blockageRate * 100).toFixed(0)} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {topOutliers.length > 0 && (
        <section aria-label="Cas extrêmes">
          <h3>Cas extrêmes</h3>
          <p className="adm2-help">Les {topOutliers.length} durées les plus longues, tous services confondus.</p>
          <ul className="adm2-items">
            {topOutliers.map((outlier, index) => (
              <li key={index} className="adm2-line">
                <span className="adm2-item-name">
                  <span className={`adm2-tag${outlier.aboveP95 ? " adm2-tag-bad" : ""}`}>{outlier.aboveP95 ? "> P95" : "top 5"}</span>
                  <strong>{stepName(outlier.key)}, {fmtMs(outlier.durationMs)}</strong>
                  <span className="adm2-help">{known(outlier.serviceProvider)} · {known(outlier.model)} · {outlier.context?.sessionLabel ? `${outlier.context.sessionLabel}, ` : ""}tour #{outlier.context?.turnIndex ?? "?"}</span>
                </span>
                {outlier.context?.sessionId && (
                  <span className="adm2-actions">
                    <button type="button" className="adm2-link" aria-label={`Ouvrir la session ${outlier.context.sessionLabel}`} onClick={() => onOpen(outlier.context!.sessionId!)}>Ouvrir la session</button>
                    <Link className="adm2-link" to={tracePath(outlier.context.sessionId, outlier.context.turnIndex)}>Traces du tour</Link>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

import { useId } from "react";
import { LATENCY_DIMENSIONS, LATENCY_STAGES, OTHER_SERVICE, type LatencyDimensionKey, type LatencyStageKey } from "@/services/latencyAnalytics";
import { PercentileChoice, PercentilePairs, TimeChart } from "./charts";
import type { Dashboard } from "./StagesView";
import { DIMENSION_NAMES, duration, rowsOf, STAGE_NAMES } from "./words";

export function ServicesView({ dashboard }: { dashboard: Dashboard }) {
  const id = useId();
  const { serviceStage, chooseServiceStage, dimension, setDimension, services, servicePercentile, setServicePercentile, serviceLines, serviceColors, serviceTimeline } = dashboard;
  return (
    <>
      <section className="adm2-card" aria-label="Comparer les services">
        <div className="adm2-line">
          <h2>Comparer les services</h2>
          <div className="adm2-filters">
            <label htmlFor={`${id}-stage`}><span>Étape comparée</span>
              <select id={`${id}-stage`} className="adm2-input" value={serviceStage} onChange={(event) => chooseServiceStage(event.target.value as LatencyStageKey)}>
                {LATENCY_STAGES.map(({ key }) => <option key={key} value={key}>{STAGE_NAMES[key]}</option>)}
              </select>
            </label>
            <label htmlFor={`${id}-group`}><span>Regrouper par</span>
              <select id={`${id}-group`} className="adm2-input" value={dimension} onChange={(event) => setDimension(event.target.value as LatencyDimensionKey)}>
                {LATENCY_DIMENSIONS.map(({ key }) => <option key={key} value={key}>{DIMENSION_NAMES[key]}</option>)}
              </select>
            </label>
          </div>
        </div>
        {services.length ? (
          <div className="adm2-alerts-lists">
            <div>
              <PercentilePairs label={`Médiane et p95, ${STAGE_NAMES[serviceStage]}`} items={services.slice(0, 8).map((service) => ({ ...service, label: service.key }))} />
              {services.length > 8 ? <p className="adm2-help">Les 8 plus mesurés. Tous sont dans le tableau.</p> : null}
            </div>
            <div className="adm2-table-scroll">
              <table className="adm2-table" aria-label="Chiffres par service">
                <thead><tr><th>{DIMENSION_NAMES[dimension]}</th><th className="adm2-number">Mesures</th><th className="adm2-number">p50</th><th className="adm2-number">p95</th><th className="adm2-number">Moyenne</th></tr></thead>
                <tbody>
                  {services.map((service) => (
                    <tr key={service.key}><td>{service.key}</td><td className="adm2-number">{service.count}</td><td className="adm2-number">{duration(service.p50)}</td><td className="adm2-number">{duration(service.p95)}</td><td className="adm2-number">{duration(service.mean)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : <p className="adm2-empty">{STAGE_NAMES[serviceStage]} : étape non mesurée sur cette période.</p>}
      </section>
      <section className="adm2-card" aria-label="Évolution par service">
        <div className="adm2-line">
          <h2>Évolution par service, en secondes : {STAGE_NAMES[serviceStage]}</h2>
          <PercentileChoice label="Médiane ou pire 5 %, évolution par service" value={servicePercentile} onChange={setServicePercentile} />
        </div>
        {serviceLines.length ? (
          <TimeChart label="évolution par service" rows={rowsOf(serviceTimeline)} series={serviceLines.map((key) => ({ key, label: key, color: key === OTHER_SERVICE ? "var(--adm2-edge)" : serviceColors[key] }))} />
        ) : <p className="adm2-empty">Aucune mesure pour cette étape.</p>}
        <p className="adm2-help">Les cinq valeurs les plus utilisées ; le reste est dans « {OTHER_SERVICE} ».</p>
      </section>
    </>
  );
}

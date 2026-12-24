import { PIPELINE_STAGES, TILE_STAGES, type useLatencyDashboard } from "@/components/admin/telemetry/useLatencyDashboard";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Spark } from "@/components/adminV2/Spark";
import { halfPeriodTrend, LATENCY_STAGES, type LatencySample } from "@/services/latencyAnalytics";
import { PercentileChoice, TimeChart } from "./charts";
import { duration, plural, rowsOf, STAGE_COLORS, STAGE_NAMES } from "./words";

export type Dashboard = ReturnType<typeof useLatencyDashboard>;

function Trend({ rate }: { rate: number | null }) {
  if (rate === null) return <span className="adm2-help">tendance non calculable</span>;
  const percent = Math.round(rate * 100);
  const sign = percent > 0 ? "+" : "";
  if (Math.abs(percent) < 5) return <span className="adm2-tag">stable ({sign}{percent} %)</span>;
  return <span className={`adm2-tag ${percent > 0 ? "adm2-tag-bad" : "adm2-tag-ok"}`}>{sign}{percent} % {percent > 0 ? "plus lent" : "plus rapide"}</span>;
}

export function StageTiles({ samples, period, dashboard: { summary, coverage, timeline } }: { samples: LatencySample[]; period: { from: string; to: string }; dashboard: Dashboard }) {
  return (
    <>
      <div className="adm2-stats adm2-stats-tiles">
        {TILE_STAGES.map((key) => {
          const stats = summary[key];
          return (
            <div key={key} className="adm2-stat" role="group" aria-label={STAGE_NAMES[key]}>
              <div className="adm2-stat-name"><span className="adm2-dot" style={{ background: STAGE_COLORS[key] }} aria-hidden /><span>{STAGE_NAMES[key]}</span></div>
              <div className="adm2-stat-value">{stats.p50 === null ? "Pas de mesure" : duration(stats.p50)}</div>
              <div><Trend rate={halfPeriodTrend(samples, key, period.from, period.to).deltaRate} /></div>
              <div className="adm2-tile-spark" style={{ color: STAGE_COLORS[key] }}><Spark label={`Médiane dans le temps, ${STAGE_NAMES[key]}`} values={timeline.map((point) => point.stages[key].p50)} /></div>
              <div className="adm2-help">p95 {duration(stats.p95)} · {plural(stats.count, "mesure")} · {coverage[key] === null ? "—" : `${Math.round((coverage[key] ?? 0) * 100)}\u00a0%\u00a0des\u00a0tours`}</div>
            </div>
          );
        })}
      </div>
      <p className="adm2-help">Grand chiffre : médiane. Tendance : moitié récente de la période comparée à la moitié ancienne. p95 : 19 tours sur 20 vont plus vite.</p>
    </>
  );
}

export function StagesView({ dashboard: { percentile, setPercentile, visibleStages, toggleStage, timelineData, compositionData } }: { dashboard: Dashboard }) {
  const shown = LATENCY_STAGES.filter((stage) => visibleStages.includes(stage.key));
  const series = (keys: typeof PIPELINE_STAGES) => keys.map((key) => ({ key, label: STAGE_NAMES[key], color: STAGE_COLORS[key] }));
  return (
    <>
      <section className="adm2-card" aria-label="Évolution des latences par étape">
        <div className="adm2-line">
          <h2>Évolution par étape, en secondes</h2>
          <PercentileChoice label="Médiane ou pire 5 %, évolution par étape" value={percentile} onChange={setPercentile} />
        </div>
        <div className="adm2-chips" role="group" aria-label="Étapes affichées">
          {LATENCY_STAGES.map(({ key }) => (
            <button key={key} type="button" aria-pressed={visibleStages.includes(key)} onClick={() => toggleStage(key)}>
              <span className="adm2-dot" style={{ background: STAGE_COLORS[key] }} aria-hidden />{STAGE_NAMES[key]}
            </button>
          ))}
        </div>
        {shown.length ? <TimeChart label="évolution par étape" rows={rowsOf(timelineData)} series={series(shown.map((stage) => stage.key))} legend={false} /> : <p className="adm2-empty">Choisissez au moins une étape.</p>}
      </section>
      <section className="adm2-card" aria-label="Où passe le temps d’attente">
        <div className="adm2-card-head">
          <h2>Où passe le temps d’attente, en secondes</h2>
          <HelpTip subject="Où passe le temps d’attente">Durée moyenne de chaque étape, empilée. La hauteur approche l’attente avant que le personnage parle : des étapes peuvent se chevaucher.</HelpTip>
        </div>
        <TimeChart label="où passe le temps d’attente" rows={rowsOf(compositionData)} series={series(PIPELINE_STAGES)} stacked />
      </section>
    </>
  );
}

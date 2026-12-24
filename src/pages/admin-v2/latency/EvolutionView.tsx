import { fmtMs, seconds, segmentEvolution, type SegmentEvolutionKey } from "@/components/admin/latencyBlocking/latencyMath";
import type { useLatencyBlocking } from "@/components/admin/latencyBlocking/useLatencyBlocking";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { LineLegend, SessionLines, type LinePoint } from "./SessionLines";
import { dayAndTime, EVOLUTION_KEYS, known, serviceColor, shortDay, stepName } from "./latencyWords";

type Latency = ReturnType<typeof useLatencyBlocking>;

export function EvolutionView({ latency }: { latency: Latency }) {
  return (
    <>
      <p className="adm2-help adm2-with-tip">
        Trait plein : médiane de la session. Pointillés : minimum et maximum.
        <HelpTip subject="Évolution par service">
          Une session par point, de la plus ancienne à la plus récente, espacées régulièrement. Seules les sessions où l’étape est mesurée ont un point. Cliquez un point, ou une session dans les chiffres, pour la repérer sur les quatre dessins. « Inconnu » : session ancienne, sans service ni modèle noté.
        </HelpTip>
      </p>
      <div className="adm2-lat-evolution">{EVOLUTION_KEYS.map((key) => <StepEvolution key={key} latency={latency} stepKey={key} />)}</div>
    </>
  );
}

function StepEvolution({ latency, stepKey }: { latency: Latency; stepKey: SegmentEvolutionKey }) {
  const { evolutionPoints, evolutionServiceFilters, setEvolutionFilter, highlightedEvolutionSessionId: highlighted, setHighlightedEvolutionSessionId } = latency;
  // A service chosen earlier may be absent from the sessions now compared.
  const available = segmentEvolution(evolutionPoints, stepKey, "all").serviceOptions;
  const chosen = available.some(([key]) => key === evolutionServiceFilters[stepKey]) ? evolutionServiceFilters[stepKey] : "all";
  const { visiblePoints, visibleServiceKeys } = segmentEvolution(evolutionPoints, stepKey, chosen);
  const services = available.map(([key, label], index) => ({ key, name: known(label), color: serviceColor(index) })).filter(({ key }) => visibleServiceKeys.includes(key));
  const lines = services.flatMap(({ key, name, color }) => [
    { key: `${key}-min`, name: `${name}, min`, color, dash: "2 4" }, { key: `${key}-median`, name: `${name}, médiane`, color }, { key: `${key}-max`, name: `${name}, max`, color, dash: "6 3" },
  ]);
  const bySession = new Map<string, LinePoint>();
  for (const point of visiblePoints) {
    const shown = bySession.get(point.sessionId) ?? { id: point.sessionId, title: point.sessionLabel, short: shortDay(point.sessionStartedAt), date: dayAndTime(point.sessionStartedAt), values: {} };
    Object.assign(shown.values, { [`${point.serviceKey}-min`]: point.minMs, [`${point.serviceKey}-median`]: point.medianMs, [`${point.serviceKey}-max`]: point.maxMs });
    bySession.set(point.sessionId, shown);
  }
  const name = stepName(stepKey);
  return (
    <section aria-label={name}>
      <div className="adm2-line">
        <h3>{name}</h3>
        {available.length > 0 && (
          <select className="adm2-input" aria-label={`Service affiché, ${name}`} value={chosen} onChange={(event) => setEvolutionFilter(stepKey, event.target.value)}>
            <option value="all">Tous les services superposés</option>
            {available.map(([key, label]) => <option key={key} value={key}>{known(label)}</option>)}
          </select>
        )}
      </div>
      {visiblePoints.length === 0 ? <p className="adm2-empty">Aucune donnée « {name} » enrichie dans les sessions sélectionnées.</p> : (
        <>
          <LineLegend lines={services} />
          <SessionLines label={`${name} : minimum, médiane et maximum de chaque session, en secondes`} points={[...bySession.values()]} lines={lines} highlighted={highlighted} onPick={setHighlightedEvolutionSessionId} />
          <details className="adm2-figures">
            <summary>Les chiffres ({visiblePoints.length})</summary>
            <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label={`Chiffres par session, ${name}`}>
              <table className="adm2-table adm2-lat-table">
                <thead><tr><th>Session</th><th>Service</th><th className="adm2-number">Min</th><th className="adm2-number">Médiane</th><th className="adm2-number">Max</th><th className="adm2-number">Tours</th></tr></thead>
                <tbody>
                  {visiblePoints.map((point) => (
                    <tr key={`${point.serviceKey}-${point.sessionId}`} className={point.sessionId === highlighted ? "adm2-lat-picked" : undefined}>
                      <td><button type="button" className="adm2-link" aria-pressed={point.sessionId === highlighted} onClick={() => setHighlightedEvolutionSessionId(point.sessionId)}>{point.sessionLabel}</button></td>
                      <td>{known(point.serviceLabel)}</td>
                      {[point.minMs, point.medianMs, point.maxMs].map((ms, index) => <td key={index} className="adm2-number" title={fmtMs(ms)}>{seconds(ms).toFixed(2)} s</td>)}
                      <td className="adm2-number">{point.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

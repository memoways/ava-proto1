import { blockingStep, stepTimes, waitEvolution } from "@/components/admin/latencyBlocking/latencyAnswer";
import { computeBaselines, fmtMs, sessionLabel, TARGET_MS, TARGET_P95_MS, waitSummary } from "@/components/admin/latencyBlocking/latencyMath";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { STEP_BUDGET_MS, type ComparisonAggregate, type SessionAggregate } from "@/services/latencyBlockingAnalysis";
import { LineLegend, SessionLines, type LinePoint, type LineStyle } from "./SessionLines";
import { day, dayAndTime, originOf, shortDay, STEP_COLORS, stepName, words } from "./latencyWords";

type Summary = ReturnType<typeof waitSummary>;

const WAIT_HELP = "Temps entre la fin de la phrase du joueur et le premier son, mesuré dans le navigateur. Médiane (p50) : la moitié des tours attendent moins. p95 : 95 % des tours attendent moins.";
const verdict = (ms: number, target: number) => (ms <= target ? { tone: "ok" as const, text: `Cible ${target / 1000} s tenue` } : { tone: "bad" as const, text: `Au-dessus de la cible de ${target / 1000} s` });

/** The answer first: how long a player waits, which step blocks, since when. */
export function AnswerStats({ waiting, summary, comparison, selected }: { waiting: boolean; summary: Summary; comparison: ComparisonAggregate | null; selected: SessionAggregate[] }) {
  if (waiting) {
    return <div className="adm2-stats adm2-lat-answer" aria-busy>{["Attente médiane", "Attente p95", "Étape qui bloque", "Depuis quand"].map((label) => <Stat key={label} label={label} value="…" />)}</div>;
  }
  const { waitsByOrigin } = summary;
  const [only] = waitsByOrigin;
  const blocking = blockingStep(comparison, selected);
  return (
    <div className="adm2-stats adm2-lat-answer">
      {waitsByOrigin.length === 0 ? (
        <Stat label="Attente avant la réponse" value={null} help={WAIT_HELP} detail="Couverture insuffisante pour évaluer la cible : aucun tour coché n’a son premier son mesuré." />
      ) : waitsByOrigin.length === 1 ? (
        <>
          <Stat label="Attente médiane" value={fmtMs(only.p50)} help={WAIT_HELP} state={verdict(only.p50, TARGET_MS)} detail={`${words(only.count, "tour")}. Départ : ${originOf(only.origin).name}.`} />
          <Stat label="Attente p95" value={fmtMs(only.p95)} help={WAIT_HELP} state={verdict(only.p95, TARGET_P95_MS)} detail={`Sur ${words(only.count, "tour")}, 95 % attendent moins.`} />
        </>
      ) : waitsByOrigin.map(({ origin, count, p50, p95 }) => (
        <Stat key={origin} label={originOf(origin).name} value={fmtMs(p50)} help={`${WAIT_HELP} Chaque façon de commencer un tour a sa propre mesure : elles ne se mélangent pas, et la cible n’est donc pas jugée ici.`}
          detail={`Attente médiane, ${words(count, "tour")}. p95 : ${fmtMs(p95)}.`} />
      ))}
      <Stat label="Étape qui bloque" value={blocking ? stepName(blocking.key).replace(/ \(.*/, "") : comparison ? "Aucune" : null}
        help="À chaque tour, l’étape la plus au-delà de son temps visé (son « budget »). C’est un dépassement, pas la preuve que cette étape seule a retardé le son : les étapes se chevauchent."
        detail={blocking ? `Première en dépassement dans ${blocking.over} tours sur ${blocking.turns}. Temps visé : ${fmtMs(STEP_BUDGET_MS[blocking.key])}.` : comparison ? `Aucun dépassement sur ${words(comparison.turnCount, "tour")}.` : "Aucune session cochée."} />
      {blocking && <Since blocking={blocking} />}
    </div>
  );
}

function Since({ blocking }: { blocking: NonNullable<ReturnType<typeof blockingStep>> }) {
  const { run, wholeRange, last, key } = blocking;
  const budget = fmtMs(STEP_BUDGET_MS[key]);
  return (
    <Stat label="Depuis quand" value={run.length ? day(run[0].started_at) : last ? "Plus maintenant" : "Par moments"}
      help={`Sessions cochées, de la plus récente à la plus ancienne : depuis quand la durée médiane de « ${stepName(key)} » reste au-dessus de ${budget}.`}
      detail={run.length
        ? `${run.length > 1 ? `${run.length} sessions de suite` : "Seulement la dernière session"} au-dessus de ${budget}.${wholeRange ? " Cela a pu commencer avant : toutes les sessions cochées dépassent." : ""}`
        : last ? `La dernière session est sous ${budget}. Dernier dépassement : ${dayAndTime(last.started_at)}.` : `Aucune session n’a une médiane au-dessus de ${budget} : ce sont des tours isolés.`} />
  );
}

export function WaitEvolution({ selected, onOpen }: { selected: SessionAggregate[]; onOpen: (sessionId: string) => void }) {
  const points = waitEvolution(selected);
  const lines: LineStyle[] = [...new Set(points.map(({ origin }) => origin))].flatMap((origin) => [
    { key: `${origin}-p50`, name: `Médiane, ${originOf(origin).name.toLowerCase()}`, color: originOf(origin).color },
    { key: `${origin}-p95`, name: `p95, ${originOf(origin).name.toLowerCase()}`, color: originOf(origin).color, dash: "5 4" },
  ]);
  const bySession = new Map<string, LinePoint>();
  for (const { session, origin, p50, p95 } of points) {
    const point = bySession.get(session.id) ?? { id: session.id, title: sessionLabel(session), short: shortDay(session.started_at), date: dayAndTime(session.started_at), values: {} };
    point.values[`${origin}-p50`] = p50;
    point.values[`${origin}-p95`] = p95;
    bySession.set(session.id, point);
  }
  return (
    <SettingCard title="Attente au fil des sessions" help="Une session par point, de la plus ancienne à la plus récente, espacées régulièrement. Trait plein : médiane. Pointillés : p95. Cliquez un point pour ouvrir la session. Une estimation additionne les étapes des anciennes sessions : elle ne se compare pas à une mesure.">
      {points.length === 0 ? <p className="adm2-empty">Aucune attente mesurée ni estimée dans les sessions cochées.</p> : (
        <>
          <LineLegend lines={[...lines, { name: `Cible de la médiane, ${TARGET_MS / 1000} s`, color: "var(--adm2-red)" }]} />
          <SessionLines label="Attente médiane et p95 de chaque session, en secondes" points={[...bySession.values()]} lines={lines} targetMs={TARGET_MS} onPick={onOpen} />
          <details className="adm2-figures">
            <summary>Les chiffres ({points.length})</summary>
            <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Attente par session">
              <table className="adm2-table adm2-lat-table">
                <thead><tr><th>Session</th><th>Départ de la mesure</th><th className="adm2-number">Médiane</th><th className="adm2-number">p95</th><th className="adm2-number">Tours</th></tr></thead>
                <tbody>
                  {points.map(({ session, origin, p50, p95, count }) => (
                    <tr key={`${session.id}-${origin}`}>
                      <td><button type="button" className="adm2-link" onClick={() => onOpen(session.id)}>{sessionLabel(session)}</button><div className="adm2-help">{dayAndTime(session.started_at)}</div></td>
                      <td>{originOf(origin).name}</td>
                      <td className="adm2-number">{fmtMs(p50)}</td><td className="adm2-number">{fmtMs(p95)}</td><td className="adm2-number">{count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </SettingCard>
  );
}

export function StepTimes({ summary }: { summary: Summary }) {
  const steps = stepTimes(computeBaselines(summary.allTurns));
  const longest = Math.max(1, ...steps.map(({ p95, budget }) => Math.max(p95, budget)));
  return (
    <SettingCard title="Où passe le temps" help="Durée de chaque étape sur les tours où elle est mesurée. Barre pleine : médiane. Barre claire : jusqu’au p95. Trait : temps visé. Les étapes se chevauchent : leur somme n’est pas l’attente.">
      {steps.length === 0 ? <p className="adm2-empty">Aucune étape mesurée dans les sessions cochées.</p> : (
        <table className="adm2-table adm2-lat-table adm2-lat-steps">
          <thead><tr><th>Étape</th><th className="adm2-number">Médiane</th><th className="adm2-number">p95</th><th className="adm2-number">Visé</th><th className="adm2-number">Tours</th></tr></thead>
          <tbody>
            {steps.map(({ key, median, p95, budget, n }) => (
              <tr key={key}>
                <th scope="row">
                  {stepName(key)}
                  <span className="adm2-lat-range" aria-hidden>
                    <i style={{ width: `${(p95 / longest) * 100}%`, background: STEP_COLORS[key], opacity: 0.32 }} />
                    <i style={{ width: `${(median / longest) * 100}%`, background: STEP_COLORS[key] }} />
                    <b style={{ left: `${(budget / longest) * 100}%` }} />
                  </span>
                </th>
                <td className={`adm2-number${median > budget ? " adm2-lat-over" : ""}`}>{fmtMs(median)}</td>
                <td className="adm2-number">{fmtMs(p95)}</td><td className="adm2-number">{fmtMs(budget)}</td><td className="adm2-number">{n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </SettingCard>
  );
}

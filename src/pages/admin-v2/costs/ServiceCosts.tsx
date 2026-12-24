import type { ReactNode } from "react";
import { costCaption, costText, feeLabel, feeValue, overageValue, remainingHeadline, renewalHeadline, unitTitle } from "@/components/admin/costs/periodWords";
import { fmtMs } from "@/components/admin/costs/usageFigures";
import { Stat } from "@/components/adminV2/Stat";
import { formatAmount, formatMinutes, formatUsd, sumPeriodTotals, type PeriodCostReading, type PlanSnapshot, type ServiceDefinition } from "@/services/servicePlans";
import { figure, list, plansState, tightestPlan, unpriced, type ReadingState } from "./costWords";

/** What both the voice and the video services have in common. */
export interface ServiceStat {
  id: string;
  label: string;
  total: number;
  service: ServiceDefinition | null | undefined;
  reading: PeriodCostReading | null;
}

export const Line = ({ label, children }: { label: string; children: ReactNode }) => (
  <li className="adm2-line"><span className="adm2-help">{label}</span><span>{children}</span></li>
);

/** The two figures that answer the page: what the period cost, and the plan closest to its limit. */
export function CostAnswers({ state, plans, plansError, stats, minimum, wholeHistory, snapshots, usageKnown }: {
  state: ReadingState;
  plans: Parameters<typeof plansState>[0];
  plansError: string | null;
  stats: readonly ServiceStat[];
  minimum: boolean;
  /** « Tout »: a subscription then counts for one month, not for the whole history. */
  wholeHistory: boolean;
  snapshots: readonly PlanSnapshot[];
  usageKnown: boolean;
}) {
  const known = plansState(plans, plansError);
  const both: ReadingState = state === "ready" ? known : state;
  const { total } = sumPeriodTotals(stats.map(({ reading }) => reading));
  const missing = unpriced(stats);
  const tight = tightestPlan(snapshots);
  const usage: ReadingState = usageKnown ? "ready" : plansError ? "failed" : "loading";
  return (
    <>
      <Stat
        label={wholeHistory ? "Coût estimé" : "Coût estimé de la période"}
        value={figure(both, total === null ? "Non calculé" : formatUsd(total), minimum && total !== null)}
        help="Estimation : la part de l’abonnement pour ces jours (mensualité × jours / 30), plus ce qui dépasse le forfait. Un crédit prépayé compte ce qui a été consommé. Ce n’est pas une facture."
        detail={both !== "ready" ? undefined : total === null ? "Aucun prix saisi pour ces services." : wholeHistory ? "Un mois d’abonnement ; crédits prépayés : tous les appels lus." : "Abonnements au prorata et dépassements"}
        state={both === "ready" && missing.length > 0 ? { tone: "watch", text: `Sans prix : ${list(missing)}` } : undefined}
      />
      <Stat
        label="Forfait le plus entamé"
        value={figure(usage, tight.value)}
        help="Part utilisée du quota ou du crédit, sur le cycle en cours et non sur la période choisie. Les sandboxes comptent toujours : le compte est le même pour tout le monde."
        {...(usage === "ready" ? { detail: tight.detail, gauge: tight.gauge, state: tight.state } : {})}
      />
    </>
  );
}

export function Percentiles({ rows }: { rows: ReadonlyArray<{ label: string; p50: number | null; p95: number | null }> }) {
  return (
    <ul className="adm2-lines">
      <li className="adm2-help">Durées : médiane (p50) · les plus lentes (p95)</li>
      {rows.map(({ label, p50, p95 }) => <Line key={label} label={label}>{fmtMs(p50)} · {fmtMs(p95)}</Line>)}
    </ul>
  );
}

function PeriodCost({ reading, service }: { reading: PeriodCostReading; service: ServiceDefinition }) {
  const over = reading.overageUnits !== null && reading.overageUnits > 0;
  return (
    <>
      <p className="adm2-result-word">{costText(reading)}</p>
      <p className="adm2-help">{costCaption(reading)}</p>
      <ul className="adm2-lines">
        <li><strong>{remainingHeadline(reading, service)}</strong> <span className="adm2-help">{renewalHeadline(reading)}</span></li>
        {reading.capacity.map((family) => <li key={family.label}>{formatMinutes(family.remainingMinutes, true)} restantes en {family.label}</li>)}
        <Line label="Minutes consommées">{formatMinutes(reading.consumedMinutes, reading.minutesAreEstimate)}</Line>
        {service.unit === "minutes" ? null : (
          <Line label={`${unitTitle(service.unitLabel)} consommés`}>{reading.consumedUnits === null ? "—" : formatAmount(reading.consumedUnits, service.unit)}</Line>
        )}
        {reading.kind === "prepaid" ? null : <Line label={feeLabel(reading)}>{feeValue(reading)}</Line>}
        {reading.kind !== "prepaid" && over ? (
          <Line label={reading.days === null ? "Dépassement du mois" : "Dépassement sur la période"}><span className="adm2-tag adm2-tag-watch">{overageValue(reading, service)}</span></Line>
        ) : null}
      </ul>
      {reading.unknownModelChars > 0 ? <p className="adm2-help">{formatAmount(reading.unknownModelChars, "credits")} caractères sans modèle connu, comptés au taux le plus élevé.</p> : null}
      {reading.countingNote ? <p className="adm2-help">{reading.countingNote}</p> : null}
      {reading.capped ? <p className="adm2-notice">Consommation du cycle tronquée : le reste est un maximum.</p> : null}
    </>
  );
}

/** Nothing to say of it: neither a call nor a typed plan. */
const isIdle = ({ total, reading }: ServiceStat) => total === 0 && (!reading || reading.kind === "unset");

interface CardsProps<T extends ServiceStat> {
  title: string;
  stats: readonly T[];
  stopped: readonly T[];
  /** All the services are asked for: those with nothing to say are only named. */
  all: boolean;
  plansRead: ReadingState;
  /** « Aucun appel sur la période. » */
  none: string;
  children: (stat: T) => ReactNode;
}

/** One card per service: its cost, what is left, then its calls. */
export function ServiceCards<T extends ServiceStat>({ title, stats, stopped, all, plansRead, none, children }: CardsProps<T>) {
  const idle = all ? stats.filter(isIdle) : [];
  return (
    <section className="adm2-stack" aria-label={title}>
      <h2>{title}</h2>
      <div className="adm2-cards">
        {stats.filter((stat) => !idle.includes(stat)).map((stat) => (
          <article key={stat.id} className="adm2-card" aria-label={stat.label}>
            <div className="adm2-card-head"><h3>{stat.label}</h3><span className="adm2-mono adm2-help adm2-push">{stat.id}</span></div>
            {stat.reading && stat.service ? <PeriodCost reading={stat.reading} service={stat.service} /> : (
              <p className="adm2-help">{!stat.service ? "Aucun tarif connu pour ce service." : plansRead === "failed" ? "Coût non calculé : les forfaits n’ont pas pu être lus." : "Coût : lecture des forfaits…"}</p>
            )}
            {stat.total === 0 ? <p className="adm2-help">{none}</p> : children(stat)}
          </article>
        ))}
      </div>
      {idle.length > 0 ? <p className="adm2-help">{none.replace(/\.$/, "")}{plansRead === "ready" ? " et aucun forfait saisi" : ""} : {list(idle.map(({ label }) => label))}.</p> : null}
      {stopped.length > 0 ? <p className="adm2-help">Compte arrêté, hors des totaux ci-dessus : {list(stopped.map(({ label }) => label))}.</p> : null}
    </section>
  );
}

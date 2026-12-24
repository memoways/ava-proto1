import { useState } from "react";
import { plansSummary } from "@/components/admin/costs/planWords";
import { readPlansOpen, writePlansOpen, type PlanFamilyId, type useServicePlans } from "@/components/admin/costs/useServicePlans";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { FactRow } from "@/components/adminV2/SettingField";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { formatUsd, PLAN_CATALOG_CHECKED_ON, type PlanSnapshot } from "@/services/servicePlans";
import { ServiceSelect } from "./CostBar";
import { PlanCard } from "./PlanCard";

function monthlyFees(snapshots: readonly PlanSnapshot[]): string {
  const fees = snapshots.filter(({ plan }) => plan.funding === "subscription" && plan.account === "active").flatMap(({ fixedUsd }) => (fixedUsd === null ? [] : [fixedUsd]));
  return fees.length === 0 ? "" : ` · ${formatUsd(fees.reduce((sum, fee) => sum + fee, 0))} d’abonnements par mois`;
}

interface Props {
  family: PlanFamilyId;
  plans: ReturnType<typeof useServicePlans>;
  serviceId: string;
  /** Given when the service is chosen here, and not at the top of the page. */
  onServiceId?: (id: string) => void;
}

/** « Forfaits et crédits »: what is paid to each service, and what is used of it. */
export function PlanBlock({ family, plans, serviceId, onServiceId }: Props) {
  const { services, snapshots, known, error, usage, planSaved } = plans;
  const { confirm, dialog } = useConfirm();
  const [keptOpen, setKeptOpen] = useState(() => readPlansOpen(family));
  const [startsOpen] = useState(keptOpen);
  return (
    <>
      {dialog}
      {error ? (
        <p className="adm2-notice adm2-notice-bad" role="alert">
          Forfaits non chargés : {error}.{known.usage ? " Les forfaits affichés datent de la lecture précédente." : known.plans ? " Les montants saisis sont là, pas ce qui a été consommé." : ""}
        </p>
      ) : null}
      <Fold title="Forfaits et crédits" note={known.plans ? `${plansSummary(snapshots)}${monthlyFees(snapshots)}` : error ? "non lus" : "lecture…"} open={startsOpen}>
        <section className="adm2-card" aria-label="Forfaits et crédits">
          <div className="adm2-card-head">
            <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
            <HelpTip subject="Forfaits et crédits">
              Abonnement mensuel, ou crédit chargé jusqu’à épuisement. Un service en pause ne prélève plus de mensualité. Un service résilié,
              comme Fish Audio sans portefeuille, ne se recharge pas. Tarifs publics du {PLAN_CATALOG_CHECKED_ON}.
            </HelpTip>
            <span className="adm2-help">La consommation d’un forfait compte toujours toutes les sandboxes, quel que soit l’interrupteur.</span>
          </div>
          {onServiceId ? <div className="adm2-filters"><ServiceSelect services={services} value={serviceId} onChange={onServiceId} /></div> : null}
          {usage.capped ? <p className="adm2-notice">Trop de lignes depuis le début du cycle : la consommation affichée est un minimum.</p> : null}
          {known.plans ? (
            <ul className="adm2-items">
              {snapshots.map((snapshot) => (
                <PlanCard
                  key={snapshot.service.id}
                  snapshot={snapshot}
                  usageKnown={known.usage}
                  hidden={serviceId !== "all" && serviceId !== snapshot.service.id}
                  onStored={(plan) => planSaved(snapshot.service.id, plan)}
                  confirm={confirm}
                />
              ))}
            </ul>
          ) : error ? null : <p className="adm2-empty">Lecture des forfaits…</p>}
          <FactRow id="couts-forfaits-ouverts">
            {(field) => (
              <input
                {...field}
                type="checkbox"
                role="switch"
                className="adm2-switch"
                checked={keptOpen}
                onChange={(event) => { setKeptOpen(event.target.checked); writePlansOpen(family, event.target.checked); }}
              />
            )}
          </FactRow>
        </section>
      </Fold>
    </>
  );
}

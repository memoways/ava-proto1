import type { ReactNode } from "react";
import { accountText, allowance, consumed, cycleText, isYearly, overage, periodSentence, prepaidSpent, spendSentence, yearlyRenewalText } from "@/components/admin/costs/planWords";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact } from "@/components/adminV2/facts";
import { Fold } from "@/components/adminV2/Levels";
import { FactRow, NumberInput, SelectInput } from "@/components/adminV2/SettingField";
import { formatAmount, formatMinutes, formatUsd, type PlanSnapshot, type SavedServicePlan, type ServiceDefinition } from "@/services/servicePlans";
import { formal, planUse } from "./costWords";
import { PLAN_SETTINGS, perThousand, planChoices, planValue, usePlanForm, type PlanField } from "./usePlanForm";

type PlanForm = ReturnType<typeof usePlanForm>;
const ACCOUNT_TONE = { active: "ok", paused: "watch", cancelled: "bad" } as const;

function Row({ plan, service, field, more, children }: { plan: PlanForm; service: ServiceDefinition; field: PlanField; more?: ReactNode; children: Parameters<typeof FactRow>[0]["children"] }) {
  const id = PLAN_SETTINGS[field];
  return (
    <FactRow id={id} more={more} changed={plan.form.changed(plan.pathOf(field))}>
      {(row) => children({ ...row, "aria-label": `${settingFact(id).label}, ${service.label}` } as Parameters<typeof children>[0])}
    </FactRow>
  );
}

/** The fields of a plan, the same ones as in the current admin for the same choices. */
function PlanFields({ plan, service }: { plan: PlanForm; service: ServiceDefinition }) {
  const { draft, edit } = plan;
  const choices = planChoices(service);
  const amount = (field: "balanceUsd" | "firstYearFeeUsd" | "renewalFeeUsd" | "monthlyFeeUsd" | "included" | "overagePerUnitUsd", unit: string, more?: ReactNode) => (
    <Row plan={plan} service={service} field={field} more={more}>
      {(row) => (
        <>
          <NumberInput {...row} nullable min={0} value={draft[field]} onChange={(value) => {
            if (value !== null && value < 0) return;
            // These three are what a published plan fills: typing one makes the plan a personal one.
            const personal = field === "monthlyFeeUsd" || field === "included" || field === "overagePerUnitUsd";
            edit({ ...(personal ? { tierId: "custom" } : {}), [field]: value });
          }} />
          <span className="adm2-unit">{unit}</span>
        </>
      )}
    </Row>
  );
  const day = (field: "creditedOn" | "startedOn" | "renewsOn" | "endedOn", more?: ReactNode) => (
    <Row plan={plan} service={service} field={field} more={more}>
      {(row) => <input {...row} type="date" className="adm2-input" value={draft[field] ?? ""} onChange={(event) => edit({ [field]: event.target.value || null })} />}
    </Row>
  );
  return (
    <>
      <Row plan={plan} service={service} field="account">
        {(row) => <SelectInput {...row} value={draft.account} options={choices.account} onChange={(value) => edit({ account: value as SavedServicePlan["account"] })} />}
      </Row>
      <Row plan={plan} service={service} field="funding">
        {(row) => <SelectInput {...row} value={draft.funding} options={choices.funding} onChange={(value) => edit({ funding: value as SavedServicePlan["funding"] })} />}
      </Row>
      {draft.funding === "prepaid" ? (
        <>
          {amount("balanceUsd", "$", "Au rechargement, inscrivez le nouveau solde (ce qui restait plus ce que vous ajoutez) et la date. La consommation d’avant ne réduit plus ce solde.")}
          {day("creditedOn")}
          {service.unit === "usd" ? null : (
            <Row plan={plan} service={service} field="usdPerUnit">
              {(row) => {
                const thousand = service.unit === "credits";
                return (
                  <>
                    <NumberInput {...row} nullable min={0} value={draft.usdPerUnit === null ? null : thousand ? perThousand(draft.usdPerUnit) : draft.usdPerUnit}
                      onChange={(value) => { if (value === null || value >= 0) edit({ usdPerUnit: value === null ? null : thousand ? value / 1000 : value }); }} />
                    <span className="adm2-unit">{thousand ? "$ pour 1 000 caractères" : "$ la minute"}</span>
                  </>
                );
              }}
            </Row>
          )}
        </>
      ) : (
        <>
          <Row plan={plan} service={service} field="tierId">
            {(row) => <SelectInput {...row} value={draft.tierId} options={choices.tierId} onChange={(value) => plan.chooseTier(value === null ? "unset" : String(value))} />}
          </Row>
          <Row plan={plan} service={service} field="cadence">
            {(row) => <SelectInput {...row} value={draft.cadence} options={choices.cadence} onChange={(value) => plan.chooseCadence(String(value))} />}
          </Row>
          {draft.cadence === "yearly" ? (
            <>
              {amount("firstYearFeeUsd", "$")}
              {amount("renewalFeeUsd", "$ / an")}
              {draft.firstYearFeeUsd === null && draft.renewalFeeUsd === null && draft.monthlyFeeUsd !== null
                ? <p className="adm2-help">Sans ces montants, Ava compte {formatUsd(draft.monthlyFeeUsd)} par mois.</p> : null}
            </>
          ) : amount("monthlyFeeUsd", "$ / mois")}
          {amount("included", service.unitLabel)}
          {amount("overagePerUnitUsd", "$ l’unité")}
          {day("startedOn")}
          {day("renewsOn")}
          {day("endedOn", "Vide tant que l’abonnement continue. Une reprise plus tard sera une nouvelle période, ajoutée à celle-ci.")}
        </>
      )}
      {service.sourceNote ? <p className="adm2-help">{formal(service.sourceNote)}</p> : null}
    </>
  );
}

interface Props {
  snapshot: PlanSnapshot;
  /** False while what was consumed is not read: only the typed amounts are shown. */
  usageKnown: boolean;
  /** Filtered out: kept mounted, so its draft is not lost. */
  hidden: boolean;
  onStored: (plan: SavedServicePlan) => void;
  confirm: Confirm;
}

/** One plan: what is paid, what is used of it, and its fields in a fold. */
export function PlanCard({ snapshot, usageKnown, hidden, onStored, confirm }: Props) {
  const { service } = snapshot;
  const plan = usePlanForm(service, snapshot.plan, onStored, confirm);
  const active = snapshot.plan.account === "active";
  const read = (text: string) => (usageKnown ? text : "non lu");
  const figures: Array<[string, string, boolean?]> = snapshot.plan.funding === "prepaid"
    ? [
      ["Crédit chargé", formatUsd(snapshot.balanceUsd)],
      ["Consommé depuis", read(prepaidSpent(snapshot))],
      ["Reste", read(formatUsd(snapshot.remainingUsd))],
      ["À recharger", read(snapshot.status === "topup" ? formatUsd(snapshot.overageUsd) : "0,00 $"), snapshot.status === "topup"],
    ]
    : [
      [isYearly(snapshot) ? "Équivalent / mois (annuel)" : "Abonnement / mois", active ? formatUsd(snapshot.fixedUsd) : "arrêté"],
      ["Inclus", allowance(snapshot)],
      ["Consommé", read(consumed(snapshot))],
      ["Au-dessus du forfait", read(active ? overage(snapshot) : "—"), snapshot.status === "over" || snapshot.status === "over-rate-missing"],
    ];
  const use = usageKnown ? planUse(snapshot) : null;
  const part = use ? use.value / use.max : 0;
  const expert = service.creditsPerMinute !== null && plan.draft.funding !== "prepaid";
  return (
    <li hidden={hidden} aria-label={`Forfait ${service.label}`}>
      <div className="adm2-item-name">
        <h3>{service.label}</h3>
        <span className={`adm2-tag adm2-tag-${ACCOUNT_TONE[snapshot.plan.account]}`}>{accountText(snapshot)}</span>
        <span className="adm2-help">{cycleText(snapshot)}{yearlyRenewalText(snapshot)}</span>
      </div>
      <dl className="adm2-cost-figures">
        {figures.map(([name, value, warn]) => <div key={name}><dt>{name}</dt><dd>{warn && usageKnown ? <span className="adm2-tag adm2-tag-watch">{value}</span> : value}</dd></div>)}
      </dl>
      {use ? (
        <div className="adm2-track" role="progressbar" aria-label={`Part utilisée, ${service.label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, part) * 100)}>
          <i className={`adm2-gauge-${part >= 1 ? "bad" : part >= 0.8 ? "watch" : "ok"}`} style={{ width: `${Math.min(1, part) * 100}%` }} />
        </div>
      ) : null}
      {usageKnown ? <p>Ce cycle : <strong>{formal(periodSentence(snapshot))}</strong></p> : null}
      {snapshot.plan.funding === "subscription" ? <p>Depuis le début : <strong>{formal(spendSentence(snapshot))}</strong></p> : null}
      {usageKnown && snapshot.capacity.length > 0 ? (
        <ul className="adm2-notes">
          {snapshot.capacity.map((family) => (
            <li key={family.label}>
              {family.label} : {formatMinutes(family.includedMinutes, true)} par mois
              {active && family.remainingMinutes !== null ? `, ${formatMinutes(family.remainingMinutes, true)} restantes` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {snapshot.unknownModelChars > 0 ? <p className="adm2-help">{formatAmount(snapshot.unknownModelChars, "credits")} caractères sans modèle connu, comptés au taux le plus élevé.</p> : null}
      {service.countingNote ? <p className="adm2-help">{service.countingNote}</p> : null}
      {service.unmeasuredReason ? <p className="adm2-help">{service.unmeasuredReason}</p> : null}
      {plan.conflicts.map((field) => (
        <div key={field} className="adm2-notice adm2-line" role="alert">
          <span>
            « {settingFact(PLAN_SETTINGS[field]).label} » a été changé par quelqu’un d’autre : {planValue(service, field, snapshot.plan[field])}.
            Votre valeur, {planValue(service, field, plan.draft[field])}, la remplacera si vous enregistrez.
          </span>
          <button type="button" className="adm2-button" onClick={() => plan.form.undo(plan.pathOf(field))}>Prendre la valeur enregistrée</button>
        </div>
      ))}
      <Fold title={`Modifier ${service.label}`} note="État, montants, dates" changed={plan.form.changes().length}>
        <div className="adm2-cost-fields">
          <PlanFields plan={plan} service={service} />
          {expert ? (
            <Row plan={plan} service={service} field="creditsPerMinute">
              {(row) => <SelectInput {...row} value={plan.draft.creditsPerMinute ?? service.creditsPerMinute} options={planChoices(service).creditsPerMinute} onChange={(value) => plan.edit({ creditsPerMinute: Number(value) })} />}
            </Row>
          ) : null}
          {service.tiers.length > 0 && plan.draft.funding !== "prepaid" ? (
            <details className="adm2-figures">
              <summary>Voir les forfaits publiés de {service.label} ({service.tiers.length})</summary>
              <div className="adm2-table-scroll">
                <table className="adm2-table">
                  <thead><tr><th>Forfait</th><th className="adm2-number">Par mois</th><th className="adm2-number">Par mois, payé à l’année</th><th>Compris</th></tr></thead>
                  <tbody>
                    {service.tiers.map((tier) => (
                      <tr key={tier.id}><th scope="row">{tier.label}</th><td className="adm2-number">{formatUsd(tier.monthlyFeeUsd)}</td><td className="adm2-number">{formatUsd(tier.yearlyMonthlyFeeUsd)}</td><td>{tier.detail}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}
        </div>
      </Fold>
      <ChangesInBar form={plan.form} />
    </li>
  );
}

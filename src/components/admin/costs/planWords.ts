/** Words of a service plan, the same in the current admin and in the new one. */
import { formatAmount, formatDay, formatMinutes, formatUsd, type PlanSnapshot } from "@/services/servicePlans";

export const isNoted = ({ plan }: PlanSnapshot) =>
  plan.tierId != null || plan.monthlyFeeUsd != null || plan.balanceUsd != null || plan.account !== "active";

export function plansSummary(snapshots: PlanSnapshot[]): string {
  const noted = snapshots.filter(isNoted).length;
  const stopped = snapshots.filter((snapshot) => snapshot.plan.account !== "active").length;
  const base = noted === 0 ? "rien de saisi" : `${noted} fiche${noted > 1 ? "s" : ""}`;
  return stopped === 0 ? base : `${base} · ${stopped} arrêté${stopped > 1 ? "s" : ""}`;
}

export const isYearly = ({ plan }: PlanSnapshot) => plan.funding === "subscription" && plan.cadence === "yearly";

export function accountText({ plan }: PlanSnapshot): string {
  return plan.account === "cancelled" ? "Résilié" : plan.account === "paused" ? "En pause" : "Actif";
}

export function cycleText(snapshot: PlanSnapshot): string {
  return snapshot.window.source === "credit"
    ? (snapshot.plan.creditedOn ? `crédit depuis le ${formatDay(snapshot.window.start)}` : "crédit depuis le début des mesures, date non saisie")
    : snapshot.window.source === "renewal"
      ? `${isYearly(snapshot) ? "quota du mois : " : ""}${formatDay(snapshot.window.start)} → ${formatDay(snapshot.window.end)}`
      : `mois calendaire (${formatDay(snapshot.window.start)} → ${formatDay(snapshot.window.end)})`;
}

export function yearlyRenewalText(snapshot: PlanSnapshot): string {
  return isYearly(snapshot) && snapshot.plan.account === "active" && snapshot.plan.renewsOn
    ? ` · renouvellement annuel ${formatDay(new Date(`${snapshot.plan.renewsOn}T00:00:00.000Z`))}${snapshot.plan.renewalFeeUsd == null ? "" : ` (${formatUsd(snapshot.plan.renewalFeeUsd)})`}`
    : "";
}

export function allowance(snapshot: PlanSnapshot): string {
  if (snapshot.included == null) return "—";
  const units = `${formatAmount(snapshot.included, snapshot.service.unit)} ${snapshot.service.unit === "usd" ? "" : snapshot.service.unitLabel}`.trim();
  if (snapshot.includedMinutes == null || snapshot.service.unit === "minutes") return units;
  return `${units} · ${formatMinutes(snapshot.includedMinutes, snapshot.minutesAreEstimate)}`;
}

export function consumed(snapshot: PlanSnapshot): string {
  if (!snapshot.service.measured) return "non mesuré";
  if (snapshot.used == null) return "—";
  const units = snapshot.service.unit === "usd"
    ? formatUsd(snapshot.used)
    : `${formatAmount(snapshot.used, snapshot.service.unit)} ${snapshot.service.unitLabel}`;
  if (snapshot.usedMinutes == null || snapshot.service.unit === "minutes") return units;
  return `${units} · ${formatMinutes(snapshot.usedMinutes, snapshot.minutesAreEstimate)}`;
}

export function overage(snapshot: PlanSnapshot): string {
  if (snapshot.status === "unmeasured" || snapshot.status === "unset" || snapshot.status === "allowance-missing") return "—";
  if (snapshot.status === "payg") return snapshot.fixedUsd ? formatUsd(snapshot.overageUsd) : "pas de quota";
  if (snapshot.overageUnits === 0) return snapshot.service.unit === "minutes" ? "0 min" : "0";
  const units = snapshot.service.unit === "usd"
    ? formatUsd(snapshot.overageUnits)
    : `${formatAmount(snapshot.overageUnits, snapshot.service.unit)} ${snapshot.service.unitLabel}`;
  const minutes = snapshot.overageMinutes != null && snapshot.service.unit !== "minutes"
    ? ` · ${formatMinutes(snapshot.overageMinutes, snapshot.minutesAreEstimate)}`
    : "";
  const price = snapshot.overageUsd == null ? "" : ` · ${formatUsd(snapshot.overageUsd)}`;
  return `${units}${minutes}${price}`;
}

export function spendSentence(snapshot: PlanSnapshot): string {
  const spend = snapshot.spend;
  if (!spend) return "indique la date du premier prélèvement";
  if (spend.count === 0) return "aucune facture sur cette période";
  const noun = snapshot.plan.cadence === "yearly" ? "facture annuelle" : "mensualité";
  const plural = spend.count > 1 ? "s" : "";
  const upcoming = spend.includesUpcoming ? ", prochaine facture comprise" : "";
  const missing = snapshot.plan.cadence === "yearly" ? "montant annuel manquant" : "montant mensuel manquant";
  const total = spend.totalUsd == null ? missing : formatUsd(spend.totalUsd);
  return `${total} · ${spend.count} ${noun}${plural} du ${formatDay(new Date(`${spend.from}T00:00:00.000Z`))} au ${formatDay(new Date(`${spend.to}T00:00:00.000Z`))}${upcoming}`;
}

export function prepaidSpent(snapshot: PlanSnapshot): string {
  if (snapshot.spentUsd != null) return formatUsd(snapshot.spentUsd);
  return consumed(snapshot);
}

export function periodSentence(snapshot: PlanSnapshot): string {
  if (snapshot.status === "cancelled") return "Résilié. Plus de mensualité. Sans portefeuille de crédits, le service ne répond plus.";
  if (snapshot.status === "paused") return "En pause. La mensualité n'est plus prélevée.";
  if (snapshot.status === "credit") return `${formatUsd(snapshot.remainingUsd)} encore sur ${formatUsd(snapshot.balanceUsd)} chargés`;
  if (snapshot.status === "topup") return `crédit épuisé — ${formatUsd(snapshot.overageUsd)} à recharger, puis mets à jour le solde`;
  if (snapshot.status === "rate-missing") return `${formatUsd(snapshot.balanceUsd)} chargés — indique le prix pour calculer le reste`;
  if (snapshot.plan.funding === "prepaid" && snapshot.status === "unset") return "crédit non saisi";
  if (snapshot.status === "unset") return "forfait non saisi — la consommation est là, pas le prix";
  if (snapshot.status === "allowance-missing") return `${formatUsd(snapshot.fixedUsd)} d'abonnement, quota inclus manquant`;
  if (snapshot.status === "unmeasured") {
    return snapshot.fixedUsd == null ? "abonnement non saisi, consommation non mesurée" : `${formatUsd(snapshot.fixedUsd)} d'abonnement, consommation non mesurée`;
  }
  if (snapshot.status === "payg") return formatUsd(snapshot.periodUsd);
  if (snapshot.status === "inside") {
    return snapshot.periodUsd == null ? "dans le forfait, montant mensuel à saisir" : `${formatUsd(snapshot.periodUsd)} fixe, rien en plus`;
  }
  if (snapshot.status === "over-rate-missing") return "au-dessus du forfait — saisis le prix du dépassement";
  if (snapshot.periodUsd == null) return `${formatUsd(snapshot.overageUsd)} en plus, abonnement à saisir`;
  return `${formatUsd(snapshot.periodUsd)} dont ${formatUsd(snapshot.fixedUsd)} fixe et ${formatUsd(snapshot.overageUsd)} en plus`;
}

/** Words of the period cost of a service, the same in the current admin and in the new one. */
import {
  formatAmount,
  formatDay,
  formatMinutes,
  formatUsd,
  type PeriodCostReading,
  type ServiceDefinition,
} from "@/services/servicePlans";

export function costText(reading: PeriodCostReading): string {
  if (reading.kind === "prepaid") return reading.spentUsd == null ? "prix non saisi" : formatUsd(reading.spentUsd);
  if (reading.kind === "stopped") return "arrêté";
  if (reading.totalUsd == null) return reading.rateMissing ? "prix manquant" : "non saisi";
  return formatUsd(reading.totalUsd);
}

export function costCaption(reading: PeriodCostReading): string {
  if (reading.kind === "prepaid") return "consommé sur la période";
  if (reading.kind === "stopped") return "abonnement arrêté";
  if (reading.days == null) return "coût du mois";
  return "coût de la période";
}

export function remainingHeadline(reading: PeriodCostReading, service: ServiceDefinition): string {
  if (reading.kind === "prepaid") {
    return reading.remainingUsd == null ? "crédit non chiffré" : `${formatUsd(reading.remainingUsd)} restants`;
  }
  if (reading.kind === "stopped" || reading.kind === "unset") return "minutes non disponibles";
  if (!reading.allowanceMissing && reading.capacity.length > 0 && reading.remainingUnits != null) {
    return `${formatAmount(reading.remainingUnits, service.unit)} ${service.unitLabel} restants ce mois`;
  }
  if (reading.allowanceMissing || reading.remainingMinutes == null) return "quota non saisi";
  const minutes = formatMinutes(reading.remainingMinutes, reading.minutesAreEstimate);
  if (service.unit === "minutes" || reading.remainingUnits == null) return `${minutes} restantes`;
  return `${minutes} restantes · ${formatAmount(reading.remainingUnits, service.unit)} ${service.unitLabel}`;
}

export function renewalHeadline(reading: PeriodCostReading): string {
  if (reading.kind === "prepaid") return "crédit, sans date de renouvellement";
  if (reading.kind === "stopped") return "plus de renouvellement";
  if (!reading.renewsOn) return "date de renouvellement non saisie";
  return `renouvellement ${formatDay(new Date(`${reading.renewsOn}T00:00:00.000Z`))}`;
}

export function unitTitle(label: string): string {
  return label.charAt(0).toLocaleUpperCase("fr-CH") + label.slice(1);
}

export function feeLabel(reading: PeriodCostReading): string {
  if (reading.kind === "stopped") return "Abonnement";
  if (reading.days == null) return "Abonnement du mois";
  return `Abonnement (${reading.days} j / ${reading.monthDays})`;
}

export function feeValue(reading: PeriodCostReading): string {
  if (reading.kind === "stopped") return "arrêté";
  if (reading.subscriptionUsd == null) return "non saisi";
  return formatUsd(reading.subscriptionUsd);
}

export function overageValue(reading: PeriodCostReading, service: ServiceDefinition): string {
  const units = service.unit === "minutes"
    ? formatMinutes(reading.overageMinutes, false)
    : `${formatAmount(reading.overageUnits, service.unit)} ${service.unitLabel}`;
  if (reading.overageUsd == null) return `${units} · prix manquant`;
  return `${units} · ${formatUsd(reading.overageUsd)}`;
}

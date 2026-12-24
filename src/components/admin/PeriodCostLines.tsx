/**
 * The period cost is the large figure at the top of a provider card, with the
 * minutes still left and the renewal date. The smaller lines underneath are the breakdown.
 */

import {
  costCaption,
  costText,
  feeLabel,
  feeValue,
  overageValue,
  remainingHeadline,
  renewalHeadline,
  unitTitle,
} from "@/components/admin/costs/periodWords";
import {
  formatAmount,
  formatMinutes,
  formatUsd,
  type PeriodCostReading,
  type ServiceDefinition,
} from "@/services/servicePlans";

export default function PeriodCostLines({ reading, service }: { reading: PeriodCostReading; service: ServiceDefinition }) {
  return (
    <div className="space-y-2">
      <div>
        <p className="text-2xl font-semibold tracking-tight">{costText(reading)}</p>
        <p className="text-xs text-muted-foreground">{costCaption(reading)}</p>
        <p className="mt-1 text-base font-semibold">{remainingHeadline(reading, service)}</p>
        {reading.capacity.map((family) => (
          <p key={family.label} className="text-sm">
            {formatMinutes(family.remainingMinutes, true)} restantes en {family.label}
          </p>
        ))}
        <p className="text-sm text-muted-foreground">{renewalHeadline(reading)}</p>
      </div>
      <div className="border-t pt-2 text-xs space-y-1">
        <Line label="Minutes consommées" value={formatMinutes(reading.consumedMinutes, reading.minutesAreEstimate)} />
        {service.unit !== "minutes" && (
          <Line
            label={`${unitTitle(service.unitLabel)} consommés`}
            value={reading.consumedUnits == null ? "—" : formatAmount(reading.consumedUnits, service.unit)}
          />
        )}
        {reading.kind === "prepaid" ? (
          <Line label="Consommé sur la période" value={reading.spentUsd == null ? "prix non saisi" : formatUsd(reading.spentUsd)} />
        ) : (
          <>
            <Line label={feeLabel(reading)} value={feeValue(reading)} />
            {reading.overageUnits != null && reading.overageUnits > 0 && (
              <Line
                label={reading.days == null ? "Dépassement du mois" : "Dépassement sur la période"}
                value={overageValue(reading, service)}
                warn
              />
            )}
          </>
        )}
        {reading.unknownModelChars > 0 && (
          <p className="text-[11px] text-amber-500">
            {formatAmount(reading.unknownModelChars, "credits")} caractères sans modèle connu, comptés au taux le plus élevé.
          </p>
        )}
        {reading.countingNote && <p className="text-[11px] text-muted-foreground">{reading.countingNote}</p>}
        {reading.capped && (
          <p className="text-[11px] text-amber-500">Consommation du cycle tronquée : le reste est un maximum.</p>
        )}
      </div>
    </div>
  );
}

function Line({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-mono text-right ${warn ? "text-amber-400" : ""}`}>{value}</span>
    </div>
  );
}

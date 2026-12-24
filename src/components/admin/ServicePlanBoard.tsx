/**
 * Fixed fee, included allowance, usage this cycle, and what goes over it.
 * One card per provider. The invoice amount is typed here; public tiers only prefill.
 */

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  accountText,
  allowance,
  consumed,
  cycleText,
  isYearly,
  overage,
  periodSentence,
  plansSummary,
  prepaidSpent,
  spendSentence,
  yearlyRenewalText,
} from "@/components/admin/costs/planWords";
import {
  readPlansOpen,
  usePlanDraft,
  useServicePlans,
  writePlansOpen,
  type MeasuredPlans,
  type PlanFamilyId,
  type PlanUsageBatch,
} from "@/components/admin/costs/useServicePlans";
import {
  PLAN_CATALOG_CHECKED_ON,
  formatAmount,
  formatMinutes,
  formatUsd,
  type PlanSnapshot,
  type SavedServicePlan,
} from "@/services/servicePlans";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";

interface Props {
  family: PlanFamilyId;
  serviceId: string;
  onServiceId: (id: string) => void;
  loadUsage: (fromIso: string) => Promise<PlanUsageBatch>;
  /** Fired after a successful load, so the period cards can price the same plans. */
  onReady?: (state: MeasuredPlans) => void;
}

export default function ServicePlanBoard({ family, serviceId, onServiceId, loadUsage, onReady }: Props) {
  const { services, usage, loading, error, reload, snapshots, planSaved } = useServicePlans({ family, loadUsage, onReady });
  const [open, setOpen] = useState(() => readPlansOpen(family));
  const confirmLeave = useConfirmLeave();

  const visible = serviceId === "all" ? snapshots : snapshots.filter((snapshot) => snapshot.service.id === serviceId);

  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        // Folding unmounts the cards: ask before it drops a draft.
        const apply = () => {
          setOpen(next);
          writePlansOpen(family, next);
        };
        if (next) apply(); else confirmLeave(apply);
      }}
      className="rounded-lg border"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
        <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 text-left [&[data-state=open]>svg]:rotate-90">
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform" />
          <span className="font-semibold">Forfaits et crédits</span>
          <span className="truncate text-sm text-muted-foreground">{plansSummary(snapshots)}</span>
        </CollapsibleTrigger>
        <div className="flex items-center gap-2">
          <Select value={serviceId} onValueChange={onServiceId}>
            <SelectTrigger className="h-10 w-[220px] text-sm" aria-label="Service"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les services</SelectItem>
              {services.map((service) => <SelectItem key={service.id} value={service.id}>{service.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" className="h-10" onClick={() => void reload()} disabled={loading}>
            {loading ? "…" : "Rafraîchir"}
          </Button>
        </div>
      </div>
      {error && <p className="px-3 pb-2 text-sm text-destructive">Forfaits non chargés : {error}</p>}
      <CollapsibleContent className="space-y-3 border-t px-3 py-3">
        <p className="text-xs text-muted-foreground">
          Abonnement mensuel ou crédit chargé jusqu'à épuisement. Un service en pause ne prélève plus de mensualité.
          Un service résilié, comme Fish Audio sans portefeuille, ne se recharge pas. Tarifs publics du {PLAN_CATALOG_CHECKED_ON}.
        </p>
        {usage.capped && (
          <p className="text-xs text-amber-500">
            Plus de 5 000 lignes sur la période : la consommation affichée est un minimum.
          </p>
        )}
        <div className="grid gap-3">
          {visible.map((snapshot) => (
            <PlanCard
              key={snapshot.service.id}
              snapshot={snapshot}
              onSaved={(plan) => planSaved(snapshot.service.id, plan)}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function PlanCard({ snapshot, onSaved }: { snapshot: PlanSnapshot; onSaved: (plan: SavedServicePlan) => void }) {
  const { service } = snapshot;
  const { open, setOpen, draft, seed, saving, dirty, edit, chooseTier, chooseCadence, save } = usePlanDraft(service, snapshot.plan, onSaved);
  const yearly = isYearly(snapshot);
  const renewal = yearlyRenewalText(snapshot);
  const cycle = cycleText(snapshot);
  const accountLabel = accountText(snapshot);
  const accountTone = snapshot.plan.account === "cancelled" ? "text-red-400" : snapshot.plan.account === "paused" ? "text-amber-400" : "text-emerald-400";

  return (
    <article className="space-y-3 rounded-md border border-border/70 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-medium">{service.label}</h4>
        <span className={`text-xs font-medium ${accountTone}`}>{accountLabel}</span>
        <p className="text-xs text-muted-foreground">{cycle}{renewal}</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
        {snapshot.plan.funding === "prepaid" ? (
          <>
            <Metric label="Crédit chargé" value={formatUsd(snapshot.balanceUsd)} />
            <Metric label="Consommé depuis" value={prepaidSpent(snapshot)} />
            <Metric label="Reste" value={formatUsd(snapshot.remainingUsd)} />
            <Metric label="À recharger" value={snapshot.status === "topup" ? formatUsd(snapshot.overageUsd) : "0,00 $"} warn={snapshot.status === "topup"} />
          </>
        ) : (
          <>
            <Metric label={yearly ? "Équivalent / mois (annuel)" : "Abonnement / mois"} value={snapshot.plan.account === "active" ? formatUsd(snapshot.fixedUsd) : "arrêté"} />
            <Metric label="Inclus" value={allowance(snapshot)} />
            <Metric label="Consommé" value={consumed(snapshot)} />
            <Metric label="Au-dessus du forfait" value={snapshot.plan.account === "active" ? overage(snapshot) : "—"} warn={snapshot.status === "over" || snapshot.status === "over-rate-missing"} />
          </>
        )}
      </dl>
      <p className="text-sm">
        <span className="text-muted-foreground">Ce cycle : </span>
        <span className="font-semibold">{periodSentence(snapshot)}</span>
      </p>
      {snapshot.plan.funding === "subscription" && (
        <p className="text-sm">
          <span className="text-muted-foreground">Depuis le début : </span>
          <span className="font-semibold">{spendSentence(snapshot)}</span>
        </p>
      )}
      {snapshot.capacity.length > 0 && (
        <ul className="text-xs text-muted-foreground">
          {snapshot.capacity.map((family) => (
            <li key={family.label}>
              {family.label} : {formatMinutes(family.includedMinutes, true)} par mois
              {snapshot.plan.account === "active" && family.remainingMinutes != null && `, ${formatMinutes(family.remainingMinutes, true)} restantes`}
            </li>
          ))}
        </ul>
      )}
      {snapshot.unknownModelChars > 0 && (
        <p className="text-xs text-amber-500">
          {formatAmount(snapshot.unknownModelChars, "credits")} caractères sans modèle connu, comptés au taux le plus élevé.
        </p>
      )}
      {service.countingNote && <p className="text-xs text-muted-foreground">{service.countingNote}</p>}
      {service.unmeasuredReason && <p className="text-xs text-muted-foreground">{service.unmeasuredReason}</p>}
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={() => setOpen((value) => !value)}>
          {open ? "Fermer" : "Modifier"}
        </Button>
      </div>
      {open && (
        <div className="grid gap-3 border-t border-border/60 pt-3 md:grid-cols-2">
          <label className="space-y-1 text-xs text-muted-foreground">
            État
            <Select value={draft.account} onValueChange={(account) => edit({ account: account === "paused" || account === "cancelled" ? account : "active" })}>
              <SelectTrigger className="h-9 text-xs text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Actif</SelectItem>
                <SelectItem value="paused">En pause — plus de mensualité</SelectItem>
                <SelectItem value="cancelled">Résilié</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Mode
            <Select value={draft.funding} onValueChange={(funding) => edit({ funding: funding === "prepaid" ? "prepaid" : "subscription" })}>
              <SelectTrigger className="h-9 text-xs text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="subscription">Abonnement</SelectItem>
                <SelectItem value="prepaid">Crédit prépayé</SelectItem>
              </SelectContent>
            </Select>
          </label>
          {draft.funding === "prepaid" ? (
            <>
              <NumberField key={`${seed}-balance`} label="Crédit chargé ($)" value={draft.balanceUsd} onChange={(balanceUsd) => edit({ balanceUsd })} />
              <label className="space-y-1 text-xs text-muted-foreground">
                Valable depuis
                <Input type="date" className="h-9 text-foreground" value={draft.creditedOn ?? ""} onChange={(event) => edit({ creditedOn: event.target.value || null })} />
              </label>
              {service.unit === "credits" && (
                <NumberField
                  key={`${seed}-rate`}
                  label="Prix pour 1 000 caractères ($)"
                  value={draft.usdPerUnit == null ? null : draft.usdPerUnit * 1000}
                  onChange={(value) => edit({ usdPerUnit: value == null ? null : value / 1000 })}
                />
              )}
              {service.unit === "minutes" && (
                <NumberField key={`${seed}-rate`} label="Prix d'une minute ($)" value={draft.usdPerUnit} onChange={(usdPerUnit) => edit({ usdPerUnit })} />
              )}
              <p className="text-xs text-muted-foreground md:col-span-2">
                Au rechargement, inscris le nouveau solde (ce qui restait plus ce que tu ajoutes) et la date. La consommation d'avant ne réduit plus ce solde.
              </p>
            </>
          ) : (
            <>
          <label className="space-y-1 text-xs text-muted-foreground">
            Forfait publié
            <Select
              value={draft.tierId ?? "unset"}
              onValueChange={chooseTier}
            >
              <SelectTrigger className="h-9 text-xs text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">Non renseigné</SelectItem>
                {service.tiers.map((tier) => (
                  <SelectItem key={tier.id} value={tier.id}>{tier.label} — {tier.detail}</SelectItem>
                ))}
                <SelectItem value="custom">Personnalisé</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Facturation
            <Select
              value={draft.cadence}
              onValueChange={chooseCadence}
            >
              <SelectTrigger className="h-9 text-xs text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Mensuel</SelectItem>
                <SelectItem value="yearly">Annuel (quota par mois)</SelectItem>
              </SelectContent>
            </Select>
          </label>
          {draft.cadence === "yearly" ? (
            <>
              <NumberField key={`${seed}-first-year`} label="Payé pour la première année ($, remise comprise)" value={draft.firstYearFeeUsd} onChange={(firstYearFeeUsd) => edit({ firstYearFeeUsd })} />
              <NumberField key={`${seed}-renewal`} label="Montant d'un renouvellement ($ / an)" value={draft.renewalFeeUsd} onChange={(renewalFeeUsd) => edit({ renewalFeeUsd })} />
              {draft.firstYearFeeUsd == null && draft.renewalFeeUsd == null && draft.monthlyFeeUsd != null && (
                <p className="text-xs text-muted-foreground md:col-span-2">Sans ces montants, Ava compte {formatUsd(draft.monthlyFeeUsd)} par mois.</p>
              )}
            </>
          ) : (
            <NumberField key={`${seed}-fee`} label="Ce que tu paies / mois ($)" value={draft.monthlyFeeUsd} onChange={(monthlyFeeUsd) => edit({ tierId: "custom", monthlyFeeUsd })} />
          )}
          <NumberField key={`${seed}-included`} label={`Inclus par mois (${service.unitLabel})`} value={draft.included} onChange={(included) => edit({ tierId: "custom", included })} />
          <NumberField key={`${seed}-overage`} label="Prix d'une unité au-dessus ($)" value={draft.overagePerUnitUsd} onChange={(overagePerUnitUsd) => edit({ tierId: "custom", overagePerUnitUsd })} />
          <label className="space-y-1 text-xs text-muted-foreground">
            Début de l'abonnement
            <Input type="date" className="h-9 text-foreground" value={draft.startedOn ?? ""} onChange={(event) => edit({ startedOn: event.target.value || null })} />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Prochain renouvellement
            <Input type="date" className="h-9 text-foreground" value={draft.renewsOn ?? ""} onChange={(event) => edit({ renewsOn: event.target.value || null })} />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground md:col-span-2">
            Fin de cette période
            <Input type="date" className="h-9 text-foreground" value={draft.endedOn ?? ""} onChange={(event) => edit({ endedOn: event.target.value || null })} />
            <span className="block pt-1">Vide tant que l'abonnement continue. Une reprise plus tard sera une nouvelle période, ajoutée à celle-ci.</span>
          </label>
          {service.creditsPerMinute != null && (
            <label className="space-y-1 text-xs text-muted-foreground">
              Crédits par minute
              <Select
                value={String(draft.creditsPerMinute ?? service.creditsPerMinute)}
                onValueChange={(value) => edit({ creditsPerMinute: Number(value) })}
              >
                <SelectTrigger className="h-9 text-xs text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">2 — mode FULL</SelectItem>
                  <SelectItem value="1">1 — mode LITE</SelectItem>
                </SelectContent>
              </Select>
            </label>
          )}
            </>
          )}
          <p className="text-xs text-muted-foreground md:col-span-2">{service.sourceNote}</p>
          <div className="md:col-span-2">
            <SaveButton dirty={dirty} saving={saving} onClick={() => void save()} />
          </div>
        </div>
      )}
    </article>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number | null) => void }) {
  const [text, setText] = useState(value == null ? "" : String(value));
  return (
    <label className="space-y-1 text-xs text-muted-foreground">
      {label}
      <Input
        className="h-9 text-foreground"
        inputMode="decimal"
        value={text}
        onChange={(event) => {
          const next = event.target.value.replace(",", ".");
          setText(next);
          if (!next.trim()) onChange(null);
          else {
            const parsed = Number(next);
            if (Number.isFinite(parsed) && parsed >= 0) onChange(parsed);
          }
        }}
      />
    </label>
  );
}

function Metric({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className={`font-mono text-sm ${warn ? "text-amber-400" : ""}`}>{value}</dd>
    </div>
  );
}

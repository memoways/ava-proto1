import { useLayoutEffect, useMemo, useState } from "react";
import { usePlanDraft } from "@/components/admin/costs/useServicePlans";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { changedFieldsSaver, showValue, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { loadServicePlans, SERVICE_PLANS_KEY } from "@/services/servicePlanStore";
import { emptyPlan, formatAmount, formatDay, formatUsd, type SavedServicePlan, type ServiceDefinition } from "@/services/servicePlans";

export type PlanField = keyof SavedServicePlan;
interface Stored { plans: Record<string, SavedServicePlan> }

export const PLAN_SETTINGS: Record<PlanField, SettingId> = {
  account: "couts-forfait-etat",
  funding: "couts-forfait-mode",
  balanceUsd: "couts-forfait-credit",
  creditedOn: "couts-forfait-credit-date",
  usdPerUnit: "couts-forfait-prix-unite",
  tierId: "couts-forfait-publie",
  cadence: "couts-forfait-facturation",
  firstYearFeeUsd: "couts-forfait-annee-1",
  renewalFeeUsd: "couts-forfait-renouvellement",
  monthlyFeeUsd: "couts-forfait-mensualite",
  included: "couts-forfait-inclus",
  overagePerUnitUsd: "couts-forfait-depassement",
  startedOn: "couts-forfait-debut",
  renewsOn: "couts-forfait-prochain",
  endedOn: "couts-forfait-fin",
  creditsPerMinute: "couts-forfait-credits-minute",
};
export const PLAN_FIELDS = Object.keys(PLAN_SETTINGS) as PlanField[];

/** A price typed for 1 000 characters is kept for one. */
export const perThousand = (value: number) => Number((value * 1000).toPrecision(12));

export function planChoices(service: ServiceDefinition) {
  return {
    account: [
      { value: "active", label: "Actif" },
      { value: "paused", label: "En pause — plus de mensualité" },
      { value: "cancelled", label: "Résilié" },
    ],
    funding: [{ value: "subscription", label: "Abonnement" }, { value: "prepaid", label: "Crédit prépayé" }],
    tierId: [
      { value: null, label: "Non renseigné" },
      ...service.tiers.map((tier) => ({ value: tier.id, label: `${tier.label} — ${tier.detail}` })),
      { value: "custom", label: "Personnalisé" },
    ],
    cadence: [{ value: "monthly", label: "Mensuel" }, { value: "yearly", label: "Annuel (quota par mois)" }],
    creditsPerMinute: [{ value: 2, label: "2 — mode FULL" }, { value: 1, label: "1 — mode LITE" }],
  } as const;
}

/** How a value of a plan is read in the changes, the question and the conflicts. */
export function planValue(service: ServiceDefinition, field: PlanField, value: unknown): string {
  const choices = (planChoices(service) as Partial<Record<PlanField, ReadonlyArray<{ value: unknown; label: string }>>>)[field];
  const choice = choices?.find((option) => option.value === (value ?? null));
  if (choice) return choice.label;
  if (value === null || value === undefined) return "vide";
  if (field === "included") return `${formatAmount(value as number, service.unit)} ${service.unitLabel}`;
  if (field === "usdPerUnit") return service.unit === "credits" ? `${formatUsd(perThousand(value as number))} pour 1 000 caractères` : formatUsd(value as number);
  if (field === "overagePerUnitUsd") return `${showValue(value)} $`;
  if (typeof value === "number") return formatUsd(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? formatDay(new Date(`${String(value)}T00:00:00.000Z`)) : showValue(value);
}

/** The draft of one plan, saved field by field after the question asked outside production. */
export function usePlanForm(service: ServiceDefinition, stored: SavedServicePlan, onStored: (plan: SavedServicePlan) => void, confirm: Confirm) {
  const { environmentId } = useAdminEnvironment();
  const names = useFieldNames();
  const [saveFields] = useState(() => changedFieldsSaver<Stored>(SERVICE_PLANS_KEY, names));
  const label = (field: PlanField) => settingFact(PLAN_SETTINGS[field]).label;

  const draft = usePlanDraft(service, stored, onStored, {
    ask: () => {
      if (environmentId === "prod") return true;
      const changes = PLAN_FIELDS.filter((field) => draft.draft[field] !== stored[field])
        .map((field) => `${label(field)} : ${planValue(service, field, stored[field])} → ${planValue(service, field, draft.draft[field])}`);
      return confirm({
        title: `Enregistrer le forfait ${service.label} pour tout le monde ?`,
        text: `Les forfaits sont partagés : la production et toutes les sandboxes liront ces montants. ${changes.join(" ; ")}.`,
        action: "Enregistrer pour tous",
      });
    },
    saveChanged: async (next, saved) => {
      const current = (await loadServicePlans())[service.id] ?? emptyPlan();
      const taken = PLAN_FIELDS.filter((field) => next[field] !== saved[field] && current[field] !== saved[field] && current[field] !== next[field]);
      if (taken.length > 0) {
        onStored(current);
        throw new Error(`quelqu’un d’autre vient de changer ${taken.map((field) => `« ${label(field)} »`).join(", ")} du forfait ${service.label}. Comparez sur la fiche, puis enregistrez de nouveau.`);
      }
      const kept = await saveFields({ plans: { [service.id]: next } }, { plans: { [service.id]: saved } });
      return kept.plans[service.id];
    },
  });

  const value = useMemo<Stored>(() => ({ plans: { [service.id]: draft.draft } }), [service.id, draft.draft]);
  const saved = useMemo<Stored>(() => ({ plans: { [service.id]: stored } }), [service.id, stored]);
  const form = useSettingForm<Stored>({
    value,
    saved,
    names,
    setValue: (update) => draft.setDraft((current) => update({ plans: { [service.id]: current } }).plans[service.id]),
  });
  // Named here and not by the fields: choosing a plan also fills fields that are not on screen.
  useLayoutEffect(() => {
    for (const field of PLAN_FIELDS) {
      names.set(["plans", service.id, field], { label: `${settingFact(PLAN_SETTINGS[field]).label} (${service.label})`, show: (shown) => planValue(service, field, shown) });
    }
  });
  return { ...draft, form, pathOf: (field: PlanField) => ["plans", service.id, field] as const };
}

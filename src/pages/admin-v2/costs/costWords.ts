import { consumed } from "@/components/admin/costs/planWords";
import type { UsageReading } from "@/components/admin/costs/usageFigures";
import type { MeasuredPlans } from "@/components/admin/costs/useServicePlans";
import { formatAmount, formatUsd, type PeriodCostReading, type PlanSnapshot } from "@/services/servicePlans";

export const words = (count: number, word: string) => `${count.toLocaleString("fr-CH")} ${word}${count > 1 ? "s" : ""}`;
export const list = (names: readonly string[]) => names.join(", ").replace(/, ([^,]*)$/, " et $1");

/** The shared sentences say « tu » in the current admin. */
const FORMAL: ReadonlyArray<[RegExp, string]> = [
  [/\bmets à jour/g, "mettez à jour"], [/\b([iI])ndique\b/g, "$1ndiquez"], [/\b([sS])aisis\b/g, "$1aisissez"],
  [/\b([iI])nscris\b/g, "$1nscrivez"], [/\b([cC])orrige\b/g, "$1orrigez"], [/\btu ajoutes\b/g, "vous ajoutez"],
];
export const formal = (text: string) => FORMAL.reduce((words, [from, to]) => words.replace(from, to), text);

/** `ready`: the rows shown answer the sandbox choice of the page. */
export type ReadingState = "ready" | "loading" | "failed";
export const readingState = (reading: UsageReading, sandboxes: boolean, loading: boolean): ReadingState =>
  reading.sandboxes === sandboxes ? "ready" : reading.error && !loading ? "failed" : "loading";

/** A figure that is not read yet is never a zero. */
export const figure = (state: ReadingState, text: string, minimum = false) =>
  state === "loading" ? "…" : state === "failed" ? "Non lu" : minimum ? `au moins ${text}` : text;

/** How much of a plan or of a credit is used, when both sides are known. */
export function planUse({ plan, spentUsd, balanceUsd, used, included }: PlanSnapshot): { value: number; max: number } | null {
  if (plan.funding === "prepaid") return balanceUsd && spentUsd !== null ? { value: spentUsd, max: balanceUsd } : null;
  return plan.account === "active" && included && used !== null ? { value: used, max: included } : null;
}

/** Services whose calls of the period have no price: the total leaves them out. */
export const unpriced = (stats: ReadonlyArray<{ label: string; reading: PeriodCostReading | null }>) =>
  stats.filter(({ reading }) => reading && reading.totalUsd === null && (reading.consumedUnits ?? 0) > 0).map(({ label }) => label);

export interface PlanAnswer {
  value: string;
  detail: string;
  gauge?: { value: number; max: number };
  state?: { tone: "ok" | "watch" | "bad"; text: string };
}

/** The plan closest to its limit: the first one to look at. */
export function tightestPlan(snapshots: readonly PlanSnapshot[]): PlanAnswer {
  const uses = snapshots.flatMap((snapshot) => {
    const use = planUse(snapshot);
    return use ? [{ snapshot, use, part: use.value / use.max }] : [];
  }).sort((a, b) => b.part - a.part);
  if (uses.length === 0) return { value: "Non saisi", detail: "Aucun quota ni crédit saisi dans « Forfaits et crédits »." };
  const [{ snapshot, use, part }] = uses;
  const over = uses.filter((item) => item.part > 1).map((item) => item.snapshot.service.label);
  const limit = snapshot.plan.funding === "prepaid" ? formatUsd(use.max) : `${formatAmount(use.max, snapshot.service.unit)} ${snapshot.service.unitLabel}`;
  return {
    value: `${snapshot.capped ? "au moins " : ""}${Math.round(part * 100)} %`,
    detail: `${snapshot.service.label} : ${snapshot.plan.funding === "prepaid" ? formatUsd(use.value) : consumed(snapshot)} sur ${limit}`,
    gauge: use,
    state: over.length > 0 ? { tone: "bad", text: `Dépassé : ${list(over)}` } : part >= 0.8 ? { tone: "watch", text: "Bientôt atteint" } : undefined,
  };
}

/** Why a cost cannot be computed yet, or `null` when the plans were read. */
export const plansState = (plans: MeasuredPlans | null, error: string | null): ReadingState => (plans ? "ready" : error ? "failed" : "loading");

export const STATUS_WORDS: Record<string, string> = {
  completed: "réussi",
  success: "réussi, sans coût",
  cost_fetch_failed: "coût non récupéré",
  pending: "en attente",
  error: "erreur",
};
export const statusTone = (status: string) => (status === "completed" || status === "success" ? "ok" : status === "error" ? "bad" : "watch");

export const COST_ERROR_WORDS: Record<string, string> = {
  not_found: "appel introuvable",
  timeout: "délai dépassé",
  server_error: "panne du service",
  network_error: "réseau coupé",
  http_error: "autre refus",
  unknown: "cause inconnue",
};
export const COST_SOURCE_WORDS: Record<string, string> = {
  cost_fetch_retry: "après l’appel",
  cost_fetch_admin_retry: "recalcul demandé ici",
};

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { API_ROWS } from "@/components/admin/costs/usageFigures";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { loadServicePlans, saveServicePlan } from "@/services/servicePlanStore";
import {
  applyTier,
  emptyPlan,
  planSnapshot,
  servicesForFamily,
  type SavedServicePlan,
  type ServiceDefinition,
  type UsageEvent,
} from "@/services/servicePlans";

export type PlanFamilyId = "voice" | "video" | "llm";

export interface PlanUsageBatch {
  events: UsageEvent[];
  capped: boolean;
  /** Rows answered by the database: at the limit of the API, some are missing even when `capped` is false. */
  read?: number;
}

export interface MeasuredPlans {
  plans: Record<string, SavedServicePlan>;
  events: UsageEvent[];
  capped: boolean;
}

interface Options {
  family: PlanFamilyId;
  loadUsage: (fromIso: string) => Promise<PlanUsageBatch>;
  /** Fired after a successful load, so the period cards can price the same plans. */
  onReady?: (state: MeasuredPlans) => void;
  /** New admin: a list cut by the API counts as cut. The current screen only knows its own limit. */
  strict?: boolean;
}

/** Plans of a family and what they consumed in their cycle. */
export function useServicePlans({ family, loadUsage, onReady, strict = false }: Options) {
  const services = useMemo(() => servicesForFamily(family), [family]);
  const [plans, setPlans] = useState<Record<string, SavedServicePlan>>({});
  const [usage, setUsage] = useState<PlanUsageBatch>({ events: [], capped: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** What was read at least once: before that, a plan is unknown, not empty. */
  const [known, setKnown] = useState({ plans: false, usage: false });
  const [now] = useState(() => new Date());
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    setLoading(true);
    setError(null);
    try {
      const loaded = await loadServicePlans();
      if (!current()) return;
      setPlans(loaded);
      setKnown((before) => ({ ...before, plans: true }));
      const starts = services
        .filter((service) => service.measured)
        .map((service) => planSnapshot(service, loaded[service.id] ?? emptyPlan(), [], now, false).window.start);
      const from = starts.reduce((earliest, start) => (start < earliest ? start : earliest), starts[0] ?? now);
      const answer = await loadUsage(from.toISOString());
      if (!current()) return;
      const batch = strict ? { ...answer, capped: answer.capped || answer.read === API_ROWS } : answer;
      setUsage(batch);
      setKnown({ plans: true, usage: true });
      onReadyRef.current?.({ plans: loaded, events: batch.events, capped: batch.capped });
    } catch (cause) {
      if (current()) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (current()) setLoading(false);
    }
  }, [loadUsage, now, services, strict]);

  useEffect(() => { void reload(); }, [reload]);

  const snapshots = useMemo(
    () => services.map((service) => planSnapshot(service, plans[service.id] ?? emptyPlan(), usage.events, now, usage.capped)),
    [services, plans, usage, now],
  );

  const planSaved = useCallback((serviceId: string, plan: SavedServicePlan) => {
    setPlans((current) => ({ ...current, [serviceId]: plan }));
    void reload();
  }, [reload]);

  return { services, usage, loading, error, known, reload, snapshots, planSaved };
}

export function readPlansOpen(family: string): boolean {
  try {
    return localStorage.getItem(`ava:admin:service-plans-open:${family}`) === "1";
  } catch {
    return false;
  }
}

export function writePlansOpen(family: string, open: boolean): void {
  try {
    localStorage.setItem(`ava:admin:service-plans-open:${family}`, open ? "1" : "0");
  } catch {
    // Private browsing: the panel simply starts closed on the next visit.
  }
}

type PlanField = keyof SavedServicePlan;
const FIELDS = Object.keys(emptyPlan()) as PlanField[];

export interface PlanDraftOptions {
  /** With it, the draft also keeps what was typed when the stored plan changes under it. */
  saveChanged?: SaveDraft<SavedServicePlan>;
  /** Asked before each save. */
  ask?: () => boolean | Promise<boolean>;
}

/** Draft of one plan. `stored`: the plan as last read. */
export function usePlanDraft(service: ServiceDefinition, stored: SavedServicePlan, onSaved: (plan: SavedServicePlan) => void, { saveChanged, ask }: PlanDraftOptions = {}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(stored);
  /** Changes when a tier refills the fields: the current screen then draws its number fields again. */
  const [seed, setSeed] = useState(0);
  const [saving, setSaving] = useState(false);
  /** Fields changed here and, since then, by someone else. */
  const [clashes, setClashes] = useState<PlanField[]>([]);
  const keeps = Boolean(saveChanged);

  // Compared by value: a usage refresh must not replace a draft with the same stored plan.
  const storedPlan = JSON.stringify(stored);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const baseRef = useRef(storedPlan);
  useEffect(() => {
    const next = JSON.parse(storedPlan) as SavedServicePlan;
    const base = JSON.parse(baseRef.current) as SavedServicePlan;
    baseRef.current = storedPlan;
    if (!keeps) {
      setDraft(next);
      return;
    }
    const mine = FIELDS.filter((field) => draftRef.current[field] !== base[field]);
    setDraft({ ...next, ...Object.fromEntries(mine.map((field) => [field, draftRef.current[field]])) });
    setClashes((before) => [...new Set([...before, ...mine.filter((field) => next[field] !== base[field])])]
      .filter((field) => mine.includes(field) && draftRef.current[field] !== next[field]));
  }, [storedPlan, keeps]);
  const dirty = JSON.stringify(draft) !== storedPlan;

  const edit = (patch: Partial<SavedServicePlan>) => setDraft((current) => ({ ...current, ...patch }));

  const chooseTier = (tierId: string) => {
    setSeed((value) => value + 1);
    if (tierId === "unset") {
      setDraft({
        ...emptyPlan(),
        account: draft.account,
        funding: draft.funding,
        balanceUsd: draft.balanceUsd,
        creditedOn: draft.creditedOn,
        usdPerUnit: draft.usdPerUnit,
        startedOn: draft.startedOn,
        endedOn: draft.endedOn,
        renewsOn: draft.renewsOn,
      });
    } else setDraft(applyTier(service, tierId, draft.cadence, draft));
  };

  const chooseCadence = (cadence: string) => {
    const next = cadence === "yearly" ? "yearly" : "monthly";
    setSeed((value) => value + 1);
    setDraft(draft.tierId && draft.tierId !== "custom"
      ? applyTier(service, draft.tierId, next, draft)
      : { ...draft, cadence: next });
  };

  const save = async () => {
    if (ask && !(await ask())) return false;
    setSaving(true);
    try {
      if (saveChanged) {
        const plan = await saveChanged(draft, stored);
        setDraft(plan);
        onSaved(plan);
      } else {
        const saved = await saveServicePlan(service.id, draft);
        onSaved(saved[service.id] ?? draft);
      }
      toast.success(`${service.label} enregistré`);
      setOpen(false);
    } catch (cause) {
      // Written, but not read back: « rien enregistré » would be false.
      if (saveChanged && cause instanceof Error && cause.message.startsWith("Enregistrement envoyé")) {
        toast.error(cause.message);
        return false;
      }
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty, label: `Forfait ${service.label}`, saving, save });

  const conflicts = clashes.filter((field) => draft[field] !== stored[field]);
  return { open, setOpen, draft, setDraft, seed, saving, dirty, conflicts, edit, chooseTier, chooseCadence, save };
}

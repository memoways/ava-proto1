import { useMemo, useState } from "react";
import { toast } from "sonner";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import { generateMissingDrafts, missingDraftPlan, validateAllTranslations } from "@/services/finishLanguage";
import {
  LOCALE_ADMIN_NAMES,
  TRANSLATION_STATUS_LABELS,
  staleGateItems,
  validatableGateRows,
  type GateItem,
  type PublicationGateReport,
  type TranslatableLocale,
} from "@/services/locale";

export function gateItemState(item: GateItem): string {
  const label = item.state === "missing" ? "Manquant" : TRANSLATION_STATUS_LABELS[item.state];
  return item.stale ? `${label}, périmé` : label;
}

/** Publication report of one language, and the two actions that finish it. Shared by the two admins. */
export function useFinishLanguage({ locale, reports, onFinished }: {
  locale: TranslatableLocale;
  reports: Record<TranslatableLocale, PublicationGateReport> | null;
  /** Called after drafts were written or texts validated: every panel rereads the database. */
  onFinished?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const report = reports?.[locale] ?? null;
  const plan = useMemo(() => (report ? missingDraftPlan(report) : null), [report]);
  const validatable = useMemo(() => (report ? validatableGateRows(report).length : 0), [report]);
  const stale = useMemo(() => (report ? staleGateItems(report).length : 0), [report]);
  const name = LOCALE_ADMIN_NAMES[locale];

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toastSaveError(error);
    } finally {
      setBusy(false);
      onFinished?.();
    }
  };

  const generate = () => run(async () => {
    if (!report) return;
    const result = await generateMissingDrafts(report);
    const rest = result.unanswered ? `, ${result.unanswered} sans réponse utilisable (toujours manquants)` : "";
    toast.success(`${result.saved} brouillon(s) IA enregistré(s)${rest}.`);
  });

  const validateAll = () => run(async () => {
    if (!report) return;
    const { data } = await supabase.auth.getUser();
    const result = await validateAllTranslations(report, data.user?.id ?? null);
    if (result.failed.length) toast.error(`${result.confirmed} validé(s) ; ${result.failed.length} refusé(s) : ${result.failed[0].key} — ${result.failed[0].reason}`);
    else toast.success(`${result.confirmed} traduction(s) validée(s) en ${name.toLowerCase()}.`);
  });

  return { busy, report, plan, validatable, stale, name, generate, validateAll };
}

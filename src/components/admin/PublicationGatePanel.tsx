import { useMemo, useState } from "react";
import { AlertTriangle, CheckCheck, Loader2, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import { generateMissingDrafts, missingDraftPlan, validateAllTranslations } from "@/services/finishLanguage";
import { formatUsd } from "@/services/locale/translationDrafts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  LOCALE_ADMIN_NAMES,
  TRANSLATABLE_LOCALES,
  TRANSLATION_STATUS_LABELS,
  nonBlockingGapMessage,
  publicGateGapMessage,
  staleGateItems,
  validatableGateRows,
  type GateItem,
  type PublicGateGap,
  type PublicationGateReport,
  type TranslatableLocale,
} from "@/services/locale";

/** At most this many texts are listed per group; the rest is counted. */
const LISTED = 200;

function itemState(item: GateItem): string {
  const label = item.state === "missing" ? "Manquant" : TRANSLATION_STATUS_LABELS[item.state];
  return item.stale ? `${label}, périmé` : label;
}

function ItemList({ items, testId }: { items: readonly GateItem[]; testId: string }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-1 max-h-64 space-y-0.5 overflow-y-auto text-xs" data-testid={testId}>
      {items.slice(0, LISTED).map((item) => (
        <li key={`${item.source.scope}:${item.source.entity_id}:${item.source.field}`}>
          <span className="font-mono">{item.source.label}</span> <span className="text-muted-foreground">— {itemState(item)}</span>
        </li>
      ))}
      {items.length > LISTED ? <li className="text-muted-foreground">… et {items.length - LISTED} autre(s).</li> : null}
    </ul>
  );
}

/**
 * Lot M10b: a language « Publique » in this environment whose gate would refuse it
 * today. Shown in Diffusion › Langues and Admin › Alertes; never changes the status.
 */
export function PublicGateGapAlert({ gap }: { gap: PublicGateGap }) {
  const others = nonBlockingGapMessage(gap.report);
  return (
    <Alert variant="destructive" data-testid={`public-gate-gap-${gap.locale}`}>
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{LOCALE_ADMIN_NAMES[gap.locale]} publique sans porte</AlertTitle>
      <AlertDescription className="space-y-1">
        <p>{publicGateGapMessage(gap)}</p>
        <details>
          <summary className="cursor-pointer">Textes en cause ({gap.blockingProblems.length})</summary>
          <ItemList items={gap.blockingProblems} testId={`public-gate-gap-${gap.locale}-items`} />
        </details>
        {others ? <p className="text-xs">{others}</p> : null}
      </AlertDescription>
    </Alert>
  );
}

/**
 * Diffusion › Langues, bilan of the publication gate (lot M10b): for each
 * language, every scope read from the code, the settings of the environment and
 * `translations_global`. Replaces the manual count of the M10 inventory.
 */
export default function PublicationGatePanel({ reports, loading, onReload, onFinished }: {
  reports: Record<TranslatableLocale, PublicationGateReport> | null;
  loading: boolean;
  onReload: () => void;
  /** Called after drafts were written or texts validated: every panel rereads the database. */
  onFinished?: () => void;
}) {
  const [locale, setLocale] = useState<TranslatableLocale>(TRANSLATABLE_LOCALES[0]);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"drafts" | "validate" | null>(null);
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" /> Bilan avant publication{" "}
          <InfoHint text="Recalculé à chaque ouverture depuis les textes des écrans, les répliques des personnages, les questions réglées dans cet environnement, les textes des vidéos et les traductions. Le bilan seul ne modifie rien ; les deux boutons « Terminer » écrivent des brouillons ou valident, après confirmation." />
        </CardTitle>
        <CardDescription>
          <strong>Seuls les textes des écrans bloquent « Publique »</strong> ; les autres sont signalés sans bloquer.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={locale} onValueChange={(value) => setLocale(value as TranslatableLocale)}>
            <SelectTrigger className="w-48" aria-label="Langue du bilan"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TRANSLATABLE_LOCALES.map((item) => <SelectItem key={item} value={item}>{LOCALE_ADMIN_NAMES[item]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={onReload} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />} Recalculer
          </Button>
          {report ? (
            <Badge variant={report.ok ? "secondary" : "destructive"} data-testid={`publication-gate-verdict-${locale}`}>
              {report.unknown ? "Porte illisible" : report.ok ? "Porte franchie (écrans)" : "Porte refusée (écrans)"}
            </Badge>
          ) : null}
        </div>
        {report && plan ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3" data-testid={`finish-language-${locale}`}>
            <span className="text-sm font-medium">Terminer {name.toLowerCase()} :</span>
            <Button variant="outline" size="sm" disabled={busy || loading || plan.texts === 0} onClick={() => setConfirm("drafts")}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              Brouillons des textes manquants ({plan.texts}, coût estimé {formatUsd(plan.costUsd)})
            </Button>
            <Button size="sm" disabled={busy || loading || validatable === 0} onClick={() => setConfirm("validate")}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCheck className="mr-2 h-4 w-4" />}
              Tout valider ({validatable})
            </Button>
            {stale > 0 ? <span className="text-xs text-muted-foreground">{stale} périmé(s) : à retraduire dans leur volet avant validation.</span> : null}
          </div>
        ) : null}
        {!report && loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : null}
        {report ? (
          <table className="w-full text-sm" aria-label={`Bilan de porte — ${LOCALE_ADMIN_NAMES[locale]}`}>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1 font-medium">Portée</th>
                <th className="py-1 font-medium">Bloque « Publique »</th>
                <th className="py-1 font-medium">Textes</th>
                <th className="py-1 font-medium">Validés</th>
                <th className="py-1 font-medium">Relus</th>
                <th className="py-1 font-medium">Brouillons</th>
                <th className="py-1 font-medium">Périmés</th>
                <th className="py-1 font-medium">Manquants</th>
              </tr>
            </thead>
            <tbody>
              {report.scopes.map((scope) => (
                <tr key={scope.scope} className="border-b align-top" data-testid={`publication-gate-${locale}-${scope.scope}`}>
                  <td className="py-1">
                    {scope.label}
                    {scope.readable && scope.problems.length > 0 ? (
                      <details>
                        <summary className="cursor-pointer text-xs text-muted-foreground">Textes en cause ({scope.problems.length})</summary>
                        <ItemList items={scope.problems} testId={`publication-gate-${locale}-${scope.scope}-items`} />
                      </details>
                    ) : null}
                  </td>
                  <td className="py-1">{scope.blocking ? "Oui" : "Non (signalé)"}</td>
                  {scope.readable ? (
                    <>
                      <td className="py-1">{scope.total}</td>
                      <td className="py-1">{scope.validated}</td>
                      <td className="py-1">{scope.reviewed}</td>
                      <td className="py-1">{scope.draft}</td>
                      <td className="py-1">{scope.stale}</td>
                      <td className="py-1">{scope.missing}</td>
                    </>
                  ) : <td className="py-1 text-destructive" colSpan={6}>Illisible : rien n'est conclu pour cette portée.</td>}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </CardContent>
      <AlertDialog open={confirm !== null} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "drafts" ? `Générer ${plan?.texts ?? 0} brouillon(s) en ${name.toLowerCase()} ?` : `Valider ${validatable} traduction(s) en ${name.toLowerCase()} ?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "drafts"
                ? `${plan?.calls ?? 0} appel(s) à l'IA, coût estimé ${formatUsd(plan?.costUsd ?? 0)}, toutes portées. Les brouillons ne sont lus par aucun joueur tant qu'ils ne sont pas validés.`
                : "Tous les brouillons et textes relus à jour, toutes portées. Une traduction validée est lue aussitôt partout où la langue est ouverte : par les testeurs dans les sandboxes et, si la langue y est « Publique », par le public en production."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const action = confirm; setConfirm(null); void (action === "drafts" ? generate() : validateAll()); }}>
              {confirm === "drafts" ? "Générer" : "Tout valider"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

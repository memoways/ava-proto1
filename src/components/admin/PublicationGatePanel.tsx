import { useState } from "react";
import { AlertTriangle, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  LOCALE_ADMIN_NAMES,
  TRANSLATABLE_LOCALES,
  TRANSLATION_STATUS_LABELS,
  nonBlockingGapMessage,
  publicGateGapMessage,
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
 * today. Shown in Expérience › Langues and Admin › Alertes; never changes the status.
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
 * Expérience › Langues, bilan of the publication gate (lot M10b): for each
 * language, every scope read from the code, the settings of the environment and
 * `translations_global`. Replaces the manual count of the M10 inventory.
 */
export default function PublicationGatePanel({ reports, loading, onReload }: {
  reports: Record<TranslatableLocale, PublicationGateReport> | null;
  loading: boolean;
  onReload: () => void;
}) {
  const [locale, setLocale] = useState<TranslatableLocale>(TRANSLATABLE_LOCALES[0]);
  const report = reports?.[locale] ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> Porte de publication — bilan par portée</CardTitle>
        <CardDescription>
          Ce que la porte dirait aujourd'hui, recalculé depuis le catalogue des écrans, les répliques des personnages, les
          questions réglées dans cet environnement, les textes des vidéos et les traductions communes. <strong>Seuls les
          écrans bloquent « Publique »</strong> ; les autres portées sont signalées sans bloquer, en attendant la décision
          d'Ulrich. Rien n'est modifié ici.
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
    </Card>
  );
}

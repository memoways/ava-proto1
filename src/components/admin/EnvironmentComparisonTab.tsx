import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ENVIRONMENTS } from "@/services/environmentContext";
import {
  NATURE_LABELS,
  PROVENANCE_LABELS,
  sortForDisplay,
  unreadableEnvironments,
  type FieldClassification,
  type FieldComparison,
} from "@/services/environmentComparison";
import { readEnvironmentComparison, type EnvironmentComparisonRead } from "@/services/environmentComparisonReader";

const CLASSIFICATION_LABELS: Record<FieldClassification, string> = {
  different: "Différent",
  identical: "Identique partout",
  "own-by-nature": "Propre par nature",
};

const CLASSIFICATION_VARIANTS: Record<FieldClassification, "destructive" | "secondary" | "outline"> = {
  different: "destructive",
  identical: "secondary",
  "own-by-nature": "outline",
};

const environmentLabel = (id: string) => ENVIRONMENTS.find((environment) => environment.id === id)?.label ?? id;

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("fr-CH", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Admin › Mon compte › Comparer les environnements (S2 lot 1). Read-only: no write button, no save,
 * nothing changes a setting. Differences between environments are listed first.
 */
export default function EnvironmentComparisonTab() {
  const [read, setRead] = useState<EnvironmentComparisonRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    readEnvironmentComparison()
      .then(setRead)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const sorted = useMemo(() => (read ? sortForDisplay(read.comparison.fields) : []), [read]);
  const counts = useMemo(() => {
    const result: Record<FieldClassification, number> = { different: 0, identical: 0, "own-by-nature": 0 };
    for (const comparison of sorted) result[comparison.classification] += 1;
    return result;
  }, [sorted]);
  const unreadable = read ? unreadableEnvironments(read.comparison.coverage) : [];
  const environments = read?.comparison.coverage ?? [];

  return (
    <div className="space-y-4" data-testid="environment-comparison">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Comparer les environnements</CardTitle>
            <CardDescription>
              Lecture seule. Pour la production et chaque sandbox : la valeur qui s'applique, d'où elle vient (défaut du
              code, production, la sandbox elle-même ou la version d'orchestration publiée), et si elle diffère. Rien ici
              ne modifie un réglage : pour changer une valeur, ouvrir l'onglet du réglage dans l'environnement voulu.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} aria-label="Relire les réglages">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            <span className="ml-2">Relire</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {read && (
            <p className="text-muted-foreground">
              Lu le {formatDate(read.readAt)} · dernier réglage modifié le {formatDate(read.latestUpdate)} ·{" "}
              <strong className="text-foreground">{counts.different}</strong> différents,{" "}
              <strong className="text-foreground">{counts.identical}</strong> identiques,{" "}
              <strong className="text-foreground">{counts["own-by-nature"]}</strong> propres par nature (sortie, appareil,
              langue, base d'évaluation).
            </p>
          )}
          <p className="text-muted-foreground">
            ⚠ signale un champ absent de la ligne de la sandbox mais présent en production : l'écran applique la règle
            commune (production ← sandbox), mais la copie locale de l'appel garde la ligne de la sandbox entière et y lit
            le défaut du code (valeur indiquée).
          </p>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Lecture impossible</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {unreadable.length > 0 && (
        <Alert variant="destructive" data-testid="environment-comparison-unreadable">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Aucune donnée lue pour {unreadable.map(environmentLabel).join(", ")}</AlertTitle>
          <AlertDescription>
            Ni réglage ni version publiée : soit l'environnement n'a rien enregistré, soit la lecture est bloquée par les
            droits (une lecture refusée rend zéro ligne sans erreur). Les valeurs affichées pour ces colonnes sont les
            défauts ou la production, pas une lecture confirmée.
          </AlertDescription>
        </Alert>
      )}

      {read && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[220px]">Réglage</TableHead>
                    <TableHead className="min-w-[110px]">Statut</TableHead>
                    {environments.map((coverage) => (
                      <TableHead key={coverage.environmentId} className="min-w-[150px]">
                        <div>{environmentLabel(coverage.environmentId)}</div>
                        <div className="text-xs font-normal text-muted-foreground">
                          orchestration {coverage.publishedVersion === null ? "non publiée" : `n° ${coverage.publishedVersion}`}
                        </div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((comparison) => <ComparisonRow key={comparison.field.id} comparison={comparison} />)}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {loading && !read && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Lecture des cinq environnements…
        </div>
      )}
    </div>
  );
}

function ComparisonRow({ comparison }: { comparison: FieldComparison }) {
  const { field, values, classification } = comparison;
  const source = field.source.kind === "setting"
    ? `${field.source.key} › ${field.source.path.join(".")}`
    : `orchestration publiée › ${field.source.path.join(".")}`;
  return (
    <TableRow data-classification={classification} data-field={field.id}>
      <TableCell className="align-top">
        <div className="font-medium">{field.label}</div>
        <div className="text-xs text-muted-foreground">{field.domain} · {field.effect}</div>
        <div className="font-mono text-[11px] text-muted-foreground">{source}</div>
      </TableCell>
      <TableCell className="align-top">
        <Badge variant={CLASSIFICATION_VARIANTS[classification]}>{CLASSIFICATION_LABELS[classification]}</Badge>
        {classification === "own-by-nature" && (
          <div className="mt-1 text-xs text-muted-foreground">{NATURE_LABELS[field.nature]}</div>
        )}
      </TableCell>
      {values.map((entry) => (
        <TableCell key={entry.environmentId} className="align-top">
          <div className="break-words">{entry.display}</div>
          <div className="text-xs text-muted-foreground">
            {PROVENANCE_LABELS[entry.provenance]}
            {entry.provenance === "published-version" && entry.versionNumber !== null ? ` n° ${entry.versionNumber}` : ""}
          </div>
          {entry.callCopyDisplay !== null && (
            <div className="text-xs text-amber-600 dark:text-amber-400" title="Copie locale de l'appel : ligne de la sandbox entière">
              ⚠ copie de l'appel : {entry.callCopyDisplay}
            </div>
          )}
        </TableCell>
      ))}
    </TableRow>
  );
}

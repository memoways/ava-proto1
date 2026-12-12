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
  type ComparedFieldDefinition,
  type FieldClassification,
  type FieldComparison,
} from "@/services/environmentComparison";
import { isOffReference, type ReferenceGroup, type ReferenceReport } from "@/services/environmentReference";
import { readEnvironmentComparison, type EnvironmentComparisonRead } from "@/services/environmentComparisonReader";

const CLASSIFICATION_LABELS: Record<FieldClassification, string> = {
  different: "Différent",
  identical: "Identique partout",
  exception: "Exception voulue",
};

const CLASSIFICATION_VARIANTS: Record<FieldClassification, "destructive" | "secondary" | "outline"> = {
  different: "destructive",
  identical: "secondary",
  exception: "outline",
};

const OFF_REFERENCE_CELL = "bg-destructive/10 text-destructive";

const environmentLabel = (id: string) => ENVIRONMENTS.find((environment) => environment.id === id)?.label ?? id;

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("fr-CH", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Admin › Diffusion › Comparer les environnements (S2 lots 1 and 3). Read-only: no write button, no save,
 * nothing changes a setting. Every value off the frozen reference is red.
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
    const result: Record<FieldClassification, number> = { different: 0, identical: 0, exception: 0 };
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
              code, production, la sandbox elle-même ou la version d'orchestration publiée), et si elle diffère. En
              rouge : tout ce qui n'est plus égal à la référence figée (sandbox-ulrich, 8 décembre), Ulrich compris. Rien ici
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
              <strong className="text-foreground">{counts.different}</strong> différent{counts.different > 1 ? "s" : ""},{" "}
              <strong className="text-foreground">{counts.identical}</strong> identiques,{" "}
              <strong className="text-foreground">{counts.exception}</strong> exception{counts.exception > 1 ? "s" : ""}{" "}
              voulue{counts.exception > 1 ? "s" : ""} parmi les réglages vus ou entendus.
            </p>
          )}
          <p className="text-muted-foreground">
            ⚠ signale un champ absent de la ligne de la sandbox mais présent en production : l'écran applique la règle
            commune (production ← sandbox), mais la copie locale de l'appel garde la ligne de la sandbox entière et y lit
            le défaut du code (valeur indiquée).
          </p>
          <p className="text-muted-foreground">
            Traductions : un seul jeu pour tous les environnements (table commune), rien à comparer. Seule l'ouverture
            d'une langue est propre à chaque environnement (<span className="font-mono">ava_locale_settings</span>).
            Non comparés : secrets, mot de passe public, facturation, historiques, atelier de test texte vers voix, sessions,
            télémétrie, invitations.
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

      {read && read.emptyTables.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Aucune ligne lue : {read.emptyTables.join(", ")}</AlertTitle>
          <AlertDescription>
            Table vide ou lecture bloquée par les droits : les écarts affichés pour ces données ne sont pas confirmés.
          </AlertDescription>
        </Alert>
      )}

      {read && <ReferenceCard report={read.reference} />}

      {read && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Réglages vus ou entendus par le joueur</CardTitle>
            <CardDescription>Valeur qui s'applique (défaut du code compris) et différences entre environnements.</CardDescription>
          </CardHeader>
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
                  {sorted.map((comparison) => (
                    <ComparisonRow key={comparison.field.id} comparison={comparison} reference={read.reference} />
                  ))}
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

function referenceLocation(source: ComparedFieldDefinition["source"]): [string, string] {
  return source.kind === "setting"
    ? [`setting:${source.key}`, source.path.join(".")]
    : ["orchestration", `config.${source.path.join(".")}`];
}

function ReferenceCard({ report }: { report: ReferenceReport }) {
  const [showAll, setShowAll] = useState(false);
  const total = report.environments.reduce((sum, entry) => sum + entry.anomalies, 0);
  const groups = report.groups
    .map((group) => ({
      ...group,
      rows: showAll ? group.rows : group.rows.filter((row) => row.cells.some((cell) => cell.status !== "same")),
    }))
    .filter((group) => group.rows.length > 0);

  return (
    <Card data-testid="reference-check">
      <CardHeader>
        <CardTitle className="text-base">Écarts à la référence figée du {formatDate(report.takenAt)}</CardTitle>
        <CardDescription>
          {report.fieldCount} champs comparés : réglages <span className="font-mono">ava_*</span>, personnages, copies des
          fiches, orchestration publiée. La référence ne garde que des empreintes : l'ancienne valeur n'est pas affichée.
          Exceptions voulues (état émotionnel, questions complémentaires) : montrées, jamais comptées.
        </CardDescription>
        <div className="flex flex-wrap gap-2 pt-2">
          {report.environments.map((entry) => (
            <Badge
              key={entry.environmentId}
              variant={entry.anomalies > 0 ? "destructive" : "secondary"}
              data-testid={`reference-count-${entry.environmentId}`}
            >
              {environmentLabel(entry.environmentId)} : {entry.anomalies} écart{entry.anomalies > 1 ? "s" : ""}
              {entry.exceptions > 0 ? ` · ${entry.exceptions} exception${entry.exceptions > 1 ? "s" : ""}` : ""}
            </Badge>
          ))}
        </div>
        <label className="flex items-center gap-2 pt-2 text-sm">
          <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
          Montrer aussi les champs identiques
        </label>
      </CardHeader>
      <CardContent className="p-0">
        {groups.length === 0 ? (
          <p className="px-6 pb-6 text-sm text-muted-foreground">Aucun champ ne s'écarte de la référence.</p>
        ) : (
          <>
            {total === 0 && (
              <p className="px-6 pb-3 text-sm text-muted-foreground">Seules des exceptions voulues s'écartent.</p>
            )}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[220px]">Champ</TableHead>
                    {report.environments.map((entry) => (
                      <TableHead key={entry.environmentId} className="min-w-[150px]">{environmentLabel(entry.environmentId)}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {groups.map((group) => <ReferenceRows key={group.id} group={group} />)}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ReferenceRows({ group }: { group: ReferenceGroup }) {
  return (
    <>
      <TableRow>
        <TableCell colSpan={1 + (group.rows[0]?.cells.length ?? 0)} className="bg-muted/50 font-medium">{group.title}</TableCell>
      </TableRow>
      {group.rows.map((row) => (
        <TableRow key={row.path} data-reference-path={`${group.id}|${row.path}`}>
          <TableCell className="align-top">
            <div className="break-all font-mono text-xs">{row.path}</div>
            {row.exception && <Badge variant="outline" className="mt-1">Exception voulue</Badge>}
          </TableCell>
          {row.cells.map((cell) => {
            const off = cell.status !== "same" && !row.exception;
            return (
              <TableCell
                key={cell.environmentId}
                className={`align-top text-xs ${off ? OFF_REFERENCE_CELL : ""}`}
                data-environment={cell.environmentId}
                data-off-reference={off || undefined}
              >
                <div className="break-words">{cell.display}</div>
                {off && (
                  <div className="font-medium">
                    {cell.status === "missing" ? "manque" : cell.status === "extra" ? "absent de la référence" : "différent"}
                  </div>
                )}
                {cell.inherited && <div className="text-muted-foreground">hérité de la production</div>}
              </TableCell>
            );
          })}
        </TableRow>
      ))}
    </>
  );
}

function ComparisonRow({ comparison, reference }: { comparison: FieldComparison; reference: ReferenceReport }) {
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
        {field.nature !== "experience" && (
          <div className="mt-1 text-xs text-muted-foreground">{NATURE_LABELS[field.nature]}</div>
        )}
      </TableCell>
      {values.map((entry) => {
        const off = isOffReference(reference, ...referenceLocation(field.source), entry.environmentId);
        return (
        <TableCell
          key={entry.environmentId}
          className={`align-top ${off ? OFF_REFERENCE_CELL : ""}`}
          data-environment={entry.environmentId}
          data-off-reference={off || undefined}
        >
          <div className="break-words">{entry.display}</div>
          {off && <div className="text-xs font-medium">différent de la référence</div>}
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
        );
      })}
    </TableRow>
  );
}

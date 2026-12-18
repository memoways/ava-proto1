import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { MissedCatalogVideo } from "@/services/cinematicMissedExplanation";
import { loadMissingTold, missingToldCsv, missingToldMarkdown, missingToldMoments, missingVideoLabel, type MissingToldReading } from "@/services/toldMomentMissing";

/** « Moments racontés sans image » (told moment, lot 4): which videos are missing, counted from the calls. Read only. */
export function ToldMomentMissingList({ days, reloadKey = 0, catalog, load = loadMissingTold }: {
  days: number;
  reloadKey?: number;
  catalog: readonly MissedCatalogVideo[];
  load?: typeof loadMissingTold;
}) {
  const [reading, setReading] = useState<MissingToldReading | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setReading(null);
    setError(null);
    setCopied(null);
    load({ sinceDays: days })
      .then((next) => { if (!cancelled) setReading(next); })
      .catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error ? cause.message : "lecture impossible"); });
    return () => { cancelled = true; };
  }, [days, reloadKey, load]);

  const rows = useMemo(() => reading ? missingToldMoments({ ...reading, catalog }) : [], [reading, catalog]);
  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`${label} copié.`);
    } catch {
      setCopied("Copie refusée par le navigateur.");
    }
  };

  return (
    <div className="space-y-2" data-testid="told-moment-missing">
      <h4 className="text-sm font-medium">Moments racontés sans image</h4>
      <p className="text-xs text-muted-foreground">
        Souvenirs reconnus pendant un appel alors qu'aucune vidéo ne pouvait être montrée, {days} derniers jours, tous les testeurs.
        Seulement les appels où « L'image suit le moment raconté » était allumé.
      </p>
      {error && <p role="alert" className="text-xs text-destructive">Journal illisible : {error}</p>}
      {!error && !reading && <p className="text-xs text-muted-foreground">Lecture du journal…</p>}
      {reading && rows.length === 0 && (
        <p className="text-xs text-muted-foreground">Aucun moment sans image sur cette période. Une lecture bloquée par les règles d'accès renvoie aussi zéro ligne, sans erreur.</p>
      )}
      {rows.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-left">
                <tr><th className="p-2">Personnage</th><th className="p-2">Souvenir</th><th className="p-2">Tours sans image</th><th className="p-2">Appels</th><th className="p-2">Vidéo</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.ref} className="border-t align-top">
                    <td className="p-2">{row.character}</td>
                    <td className="p-2"><span className="font-medium">{row.moment}</span> · {row.title ?? "titre illisible"}</td>
                    <td className="p-2 tabular-nums">{row.turns}</td>
                    <td className="p-2 tabular-nums">{row.calls}</td>
                    <td className="p-2">{missingVideoLabel(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => void copy("Tableau Markdown", missingToldMarkdown(rows, `${days} derniers jours`))}>Copier en Markdown</Button>
            <Button size="sm" variant="outline" onClick={() => void copy("Tableau CSV", missingToldCsv(rows))}>Copier en CSV</Button>
            {copied && <span role="status" className="text-xs text-muted-foreground">{copied}</span>}
          </div>
        </>
      )}
    </div>
  );
}

export default ToldMomentMissingList;

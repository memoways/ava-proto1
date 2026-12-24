import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNotionVideoSync } from "@/components/admin/video/useNotionVideoSync";

/** Notion import of the video catalogue: a pill of the panel header, its detail in a popover. */
export function NotionVideoSyncPill({ onSynced }: { onSynced: () => Promise<void> | void }) {
  const { history, last, syncing, runSync } = useNotionVideoSync(onSynced);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-left hover:bg-muted/40" data-testid="notion-video-sync-toggle">
          <RefreshCw aria-hidden className={`h-3.5 w-3.5 shrink-0 text-muted-foreground ${syncing ? "animate-spin" : ""}`} />
          <span className="text-sm font-medium">Synchronisation Notion</span>
          <span className="text-xs text-muted-foreground">
            {syncing
              ? "en cours…"
              : last
                ? `${new Date(last.at).toLocaleString("fr-FR")} · ${last.synced} en ligne`
                : "Aucun sync dans cet environnement"}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[70vh] w-[40rem] max-w-[90vw] space-y-2 overflow-y-auto p-3" data-testid="notion-video-sync">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="max-w-3xl text-[11px] leading-snug text-muted-foreground">
            Importe la base « 🎬 Vidéos AVA ». Seules les vidéos dont l'<strong>État</strong> est <em>En ligne</em> sont publiées ; les autres sont retirées.
          </p>
          <Button size="sm" onClick={runSync} disabled={syncing}>
            <RefreshCw className={`h-3 w-3 mr-1 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Synchronisation…" : "Synchroniser avec Notion"}
          </Button>
        </div>

        {last ? (
          <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
            <div className="rounded border px-2 py-1">
              <div className="text-[10px] uppercase text-muted-foreground">Dernier sync</div>
              <div>{new Date(last.at).toLocaleString("fr-FR")}</div>
            </div>
            <div className="rounded border px-2 py-1">
              <div className="text-[10px] uppercase text-muted-foreground">Vidéos en ligne</div>
              <div>{last.synced}</div>
            </div>
            <div className="rounded border px-2 py-1">
              <div className="text-[10px] uppercase text-muted-foreground">Ignorées (État ≠ En ligne)</div>
              <div>{last.skipped}</div>
            </div>
            <div className="rounded border px-2 py-1">
              <div className="text-[10px] uppercase text-muted-foreground">Média absent</div>
              <div>{last.missingMedia}</div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Aucun sync enregistré dans cet environnement.</p>
        )}

        {history.length > 0 && (
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-muted-foreground">3 derniers syncs</div>
            {history.map((run) => (
              <div key={run.at} className="space-y-0.5 border-t pt-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{new Date(run.at).toLocaleString("fr-FR")}</Badge>
                  <span>{run.synced} en ligne · {run.skipped} ignorée(s) · {Math.round(run.latencyMs / 100) / 10}s</span>
                </div>
                {run.added.length > 0 && (
                  <p className="text-muted-foreground">+ Ajoutées : {run.added.join(", ")}</p>
                )}
                {run.removed.length > 0 && (
                  <p className="text-muted-foreground">− Retirées : {run.removed.join(", ")}</p>
                )}
                {run.added.length === 0 && run.removed.length === 0 && (
                  <p className="italic text-muted-foreground/70">Aucun changement de catalogue</p>
                )}
                {run.errors.length > 0 && (
                  <p className="text-destructive">Erreurs : {run.errors.join(" · ")}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

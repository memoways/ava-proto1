import { useEffect } from "react";
import { MessageSquareQuote, RefreshCw, Save } from "lucide-react";
import { referenceReportTexts, referenceStatusText, useReferenceLines } from "@/components/admin/characters/useReferenceLines";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

/** Current admin: switch and synchronisation of the lines that show each character how to say it. */
export function ReferenceLinesPanel() {
  const { settings, setSettings, dirty, load, saving, save, status, statusError, syncing, report, sync } = useReferenceLines();
  useEffect(() => { void load(); }, [load]);

  return (
    <section className="space-y-3 rounded-lg border p-4" data-testid="reference-lines">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <MessageSquareQuote className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <h3 className="font-semibold">Répliques de référence</h3>
            <p className="text-xs text-muted-foreground">
              Montre au personnage, à chaque réponse, comment son auteur dirait les choses. Il s’inspire de la manière, sans reprendre les mots.
              Par personnage, en français seulement. Pris en compte au prochain appel.
            </p>
          </div>
        </div>
        <Button size="sm" onClick={() => void save()} disabled={saving || !dirty}>
          <Save className="mr-1 h-3.5 w-3.5" />Enregistrer
        </Button>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={settings.enabled} onCheckedChange={(enabled) => setSettings({ enabled })} aria-label="Montrer les répliques de référence au personnage" />
        Montrer les répliques de référence au personnage
      </label>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <Button size="sm" variant="outline" onClick={() => void sync()} disabled={syncing}>
          <RefreshCw className="mr-1 h-3.5 w-3.5" />Synchroniser les répliques
        </Button>
        <span role="status">{statusError ? `Répliques en place non lues (${statusError}).` : status ? referenceStatusText(status) : "Chargement…"}</span>
      </div>
      {report ? <ul className="space-y-1 text-xs">{referenceReportTexts(report).map((text) => <li key={text}>{text}</li>)}</ul> : null}
    </section>
  );
}

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useOldMeasures } from "@/components/admin/help/useOldMeasures";

export default function HallucinationMetricsTab() {
  const { metrics, lastTrace, loading, includeSandbox, setIncludeSandbox, load, totals, regenRate, fallbackRate } = useOldMeasures();

  return (
    <div className="max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">📈 Métriques anti-hallucination</h2>
          <p className="text-sm text-muted-foreground">
            Mesure des régénérations et fallbacks du validateur sur les 50 dernières sessions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={includeSandbox} onCheckedChange={setIncludeSandbox} /> Inclure les sandboxes
          </label>
          <Button onClick={() => void load()} disabled={loading} variant="outline" size="sm">
            {loading ? "Chargement…" : "Rafraîchir"}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 tablet-lg:grid-cols-4">
        <SummaryCard label="Tours analysés" value={totals.withTrace} hint={`${totals.turns} entrées brutes`} />
        <SummaryCard label="Régénérations" value={`${totals.regen} (${regenRate}%)`} hint="Tours avec retry" />
        <SummaryCard label="Fallbacks" value={`${totals.fallback} (${fallbackRate}%)`} hint="Réponse de prudence" tone={fallbackRate > 10 ? "danger" : "ok"} />
        <SummaryCard label="Sessions" value={metrics.length} hint="50 max" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dernier tour local</CardTitle>
          <CardDescription>Snapshot du validateur enregistré côté navigateur.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {!lastTrace && <p className="text-muted-foreground">Aucune trace locale. Joue un tour puis reviens ici.</p>}
          {lastTrace && (
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">status: {lastTrace.finalStatus}</Badge>
              <Badge variant="outline">tentatives: {lastTrace.attempts}</Badge>
              <Badge variant={lastTrace.regenerated ? "destructive" : "outline"}>
                régénéré: {lastTrace.regenerated ? "oui" : "non"}
              </Badge>
              <Badge variant="outline">rapports: {lastTrace.reports?.length || 0}</Badge>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Détail par session</CardTitle>
          <CardDescription>Sessions ayant des traces de validation persistées.</CardDescription>
        </CardHeader>
        <CardContent>
          {!metrics.length && <p className="text-sm text-muted-foreground">Aucune session.</p>}
          <div className="space-y-1 text-xs">
            {metrics
              .filter((m) => m.withTrace > 0)
              .slice(0, 30)
              .map((m) => (
                <div key={m.sessionId} className="grid grid-cols-3 tablet-lg:grid-cols-6 gap-2 rounded border p-2">
                  <span className="font-mono truncate col-span-2">{m.sessionId.slice(0, 8)}…</span>
                  <span>{m.startedAt ? new Date(m.startedAt).toLocaleString("fr-FR") : "—"}</span>
                  <span>tours: {m.withTrace}</span>
                  <span>regen: {m.regenerated}</span>
                  <span className={m.fallbacks ? "text-destructive font-semibold" : ""}>fallback: {m.fallbacks}</span>
                </div>
              ))}
            {metrics.every((m) => m.withTrace === 0) && (
              <p className="text-muted-foreground">
                Aucune session ne contient encore de trace de validation. Le tracking par session s'active quand l'orchestrator persiste la validation dans `conversation_log`.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryCard({ label, value, hint, tone = "ok" }: { label: string; value: string | number; hint?: string; tone?: "ok" | "danger" }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase text-muted-foreground">{label}</p>
        <p className={`text-2xl font-semibold ${tone === "danger" ? "text-destructive" : ""}`}>{value}</p>
        {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
      </CardContent>
    </Card>
  );
}

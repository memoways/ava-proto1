import { AlertTriangle, Clock3, RefreshCw, ShieldAlert, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { P95_TARGET_MS, localeLabel, useRecentAlerts } from "@/components/admin/alerts/useRecentAlerts";
import { PublicGateGapAlert } from "@/components/admin/PublicationGatePanel";
import { ALL_ALERT_LOCALES, type AlertLocaleFilter } from "@/services/alertsByLocale";

export default function AlertsTab() {
  const { localeFilter, setLocaleFilter, localeChoices, loading, load, gateGaps, byLocale, shown, failureSummary, metrics } = useRecentAlerts();
  const shownErrors = shown.errors;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Alertes — dernières 24 h</h2>
          <p className="text-sm text-muted-foreground">Signaux internes pour l'environnement actif.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Langue
            <select
              aria-label="Langue de session des alertes"
              className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
              value={localeFilter}
              onChange={(event) => setLocaleFilter(event.target.value as AlertLocaleFilter)}
            >
              <option value={ALL_ALERT_LOCALES}>Toutes</option>
              {localeChoices.map((locale) => <option key={locale} value={locale}>{localeLabel(locale)}</option>)}
            </select>
          </label>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Rafraîchir
          </Button>
        </div>
      </div>
      {gateGaps?.length ? (
        <div className="space-y-2" aria-label="Langues publiques sans porte">
          {gateGaps.map((gap) => <PublicGateGapAlert key={gap.locale} gap={gap} />)}
          <p className="text-xs text-muted-foreground">Détail : Diffusion › Langues, « Une langue peut-elle devenir publique ? ».</p>
        </div>
      ) : null}
      <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
        <MetricCard icon={ShieldAlert} label="Erreurs voix" value={shownErrors.length - metrics.scoreFailures} alert={shownErrors.length - metrics.scoreFailures > 0} />
        <MetricCard icon={AlertTriangle} label="Note proposée en échec" value={metrics.scoreFailures} alert={metrics.scoreFailures > 0} />
        <MetricCard icon={AlertTriangle} label="Modèle LLM indisponible" value={failureSummary.retired} alert={failureSummary.retired > 0} />
        <MetricCard icon={Waves} label="Fallbacks" value={metrics.fallbacks} alert={metrics.fallbacks >= 3} />
        <MetricCard icon={Clock3} label="p95 latence" value={metrics.p95 === null ? "—" : `${metrics.p95} ms`} alert={(metrics.p95 ?? 0) > P95_TARGET_MS} />
        <MetricCard icon={AlertTriangle} label="Budgets LLM" value={metrics.budgetWarnings} alert={metrics.budgetWarnings > 0} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Par langue de session</CardTitle>
          <CardDescription>
            Langue notée dans l'événement (depuis le lot M1), sinon celle de sa session des dernières 24 h ; « Inconnue » sinon.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {byLocale.length === 0 && !loading ? <p className="text-sm text-muted-foreground">Aucun signal dans la fenêtre.</p> : null}
          {byLocale.length > 0 ? (
            <table className="w-full text-sm" aria-label="Alertes par langue de session">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-1 font-medium">Langue</th>
                  <th className="py-1 font-medium">Sessions</th>
                  <th className="py-1 font-medium">Erreurs voix</th>
                  <th className="py-1 font-medium">Pannes par fournisseur</th>
                  <th className="py-1 font-medium">Fallbacks</th>
                  <th className="py-1 font-medium">Tours critiques</th>
                  <th className="py-1 font-medium">p95</th>
                  <th className="py-1 font-medium">Modèle en échec</th>
                </tr>
              </thead>
              <tbody>
                {byLocale.map((line) => (
                  <tr key={line.locale} className="border-b">
                    <td className="py-1">{localeLabel(line.locale)}</td>
                    <td className="py-1">{line.sessions}</td>
                    <td className="py-1">{line.voiceErrors}</td>
                    <td className="py-1">{line.providers.length ? line.providers.map((item) => `${item.provider} ${item.count}`).join(" · ") : "—"}</td>
                    <td className="py-1">{line.fallbacks}</td>
                    <td className="py-1">{line.criticalTurns}</td>
                    <td className="py-1">{line.p95Ms === null ? "—" : `${line.p95Ms} ms`}</td>
                    <td className="py-1">{line.llmFailures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Erreurs récentes</CardTitle>
          <CardDescription>{metrics.criticalTurns} tour(s) critique(s) ou échoué(s), objectif p95 ≤ 2 s.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {shownErrors.slice(0, 15).map((error) => (
            <div key={error.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm">
              <span>{error.component} · {error.error_type}{error.provider ? ` · ${error.provider}` : ""}</span>
              <span className="text-xs text-muted-foreground">{new Date(error.created_at).toLocaleString("fr-CH")}</span>
            </div>
          ))}
          {!loading && shownErrors.length === 0 ? <p className="text-sm text-muted-foreground">Aucune erreur voix récente.</p> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appels de modèle en échec</CardTitle>
          <CardDescription>
            Lus dans le journal des appels LLM (sessions des dernières 24 h). Un modèle retiré d'OpenRouter répond 404 : changer le modèle du réglage concerné.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {failureSummary.groups.slice(0, 12).map((group) => (
            <div key={`${group.feature}|${group.model}|${group.retiredModel}`} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm">
              <span>
                {group.feature} · {group.model}
                {group.retiredModel ? <strong className="ml-2 text-destructive">modèle retiré (404)</strong> : null}
              </span>
              <span className="text-xs text-muted-foreground">{group.count} échec(s) · {group.lastMessage}</span>
            </div>
          ))}
          {!loading && failureSummary.groups.length === 0 ? <p className="text-sm text-muted-foreground">Aucun appel de modèle en échec.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, alert }: {
  icon: typeof AlertTriangle;
  label: string;
  value: string | number;
  alert: boolean;
}) {
  return (
    <Card className={alert ? "border-amber-500/50" : ""}>
      <CardHeader className="pb-2">
        <CardDescription className="flex items-center gap-2"><Icon className="h-4 w-4" /> {label}</CardDescription>
        <CardTitle>{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

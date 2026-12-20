import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Clock3, RefreshCw, ShieldAlert, Waves } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { QUESTIONNAIRE_SCORE_ERROR_PREFIX } from "@/services/conversationalScoreInferenceClient";
import { summarizeLlmFailures, type LlmFailureRow } from "@/services/llmFailureSummary";
import {
  ALL_ALERT_LOCALES, filterRowsByLocale, p95, sessionLocaleMap, summarizeAlertsByLocale,
  type AlertLocaleFilter,
} from "@/services/alertsByLocale";
import { LOCALE_ADMIN_NAMES, UNKNOWN_LOCALE, isLocale } from "@/services/locale/locales";
import { loadLocaleSettingsFromDB } from "@/services/locale/settings";
import { publicGateGaps, publicationGateReports, type PublicGateGap } from "@/services/locale/publicationGate";
import { loadPublicationGateInputs } from "@/services/publicationGateSources";
import { PublicGateGapAlert } from "@/components/admin/PublicationGatePanel";

interface VoiceErrorRow {
  id: string;
  created_at: string;
  component: string;
  error_type: string;
  provider: string | null;
  session_id: string | null;
  metadata_json: Record<string, unknown> | null;
}

interface TurnEventRow {
  severity: string | null;
  session_id: string | null;
  metadata_json: { had_fallback?: boolean; locale?: unknown } | null;
}

interface LatencyRow {
  t_turn_total_ms: number | null;
  session_id: string | null;
  metadata_json: Record<string, unknown> | null;
}

interface SessionRow {
  id: string;
  locale?: unknown;
}

type LocatedLlmFailureRow = LlmFailureRow & { session_id: string | null };

function localeLabel(locale: string): string {
  if (locale === UNKNOWN_LOCALE) return "Inconnue";
  return isLocale(locale) ? LOCALE_ADMIN_NAMES[locale] : locale;
}

interface LlmUsageRow {
  total_tokens: number | null;
  model: string;
  session_id: string | null;
}

const P95_TARGET_MS = 2_000;
const LLM_BUDGET_WARNING_TOKENS = 12_000;

export default function AlertsTab() {
  const { environmentId } = useAdminEnvironment();
  const [errors, setErrors] = useState<VoiceErrorRow[]>([]);
  const [turns, setTurns] = useState<TurnEventRow[]>([]);
  const [latencies, setLatencies] = useState<LatencyRow[]>([]);
  const [usage, setUsage] = useState<LlmUsageRow[]>([]);
  const [llmFailures, setLlmFailures] = useState<LocatedLlmFailureRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [localeFilter, setLocaleFilter] = useState<AlertLocaleFilter>(ALL_ALERT_LOCALES);
  const [loading, setLoading] = useState(false);
  // Lot M10b: a language « Publique » here whose publication gate would refuse it today.
  const [gateGaps, setGateGaps] = useState<PublicGateGap[] | null>(null);

  const loadGate = useCallback(async () => {
    try {
      const [settings, inputs] = await Promise.all([loadLocaleSettingsFromDB(), loadPublicationGateInputs()]);
      setGateGaps(publicGateGaps(settings, publicationGateReports(inputs)));
    } catch (error) {
      console.warn("[alertes] Porte de publication illisible", error);
      setGateGaps(null);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    void loadGate();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1_000).toISOString();
    // Session language (lot M1); before its column is readable, sessions read « Inconnue ».
    const readSessions = (columns: string) => supabase
      .from("sessions")
      .select(columns)
      .eq("environment_id", environmentId)
      .gte("started_at", since);
    const withLocale = await readSessions("id,locale");
    const sessionRows = (withLocale.error ? (await readSessions("id")).data : withLocale.data) as unknown as SessionRow[] | null;
    const sessionIds = (sessionRows ?? []).map((row) => row.id);
    const [errorResult, turnResult, latencyResult, usageResult, failureResult] = await Promise.all([
      supabase.from("voice_error_events" as never)
        .select("id,created_at,component,error_type,provider,session_id,metadata_json")
        .eq("environment_id", environmentId).gte("created_at", since)
        .order("created_at", { ascending: false }).limit(50),
      supabase.from("voice_turn_events" as never)
        .select("severity,session_id,metadata_json")
        .eq("environment_id", environmentId).gte("created_at", since).limit(500),
      supabase.from("turn_latencies" as never)
        .select("t_turn_total_ms,session_id,metadata_json")
        .eq("environment_id", environmentId).gte("created_at", since).limit(500),
      sessionIds.length > 0
        ? supabase.from("llm_usage").select("total_tokens,model,session_id").in("session_id", sessionIds).gte("created_at", since).limit(500)
        : Promise.resolve({ data: [] as LlmUsageRow[] }),
      sessionIds.length > 0
        ? supabase.from("llm_usage").select("feature_key,model,error_message,session_id").eq("status", "error").in("session_id", sessionIds).gte("created_at", since).limit(1000)
        : Promise.resolve({ data: [] as LocatedLlmFailureRow[] }),
    ]);
    setErrors((errorResult.data ?? []) as VoiceErrorRow[]);
    setTurns((turnResult.data ?? []) as TurnEventRow[]);
    setLatencies((latencyResult.data ?? []) as LatencyRow[]);
    setUsage((usageResult.data ?? []) as LlmUsageRow[]);
    setLlmFailures((failureResult.data ?? []) as LocatedLlmFailureRow[]);
    setSessions(sessionRows ?? []);
    setLoading(false);
  }, [environmentId, loadGate]);

  useEffect(() => { void load(); }, [load]);

  // Language of the session (lot M10): every card and list below reads the chosen language.
  const sessionLocales = useMemo(() => sessionLocaleMap(sessions), [sessions]);
  const byLocale = useMemo(() => summarizeAlertsByLocale(
    { sessions, voiceErrors: errors, turns, latencies, llmFailures },
    QUESTIONNAIRE_SCORE_ERROR_PREFIX,
  ), [errors, latencies, llmFailures, sessions, turns]);
  const shown = useMemo(() => ({
    errors: filterRowsByLocale(errors, localeFilter, sessionLocales),
    turns: filterRowsByLocale(turns, localeFilter, sessionLocales),
    latencies: filterRowsByLocale(latencies, localeFilter, sessionLocales),
    usage: filterRowsByLocale(usage, localeFilter, sessionLocales),
    llmFailures: filterRowsByLocale(llmFailures, localeFilter, sessionLocales),
  }), [errors, latencies, llmFailures, localeFilter, sessionLocales, turns, usage]);
  const failureSummary = useMemo(() => summarizeLlmFailures(shown.llmFailures), [shown.llmFailures]);
  const metrics = useMemo(() => ({
    p95: p95(shown.latencies.map((row) => row.t_turn_total_ms)),
    scoreFailures: shown.errors.filter((error) => error.error_type.startsWith(QUESTIONNAIRE_SCORE_ERROR_PREFIX)).length,
    fallbacks: shown.turns.filter((turn) => turn.metadata_json?.had_fallback === true).length,
    criticalTurns: shown.turns.filter((turn) => turn.severity === "critical" || turn.severity === "failed").length,
    budgetWarnings: shown.usage.filter((row) => (row.total_tokens ?? 0) >= LLM_BUDGET_WARNING_TOKENS).length,
  }), [shown]);
  const localeChoices = useMemo(() => byLocale.map((line) => line.locale), [byLocale]);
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

/**
 * Voice Usage / Consommation Voix — monitoring multi-providers TTS.
 *
 * Lit `audio_latencies` (direction = 'out') et agrège par provider depuis
 * `metadata_json` (provider, status_code, error_type, error_message) renseigné
 * par la façade TTS (src/services/tts/index.ts).
 *
 * Read-only — n'impacte pas le pipeline voix.
 */

import PeriodCostLines from "@/components/admin/PeriodCostLines";
import ServicePlanBoard from "@/components/admin/ServicePlanBoard";
import UsageRangeBar from "@/components/admin/UsageRangeBar";
import { fmtDate, fmtMs, VOICE_VIDEO_RANGES } from "@/components/admin/costs/usageFigures";
import { useVoiceUsage } from "@/components/admin/costs/useVoiceUsage";
import { formatUsd } from "@/services/servicePlans";

export default function VoiceUsageTab() {
  const {
    loading, period, setPeriod, includeSandbox, setIncludeSandbox, serviceId, setServiceId, setPlans, loadData, loadPlanUsage,
    shownStats, totalReqs, totalErrors, globalErrorRate, totalChars, recentErrors,
  } = useVoiceUsage();

  return (
    <div className="space-y-6">
      <ServicePlanBoard family="voice" serviceId={serviceId} onServiceId={setServiceId} loadUsage={loadPlanUsage} onReady={setPlans} />
      <UsageRangeBar
        value={period}
        options={VOICE_VIDEO_RANGES}
        onChange={setPeriod}
        includeSandbox={includeSandbox}
        onIncludeSandbox={setIncludeSandbox}
        onRefresh={loadData}
        refreshing={loading}
      />
      <p className="text-sm font-medium">Tous les services en cours</p>
      {/* Header KPIs */}
      <div className="grid grid-cols-2 tablet:grid-cols-3 tablet-lg:grid-cols-5 gap-3">
        <KPI label="Requêtes (période)" value={String(totalReqs)} />
        <KPI label="Erreurs" value={String(totalErrors)} tone={totalErrors > 0 ? "warn" : "ok"} />
        <KPI
          label="Taux d'erreur global"
          value={`${globalErrorRate.toFixed(1)}%`}
          tone={globalErrorRate > 10 ? "err" : globalErrorRate > 2 ? "warn" : "ok"}
        />
        <KPI label="Providers actifs" value={String(shownStats.filter((provider) => provider.total > 0).length)} />
        <KPI label="Caractères TTS" value={totalChars.toLocaleString("fr-CH")} />
      </div>

      {/* Alerte taux d'erreur */}
      {globalErrorRate > 10 && totalReqs >= 10 && (
        <div className="border border-destructive/40 bg-destructive/10 rounded-lg p-3 text-sm">
          ⚠️ Taux d'erreur global supérieur à 10% sur la période sélectionnée — vérifie les clés API et quotas.
        </div>
      )}

      {/* Provider cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {shownStats.map((s) => (
          <div key={s.id} className="border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{s.label}</h3>
              <span className="text-xs px-2 py-0.5 rounded bg-muted/50 font-mono">{s.id}</span>
            </div>
            {s.reading && s.service && <PeriodCostLines reading={s.reading} service={s.service} />}

            {s.total === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun appel sur la période.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <Mini label="Req." value={String(s.total)} />
                  <Mini label="Succès" value={`${s.success}`} tone="ok" />
                  <Mini label="Erreurs" value={`${s.errors}`} tone={s.errors > 0 ? "err" : "ok"} />
                </div>
                <div className="text-xs text-muted-foreground">
                  Taux succès : <span className="font-semibold text-foreground">{s.successRate?.toFixed(1)}%</span>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Latence first-byte</p>
                  <div className="flex justify-between text-sm font-mono">
                    <span>p50 {fmtMs(s.fbP50)}</span>
                    <span>p95 {fmtMs(s.fbP95)}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Latence totale</p>
                  <div className="flex justify-between text-sm font-mono">
                    <span>p50 {fmtMs(s.totalP50)}</span>
                    <span>p95 {fmtMs(s.totalP95)}</span>
                  </div>
                </div>

                {!s.reading && (
                  <div className="space-y-1 border-t border-border/40 pt-2">
                    <div className="flex justify-between text-sm font-mono">
                      <span>{s.charsSuccess.toLocaleString("fr-CH")} caractères</span>
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Codes HTTP</p>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(s.codeCounts)
                      .sort(([a], [b]) => Number(a) - Number(b))
                      .map(([code, count]) => (
                        <span
                          key={code}
                          className={`text-xs px-2 py-0.5 rounded font-mono ${
                            code === "200"
                              ? "bg-emerald-500/10 text-emerald-400"
                              : code === "401" || code === "403"
                              ? "bg-red-500/10 text-red-400"
                              : code === "429"
                              ? "bg-amber-500/10 text-amber-400"
                              : "bg-muted/50"
                          }`}
                        >
                          {code} × {count}
                        </span>
                      ))}
                  </div>
                </div>

                {Object.keys(s.errorTypeCounts).length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Types d'erreur</p>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(s.errorTypeCounts).map(([t, c]) => (
                        <span key={t} className="text-xs px-2 py-0.5 rounded bg-red-500/10 text-red-400">
                          {t} × {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {s.lastError && (
                  <div className="text-xs border-t border-border/40 pt-2 text-muted-foreground">
                    <span className="font-semibold text-red-400">Dernière erreur :</span>{" "}
                    {fmtDate(s.lastError.when)}
                    {s.lastError.code ? ` · ${s.lastError.code}` : ""} — {String(s.lastError.message).slice(0, 120)}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Tableau comparatif */}
      <div className="overflow-x-auto border rounded-lg">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="text-left p-2 font-medium text-muted-foreground">Provider</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Req.</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Succès</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Erreurs</th>
              <th className="text-right p-2 font-medium text-muted-foreground">% succès</th>
              <th className="text-right p-2 font-medium text-muted-foreground">FB p50</th>
              <th className="text-right p-2 font-medium text-muted-foreground">FB p95</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Tot. p50</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Tot. p95</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Chars</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Coût réel</th>
            </tr>
          </thead>
          <tbody>
            {shownStats.map((s) => (
              <tr key={s.id} className="border-b hover:bg-accent/30">
                <td className="p-2 font-medium">{s.label}</td>
                <td className="p-2 text-right font-mono">{s.total}</td>
                <td className="p-2 text-right font-mono text-emerald-400">{s.success}</td>
                <td className="p-2 text-right font-mono text-red-400">{s.errors}</td>
                <td className="p-2 text-right font-mono">{s.successRate != null ? `${s.successRate.toFixed(1)}%` : "—"}</td>
                <td className="p-2 text-right font-mono">{fmtMs(s.fbP50)}</td>
                <td className="p-2 text-right font-mono">{fmtMs(s.fbP95)}</td>
                <td className="p-2 text-right font-mono">{fmtMs(s.totalP50)}</td>
                <td className="p-2 text-right font-mono">{fmtMs(s.totalP95)}</td>
                <td className="p-2 text-right font-mono">{s.charsTotal.toLocaleString("fr-CH")}</td>
                <td className="p-2 text-right font-mono text-amber-400">{s.reading?.totalUsd == null ? "—" : formatUsd(s.reading.totalUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Erreurs récentes */}
      <div>
        <h3 className="text-sm font-semibold mb-2 text-muted-foreground">Erreurs récentes</h3>
        <div className="overflow-x-auto border rounded-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-2 font-medium text-muted-foreground">Date</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Provider</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Type</th>
                <th className="text-right p-2 font-medium text-muted-foreground">HTTP</th>
                <th className="text-right p-2 font-medium text-muted-foreground">Latence</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Message</th>
              </tr>
            </thead>
            <tbody>
              {recentErrors.map((r) => (
                <tr key={r.id} className="border-b hover:bg-accent/30">
                  <td className="p-2 text-xs whitespace-nowrap">{fmtDate(r.created_at)}</td>
                  <td className="p-2 text-xs font-mono">{r.metadata_json?.provider || "—"}</td>
                  <td className="p-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-red-500/10 text-red-400">
                      {r.metadata_json?.error_type || "unknown"}
                    </span>
                  </td>
                  <td className="p-2 text-xs text-right font-mono">{r.metadata_json?.status_code ?? "—"}</td>
                  <td className="p-2 text-xs text-right font-mono">{fmtMs(r.t_tts_total_ms)}</td>
                  <td className="p-2 text-xs text-muted-foreground max-w-[420px] truncate">
                    {r.metadata_json?.error_message || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {recentErrors.length === 0 && (
            <p className="p-4 text-muted-foreground text-sm text-center">Aucune erreur sur la période</p>
          )}
        </div>
      </div>
    </div>
  );
}

function KPI({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" | "err" }) {
  const toneClass =
    tone === "err" ? "text-red-400" : tone === "warn" ? "text-amber-400" : tone === "ok" ? "text-emerald-400" : "";
  return (
    <div className="border rounded-lg p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold ${toneClass}`}>{value}</p>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: "ok" | "err" }) {
  const toneClass = tone === "err" ? "text-red-400" : tone === "ok" ? "text-emerald-400" : "";
  return (
    <div className="border border-border/40 rounded p-2">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className={`text-sm font-bold ${toneClass}`}>{value}</p>
    </div>
  );
}

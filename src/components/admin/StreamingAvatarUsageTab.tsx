/**
 * Consommation Streaming Avatar — monitoring multi-providers (HeyGen, Tavus, Anam, LemonSlice).
 *
 * Lit la table `sessions` (colonnes `streaming_avatar_*`, `output_mode`,
 * `duration_seconds`) et agrège par fournisseur : volumétrie, latences de
 * connexion / première image / première parole, taux de repli TTS et coût
 * estimé aux tarifs publics indicatifs.
 *
 * Read-only — n'impacte pas le pipeline temps réel.
 */

import PeriodCostLines from "@/components/admin/PeriodCostLines";
import ServicePlanBoard from "@/components/admin/ServicePlanBoard";
import UsageRangeBar from "@/components/admin/UsageRangeBar";
import { fmtDate, fmtMinutes, fmtMs, VOICE_VIDEO_RANGES } from "@/components/admin/costs/usageFigures";
import { sessionSeconds, useAvatarUsage } from "@/components/admin/costs/useAvatarUsage";

export default function StreamingAvatarUsageTab() {
  const {
    loading, period, setPeriod, includeSandbox, setIncludeSandbox, serviceId, setServiceId, setPlans, loadData, loadPlanUsage,
    shownStats, totalSessions, totalFallbacks, fallbackRate, totalSeconds, activeProviders, recentSessions,
  } = useAvatarUsage();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Consommation Streaming Avatar</h2>
          <p className="text-sm text-muted-foreground">
            Métriques des services vidéo temps réel (HeyGen, Tavus, Anam, LemonSlice, Nuance) : connexion,
            première image, première parole, replis TTS et coût estimé.
          </p>
        </div>
      </div>
      <ServicePlanBoard family="video" serviceId={serviceId} onServiceId={setServiceId} loadUsage={loadPlanUsage} onReady={setPlans} />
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
      <div className="grid grid-cols-2 tablet:grid-cols-3 tablet-lg:grid-cols-5 gap-3">
        <KPI label="Sessions avatar" value={String(totalSessions)} />
        <KPI label="Replis TTS" value={String(totalFallbacks)} tone={totalFallbacks > 0 ? "warn" : "ok"} />
        <KPI
          label="Taux de repli"
          value={`${fallbackRate.toFixed(1)}%`}
          tone={fallbackRate > 20 ? "err" : fallbackRate > 5 ? "warn" : "ok"}
        />
        <KPI label="Fournisseurs actifs" value={String(activeProviders)} />
        <KPI label="Minutes streamées" value={fmtMinutes(totalSeconds)} />
      </div>

      {fallbackRate > 20 && totalSessions >= 5 && (
        <div className="border border-destructive/40 bg-destructive/10 rounded-lg p-3 text-sm">
          ⚠️ Plus de 20% des sessions avatar sont retombées en mode TTS — vérifie les quotas et les identifiants du fournisseur actif.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {shownStats.map((s) => (
          <div key={s.id} className="border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{s.label}</h3>
              <span className="text-xs px-2 py-0.5 rounded bg-muted/50 font-mono">{s.id}</span>
            </div>
            {s.reading && s.service && <PeriodCostLines reading={s.reading} service={s.service} />}

            {s.total === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune session sur la période.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <Mini label="Sessions" value={String(s.total)} />
                  <Mini label="Vidéo OK" value={String(s.connected)} tone="ok" />
                  <Mini label="Replis" value={String(s.fallbacks)} tone={s.fallbacks > 0 ? "err" : "ok"} />
                </div>
                <div className="text-xs text-muted-foreground">
                  Taux vidéo : <span className="font-semibold text-foreground">{s.successRate?.toFixed(1)}%</span>
                </div>

                <Metric label="Connexion" p50={s.connectP50} p95={s.connectP95} />
                <Metric label="Première image" p50={s.frameP50} p95={s.frameP95} />
                <Metric label="Première parole" p50={s.speechP50} p95={s.speechP95} />

                {!s.reading && (
                  <div className="border-t pt-2 flex justify-between text-xs">
                    <span className="text-muted-foreground">Minutes consommées</span>
                    <span className="font-mono">{fmtMinutes(s.seconds)}</span>
                  </div>
                )}

                {Object.keys(s.fallbackReasons).length > 0 && (
                  <div className="text-[11px] space-y-0.5">
                    <p className="text-muted-foreground">Motifs de repli</p>
                    {Object.entries(s.fallbackReasons).map(([reason, count]) => (
                      <div key={reason} className="flex justify-between gap-2">
                        <span className="truncate font-mono">{reason}</span>
                        <span>{count}</span>
                      </div>
                    ))}
                  </div>
                )}

                {s.lastFallback && (
                  <p className="text-[11px] text-muted-foreground">
                    Dernier repli : {fmtDate(s.lastFallback.when)} — {s.lastFallback.reason}
                  </p>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      <div className="border rounded-lg overflow-hidden">
        <div className="px-4 py-2 border-b bg-muted/30 text-sm font-medium">
          Sessions récentes ({recentSessions.length})
        </div>
        {recentSessions.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Aucune session avatar sur la période.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/20 text-muted-foreground">
                <tr>
                  <th className="text-left px-3 py-2">Date</th>
                  <th className="text-left px-3 py-2">Fournisseur</th>
                  <th className="text-left px-3 py-2">Mode</th>
                  <th className="text-right px-3 py-2">Connexion</th>
                  <th className="text-right px-3 py-2">1re image</th>
                  <th className="text-right px-3 py-2">1re parole</th>
                  <th className="text-right px-3 py-2">Durée</th>
                  <th className="text-left px-3 py-2">Repli</th>
                </tr>
              </thead>
              <tbody>
                {recentSessions.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.started_at)}</td>
                    <td className="px-3 py-2 font-mono">{r.streaming_avatar_provider ?? "—"}</td>
                    <td className="px-3 py-2">{r.output_mode ?? "—"}</td>
                    <td className="px-3 py-2 text-right font-mono">{fmtMs(r.streaming_avatar_connect_ms)}</td>
                    <td className="px-3 py-2 text-right font-mono">{fmtMs(r.streaming_avatar_first_frame_ms)}</td>
                    <td className="px-3 py-2 text-right font-mono">{fmtMs(r.streaming_avatar_first_speech_ms)}</td>
                    <td className="px-3 py-2 text-right font-mono">{fmtMinutes(sessionSeconds(r))}</td>
                    <td className="px-3 py-2 text-destructive">{r.streaming_avatar_fallback_reason ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ label, p50, p95 }: { label: string; p50: number | null; p95: number | null }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="flex justify-between text-sm font-mono">
        <span>p50 {fmtMs(p50)}</span>
        <span>p95 {fmtMs(p95)}</span>
      </div>
    </div>
  );
}

function KPI({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" | "err" }) {
  const toneClass =
    tone === "err" ? "text-destructive" : tone === "warn" ? "text-amber-500" : tone === "ok" ? "text-emerald-500" : "";
  return (
    <div className="border rounded-lg p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: "ok" | "err" }) {
  const toneClass = tone === "err" ? "text-destructive" : tone === "ok" ? "text-emerald-500" : "";
  return (
    <div className="rounded bg-muted/30 py-1">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className={`text-sm font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

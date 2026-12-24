import { fmtDate, fmtMinutes, fmtMs, VOICE_VIDEO_RANGES } from "@/components/admin/costs/usageFigures";
import { avatarServiceLabel, sessionSeconds, useAvatarUsage } from "@/components/admin/costs/useAvatarUsage";
import { useServicePlans } from "@/components/admin/costs/useServicePlans";
import { Fold } from "@/components/adminV2/Levels";
import { Stat } from "@/components/adminV2/Stat";
import { CostBar, ReadingNotice, ServiceSelect } from "./CostBar";
import { figure, plansState, readingState, words } from "./costWords";
import { PlanBlock } from "./PlanBlock";
import { CostAnswers, Line, Percentiles, ServiceCards } from "./ServiceCosts";

/** « Avatars vidéo »: what the live video cost over the period, service by service. */
export default function AvatarCostsPage() {
  const usage = useAvatarUsage();
  const plans = useServicePlans({ family: "video", loadUsage: usage.loadPlanUsage, onReady: usage.setPlans, strict: true });
  const { shownStats, stoppedStats, totalSessions, totalFallbacks, fallbackRate, totalSeconds, activeProviders, recentSessions, reading, minimum, loading } = usage;
  const state = readingState(reading, usage.includeSandbox, loading);

  return (
    <div className="adm2-stack adm2-costs" data-testid="avatar-costs-page">
      <CostBar
        ranges={VOICE_VIDEO_RANGES}
        period={usage.period}
        onPeriod={usage.setPeriod}
        includeSandbox={usage.includeSandbox}
        onIncludeSandbox={usage.setIncludeSandbox}
        sandboxHelp="Change les sessions et les coûts de la période. Ce qui reste d’un forfait, et donc le dépassement, compte toujours les sandboxes."
        onRefresh={() => { void usage.loadData(); void plans.reload(); }}
        refreshing={loading || plans.loading}
      >
        <ServiceSelect services={plans.services} value={usage.serviceId} onChange={usage.setServiceId} />
      </CostBar>
      <ReadingNotice what="Consommation des avatars vidéo non chargée" reading={reading} state={state} loading={loading} />
      {state === "ready" && minimum ? <p className="adm2-notice">Trop de sessions pour tout lire : les plus anciennes de cette période manquent, les totaux sont des minimums.</p> : null}
      {state === "ready" && fallbackRate > 20 && totalSessions >= 5 ? (
        <p className="adm2-notice adm2-notice-bad" role="alert">Plus de 20 % des sessions avatar sont retombées sur la voix seule : vérifiez les quotas et les identifiants du service vidéo utilisé.</p>
      ) : null}

      <div className="adm2-stats">
        <CostAnswers
          state={state}
          plans={usage.plans}
          plansError={plans.error}
          stats={shownStats}
          minimum={minimum}
          wholeHistory={usage.period === "all"}
          snapshots={plans.snapshots.filter(({ service }) => usage.serviceId === "all" || service.id === usage.serviceId)}
          usageKnown={plans.known.usage}
        />
        <Stat
          label="Minutes streamées"
          value={figure(state, fmtMinutes(totalSeconds), minimum)}
          help="Durée des sessions, du début à la fin. La durée facturée par le service peut différer."
        />
        <Stat label="Sessions avatar" value={figure(state, String(totalSessions), minimum)} detail={state === "ready" ? `${words(activeProviders, "service")} ${activeProviders > 1 ? "utilisés" : "utilisé"}` : undefined} />
        <Stat
          label="Taux de repli"
          value={figure(state, `${fallbackRate.toFixed(1)}%`)}
          help="Sessions où la vidéo n’a pas marché et où la voix seule a pris le relais."
          detail={state === "ready" ? <>Replis TTS : {totalFallbacks}</> : undefined}
          state={state !== "ready" || totalSessions === 0 ? undefined : fallbackRate > 20 ? { tone: "bad", text: "Trop de replis" } : fallbackRate > 5 ? { tone: "watch", text: "À surveiller" } : { tone: "ok", text: "Normal" }}
        />
      </div>

      {state === "ready" ? (
        <>
          <ServiceCards title="Coût de chaque service vidéo" stats={shownStats} stopped={stoppedStats} all={usage.serviceId === "all"} plansRead={plansState(usage.plans, plans.error)} none="Aucune session sur la période.">
            {(provider) => (
              <>
                <ul className="adm2-lines">
                  <Line label="Sessions">{provider.total}</Line>
                  <Line label="Vidéo OK">{provider.connected} · {provider.successRate?.toFixed(1)}%</Line>
                  <Line label="Replis">{provider.fallbacks > 0 ? <span className="adm2-tag adm2-tag-watch">{provider.fallbacks}</span> : 0}</Line>
                  {provider.reading ? null : <Line label="Minutes consommées">{fmtMinutes(provider.seconds)}</Line>}
                </ul>
                <Percentiles rows={[
                  { label: "Connexion", p50: provider.connectP50, p95: provider.connectP95 },
                  { label: "Première image", p50: provider.frameP50, p95: provider.frameP95 },
                  { label: "Première parole", p50: provider.speechP50, p95: provider.speechP95 },
                ]} />
                {provider.fallbacks > 0 ? (
                  <details className="adm2-figures">
                    <summary>Motifs de repli</summary>
                    <ul className="adm2-lines">
                      {Object.entries(provider.fallbackReasons).map(([reason, count]) => <li key={reason} className="adm2-line"><span className="adm2-mono">{reason}</span><span>{count}</span></li>)}
                    </ul>
                  </details>
                ) : null}
                {provider.lastFallback ? <p className="adm2-help">Dernier repli : {fmtDate(provider.lastFallback.when)} — {provider.lastFallback.reason}</p> : null}
              </>
            )}
          </ServiceCards>

          <Fold title="Sessions récentes" note={totalSessions > recentSessions.length ? `les ${recentSessions.length} dernières sur ${totalSessions}` : words(totalSessions, "session")}>
            {recentSessions.length === 0 ? <p className="adm2-empty">Aucune session avatar sur la période.</p> : (
              <div className="adm2-card adm2-table-scroll">
                <table className="adm2-table">
                  <thead>
                    <tr><th>Date</th><th>Fournisseur</th><th>Mode</th><th className="adm2-number">Connexion</th><th className="adm2-number">1re image</th><th className="adm2-number">1re parole</th><th className="adm2-number">Durée</th><th>Repli</th></tr>
                  </thead>
                  <tbody>
                    {recentSessions.map((row) => (
                      <tr key={row.id}>
                        <td>{fmtDate(row.started_at)}</td>
                        <td>{row.streaming_avatar_provider ? avatarServiceLabel(row.streaming_avatar_provider) : "—"}</td>
                        <td>{row.output_mode ?? "—"}</td>
                        <td className="adm2-number">{fmtMs(row.streaming_avatar_connect_ms)}</td>
                        <td className="adm2-number">{fmtMs(row.streaming_avatar_first_frame_ms)}</td>
                        <td className="adm2-number">{fmtMs(row.streaming_avatar_first_speech_ms)}</td>
                        <td className="adm2-number">{fmtMinutes(sessionSeconds(row))}</td>
                        <td>{row.streaming_avatar_fallback_reason ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Fold>
        </>
      ) : state === "loading" ? <p className="adm2-empty">Lecture des sessions vidéo…</p> : null}

      <PlanBlock family="video" plans={plans} serviceId={usage.serviceId} />
    </div>
  );
}

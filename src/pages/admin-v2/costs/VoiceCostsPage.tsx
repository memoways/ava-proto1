import { fmtDate, fmtMs, VOICE_VIDEO_RANGES } from "@/components/admin/costs/usageFigures";
import { useServicePlans } from "@/components/admin/costs/useServicePlans";
import { useVoiceUsage } from "@/components/admin/costs/useVoiceUsage";
import { Fold } from "@/components/adminV2/Levels";
import { Stat } from "@/components/adminV2/Stat";
import { formatUsd } from "@/services/servicePlans";
import { CostBar, ReadingNotice, ServiceSelect } from "./CostBar";
import { figure, plansState, readingState, words } from "./costWords";
import { PlanBlock } from "./PlanBlock";
import { CostAnswers, Line, Percentiles, ServiceCards } from "./ServiceCosts";

const codeTone = (code: string) => (code === "200" ? " adm2-tag-ok" : code === "401" || code === "403" ? " adm2-tag-bad" : code === "429" ? " adm2-tag-watch" : "");

/** « Voix »: what the spoken voice cost over the period, service by service. */
export default function VoiceCostsPage() {
  const usage = useVoiceUsage();
  const plans = useServicePlans({ family: "voice", loadUsage: usage.loadPlanUsage, onReady: usage.setPlans, strict: true });
  const { shownStats, stoppedStats, totalReqs, totalErrors, globalErrorRate, totalChars, recentErrors, reading, minimum, loading } = usage;
  const state = readingState(reading, usage.includeSandbox, loading);
  const active = shownStats.filter((provider) => provider.total > 0).length;
  const plansRead = plansState(usage.plans, plans.error);

  return (
    <div className="adm2-stack adm2-costs" data-testid="voice-costs-page">
      <CostBar
        ranges={VOICE_VIDEO_RANGES}
        period={usage.period}
        onPeriod={usage.setPeriod}
        includeSandbox={usage.includeSandbox}
        onIncludeSandbox={usage.setIncludeSandbox}
        sandboxHelp="Change les appels et les coûts de la période. Ce qui reste d’un forfait, et donc le dépassement, compte toujours les sandboxes."
        onRefresh={() => { void usage.loadData(); void plans.reload(); }}
        refreshing={loading || plans.loading}
      >
        <ServiceSelect services={plans.services} value={usage.serviceId} onChange={usage.setServiceId} />
      </CostBar>
      <ReadingNotice what="Consommation de la voix non chargée" reading={reading} state={state} loading={loading} />
      {state === "ready" && minimum ? <p className="adm2-notice">Trop d’appels pour tout lire : les plus anciens de cette période manquent, les totaux sont des minimums.</p> : null}
      {state === "ready" && globalErrorRate > 10 && totalReqs >= 10 ? (
        <p className="adm2-notice adm2-notice-bad" role="alert">Taux d’erreur global supérieur à 10 % sur la période : vérifiez les clés des services et leurs quotas.</p>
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
        <Stat label="Requêtes (période)" value={figure(state, String(totalReqs), minimum)} detail={state === "ready" ? `${words(active, "service")} ${active > 1 ? "utilisés" : "utilisé"}` : undefined} />
        <Stat
          label="Taux d’erreur global"
          value={figure(state, `${globalErrorRate.toFixed(1)}%`)}
          detail={state === "ready" ? <>Erreurs : {totalErrors}</> : undefined}
          state={state !== "ready" || totalReqs === 0 ? undefined : globalErrorRate > 10 ? { tone: "bad", text: "Trop d’erreurs" } : globalErrorRate > 2 ? { tone: "watch", text: "À surveiller" } : { tone: "ok", text: "Normal" }}
        />
        <Stat label="Caractères TTS" value={figure(state, totalChars.toLocaleString("fr-CH"), minimum)} help="Texte envoyé aux services de voix, appels en erreur compris." />
      </div>

      {state === "ready" ? (
        <>
          <ServiceCards title="Coût de chaque service de voix" stats={shownStats} stopped={stoppedStats} all={usage.serviceId === "all"} plansRead={plansRead} none="Aucun appel sur la période.">
            {(provider) => (
              <>
                <ul className="adm2-lines">
                  <Line label="Requêtes">{provider.total}</Line>
                  <Line label="Succès">{provider.success} · {provider.successRate?.toFixed(1)}%</Line>
                  <Line label="Erreurs">{provider.errors > 0 ? <span className="adm2-tag adm2-tag-watch">{provider.errors}</span> : 0}</Line>
                  {provider.reading ? null : <Line label="Texte envoyé avec succès">{provider.charsSuccess.toLocaleString("fr-CH")} caractères</Line>}
                </ul>
                <Percentiles rows={[{ label: "Premier son (first-byte)", p50: provider.fbP50, p95: provider.fbP95 }, { label: "Latence totale", p50: provider.totalP50, p95: provider.totalP95 }]} />
                <details className="adm2-figures">
                  <summary>Codes HTTP et types d’erreur</summary>
                  <p className="adm2-help">Codes HTTP</p>
                  <p className="adm2-actions">
                    {Object.entries(provider.codeCounts).sort(([a], [b]) => Number(a) - Number(b)).map(([code, count]) => <span key={code} className={`adm2-tag${codeTone(code)}`}>{code} × {count}</span>)}
                  </p>
                  {provider.errors > 0 ? (
                    <>
                      <p className="adm2-help">Types d’erreur</p>
                      <p className="adm2-actions">{Object.entries(provider.errorTypeCounts).map(([type, count]) => <span key={type} className="adm2-tag adm2-tag-bad">{type} × {count}</span>)}</p>
                    </>
                  ) : null}
                </details>
                {provider.lastError ? (
                  <p className="adm2-help">Dernière erreur : {fmtDate(provider.lastError.when)}{provider.lastError.code ? ` · ${provider.lastError.code}` : ""} — {String(provider.lastError.message).slice(0, 120)}</p>
                ) : null}
              </>
            )}
          </ServiceCards>

          <Fold title="Comparer les services de voix" note={words(shownStats.length, "service")}>
            <div className="adm2-card adm2-table-scroll">
              <table className="adm2-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    {["Req.", "Succès", "Erreurs", "% succès", "FB p50", "FB p95", "Tot. p50", "Tot. p95", "Caractères", "Coût estimé"].map((name) => <th key={name} className="adm2-number">{name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {shownStats.map((provider) => (
                    <tr key={provider.id}>
                      <th scope="row">{provider.label}</th>
                      {[
                        provider.total, provider.success, provider.errors, provider.successRate === null ? "—" : `${provider.successRate.toFixed(1)}%`,
                        fmtMs(provider.fbP50), fmtMs(provider.fbP95), fmtMs(provider.totalP50), fmtMs(provider.totalP95), provider.charsTotal.toLocaleString("fr-CH"),
                        provider.reading?.totalUsd == null ? "—" : formatUsd(provider.reading.totalUsd),
                      ].map((value, index) => <td key={index} className="adm2-number">{value}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Fold>

          <Fold title="Erreurs récentes" note={totalErrors > recentErrors.length ? `les ${recentErrors.length} dernières sur ${totalErrors}` : words(totalErrors, "erreur")}>
            {recentErrors.length === 0 ? <p className="adm2-empty">Aucune erreur sur la période.</p> : (
              <div className="adm2-card adm2-table-scroll">
                <table className="adm2-table">
                  <thead><tr><th>Date</th><th>Service</th><th>Type</th><th className="adm2-number">HTTP</th><th className="adm2-number">Latence</th><th>Message</th></tr></thead>
                  <tbody>
                    {recentErrors.map((row) => (
                      <tr key={row.id}>
                        <td>{fmtDate(row.created_at)}</td>
                        <td>{row.metadata_json?.provider || "—"}</td>
                        <td><span className="adm2-tag adm2-tag-bad">{row.metadata_json?.error_type || "unknown"}</span></td>
                        <td className="adm2-number">{row.metadata_json?.status_code ?? "—"}</td>
                        <td className="adm2-number">{fmtMs(row.t_tts_total_ms)}</td>
                        <td>{row.metadata_json?.error_message || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Fold>
        </>
      ) : state === "loading" ? <p className="adm2-empty">Lecture des appels de voix…</p> : null}

      <PlanBlock family="voice" plans={plans} serviceId={usage.serviceId} />
    </div>
  );
}

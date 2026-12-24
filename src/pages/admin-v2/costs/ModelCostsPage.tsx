import * as Tabs from "@radix-ui/react-tabs";
import { fmtCost, fmtDate, fmtTokens, LLM_RANGES } from "@/components/admin/costs/usageFigures";
import { periodSentence } from "@/components/admin/costs/planWords";
import { useModelUsage } from "@/components/admin/costs/useModelUsage";
import { useServicePlans } from "@/components/admin/costs/useServicePlans";
import { Bars } from "@/components/adminV2/Bars";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { formatUsd, type PlanSnapshot } from "@/services/servicePlans";
import { CostBar, ReadingNotice } from "./CostBar";
import { COST_ERROR_WORDS, COST_SOURCE_WORDS, figure, formal, planUse, readingState, STATUS_WORDS, statusTone, words, type PlanAnswer, type ReadingState } from "./costWords";
import { PlanBlock } from "./PlanBlock";

const SHOWN = 100;
const shortModel = (model: string) => model.split("/").pop() || model;
const inWords = (names: Record<string, string>, code: string) => (names[code] ? `${names[code]} (${code})` : code);
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`).toLocaleDateString("fr-CH", { day: "numeric", month: "short", timeZone: "UTC" });

/** What is left at OpenRouter, in its own words: it sells calls, not minutes. */
function openRouterAnswer(snapshot: PlanSnapshot): PlanAnswer {
  if (snapshot.plan.funding === "prepaid" && snapshot.remainingUsd !== null) {
    const gauge = planUse(snapshot) ?? undefined;
    return {
      value: `${snapshot.capped ? "au plus " : ""}${formatUsd(snapshot.remainingUsd)}`,
      detail: formal(periodSentence(snapshot)),
      gauge,
      state: snapshot.status === "topup" ? { tone: "bad", text: "À recharger" } : gauge && gauge.value / gauge.max >= 0.8 ? { tone: "watch", text: "Bientôt épuisé" } : undefined,
    };
  }
  return { value: snapshot.status === "unset" ? "Non saisi" : "Pas de crédit saisi", detail: snapshot.status === "unset" ? "Crédit à saisir dans « Forfaits et crédits »." : formal(periodSentence(snapshot)) };
}

/** A day without a call is a real zero: it keeps its place between the others. */
function everyDay(days: ReadonlyArray<{ day: string; cost: number }>) {
  const costs = new Map(days.map((item) => [item.day, item.cost]));
  const all: Array<{ day: string; cost: number }> = [];
  for (let at = Date.parse(days[0].day); at <= Date.parse(days[days.length - 1].day); at += 86_400_000) {
    const name = new Date(at).toISOString().slice(0, 10);
    all.push({ day: name, cost: costs.get(name) ?? 0 });
  }
  return all;
}

function DailyCost({ days: withCalls }: { days: ReadonlyArray<{ day: string; cost: number }> }) {
  const days = everyDay(withCalls);
  const top = days.reduce((best, item) => (item.cost > best.cost ? item : best), days[0]);
  return (
    <>
      <p className="adm2-headline">Jour le plus cher : {day(top.day)}, {fmtCost(top.cost)}</p>
      <div className="adm2-cost-days" aria-hidden>
        {days.map(({ day: name, cost }) => <i key={name} title={`${day(name)} : ${fmtCost(cost)}`} style={{ height: `${top.cost > 0 ? (cost / top.cost) * 100 : 0}%` }} />)}
      </div>
      <p className="adm2-line adm2-help"><span>{day(days[0].day)}</span>{days.length > 1 ? <span>{day(days[days.length - 1].day)}</span> : null}</p>
      <details className="adm2-figures">
        <summary>Voir les chiffres</summary>
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th>Jour (UTC)</th><th className="adm2-number">Coût</th></tr></thead>
            <tbody>{days.map(({ day: name, cost }) => <tr key={name}><td>{day(name)}</td><td className="adm2-number">{fmtCost(cost)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function CostShares({ items }: { items: ReadonlyArray<{ name: string; value: number }> }) {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, { value }) => sum + value, 0);
  const longest = sorted[0]?.value || 1;
  return (
    <ul className="adm2-bars adm2-cost-bars">
      {sorted.map(({ name, value }) => (
        <li key={name}>
          <span>{name}</span>
          <span className="adm2-track" aria-hidden><i style={{ width: `${(value / longest) * 100}%`, background: "var(--adm2-s1)" }} /></span>
          <span className="adm2-bars-value">{fmtCost(value)} · {total > 0 ? Math.round((value / total) * 100) : 0} %</span>
        </li>
      ))}
    </ul>
  );
}

function Choice({ label, all, value, options, onChange }: { label: string; all: string; value: string; options: ReadonlyArray<{ value: string; label: string }>; onChange: (value: string) => void }) {
  return (
    <label>
      {label}
      <select className="adm2-input" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="all">{all}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

/** « Modèles »: what the language models cost, on what, and what is left at OpenRouter. */
export default function ModelCostsPage() {
  const { confirm, dialog } = useConfirm();
  const usage = useModelUsage({ confirm });
  const plans = useServicePlans({ family: "llm", loadUsage: usage.loadPlanUsage, strict: true });
  const { filtered, costErrors, errorCounts, reading, journal, sessionList, minimum, loading } = usage;
  const state = readingState(reading, usage.includeSandbox, loading);
  const errorsState = readingState(journal, usage.includeSandbox, loading);
  const planRead: ReadingState = plans.known.usage ? "ready" : plans.error ? "failed" : "loading";
  const openRouter = plans.snapshots.find(({ service }) => service.id === "openrouter");
  const answer = openRouter && planRead === "ready" ? openRouterAnswer(openRouter) : null;
  const unknownCost = filtered.filter((row) => !Number(row.cost_usd) && ["success", "cost_fetch_failed", "pending"].includes(row.status)).length;
  const filters = [
    usage.filterModel !== "all" && shortModel(usage.filterModel),
    usage.filterFeature !== "all" && usage.filterFeature,
    usage.filterStatus !== "all" && (STATUS_WORDS[usage.filterStatus] ?? usage.filterStatus),
  ].filter(Boolean);

  return (
    <div className="adm2-stack adm2-costs" data-testid="model-costs-page">
      {dialog}
      <CostBar
        ranges={LLM_RANGES}
        period={usage.filterPeriod}
        onPeriod={usage.setFilterPeriod}
        includeSandbox={usage.includeSandbox}
        onIncludeSandbox={usage.setIncludeSandbox}
        sandboxHelp="Change les montants, les graphiques, les appels et les erreurs de cette page. Le crédit OpenRouter compte toujours les sandboxes. Un appel sans session reste compté dans tous les cas."
        onRefresh={() => { void usage.loadData(); void plans.reload(); }}
        refreshing={loading || plans.loading}
      />
      <ReadingNotice what="Consommation des modèles non chargée" reading={reading} state={state} loading={loading} />
      {sessionList.error && !loading ? <p className="adm2-notice adm2-notice-bad" role="alert">Sandboxes non retirées, la liste des sessions n’a pas pu être lue : {sessionList.error}. Les chiffres les comptent encore.</p> : null}
      {sessionList.cut && !usage.includeSandbox && !loading ? <p className="adm2-notice">Trop de sessions pour les lire toutes : des appels hors sandbox manquent dans ces chiffres.</p> : null}
      {state === "ready" && minimum.period ? <p className="adm2-notice">Seuls les 1 000 derniers appels sont lus : les plus anciens de cette période manquent, les totaux sont des minimums.</p> : null}

      <div className="adm2-stats">
        <Stat
          label="Coût total (filtre)"
          value={figure(state, fmtCost(usage.totalCost), minimum.period)}
          help="Prix des appels donné par OpenRouter, reclassement des souvenirs (rerank) compris. Voyage, qui calcule les embeddings du RAG, n’est pas dans cette somme : il n’est pas mesuré appel par appel."
          detail={filters.length > 0 ? `Filtré : ${filters.join(", ")}` : "Mesuré, sans Voyage"}
          state={state === "ready" && unknownCost > 0 ? { tone: "watch", text: `${words(unknownCost, "appel")} sans coût connu` } : undefined}
        />
        <Stat
          label="Reste chez OpenRouter"
          value={answer ? answer.value : figure(planRead, "Non saisi")}
          help="Crédit saisi moins ce qui a été consommé depuis. Compte toujours les sandboxes, et ne suit ni la période ni les filtres."
          detail={answer?.detail}
          gauge={answer?.gauge}
          state={answer?.state}
        />
        <Stat label="Coût aujourd’hui" value={figure(state, fmtCost(usage.costToday), minimum.today)} help="Tous les appels du jour, sans les filtres." />
        <Stat label="Coût 30 jours" value={figure(state, fmtCost(usage.cost30d), minimum.month)} help="Tous les appels des 30 derniers jours, sans les filtres." />
        <Stat
          label="Requêtes"
          value={figure(state, String(usage.totalRequests), minimum.period)}
          help="Appels de la période, avec les filtres. Les tokens comptent le texte envoyé et reçu."
          detail={<>Tokens total : {figure(state, fmtTokens(usage.totalTokensSum), minimum.period)}</>}
        />
      </div>

      <div className="adm2-filters">
        <Choice label="Modèle" all="Tous les modèles" value={usage.filterModel} onChange={usage.setFilterModel} options={usage.uniqueModels.map((model) => ({ value: model, label: shortModel(model) }))} />
        <Choice label="Fonction" all="Toutes les fonctions" value={usage.filterFeature} onChange={usage.setFilterFeature} options={usage.uniqueFeatures.map((feature) => ({ value: feature, label: feature }))} />
        <Choice label="Statut" all="Tous les statuts" value={usage.filterStatus} onChange={usage.setFilterStatus} options={usage.uniqueStatuses.map((status) => ({ value: status, label: inWords(STATUS_WORDS, status) }))} />
        <span className="adm2-with-tip">
          <button type="button" className="adm2-button" disabled={loading} onClick={() => void usage.retryAllFailedCosts()}>Recalculer coûts manquants ({state === "ready" ? usage.failedCosts.length : "…"})</button>
          <HelpTip subject="Recalculer coûts manquants">
            Redemande à OpenRouter le prix des appels « coût non récupéré » (cost_fetch_failed), parmi les 1 000 derniers appels lus, toutes périodes confondues, puis l’enregistre. Une question est posée avant.
          </HelpTip>
        </span>
      </div>

      <Tabs.Root defaultValue="charts">
        <Tabs.List className="adm2-views" aria-label="Vue">
          <Tabs.Trigger value="charts">Où va l’argent</Tabs.Trigger>
          <Tabs.Trigger value="calls">Derniers appels</Tabs.Trigger>
          <Tabs.Trigger value="errors">Erreurs de coût ({figure(errorsState, String(costErrors.length))})</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="charts" className="adm2-stack">
          {state === "loading" ? <p className="adm2-empty">Lecture des appels…</p> : state === "failed" ? null : filtered.length === 0 ? (
            <p className="adm2-empty">Aucune donnée de consommation LLM pour la période sélectionnée. Les données apparaîtront après les prochains appels au LLM.</p>
          ) : (
            <>
              <SettingCard title="Coût par jour"><DailyCost days={usage.costPerDay} /></SettingCard>
              <div className="adm2-cards">
                <SettingCard title="Coût par modèle"><CostShares items={usage.costPerModel} /></SettingCard>
                <SettingCard title="Coût par fonction"><CostShares items={usage.costPerFeature} /></SettingCard>
              </div>
            </>
          )}
        </Tabs.Content>

        <Tabs.Content value="calls">
          {state === "loading" ? <p className="adm2-empty">Lecture des appels…</p> : state === "failed" ? null : filtered.length === 0 ? <p className="adm2-empty">Aucune donnée</p> : (
            <div className="adm2-card">
              <div className="adm2-table-scroll">
                <table className="adm2-table">
                  <thead>
                    <tr><th>Date</th><th>Fonction</th><th>Modèle</th><th className="adm2-number">Prompt</th><th className="adm2-number">Compl.</th><th className="adm2-number">Total</th><th className="adm2-number">Coût</th><th>Statut</th></tr>
                  </thead>
                  <tbody>
                    {filtered.slice(0, SHOWN).map((row) => (
                      <tr key={row.id}>
                        <td>{fmtDate(row.created_at)}</td>
                        <td>{row.feature_key}</td>
                        <td>{shortModel(row.model)}</td>
                        <td className="adm2-number">{fmtTokens(row.prompt_tokens)}</td>
                        <td className="adm2-number">{fmtTokens(row.completion_tokens)}</td>
                        <td className="adm2-number">{fmtTokens(row.total_tokens)}</td>
                        <td className="adm2-number">{fmtCost(Number(row.cost_usd) || 0)}</td>
                        <td><span className={`adm2-tag adm2-tag-${statusTone(row.status)}`} title={row.status}>{STATUS_WORDS[row.status] ?? row.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="adm2-help">{filtered.length > SHOWN ? `Affichage limité aux ${SHOWN} dernières entrées.` : `${words(filtered.length, "appel")}.`}</p>
            </div>
          )}
        </Tabs.Content>

        <Tabs.Content value="errors" className="adm2-stack">
          <ReadingNotice what="Journal des erreurs de coût non chargé" reading={journal} state={errorsState} loading={loading} />
          <p className="adm2-help">Prix d’un appel demandé à OpenRouter et non reçu. Toutes dates confondues : ni la période ni les filtres ne s’appliquent ici.</p>
          <div className="adm2-stats">
            <Stat label="Erreurs coût total" value={figure(errorsState, String(costErrors.length), journal.cutAt !== null)} />
            <Stat label="Erreurs aujourd’hui" value={figure(errorsState, String(usage.errorsToday), minimum.errorsToday)} />
            <Stat label="404 coût" value={figure(errorsState, String(errorCounts.not_found || 0), journal.cutAt !== null)} help="OpenRouter ne connaît pas (encore) cet appel." />
            <Stat label="Timeouts / 5xx" value={figure(errorsState, String((errorCounts.timeout || 0) + (errorCounts.server_error || 0)), journal.cutAt !== null)} help="Réponse trop lente, ou panne chez OpenRouter." />
          </div>
          {errorsState !== "ready" ? null : costErrors.length === 0 ? <p className="adm2-empty">Aucune erreur de coût journalisée.</p> : (
            <>
              <SettingCard title="Erreurs de coût par type">
                <Bars total={costErrors.length} items={usage.uniqueErrorTypes.map(({ type, count }) => ({ key: type, label: inWords(COST_ERROR_WORDS, type), count }))} />
              </SettingCard>
              <div className="adm2-card">
                <div className="adm2-table-scroll">
                  <table className="adm2-table">
                    <thead><tr><th>Date</th><th>Type</th><th>Source</th><th>Generation ID</th><th>HTTP</th><th>Message</th></tr></thead>
                    <tbody>
                      {costErrors.slice(0, SHOWN).map((row) => (
                        <tr key={row.id}>
                          <td>{fmtDate(row.occurred_at)}</td>
                          <td>{row.error_type}</td>
                          <td>{inWords(COST_SOURCE_WORDS, row.source)}</td>
                          <td className="adm2-mono">{row.generation_id || "—"}</td>
                          <td>{row.status_code ?? "—"}</td>
                          <td>{row.error_message || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {costErrors.length > SHOWN ? <p className="adm2-help">Affichage limité aux {SHOWN} dernières erreurs.</p> : null}
              </div>
            </>
          )}
        </Tabs.Content>
      </Tabs.Root>

      <PlanBlock family="llm" plans={plans} serviceId={usage.serviceId} onServiceId={usage.setServiceId} />
    </div>
  );
}

import { useId, useMemo, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Link, useSearchParams } from "react-router-dom";
import { DEFAULT_SELECTED_SESSION_COUNT, sessionWaitRows, waitSummary, type BlockerFilter, type PeriodPreset } from "@/components/admin/latencyBlocking/latencyMath";
import { useLatencyBlocking } from "@/components/admin/latencyBlocking/useLatencyBlocking";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { AnswerStats, StepTimes, WaitEvolution } from "./AnswerView";
import { EvolutionView } from "./EvolutionView";
import { OpenSession } from "./OpenSession";
import { ServicesView } from "./ServicesView";
import { SessionPicker } from "./SessionPicker";
import { StepsView } from "./StepsView";
import { TokensView } from "./TokensView";
import { tracePath, words } from "./latencyWords";

const PERIODS: Array<[PeriodPreset, string]> = [["all", "Toutes"], ["24h", "Dernières 24h"], ["7d", "7 derniers jours"], ["30d", "30 derniers jours"], ["custom", "Personnalisée…"]];
const BLOCKERS: Array<[BlockerFilter, string]> = [["all", "Toutes"], ["with", "Avec dépassement de budget"], ["without", "Sans dépassement de budget"]];
const VIEWS = [["steps", "Attente par étape"], ["services", "Par service"], ["evolution", "Évolution par service"], ["tokens", "Coût en tokens"]] as const;

/** « Latence & blocage » of the new admin: the answer first, then the evolution, then the details. Same logic as LatencyBlockingTab. */
export default function LatencyPage() {
  const latency = useLatencyBlocking();
  const { sessions, loading, loadError, loaded, hasInitialized, aggregates, filteredAggregates, selectedAggregates, comparison, focused, handleFocus } = latency;
  const requested = useSearchParams()[0].get("session");
  const compare = useRef<HTMLHeadingElement>(null);
  // Opening the same session again brings its detail back into view.
  const [opened, setOpened] = useState(0);
  const open = (sessionId: string) => { handleFocus(sessionId); setOpened((count) => count + 1); };
  // The first choice of sessions follows the reading: until then nothing is « zero ».
  const waiting = (!loaded && !loadError) || (loaded && !hasInitialized && filteredAggregates.length > 0);
  const rows = useMemo(() => sessionWaitRows(selectedAggregates), [selectedAggregates]);
  const summary = useMemo(() => waitSummary(comparison?.avg ?? {}, rows), [comparison, rows]);

  return (
    <div className="adm2-stack" data-testid="latency-page">
      <Filters latency={latency} />
      {loadError && (
        <p className="adm2-notice adm2-notice-bad" role="alert">
          {loadError}. {sessions.length ? "L’historique affiché peut être incomplet." : "Aucun chiffre ne peut être montré."} Utilisez Rafraîchir.
        </p>
      )}
      <Scope latency={latency} onChoose={() => { compare.current?.scrollIntoView?.({ block: "start" }); compare.current?.focus({ preventScroll: true }); }} />
      {requested && loaded && !aggregates.some(({ session }) => session.id === requested) && (
        <p className="adm2-notice" role="status">
          La session demandée par l’adresse n’a pas de mesure de latence dans ce périmètre. <Link className="adm2-link" to={tracePath(requested)}>Voir ses traces</Link>
        </p>
      )}
      {(waiting || aggregates.length > 0) && <AnswerStats waiting={waiting} summary={summary} comparison={comparison} selected={selectedAggregates} />}
      {loaded && !aggregates.length && (
        <p className="adm2-card adm2-empty">Aucune mesure de latence disponible dans ce périmètre. Les sessions sans temps mesurés restent dans <Link className="adm2-link" to={adminV2TabPath("sessions")}>Sessions</Link>.</p>
      )}
      {!waiting && comparison && (
        <div className="adm2-cards">
          <WaitEvolution selected={selectedAggregates} onOpen={open} />
          <StepTimes summary={summary} />
        </div>
      )}
      {!waiting && focused && <OpenSession key={focused.session.id} focused={focused} latency={latency} seen={opened} />}
      {(waiting || aggregates.length > 0) && (
        <>
          <h2 ref={compare} tabIndex={-1} className="adm2-lat-anchor">Comparer les sessions</h2>
          <div className="adm2-lat-compare">
            <SessionPicker latency={latency} waiting={waiting} onOpen={open} />
            <section className="adm2-card" aria-label="Comparaison">
              <div className="adm2-card-head">
                <h2>Comparaison ({waiting ? "…" : words(comparison?.sessionCount ?? 0, "session")})</h2>
                <span className="adm2-help">{waiting ? "" : comparison ? `Agrégé sur ${words(comparison.turnCount, "tour")} personnage.` : "Cochez au moins une session dans la liste."}</span>
              </div>
              <Tabs.Root defaultValue="steps">
                <Tabs.List className="adm2-views" aria-label="Vue de la comparaison">
                  {VIEWS.map(([value, label]) => <Tabs.Trigger key={value} value={value}>{label}</Tabs.Trigger>)}
                </Tabs.List>
                {waiting ? <p className="adm2-help" role="status">Chargement…</p> : (
                  <>
                    <Tabs.Content value="steps">{comparison ? <StepsView latency={latency} rows={rows} summary={summary} /> : <NothingChecked />}</Tabs.Content>
                    <Tabs.Content value="services">{comparison ? <ServicesView latency={latency} onOpen={open} /> : <NothingChecked />}</Tabs.Content>
                    <Tabs.Content value="evolution">{comparison ? <EvolutionView latency={latency} /> : <NothingChecked />}</Tabs.Content>
                    <Tabs.Content value="tokens"><TokensView sessionIds={selectedAggregates.map(({ session }) => session.id)} /></Tabs.Content>
                  </>
                )}
              </Tabs.Root>
            </section>
          </div>
        </>
      )}
      {loading && <p className="adm2-only-read" role="status">Chargement des sessions</p>}
    </div>
  );
}

const NothingChecked = () => <p className="adm2-empty">Aucune donnée à comparer. Cochez des sessions dans la liste.</p>;

type Latency = ReturnType<typeof useLatencyBlocking>;

function Filters({ latency }: { latency: Latency }) {
  const id = useId();
  const {
    period, setPeriod, customFrom, setCustomFrom, customTo, setCustomTo, blockerFilter, setBlockerFilter, characterFilter, setCharacterFilter,
    setHasInitialized, characterOptions, minTurns, setMinTurns, filtersActive, resetFilters, includeSandbox, changeSandboxScope, loading, load,
  } = latency;
  return (
    <div className="adm2-filters">
      <label htmlFor={`${id}-period`}><span>Période</span>
        <select id={`${id}-period`} className="adm2-input" value={period} onChange={(event) => setPeriod(event.target.value as PeriodPreset)}>
          {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {period === "custom" && (
        <>
          <label><span>Du</span><input type="date" className="adm2-input" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} /></label>
          <label><span>Au</span><input type="date" className="adm2-input" value={customTo} onChange={(event) => setCustomTo(event.target.value)} /></label>
        </>
      )}
      <label htmlFor={`${id}-character`}><span>Personnage</span>
        <select id={`${id}-character`} className="adm2-input" value={characterFilter} onChange={(event) => { setCharacterFilter(event.target.value); setHasInitialized(false); }}>
          <option value="all">Tous</option>
          {characterOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label htmlFor={`${id}-blocker`}><span>Blocage</span>
        <select id={`${id}-blocker`} className="adm2-input" value={blockerFilter} onChange={(event) => setBlockerFilter(event.target.value as BlockerFilter)}>
          {BLOCKERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="adm2-lat-min"><span>Min. tours personnage</span>
        <input type="number" min={0} className="adm2-input" value={minTurns || ""} placeholder="0" onChange={(event) => setMinTurns(Math.max(0, Number(event.target.value) || 0))} />
      </label>
      <label className="adm2-check"><input type="checkbox" role="switch" className="adm2-switch" checked={includeSandbox} disabled={loading} onChange={(event) => changeSandboxScope(event.target.checked)} />Inclure les sandboxes</label>
      <button type="button" className="adm2-button" disabled={loading} onClick={() => void load()}>{loading ? "Chargement…" : "Rafraîchir"}</button>
      {filtersActive && <button type="button" className="adm2-button adm2-button-quiet" onClick={resetFilters}>Réinitialiser les filtres</button>}
    </div>
  );
}

/** What the figures cover, and what they leave out. */
function Scope({ latency, onChoose }: { latency: Latency; onChoose: () => void }) {
  const { sessions, loaded, includeSandbox, aggregates, hiddenCount, characterFilter, selectedAggregates, comparison } = latency;
  if (!loaded && !sessions.length) return null;
  const unmeasured = sessions.length - aggregates.length;
  return (
    <p className="adm2-help adm2-with-tip">
      <strong className="adm2-lat-scope">{words(selectedAggregates.length, "session")} et {words(comparison?.turnCount ?? 0, "tour")} comparés.</strong>
      <span>
        Périmètre : {words(sessions.length, "session")} chargée{sessions.length > 1 ? "s" : ""}, {includeSandbox ? "sandboxes incluses" : "hors sandbox"} ; {aggregates.length} avec mesures{characterFilter !== "all" ? ` pour ${displayNameForCharacter(characterFilter)}` : ""}, {unmeasured} sans{hiddenCount > 0 ? `, ${hiddenCount} écartée${hiddenCount > 1 ? "s" : ""} par les filtres` : ""}.
        {!includeSandbox && " Les sessions sandbox sont masquées, y compris leurs mesures récentes."}
      </span>
      {aggregates.length > 0 && <button type="button" className="adm2-link" onClick={onChoose}>Choisir les sessions</button>}
      <HelpTip subject="Sessions comparées">
        Au départ, les {DEFAULT_SELECTED_SESSION_COUNT} sessions les plus récentes sont cochées. Tous les chiffres de la page portent sur les sessions cochées. Les sessions sans temps mesurés restent lisibles dans Sessions. « Budget » veut dire ici le temps visé pour une étape, pas de l’argent.
      </HelpTip>
    </p>
  );
}

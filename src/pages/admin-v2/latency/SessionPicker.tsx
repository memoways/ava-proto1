import { fmtMs, serviceLatencyTotal, sessionLabel } from "@/components/admin/latencyBlocking/latencyMath";
import type { useLatencyBlocking } from "@/components/admin/latencyBlocking/useLatencyBlocking";
import { sessionCharacterLabel } from "@/services/sessionCharacters";
import { dayAndTime, stepName, words } from "./latencyWords";

export function SessionPicker({ latency, waiting, onOpen }: { latency: ReturnType<typeof useLatencyBlocking>; waiting: boolean; onOpen: (sessionId: string) => void }) {
  const { aggregates, filteredAggregates, hiddenCount, selectedIds, selectedAggregates, allSelected, selectAll, selectNone, toggleId, focusId } = latency;
  return (
    <section className="adm2-card adm2-lat-picker" aria-label="Sessions à comparer">
      <div className="adm2-card-head">
        <h2>Sessions {waiting ? "" : `(${filteredAggregates.length}${hiddenCount > 0 ? ` / ${aggregates.length}` : ""})`}</h2>
        <span className="adm2-tag adm2-push">{waiting ? "…" : `${selectedAggregates.length} sélectionnée(s)`}</span>
      </div>
      <div className="adm2-actions">
        <button type="button" className="adm2-button" disabled={allSelected || !filteredAggregates.length} onClick={selectAll}>Tout</button>
        <button type="button" className="adm2-button" disabled={!selectedIds.size} onClick={selectNone}>Aucune</button>
      </div>
      <p className="adm2-help">Cochez pour comparer, cliquez le nom pour voir le détail.</p>
      {!waiting && aggregates.length > 0 && !filteredAggregates.length && <p className="adm2-empty">Aucune session ne correspond aux filtres.</p>}
      <ul className="adm2-lat-list">
        {filteredAggregates.map(({ session, turnCount, avg, blockerCount, lastBlocker }) => (
          <li key={session.id} className={session.id === focusId ? "adm2-lat-picked" : undefined}>
            <input type="checkbox" checked={selectedIds.has(session.id)} onChange={() => toggleId(session.id)} aria-label={`Comparer la session ${sessionLabel(session)}, ${session.id.slice(0, 8)}`} />
            <button type="button" aria-current={session.id === focusId || undefined} onClick={() => onOpen(session.id)}>
              <strong>{sessionLabel(session)}</strong>
              <span className="adm2-help">{dayAndTime(session.started_at)} · {sessionCharacterLabel(session)} · {session.environment_id ?? session.context_type}{session.name ? ` · ${session.id.slice(0, 8)}` : ""}</span>
              <span className="adm2-lat-list-facts">
                <span>{words(turnCount, "tour")} · latence moy. <b>{fmtMs(serviceLatencyTotal(avg) || undefined)}</b></span>
                {blockerCount > 0 && <span className="adm2-tag adm2-tag-watch">{blockerCount} budget(s) dépassé(s)</span>}
              </span>
              {lastBlocker?.step && <span className="adm2-help">Dernier dépassement : {stepName(lastBlocker.step)} (tour #{lastBlocker.turnIndex})</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

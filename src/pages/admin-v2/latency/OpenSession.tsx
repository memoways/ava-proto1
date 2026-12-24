import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { fmtMs, serviceLatency, serviceLatencyTotal, sessionLabel, STEP_LABELS } from "@/components/admin/latencyBlocking/latencyMath";
import type { useLatencyBlocking } from "@/components/admin/latencyBlocking/useLatencyBlocking";
import { adminSessionPath } from "@/services/adminNavigation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { stripEndCallMarkersDeep } from "@/services/endCallMarker";
import { serviceBlocker, STEP_BUDGET_MS, type SessionAggregate, type TurnTiming } from "@/services/latencyBlockingAnalysis";
import { dayAndTime, stepName, tracePath, words } from "./latencyWords";

const GM_STATUS: Partial<Record<TurnTiming["gmPostStatus"], string>> = { failed: "échec", invalid: "invalide" };

/** Turns and conversation of the session opened from the list, a chart or the address. */
export function OpenSession({ focused, latency, seen }: { focused: SessionAggregate; latency: ReturnType<typeof useLatencyBlocking>; seen: number }) {
  const { conversationOpen, setConversationOpen, setFocusId } = latency;
  const { session, turns, turnCount, lastBlocker } = focused;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.scrollIntoView?.({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [session.id, seen]);
  const log = Array.isArray(session.conversation_log) ? session.conversation_log : [];
  const cell = (turn: TurnTiming, key: (typeof STEP_LABELS)[number]["key"]): ReactNode => {
    const value = serviceLatency(turn, key);
    if (key === "gm_post_ms" && !value) return GM_STATUS[turn.gmPostStatus] ?? "non mesuré";
    return key !== "gm_post_ms" && value && value > STEP_BUDGET_MS[key] ? <span className="adm2-lat-over" title={`Au-delà du temps visé, ${fmtMs(STEP_BUDGET_MS[key])}`}>{fmtMs(value)}</span> : fmtMs(value);
  };
  return (
    <section className="adm2-card adm2-stack" aria-label="Session ouverte">
      <div>
        <div className="adm2-card-head">
          <h2 ref={heading} tabIndex={-1} className="adm2-lat-anchor">{sessionLabel(session)}</h2>
          <span className={`adm2-tag ${lastBlocker?.step ? "adm2-tag-watch" : "adm2-tag-ok"}`}>{lastBlocker?.step ? `Budget dépassé : ${stepName(lastBlocker.step)}` : "Aucun budget dépassé"}</span>
        </div>
        <p className="adm2-help">{dayAndTime(session.started_at)} · {words(turnCount, "tour")} personnage · Fin de partie : {session.game_over_reason || "—"} · {session.id}</p>
      </div>
      <div className="adm2-actions">
        <Link className="adm2-button" to={tracePath(session.id)}>Traces</Link>
        <Link className="adm2-button" to={adminSessionPath(session.id)}>Partie complète</Link>
        <button type="button" className="adm2-button" aria-expanded={conversationOpen} disabled={!log.length} onClick={() => setConversationOpen(!conversationOpen)}>{conversationOpen ? "Masquer la conversation" : "Voir la conversation"}</button>
        <button type="button" className="adm2-button adm2-button-quiet" onClick={() => setFocusId(null)}>Fermer</button>
      </div>
      {conversationOpen && (
        <ol className="adm2-lat-talk" aria-label="Conversation">
          {log.map((message, index) => {
            const wait = message.pipeline ? serviceLatencyTotal(message.pipeline) : 0;
            const blocker = message.pipeline ? serviceBlocker(message.pipeline) : null;
            return (
              <li key={index} className={message.role === "user" ? undefined : "adm2-lat-reply"}>
                <span className="adm2-with-tip">
                  <strong>{message.role === "user" ? "Utilisateur" : displayNameForCharacter(message.spokenWith ?? message.role)}</strong>
                  {wait > 0 && <span className="adm2-help">latence {fmtMs(wait)}</span>}
                  {blocker && <span className="adm2-tag adm2-tag-watch">budget dépassé : {stepName(blocker)}</span>}
                </span>
                <p>{message.role === "user" ? message.content : stripEndCallMarkersDeep(message.content)}</p>
              </li>
            );
          })}
        </ol>
      )}
      <div>
        <h3>Détail par tour ({turns.length})</h3>
        <div className="adm2-table-scroll adm2-lat-detail" tabIndex={0} role="region" aria-label="Détail par tour">
          <table className="adm2-table adm2-lat-table">
            <thead><tr><th>Tour</th>{STEP_LABELS.map(({ key }) => <th key={key} className="adm2-number">{stepName(key)}</th>)}<th className="adm2-number">Latence</th><th className="adm2-lat-wide">Budget dépassé</th></tr></thead>
            <tbody>
              {turns.map((turn) => (
                <tr key={turn.index}>
                  <th scope="row"><Link className="adm2-link" to={tracePath(session.id, turn.index)} aria-label={`Traces du tour ${turn.index}`}>#{turn.index}</Link></th>
                  {STEP_LABELS.map(({ key }) => <td key={key} className="adm2-number">{cell(turn, key)}</td>)}
                  <td className="adm2-number"><strong>{fmtMs(serviceLatencyTotal(turn) || undefined)}</strong></td>
                  <td>{stepName(serviceBlocker(turn)) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

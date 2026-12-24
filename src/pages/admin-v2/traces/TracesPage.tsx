import { Link } from "react-router-dom";
import { sessionLabel, traceStateLabel } from "@/components/admin/traces/traceFormat";
import { TRACED_SESSIONS_MAX, TRACED_TURNS_MAX, usePipelineTraces } from "@/components/admin/traces/usePipelineTraces";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SelectInput } from "@/components/adminV2/SettingField";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { adminSessionPath } from "@/services/adminNavigation";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { Memories, RequestCost, SentContent } from "./SentContent";
import { Timeline } from "./Timeline";
import { TraceParts } from "./TraceParts";
import { searchFailure, tagClass } from "./traceWords";

const STEPS = [
  ["Lancer", "Cliquez sur « Lancer une session tracée ». Le mode reste actif pendant toute la partie."],
  ["Converser", "Parlez normalement. La trace attend dans ce navigateur, puis s’enregistre sans ralentir la voix."],
  ["Choisir le tour", "Revenez ici, rafraîchissez, puis choisissez la session et le tour."],
  ["Analyser", "Ouvrez les huit parties, copiez un élément ou téléchargez tout pour comparer."],
];

/** Why the character gave an answer: one traced session, one turn, then everything behind it. */
export default function TracesPage() {
  const { confirm, dialog } = useConfirm();
  const traces = usePipelineTraces({ confirm, ownErrors: true });
  const { sessions, sessionsRead, readSessions, selectedSessionId, traceSummaries, turnsOf, selectedTurnIndex, requestedTurn, errors, loading, localRecord, networkVerdict } = traces;

  const turnsReady = Boolean(selectedSessionId) && turnsOf === selectedSessionId;
  const turns = turnsReady ? traceSummaries : [];
  // The hook keeps the previous trace while another one loads: it is only shown for its own turn.
  const row = traces.selectedTrace;
  const shown = turnsReady && row?.session_id === selectedSessionId && row.turn_index === selectedTurnIndex ? row : null;
  const known = sessions.some(({ id }) => id === selectedSessionId);
  const options = [
    ...(selectedSessionId && !known ? [{ value: selectedSessionId, label: `Session ${selectedSessionId.slice(0, 8)} (hors de cette liste)` }] : []),
    ...(selectedSessionId ? [] : [{ value: "", label: "Choisir une session tracée" }]),
    ...sessions.map((session) => ({ value: session.id, label: sessionLabel(session) })),
  ];
  const failure = shown?.trace.rag.error ? searchFailure(shown.trace.rag.error) : null;
  const state = errors.trace && !shown && !localRecord ? "Non lue" : traceStateLabel(localRecord, Boolean(shown));
  const settled = turnsReady && !loading;

  const refresh = () => { void readSessions(); void traces.loadTraceSummaries(); };

  return (
    <div className="adm2-stack" data-testid="traces-page">
      {dialog}
      <div className="adm2-card-head">
        <h2>Pourquoi le personnage a répondu cela</h2>
        <HelpTip subject="Traces">Trace exacte des réponses, étape par étape. Ce que le Game Master prépare pour la suite est séparé de ce qui a produit la réponse.</HelpTip>
        <a className="adm2-button adm2-button-main adm2-push" href="/?diagnostic=full" target="_blank" rel="noopener noreferrer">Lancer une session tracée</a>
      </div>

      <div className="adm2-split">
        <section className="adm2-card adm2-stack" aria-labelledby="trace-pick">
          <div>
            <div className="adm2-card-head">
              <h2 id="trace-pick">Session et tour</h2>
              <div className="adm2-actions adm2-push">
                <button type="button" className="adm2-button adm2-button-quiet" disabled={loading} onClick={refresh}>{loading ? "Lecture…" : "Rafraîchir"}</button>
                <button type="button" className="adm2-button" disabled={!shown} onClick={traces.exportTrace}>Télécharger le JSON</button>
              </div>
            </div>
            <p className="adm2-help">Seules les sessions lancées en diagnostic sont proposées : les {TRACED_SESSIONS_MAX} dernières, de tous les environnements.</p>
          </div>
          {errors.sessions ? (
            <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Liste des sessions illisible</strong> {errors.sessions}</p>
          ) : null}
          {!sessionsRead && !errors.sessions ? <p className="adm2-help" role="status">Lecture des sessions…</p>
            : sessionsRead && !sessions.length && !selectedSessionId ? <p>Aucune session tracée. Lancez-en une, puis revenez ici.</p>
              : options.length ? <div className="adm2-trace-select"><SelectInput aria-label="Session tracée" value={selectedSessionId} options={options} onChange={(id) => { if (id) traces.selectSession(String(id)); }} /></div> : null}
          {errors.turns ? (
            <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Chargement impossible</strong> {errors.turns}</p>
          ) : selectedSessionId && !turnsReady ? <p className="adm2-help" role="status">Lecture des tours…</p> : null}
          {turnsReady && !errors.turns && !turns.length ? <p>Aucune trace pour cette session, ni dans la base, ni dans ce navigateur.</p> : null}
          {turns.length ? (
            <div>
              <div className="adm2-trace-turns" role="group" aria-label="Choisir un tour">
                {turns.map(({ id, turn_index: turn }) => (
                  <button key={id} type="button" className="adm2-button" aria-pressed={turn === selectedTurnIndex} onClick={() => traces.selectTurn(String(turn))}>Tour {turn}</button>
                ))}
              </div>
              {requestedTurn && requestedTurn !== selectedTurnIndex ? <p className="adm2-help">Le tour {requestedTurn} n’a pas de trace : le dernier est affiché.</p> : null}
              {turns.length >= TRACED_TURNS_MAX ? <p className="adm2-help">Session très longue : au moins {TRACED_TURNS_MAX} tours, la liste s’arrête là.</p> : null}
            </div>
          ) : null}
          {selectedSessionId ? (
            <p className="adm2-trace-links">
              <Link className="adm2-goto" to={`${adminV2TabPath("latency")}?session=${encodeURIComponent(selectedSessionId)}`}>Latence de cette session</Link>
              <Link className="adm2-goto" to={adminSessionPath(selectedSessionId)}>Partie complète</Link>
            </p>
          ) : null}
        </section>

        <section className="adm2-card" aria-labelledby="trace-state">
          <div className="adm2-card-head">
            <h2 id="trace-state">État diagnostic et réseau</h2>
            <HelpTip subject="État diagnostic et réseau">Réseau de ce navigateur, et vitesse à laquelle la trace affichée a été enregistrée quand elle est connue.</HelpTip>
          </div>
          <p>{networkVerdict.label}</p>
          {settled ? (
            <div className="adm2-trace-links">
              <span className={tagClass(state === "Erreur" || state === "Non lue" ? "bad" : state === "Enregistrée" ? "ok" : "watch")}>{state}</span>
              {localRecord?.lastError ? <span className="adm2-error">{localRecord.lastError}</span> : null}
            </div>
          ) : selectedSessionId && !errors.turns ? <p className="adm2-help">…</p> : null}
          {errors.local ? <p className="adm2-error">Traces gardées par ce navigateur illisibles : {errors.local}. Seules celles de la base sont affichées.</p> : null}
          {settled && localRecord ? (
            <div className="adm2-actions">
              <button type="button" className="adm2-button adm2-button-main" onClick={() => void traces.retryLocal()}>Réessayer</button>
              <button type="button" className="adm2-button adm2-button-danger" onClick={() => void traces.discardLocal()}>Supprimer localement</button>
            </div>
          ) : null}
        </section>
      </div>

      {errors.trace ? (
        <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Trace illisible</strong> {errors.trace}</p>
      ) : !shown && turns.length ? (
        <p className="adm2-card" role="status">{settled ? "Aucune trace disponible pour cette sélection." : "Lecture de la trace…"}</p>
      ) : null}

      {shown && !errors.trace ? (
        <div className="adm2-stack" key={`${shown.session_id}:${shown.turn_index}`}>
          {failure ? <p className="adm2-notice"><strong>{failure.title}</strong> {failure.text} <span className="adm2-help">Message brut : {shown.trace.rag.error}</span></p> : null}
          <Timeline trace={shown.trace} localRecord={localRecord} />
          <div className="adm2-split">
            <SentContent traces={traces} />
            <div className="adm2-stack">
              <RequestCost trace={shown.trace} />
              <Memories trace={shown.trace} />
            </div>
          </div>
          <TraceParts trace={shown.trace} />
        </div>
      ) : null}

      <Fold title="Mode d’emploi rapide" note="4 étapes et un repère">
        <section className="adm2-card adm2-stack">
          <ol className="adm2-trace-cycle">{STEPS.map(([name, text], index) => <li key={name}><strong>{index + 1}. {name}</strong><span className="adm2-help">{text}</span></li>)}</ol>
          <p className="adm2-help"><strong>Repère rapide :</strong> réponse incohérente, regardez la mémoire, les souvenirs et le prompt ; ton étrange, regardez le prompt maître et la consigne du Game Master ; réponse lente, regardez la chronologie ; modèle inattendu, comparez la configuration demandée et le modèle retourné (partie 6).</p>
        </section>
      </Fold>
    </div>
  );
}

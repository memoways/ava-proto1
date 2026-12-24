import { Fragment } from "react";
import { Link } from "react-router-dom";
import { shortId } from "@/components/admin/telemetry/telemetryText";
import type { LatencyTelemetry } from "@/components/admin/telemetry/useLatencyTelemetry";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { adminSessionPath } from "@/services/adminNavigation";
import type { PosthogLatencyStats, PosthogSlowTurn } from "@/services/posthogLatencyStats";
import { blockerName, day, duration, STAGE_NAMES } from "./words";

const COLUMNS = 9;

function Detail({ turn }: { turn: PosthogSlowTurn }) {
  const times: Array<[string, number | null]> = [
    [STAGE_NAMES.stt, turn.sttMs], [STAGE_NAMES.rag, turn.ragMs], [STAGE_NAMES.llm, turn.maxMs], [STAGE_NAMES.tts, turn.ttsMs], [STAGE_NAMES.video, turn.videoMs ?? null],
    [STAGE_NAMES.responseReady, turn.responseReadyMs], [STAGE_NAMES.firstSound, turn.firstSoundMs], [STAGE_NAMES.endToEnd, turn.endToEndMs],
  ];
  return (
    <div className="adm2-stack" role="group" aria-label={`Détail du tour ${turn.turnIndex ?? "?"}`}>
      <p>
        <strong>Détail du tour #{turn.turnIndex ?? "?"}</strong> · {turn.character ?? "personnage inconnu"} · {turn.browser ?? "navigateur inconnu"} · {turn.device ?? "appareil inconnu"} · id {shortId(turn.turnId)} · {turn.stt ?? "STT ?"} → {turn.video ?? turn.tts ?? "Sortie ?"}
      </p>
      {turn.video ? <p>Vidéo : {turn.video} · {turn.videoModel || "modèle/avatar non renseigné"} · {turn.videoStatus || "état non renseigné"}</p> : null}
      <dl className="adm2-times">{times.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{duration(value)}</dd></div>)}</dl>
    </div>
  );
}

export function SlowTurnsView({ telemetry: { selectedSlowTurn, setSelectedSlowTurn }, stats }: { telemetry: LatencyTelemetry; stats: PosthogLatencyStats }) {
  const turns = stats.slowestTurns ?? [];
  return (
    <section className="adm2-card" aria-label="Tours les plus lents">
      <div className="adm2-card-head">
        <h2>Tours les plus lents</h2>
        <HelpTip subject="Tours les plus lents">Du plus lent au moins lent. Ouvrir un tour montre chaque étape : écoute, souvenirs, texte, voix ou vidéo. La vidéo comprend la voix de son fournisseur ; son démarrage est estimé.</HelpTip>
        <span className="adm2-tag">top {turns.length}</span>
      </div>
      {turns.length === 0 ? <p className="adm2-empty">Aucun tour détaillé n’est disponible pour cette période.</p> : (
        <div className="adm2-table-scroll">
          <table className="adm2-table" aria-label="Tours les plus lents">
            <thead>
              <tr><th>Heure</th><th>Tour</th><th>Session</th><th className="adm2-number">Bout en bout</th><th className="adm2-number">Premier son</th><th>Étape qui bloque</th><th>Modèle</th><th>Sortie voix / vidéo</th><th>État</th></tr>
            </thead>
            <tbody>
              {turns.map((turn, index) => {
                const open = selectedSlowTurn?.turnId === turn.turnId && selectedSlowTurn?.timestamp === turn.timestamp;
                return (
                  <Fragment key={`${turn.turnId ?? turn.timestamp}-${index}`}>
                    <tr className={open ? "adm2-line-open" : undefined}>
                      <td>{day(turn.timestamp)}</td>
                      <td><button type="button" className="adm2-button" aria-expanded={open} aria-label={`Détail du tour ${turn.turnIndex ?? "?"}, ${day(turn.timestamp)}`} onClick={() => setSelectedSlowTurn(open ? null : turn)}>#{turn.turnIndex ?? "?"}</button></td>
                      <td>{turn.sessionId ? <Link className="adm2-link" to={adminSessionPath(turn.sessionId)}>{shortId(turn.sessionId)}</Link> : "—"}</td>
                      <td className="adm2-number"><strong>{duration(turn.endToEndMs)}</strong></td>
                      <td className="adm2-number">{duration(turn.firstSoundMs)}</td>
                      <td>{blockerName(turn.blocker)}</td>
                      <td>{turn.model ?? "—"}</td>
                      <td>{[turn.video, turn.tts].filter(Boolean).join(" → ") || "—"}</td>
                      <td>{turn.severity === "failed" ? <span className="adm2-tag adm2-tag-bad">Erreur</span> : turn.fallback ? <span className="adm2-tag adm2-tag-watch">Secours</span> : <span className="adm2-tag">OK</span>}</td>
                    </tr>
                    {open ? <tr className="adm2-line-open"><td colSpan={COLUMNS}><Detail turn={turn} /></td></tr> : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

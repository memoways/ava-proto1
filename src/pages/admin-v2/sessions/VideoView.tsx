import { Link } from "react-router-dom";
import { cueProviderLabel, signedMs, useAvatarCues, useAvatarSync, type SessionTelemetry } from "@/components/admin/sessions/sessionReads";
import type { SessionRow } from "@/components/admin/sessions/sessionTypes";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { eventText, lineSummary, sessionVideoRows, videoProviderLabel } from "@/services/avatarVideoReading";
import { Rows } from "./sessionParts";
import { many } from "./sessionWords";

function Flow({ telemetry }: { telemetry: SessionTelemetry }) {
  const { video, problems, pending } = telemetry;
  if (!video) {
    const unread = problems.some((problem) => problem.startsWith("Flux vidéo"));
    return (
      <section className="adm2-card" aria-label="Flux vidéo">
        <h2>Flux vidéo</h2>
        <p className="adm2-help">{unread ? "Mesures non lues : la raison est écrite en haut de la partie." : pending ? "Lecture…" : "Pas de mesure vidéo dans cette partie : voix seule, ou partie plus ancienne que ces mesures."}</p>
      </section>
    );
  }
  return (
    <section className="adm2-card" aria-label="Flux vidéo">
      <div className="adm2-card-head">
        <h2>Flux vidéo ({videoProviderLabel(video.provider)})</h2>
        <HelpTip subject="Flux vidéo">Mesuré dans le navigateur du joueur pendant l’appel. « Non disponible » : le service ne donne pas cette valeur.</HelpTip>
        <span className={video.events.length ? "adm2-tag adm2-tag-watch" : "adm2-help"}>{video.events.length ? many(video.events.length, "événement") : "Aucun incident signalé"}</span>
      </div>
      <Rows rows={sessionVideoRows(video)} />
      {video.events.length ? <><h3 className="adm2-party-sub">Chronologie</h3><ul className="adm2-lines">{video.events.map((event, index) => <li key={index}>{eventText(event)}</li>)}</ul></> : null}
      {video.lines.length ? <Fold title="Répliques" note={String(video.lines.length)}><ul className="adm2-lines">{video.lines.map((line, index) => <li key={index}>{lineSummary(line)}</li>)}</ul></Fold> : null}
    </section>
  );
}

function Sync({ sessionId }: { sessionId: string }) {
  const { rows, ready, problem } = useAvatarSync(sessionId);
  return (
    <section className="adm2-card" aria-label="Synchro audio/vidéo">
      <div className="adm2-card-head">
        <h2>Synchro audio/vidéo (Anam)</h2>
        <HelpTip subject="Synchro audio/vidéo">Écart pendant que la voix est audible : + image en avance, − voix en avance. Étendue : flottement à l’intérieur de la réplique. Tampons audio et vidéo en fin de réplique.</HelpTip>
      </div>
      {problem ? <p className="adm2-error">{problem}</p> : null}
      {!ready ? <p className="adm2-help">Lecture…</p> : rows.length ? (
        <Fold title={many(rows.length, "réplique mesurée", "répliques mesurées")}>
          <ul className="adm2-lines">
            {rows.map((row, index) => (
              <li key={index}>
                R{row.line_index} · {row.voiced_samples ? `médiane ${signedMs(row.offset_median_ms)} · de ${signedMs(row.offset_min_ms)} à ${signedMs(row.offset_max_ms)} (étendue ${row.offset_spread_ms} ms)` : "non mesurée"}
                {" · "}{row.lip_sync_mode === "browser" ? "navigateur seul" : `tampons A ${row.audio_target_end_ms} / V ${row.video_target_end_ms} ms`}
                {row.lip_sync_mode === "manual" ? ` (manuel ${row.manual_shift_ms} ms)` : ""}{row.corrections ? ` · ${many(row.corrections, "correction")}` : ""}{row.sync_stopped ? " · correction arrêtée" : ""}
              </li>
            ))}
          </ul>
        </Fold>
      ) : problem ? null : <p className="adm2-help">Aucune réplique mesurée. Cette mesure n’existe que pour Anam.</p>}
    </section>
  );
}

function Face({ sessionId }: { sessionId: string }) {
  const { cues, distinct, ready, problem } = useAvatarCues(sessionId);
  return (
    <section className="adm2-card" aria-label="Émotion du visage">
      <div className="adm2-card-head">
        <h2>Émotion du visage{cues.length ? ` (${cueProviderLabel(cues)})` : ""}</h2>
        <HelpTip subject="Émotion du visage">Balise envoyée au visage par réplique et intention de jeu d’origine (état de parole du Game Master, mémoire ou réplique).</HelpTip>
      </div>
      {problem ? <p className="adm2-error">{problem}</p> : null}
      {!ready ? <p className="adm2-help">Lecture…</p> : cues.length ? (
        <Fold title={many(cues.length, "réplique")} note={many(distinct, "balise")}>
          <ul className="adm2-lines">
            {cues.map(({ cue, character, turn_index }, index) => cue ? (
              <li key={index}>
                {turn_index === null ? "" : `Tour ${turn_index} · `}{character ? `${character} · ` : ""}<strong>{cue.cue}</strong>
                {cue.sent ? "" : cue.cue === "none" ? " (style de base)" : " (non envoyée)"}
                {cue.origin === "intent" ? "" : ` · ${cue.origin === "fixed" ? "fixe" : "repli"}`}
                {cue.emotion ? ` · ${cue.emotion}${cue.intensity != null ? ` ${cue.intensity}` : ""}` : ""}
                {cue.source ? ` · ${cue.source}` : ""}{cue.speech_state ? ` · « ${cue.speech_state} »` : ""}{cue.tempered ? " · tempéré" : ""}
              </li>
            ) : null)}
          </ul>
        </Fold>
      ) : problem ? null : <p className="adm2-help">Aucune balise envoyée au visage pendant cette partie.</p>}
    </section>
  );
}

export function VideoView({ session, telemetry }: { session: SessionRow; telemetry: SessionTelemetry }) {
  return (
    <div className="adm2-stack">
      <Flow telemetry={telemetry} />
      <div className="adm2-cards"><Face sessionId={session.id} /><Sync sessionId={session.id} /></div>
      <p className="adm2-help">Les cinématiques et les extraits montrés, et pourquoi : <Link className="adm2-goto" to={`${adminV2TabPath("video-decisions")}?session=${encodeURIComponent(session.id)}`}>Décisions vidéo</Link>.</p>
    </div>
  );
}

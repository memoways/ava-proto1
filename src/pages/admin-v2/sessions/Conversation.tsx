import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { faceForReply, sessionGmLog, sessionLog, type ConversationItem, type TurnView } from "@/components/admin/sessions/conversation";
import { namedTurns, speakerName } from "@/components/admin/sessions/sessionSearch";
import type { SessionTelemetry } from "@/components/admin/sessions/sessionReads";
import type { AdminConversationMessage, SessionRow } from "@/components/admin/sessions/sessionTypes";
import { videoOfTurn } from "@/components/admin/sessions/turnDetail";
import { Fold } from "@/components/adminV2/Levels";
import { FactRow } from "@/components/adminV2/SettingField";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { eventText, lineVideoRows } from "@/services/avatarVideoReading";
import { END_CALL_SIGNAL_LABEL, repliedWithEndCall, stripEndCallMarkersDeep } from "@/services/endCallMarker";
import { messageCharacter } from "@/services/sessionCharacters";
import { MISSING_CHARACTER_REPLY, UNTRACED_CHUNKS_SENTENCE } from "@/services/sessionTurnReading";
import { formatSeconds } from "@/services/turnDetailReading";
import type { Panel } from "./SessionList";
import { AlertTags, Rows } from "./sessionParts";
import { many, milliseconds, SLOW_SOUND_MS } from "./sessionWords";
import { TurnDetail } from "./TurnDetail";

const FALLBACK_LINKS: Record<string, { tab: string; label: string }> = {
  timeout: { tab: "llm", label: "Ouvrir les modèles (modèle et longueur max. du Game Master)" },
  llm_error: { tab: "llm", label: "Ouvrir les modèles (modèle du Game Master)" },
  orchestrator_error: { tab: "llm", label: "Ouvrir les modèles (modèle du Game Master)" },
  no_json: { tab: "gm-settings", label: "Ouvrir les consignes du Game Master (forcer le JSON)" },
};
const VOICES: Record<string, string> = { max: "--adm2-red", emma: "--adm2-s5", ava: "--adm2-s1", leo: "--adm2-s3" };

function Fallback({ fallback }: { fallback: NonNullable<AdminConversationMessage["gmFallback"]> }) {
  const link = FALLBACK_LINKS[fallback.kind ?? ""];
  return (
    <div className="adm2-party-fallback">
      <Fold title={["GM de secours", fallback.kind, fallback.elapsed_ms === undefined ? null : milliseconds(fallback.elapsed_ms)].filter(Boolean).join(" · ")}>
        <div className="adm2-party-detail">
          <Rows rows={[
            ["Raison", fallback.reason || "Non notée"],
            ["Modèle", fallback.model || "Non noté"],
            ["Limite", milliseconds(fallback.timeout_ms)],
            ["Écoulé", milliseconds(fallback.elapsed_ms)],
            ["Extrait de l’erreur", fallback.error_excerpt],
          ]} />
          {link ? <p><Link className="adm2-goto" to={adminV2TabPath(link.tab)}>{link.label}</Link></p> : null}
        </div>
      </Fold>
    </div>
  );
}

function Message({ item: { msg, ...item }, labels, soundMs }: { item: ConversationItem; labels: string | null; soundMs?: number }) {
  const player = msg.role === "user";
  const sound = formatSeconds(soundMs);
  const text = player ? msg.content : stripEndCallMarkersDeep(msg.content);
  return (
    <div className={`adm2-party-say${player ? "" : " adm2-party-voice"}`} style={player ? undefined : { "--adm2-party-voice": `var(${VOICES[messageCharacter(msg) ?? ""] ?? "--adm2-s7"})` } as CSSProperties}>
      <p className="adm2-item-name">
        <strong>{player ? "Joueur" : speakerName({ msg, ...item })}</strong>
        {sound ? <span className={soundMs! > SLOW_SOUND_MS ? "adm2-tag adm2-tag-watch" : "adm2-help"} title="Temps avant la voix">{sound}<span className="adm2-only-read"> avant la voix</span></span> : null}
      </p>
      <p className="adm2-party-text">{text}</p>
      {repliedWithEndCall(msg) ? <p className="adm2-help">{END_CALL_SIGNAL_LABEL}</p> : null}
      {player && labels ? <p className="adm2-help">{labels}</p> : null}
    </div>
  );
}

function VideoOfTurn({ telemetry, turn }: { telemetry: SessionTelemetry; turn: number }) {
  const { lines, events } = videoOfTurn(telemetry.video, turn);
  if (!lines.length && !events.length) return null;
  return (
    <Fold title="Flux vidéo" note={events.length ? many(events.length, "événement") : "sans incident signalé"}>
      <div className="adm2-party-detail">
        {lines.map((line, index) => <Rows key={index} rows={lineVideoRows(line)} />)}
        {events.map((event, index) => <p key={index} className="adm2-mono">{eventText(event)}</p>)}
      </div>
    </Fold>
  );
}

function Pin({ panel, question }: { panel: Panel; question: ConversationItem }) {
  const { pinnedStorageReady: ready, pinnedMessageIndexes, pinningMessageIndexes, toggleRAGLabQuestion } = panel;
  return (
    <FactRow id="parties-question-epinglee" more={<>Sans effet sur les conversations. <Link className="adm2-goto" to={adminV2TabPath("max-test")}>Ouvrir le laboratoire</Link></>}
      blocked={ready === false ? "Le laboratoire ne répond pas : rechargez la partie pour réessayer." : ready === null ? "Lecture du laboratoire…" : undefined}>
      {(field) => (
        <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={pinnedMessageIndexes.has(question.index)} disabled={field.disabled || pinningMessageIndexes.has(question.index)}
          onChange={(event) => void toggleRAGLabQuestion(question.index, question.msg.content, event.target.checked)} />
      )}
    </FactRow>
  );
}

function Turn({ session, view, panel, telemetry }: { session: SessionRow; view: TurnView; panel: Panel; telemetry: SessionTelemetry }) {
  const { turn, items, reply, twoCharacters, labels, voice, details, alerts, question } = view;
  const stopped = voice?.status === "interrupted" ? "interrompu" : voice?.status === "cancelled" ? "annulé" : null;
  return (
    <article className="adm2-party-turn" aria-label={turn === null ? "Ouverture" : `Tour ${turn}`}>
      {turn === null ? null : (
        <div className="adm2-item-name">
          <h3>Tour {turn}</h3>
          <AlertTags alerts={alerts} />
          {question && panel.pinnedMessageIndexes.has(question.index) ? <span className="adm2-tag">★ Épinglée</span> : null}
        </div>
      )}
      {items.map((item) => (
        <div key={item.index}>
          <Message item={item} labels={labels} soundMs={details.find((detail) => detail.item === item)?.voice?.firstSoundMs} />
          {item.msg.role !== "user" && item.msg.gmFallback ? <Fallback fallback={item.msg.gmFallback} /> : null}
        </div>
      ))}
      {turn === null ? null : (
        <>
          {reply ? null : <p className="adm2-help">{stopped ? `Pas de réponse : tour ${stopped} avant la réponse du personnage.` : MISSING_CHARACTER_REPLY}</p>}
          {details.map((detail, position) => (
            <TurnDetail
              key={detail.role ?? "aucun"}
              sessionId={session.id}
              turn={turn}
              detail={detail}
              two={twoCharacters}
              gmLog={sessionGmLog(session)}
              // audio_latencies does not name the character: nothing is shown when two answered.
              tts={detail.item && !twoCharacters ? telemetry.ttsByTurn.get(turn) ?? null : null}
              face={detail.item ? faceForReply(telemetry.faceRows, turn, detail.item.msg.role) : null}
              hasLabels={Boolean(labels)}
              telemetry={telemetry}
            >
              {question && position === 0 ? <Pin panel={panel} question={question} /> : null}
            </TurnDetail>
          ))}
          <VideoOfTurn telemetry={telemetry} turn={turn} />
        </>
      )}
    </article>
  );
}

export function Conversation({ session, panel, telemetry }: { session: SessionRow; panel: Panel; telemetry: SessionTelemetry }) {
  if (!sessionLog(session).length) return <p className="adm2-card adm2-empty">Aucun échange enregistré.{session.diagnostic_trace_enabled ? "" : ` ${UNTRACED_CHUNKS_SENTENCE}.`}</p>;
  return (
    <div className="adm2-card adm2-party-talk">
      {session.diagnostic_trace_enabled ? null : <p className="adm2-help">{UNTRACED_CHUNKS_SENTENCE}.</p>}
      {namedTurns(session, telemetry.voiceByTurn).map((view) => <Turn key={view.key} session={session} view={view} panel={panel} telemetry={telemetry} />)}
    </div>
  );
}

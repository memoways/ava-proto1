import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import * as Tabs from "@radix-ui/react-tabs";
import { sessionDuration, sessionEndLabel } from "@/components/admin/sessions/sessionEnd";
import { sessionLog } from "@/components/admin/sessions/conversation";
import { sessionName } from "@/components/admin/sessions/sessionSearch";
import type { SessionTelemetry } from "@/components/admin/sessions/sessionReads";
import type { SessionRow } from "@/components/admin/sessions/sessionTypes";
import { FactRow } from "@/components/adminV2/SettingField";
import { Stat } from "@/components/adminV2/Stat";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { sessionDeviceLabel } from "@/services/deviceClass";
import { sessionLocaleAdminLabel } from "@/services/locale/locales";
import { sessionCharacterLabel } from "@/services/sessionCharacters";
import { Conversation } from "./Conversation";
import { GameMasterView } from "./GameMasterView";
import type { Panel } from "./SessionList";
import { dateTime, ENVIRONMENTS, many } from "./sessionWords";
import { SheetView } from "./SheetView";
import { VideoView } from "./VideoView";

export type SessionView = "conversation" | "fiche" | "gm" | "video" | "questionnaire";

function NameAndNote({ session, panel }: { session: SessionRow; panel: Panel }) {
  const naming = panel.editingName === session.id;
  const noting = panel.editingNote === session.id;
  if (!naming && !noting) return null;
  return (
    <div className="adm2-card">
      {naming ? (
        <FactRow id="parties-nom" changed={panel.nameDirty} stacked>
          {(field) => (
            <>
              <input {...field} className="adm2-input" type="text" autoFocus value={panel.nameInput} onChange={(event) => panel.setNameInput(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter" && panel.nameDirty) void panel.saveName(session.id); }} />
              <button type="button" className="adm2-button adm2-button-quiet" aria-label="Annuler le nom" onClick={() => panel.setEditingName(null)}>Annuler</button>
            </>
          )}
        </FactRow>
      ) : null}
      {noting ? (
        <FactRow id="parties-note" changed={panel.noteDirty}>
          {(field) => (
            <>
              <textarea {...field} className="adm2-input" rows={3} autoFocus value={panel.noteInput} onChange={(event) => panel.setNoteInput(event.target.value)} />
              <button type="button" className="adm2-button adm2-button-quiet" aria-label="Annuler la note" onClick={() => panel.setEditingNote(null)}>Annuler</button>
            </>
          )}
        </FactRow>
      ) : null}
    </div>
  );
}

function Questionnaire({ session }: { session: SessionRow }) {
  const answers = session.questionnaire_responses;
  const score = (value: number | undefined) => (typeof value === "number" ? String(value) : null);
  return (
    <div className="adm2-stack">
      {answers ? (
        <div className="adm2-stats">
          <Stat label="Note expérience" value={score(answers.experience_rating)} unit="/ 10" />
          <Stat label="NPS" value={score(answers.nps)} unit="/ 10" help="Recommanderait l’expérience, de 0 à 10." />
        </div>
      ) : <p className="adm2-card adm2-empty">Pas de questionnaire pour cette partie.</p>}
      <p className="adm2-help">Toutes les réponses des joueurs : <Link className="adm2-goto" to={adminV2TabPath("questionnaires")}>Questionnaires</Link>.</p>
    </div>
  );
}

interface Props {
  session: SessionRow;
  /** False: read before, absent from the last list. */
  listed: boolean;
  panel: Panel;
  view: SessionView;
  onView: (view: SessionView) => void;
  onBack: () => void;
}

export function SessionDetail({ session, listed, panel, view, onView, onBack }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  // The list keeps the keyboard while it is beside; alone on the screen, the session takes it.
  useEffect(() => {
    const row = document.querySelector(`[data-session="${CSS.escape(session.id)}"]`);
    if (!row?.getClientRects().length) title.current?.focus();
    else if ((title.current?.getBoundingClientRect().top ?? 0) < 0) window.scrollTo({ top: 0 });
  }, [session.id]);
  // The measures of the previous session never appear under this one.
  const telemetry: SessionTelemetry = panel.sessionId === session.id ? panel : { ...panel, faceRows: [], ttsByTurn: new Map(), voiceByTurn: new Map(), video: null, turnTraces: [], problems: [], pending: 1, traceStatus: session.diagnostic_trace_enabled ? "loading" : "untraced" };
  const address = `?session=${encodeURIComponent(session.id)}`;
  const count = sessionLog(session).length;
  return (
    <div className="adm2-party-one" data-testid="session-detail">
      <button type="button" className="adm2-button adm2-button-quiet adm2-party-back" onClick={onBack}>‹ Retour à la liste</button>
      <div className="adm2-party-title">
        <h2 ref={title} tabIndex={-1}>{sessionName(session)}</h2>
        <div className="adm2-actions">
          <button type="button" className="adm2-button" onClick={() => panel.startName(session)}>Renommer</button>
          <button type="button" className="adm2-button" onClick={() => panel.startNote(session)}>{session.admin_note ? "Modifier la note" : "Note"}</button>
          {session.diagnostic_trace_enabled ? <Link className="adm2-button" to={`${adminV2TabPath("pipeline")}${address}`}>Analyser les tours</Link> : null}
          <Link className="adm2-button" to={`${adminV2TabPath("latency")}${address}`}>Voir latences</Link>
          <button type="button" className="adm2-button adm2-button-danger" disabled={panel.bulkDeleting} onClick={() => void panel.deleteSession(session.id)}>Supprimer</button>
        </div>
        <p>{[dateTime(session.started_at), sessionDuration(session.duration_seconds), sessionEndLabel(session), sessionCharacterLabel(session), sessionDeviceLabel(session), sessionLocaleAdminLabel(session), ENVIRONMENTS[session.environment_id] ?? session.environment_id].join(" · ")}</p>
      </div>
      {session.admin_note && panel.editingNote !== session.id ? <p className="adm2-party-note"><span className="adm2-only-read">Note de l’équipe : </span>{session.admin_note}</p> : null}
      <NameAndNote session={session} panel={panel} />
      {listed ? null : <p className="adm2-notice" role="status">Cette partie n’est plus dans la dernière liste lue : elle a sans doute été supprimée.</p>}
      {telemetry.problems.length ? (
        <div className="adm2-notice" role="status">
          <strong>Des mesures manquent dans cette partie.</strong>
          <ul>{telemetry.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
        </div>
      ) : null}
      <Tabs.Root value={view} onValueChange={(next) => onView(next as SessionView)}>
        <Tabs.List className="adm2-views" aria-label="Vue de la partie">
          <Tabs.Trigger value="conversation">Conversation ({many(count, "message")})</Tabs.Trigger>
          <Tabs.Trigger value="fiche">Fiche</Tabs.Trigger>
          <Tabs.Trigger value="gm">Game Master</Tabs.Trigger>
          <Tabs.Trigger value="video">Vidéo et son</Tabs.Trigger>
          <Tabs.Trigger value="questionnaire">Questionnaire</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="conversation">
          {telemetry.pending ? <p className="adm2-help" role="status">Lecture des mesures de la voix et de la vidéo…</p> : null}
          <Conversation session={session} panel={panel} telemetry={telemetry} />
        </Tabs.Content>
        <Tabs.Content value="fiche"><SheetView session={session} /></Tabs.Content>
        <Tabs.Content value="gm"><GameMasterView session={session} /></Tabs.Content>
        <Tabs.Content value="video"><VideoView session={session} telemetry={telemetry} /></Tabs.Content>
        <Tabs.Content value="questionnaire"><Questionnaire session={session} /></Tabs.Content>
      </Tabs.Root>
    </div>
  );
}

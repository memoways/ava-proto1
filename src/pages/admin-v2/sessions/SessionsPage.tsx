import { useEffect, useRef, useState } from "react";
import { sessionName } from "@/components/admin/sessions/sessionSearch";
import type { SessionRow } from "@/components/admin/sessions/sessionTypes";
import { useSessionsPanel } from "@/components/admin/sessions/useSessionsPanel";
import { useUnsavedDetails } from "@/components/admin/unsaved/context";
import { ChangeList } from "@/components/adminV2/ChangesInBar";
import type { ShownChange } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { Compare } from "./Compare";
import { SessionDetail, type SessionView } from "./SessionDetail";
import { SessionFilters, SessionList } from "./SessionList";

interface Props {
  sessions: SessionRow[];
  /** The list was received before this page opened, even empty. */
  alreadyRead?: boolean;
  /** The list could not be read, or not entirely. */
  loadError: string | null;
  selectedSessionId: string | null;
  onSelectSession: (sessionId: string | null) => void;
  onRefresh: () => void;
}

export default function SessionsPage(props: Props) {
  const { sessions, alreadyRead, loadError, selectedSessionId: openId, onSelectSession, onRefresh } = props;
  const { confirm, dialog } = useConfirm();
  const [refreshing, setRefreshing] = useState(false);
  const [read, setRead] = useState(alreadyRead || sessions.length > 0);
  const [view, setView] = useState<SessionView>("conversation");
  const [comparing, setComparing] = useState(false);
  const refresh = () => { setRefreshing(true); onRefresh(); };
  const panel = useSessionsPanel({ ...props, onRefresh: refresh }, { confirm });
  const page = useRef<HTMLDivElement>(null);

  // A new list, or a failure, ends the reading.
  const last = useRef(sessions);
  useEffect(() => {
    if (last.current !== sessions) setRead(true);
    if (last.current !== sessions || loadError) setRefreshing(false);
    last.current = sessions;
  }, [sessions, loadError]);

  // Back to the list: on the row of the session just closed.
  const closed = useRef<string | null>(null);
  useEffect(() => {
    if (!openId && closed.current) page.current?.querySelector<HTMLElement>(`[data-session="${CSS.escape(closed.current)}"]`)?.focus();
    closed.current = openId;
  }, [openId]);

  const listed = openId ? sessions.find((session) => session.id === openId) ?? null : null;
  const open = openId && panel.selected?.id === openId ? panel.selected : listed;

  const editedName = sessions.find((session) => session.id === panel.editingName);
  const editedNote = sessions.find((session) => session.id === panel.editingNote);
  const short = (text: string | null) => (!text ? "vide" : text.length > 160 ? `${text.slice(0, 160)}…` : text);
  const changes: ShownChange[] = [
    ...(panel.nameDirty && editedName ? [{ path: ["name"], label: `Nom de « ${sessionName(editedName)} »`, before: short(editedName.name), after: short(panel.nameInput) }] : []),
    ...(panel.noteDirty && editedNote ? [{ path: ["note"], label: `Note sur « ${sessionName(editedNote)} »`, before: short(editedNote.admin_note), after: short(panel.noteInput) }] : []),
  ];
  const undo = ({ path }: ShownChange) => (path[0] === "name" ? panel.setEditingName(null) : panel.setEditingNote(null));
  useUnsavedDetails(changes.length ? { signature: JSON.stringify(changes), node: <ChangeList changes={changes} onUndo={undo} onUndoAll={() => changes.forEach(undo)} /> } : null);

  const compared = sessions.filter((session) => panel.checkedIds.has(session.id));
  const empty = sessions.length ? "Aucune partie ne correspond à ces filtres."
    : loadError ? "Parties non lues."
      : read && !refreshing ? "Aucune partie enregistrée." : "Lecture des parties…";

  return (
    <div ref={page} data-testid="sessions-page" className={openId ? "adm2-parties adm2-parties-open" : "adm2-parties"}>
      {loadError ? (
        <div className="adm2-notice adm2-notice-bad" role="alert">
          {sessions.length ? "La dernière lecture a échoué : la liste date de la lecture d’avant, des parties peuvent manquer." : "Les parties n’ont pas pu être lues."} {loadError}
        </div>
      ) : null}
      <div className="adm2-party-top">
        <SessionFilters panel={panel} />
        <button type="button" className="adm2-button" disabled={refreshing} onClick={refresh}>{refreshing ? "Lecture…" : "Rafraîchir"}</button>
      </div>
      {comparing && compared.length > 1 ? <Compare sessions={compared} onClose={() => setComparing(false)} /> : null}
      <div className="adm2-party-body">
        <SessionList panel={panel} total={sessions.length} sessions={sessions} openId={openId} onOpen={onSelectSession} onCompare={() => setComparing(true)} empty={empty} />
        {openId ? (
          open ? <SessionDetail session={open} listed={listed !== null} panel={panel} view={view} onView={setView} onBack={() => onSelectSession(null)} />
            : (
              <div className="adm2-card adm2-party-one">
                <button type="button" className="adm2-button adm2-button-quiet adm2-party-back" onClick={() => onSelectSession(null)}>‹ Retour à la liste</button>
                <p className="adm2-empty">{loadError ? "Cette partie n’a pas pu être lue." : read && !refreshing ? "Aucune partie à cette adresse : elle a peut-être été supprimée." : "Lecture de la partie…"}</p>
              </div>
            )
        ) : null}
      </div>
      {dialog}
    </div>
  );
}

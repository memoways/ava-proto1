import { useEffect, useRef, useState } from "react";
import type { SessionRow } from "@/components/admin/SessionsTab";
import { CALL_MODE_LABELS, fmt } from "@/components/admin/questionnaires/questionnaireText";
import { useQuestionnaireAnswers } from "@/components/admin/questionnaires/useQuestionnaireAnswers";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { formatDuration, type NotionIndexState, type QuestionnaireListRow } from "@/services/questionnaireAdminList";
import { AnswerDetail } from "./AnswerDetail";
import { MeansView } from "./MeansView";
import { BugTags } from "./SessionBugs";
import { deviceName, environmentName, known, localeName, noteOf, plural } from "./words";

export interface AnswersProps {
  sessions: SessionRow[];
  /** The list was received, even empty. */
  alreadyRead?: boolean;
  /** The list could not be read, or not entirely. */
  loadError: string | null;
  onRefresh: () => void;
}

function NotionLine({ notion, reading, hidden, alone }: { notion: NotionIndexState; reading: boolean; hidden: number; alone: number }) {
  if (notion.state === "loading") return <p className="adm2-help" role="status">Lecture de Notion…</p>;
  if (notion.state === "unavailable") {
    return <p role="alert" className="adm2-notice adm2-notice-bad">Notion non lu ({notion.error}) : toutes les réponses de l’app sont affichées, noms tirés des invitations.</p>;
  }
  return (
    <p className="adm2-help" role="status">
      {reading ? "Relecture de Notion… " : ""}Synchronisé avec Notion « Questionnaire AVA » à {new Date(notion.readAt).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" })}
      {hidden > 0 ? ` · ${plural(hidden, "réponse masquée (supprimée dans Notion)", "réponses masquées (supprimées dans Notion)")}` : ""}
      {alone > 0 ? ` · ${plural(alone, "ligne")} Notion sans réponse dans l’app` : ""}
    </p>
  );
}

/** Answers one by one, or their averages. Notion is the reference: an answer whose row was deleted there is hidden. */
export function AnswersView({ sessions, alreadyRead = false, loadError, onRefresh }: AnswersProps) {
  const [view, setView] = useState<"liste" | "moyennes">("liste");
  const { confirm, dialog } = useConfirm();
  const answers = useQuestionnaireAnswers({ sessions, onRefresh, confirm });
  const { withQ, rows, hidden, notionOnly, conversational, notion, notionReading, issuesLoading, cut, showHidden, setShowHidden, viewRow, viewSession, setViewId } = answers;
  const unreadable = [...answers.unreadable, ...cut.map((name) => `${name} (les 1 000 premières lignes seulement)`)];
  const unread = sessions.length === 0 && !alreadyRead;
  const total = unread ? "…" : String(rows.length);
  const masked = showHidden ? 0 : hidden.length;

  // Only what is on screen can be erased: a line hidden since it was ticked is left out.
  const chosen = rows.filter((row) => answers.selectedIds.has(row.sessionId)).map((row) => row.sessionId);
  const all = rows.length > 0 && chosen.length === rows.length;

  const index = viewRow ? rows.findIndex((row) => row.sessionId === viewRow.sessionId) : -1;
  const go = (step: number) => (index >= 0 && rows[index + step] ? () => setViewId(rows[index + step].sessionId) : undefined);
  const opened = useRef<string | null>(null);
  const list = useRef<HTMLTableSectionElement>(null);
  const openId = viewRow && viewSession ? viewRow.sessionId : null;
  useEffect(() => {
    if (openId) opened.current = openId;
    else if (opened.current) {
      list.current?.querySelector<HTMLElement>(`[data-session="${opened.current}"] .adm2-quest-open`)?.focus();
      opened.current = null;
    }
  }, [openId]);

  return (
    <div className="adm2-stack">
      {dialog}
      {loadError ? <p role="alert" className="adm2-notice adm2-notice-bad">Sessions lues en partie ou pas du tout ({loadError}). Les réponses et les moyennes ci-dessous peuvent être incomplètes.</p> : null}
      {openId && viewRow && viewSession ? (
        <AnswerDetail key={openId} session={viewSession} row={viewRow} issues={answers.viewIssues} issuesLoading={issuesLoading} unreadable={unreadable} confirm={confirm}
          onBack={() => setViewId(null)} onPrevious={go(-1)} onNext={go(1)} />
      ) : null}
      <div hidden={openId !== null}><div className="adm2-stack">
        <div className="adm2-line">
          <Segments<"liste" | "moyennes"> label="Réponses ou moyennes" value={view} onChange={setView}
            options={[{ value: "liste", label: `Réponses (${total})` }, { value: "moyennes", label: "Moyennes et paroles" }]} />
          <button type="button" className="adm2-button" onClick={() => { answers.refresh(); answers.rereadIssues(); }}>Rafraîchir</button>
        </div>
        <NotionLine notion={notion} reading={notionReading} hidden={masked} alone={notionOnly.length} />
        <div hidden={view !== "moyennes"}><MeansView rows={conversational} others={rows.length - conversational.length} hidden={masked} unread={unread ? (loadError ? "Aucune réponse lue." : "Lecture des parties…") : null} /></div>
        <section className="adm2-card" aria-labelledby="quest-list" hidden={view !== "liste"}>
          <div className="adm2-line">
            <h2 id="quest-list">Réponses au questionnaire ({total})</h2>
            <div className="adm2-actions">
              {chosen.length > 0 ? <button type="button" className="adm2-button adm2-button-danger" disabled={answers.deleting} onClick={() => void answers.deleteSelected(chosen)}>Supprimer ({chosen.length})</button> : null}
              {hidden.length > 0 ? (
                <button type="button" className="adm2-button" onClick={() => setShowHidden((shown) => !shown)}>
                  {showHidden ? "Masquer les absents de Notion" : `Voir aussi les absents de Notion (${hidden.length})`}
                </button>
              ) : null}
            </div>
          </div>
          {unreadable.length > 0 ? <p role="alert" className="adm2-notice adm2-notice-bad">Traces non lues, ou lues en partie : {unreadable.join(", ")}. Les bugs affichés peuvent être incomplets.</p> : null}
          {rows.length === 0 ? (
            <p className="adm2-empty">{loadError ? "Aucune réponse lue." : unread ? "Lecture des parties…" : hidden.length > 0 ? "Aucune réponse au questionnaire dans Notion." : "Aucune réponse au questionnaire."}</p>
          ) : (
            <>
              <label className="adm2-check">
                <input type="checkbox" checked={all} onChange={() => answers.setSelectedIds(new Set(all ? [] : rows.map((row) => row.sessionId)))} />Tout sélectionner
              </label>
              <div className="adm2-table-scroll">
                <table className="adm2-table adm2-quest-table">
                  <thead>
                    <tr>
                      <th scope="col"><span className="adm2-only-read">Sélection</span></th><th scope="col">Personne</th><th scope="col">Date</th><th scope="col">Appareil</th><th scope="col">Langue</th>
                      <th scope="col">Mode</th><th scope="col" className="adm2-number">Durée</th><th scope="col" className="adm2-number">Répliques</th>
                      <th scope="col" className="adm2-number"><span className="adm2-with-tip">Note <HelpTip subject="Note">Note du bilan, sur 5. « moy. » : moyenne des thèmes notés, quand le bilan n’a pas de note. Les anciens questionnaires sont sur 10.</HelpTip></span></th>
                      <th scope="col">Bugs</th><th scope="col">Notion</th>
                    </tr>
                  </thead>
                  <tbody ref={list}>
                    {rows.map((row) => (
                      <Line key={row.sessionId} row={row} session={withQ.find((session) => session.id === row.sessionId)!} checked={answers.selectedIds.has(row.sessionId)}
                        onCheck={() => answers.toggleSelect(row.sessionId)} onOpen={() => setViewId(row.sessionId)} loading={issuesLoading} unreadable={unreadable} />
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {notionOnly.length > 0 ? (
            <Fold title={`Lignes Notion sans réponse dans l’app (${notionOnly.length})`}>
              <ul className="adm2-lines">
                {notionOnly.map((row) => (
                  <li key={row.pageId}>
                    <a className="adm2-link" href={row.url} target="_blank" rel="noreferrer">{row.people.join(", ") || row.title || row.sessionId}</a>
                    <span className="adm2-help"> · {row.status ?? "sans statut"} · session {row.sessionId.slice(0, 8)}</span>
                  </li>
                ))}
              </ul>
            </Fold>
          ) : null}
        </section>
      </div></div>
    </div>
  );
}

interface LineProps {
  row: QuestionnaireListRow;
  session: SessionRow;
  checked: boolean;
  onCheck: () => void;
  onOpen: () => void;
  loading: boolean;
  unreadable: readonly string[];
}

function Line({ row, session, checked, onCheck, onOpen, loading, unreadable }: LineProps) {
  const small = [
    row.nameSource === "notion" ? row.testerLabel : null, row.nameSource === "email" ? null : row.email,
    environmentName(row.environmentId), row.missingInNotion ? "absent de Notion" : null,
  ].filter(Boolean).join(" · ");
  return (
    <tr data-session={row.sessionId}>
      <td><input type="checkbox" className="adm2-quest-tick" aria-label={`Sélectionner ${row.name}`} checked={checked} onChange={onCheck} /></td>
      <td>
        <button type="button" className="adm2-quest-open" aria-label={`Ouvrir le questionnaire de ${row.name}`} onClick={onOpen}>{row.name}</button>
        <span className="adm2-help adm2-quest-small">{small}</span>
      </td>
      <td>{known(fmt(row.startedAt), "inconnue")}</td>
      <td>{deviceName(row.device)}</td>
      <td>{localeName(row.locale)}</td>
      <td>{row.callMode ? `${CALL_MODE_LABELS[row.callMode]}${row.avatarFallback ? " (repli)" : ""}` : "non enregistré"}</td>
      <td className="adm2-number">{known(formatDuration(row.durationSeconds), "inconnue")}</td>
      <td className="adm2-number">{row.turnCount ?? "inconnu"}</td>
      <td className="adm2-number">{noteOf(row, session).text}</td>
      <td><BugTags counts={row.issues} loading={loading} unreadable={unreadable} /></td>
      <td>{row.notion ? <a className="adm2-link" href={row.notion.url} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${row.name} dans Notion`}>ouvrir</a> : <span className="adm2-help">{row.missingInNotion ? "absent" : "non lu"}</span>}</td>
    </tr>
  );
}

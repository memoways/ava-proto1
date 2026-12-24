import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { SessionRow } from "@/components/admin/SessionsTab";
import { browserConfirm, type Confirm } from "@/components/admin/unsaved/draftOptions";
import { supabase } from "@/integrations/supabase/client";
import { conversationalRows } from "@/services/conversationalQuestionnaireAggregate";
import { buildQuestionnaireRow, loadNotionIndex, notionOnlyRows, splitByNotion, type NotionIndexState } from "@/services/questionnaireAdminList";
import { fetchSessionIssues, type SessionIssue } from "@/services/questionnaireSessionIssues";
import { sessionFacts } from "./questionnaireText";

interface Options {
  sessions: SessionRow[];
  onRefresh: () => void;
  /** Injected in tests; defaults read Notion and the session traces. */
  loadNotion?: () => Promise<NotionIndexState>;
  loadIssues?: typeof fetchSessionIssues;
  /** New admin: names what will be erased, counts what really was, and keeps the list while Notion is read again. */
  confirm?: Confirm;
}

/** The answers, Notion as the reference, and the bugs of their sessions. Shared by the two admins. */
export function useQuestionnaireAnswers({ sessions, onRefresh, loadNotion = loadNotionIndex, loadIssues = fetchSessionIssues, confirm }: Options) {
  const [viewId, setViewId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [notion, setNotion] = useState<NotionIndexState>({ state: "loading" });
  const [notionReading, setNotionReading] = useState(true);
  const [issues, setIssues] = useState<Map<string, SessionIssue[]>>(new Map());
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [unreadable, setUnreadable] = useState<string[]>([]);
  const [cut, setCut] = useState<string[]>([]);
  const [issuesTurn, setIssuesTurn] = useState(0);
  const notionTurn = useRef(0);
  const steady = Boolean(confirm);

  const withQ = useMemo(() => sessions.filter((s) => s.questionnaire_responses), [sessions]);
  const sessionKey = withQ.map((s) => s.id).join(",");

  const readNotion = useCallback(() => {
    const mine = ++notionTurn.current;
    setNotion((current) => (steady && current.state === "ok" ? current : { state: "loading" }));
    setNotionReading(true);
    void loadNotion().then((next) => {
      if (mine !== notionTurn.current) return;
      setNotion(next);
      setNotionReading(false);
    });
  }, [loadNotion, steady]);
  useEffect(() => { readNotion(); }, [readNotion]);

  useEffect(() => {
    let alive = true;
    setIssuesLoading(true);
    void loadIssues(withQ.map((s) => s.id), withQ.map(sessionFacts))
      .then((result) => { if (alive) { setIssues(result.issues); setUnreadable(result.unreadable); setCut(result.cut ?? []); } })
      .catch((error) => { if (alive) setUnreadable([error instanceof Error ? error.message : String(error)]); })
      .finally(() => { if (alive) setIssuesLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reread only when the set of sessions changes, or when asked
  }, [sessionKey, loadIssues, issuesTurn]);
  const rereadIssues = () => setIssuesTurn((turn) => turn + 1);

  const allRows = useMemo(
    () => withQ.map((s) => buildQuestionnaireRow(s, notion, issues.get(s.id)))
      .sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? "")),
    [withQ, notion, issues],
  );
  const { shown, hidden } = useMemo(() => splitByNotion(allRows), [allRows]);
  const rows = showHidden ? allRows : shown;
  const rowIds = useMemo(() => new Set(rows.map((row) => row.sessionId)), [rows]);
  const notionOnly = useMemo(() => notionOnlyRows(notion, new Set(withQ.map((s) => s.id))), [notion, withQ]);

  // The verbatims and averages follow the list (Notion is the reference) and carry the person's name.
  const names = useMemo(() => new Map(allRows.map((row) => [row.sessionId, row.name])), [allRows]);
  const conversational = useMemo(
    () => conversationalRows(withQ.filter((s) => rowIds.has(s.id)).map((s) => ({ ...s, name: names.get(s.id) ?? s.name }))),
    [withQ, rowIds, names],
  );

  const viewSession = viewId ? withQ.find((s) => s.id === viewId) ?? null : null;
  const viewRow = viewId ? allRows.find((row) => row.sessionId === viewId) ?? null : null;
  const viewIssues = viewId ? issues.get(viewId) ?? [] : [];

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selectedIds.size === rows.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(rows.map((row) => row.sessionId)));
  }

  /** Who loses an answer, in the words of the list. */
  function whose(ids: readonly string[]): string {
    const all = ids.map((id) => names.get(id) ?? id.slice(0, 8));
    return all.length > 6 ? `${all.slice(0, 6).join(", ")} et ${all.length - 6} autres` : all.join(", ");
  }

  async function deleteSelected(ids: string[] = Array.from(selectedIds)) {
    if (ids.length === 0) return;
    const title = `Supprimer les réponses questionnaire de ${ids.length} session(s) ?`;
    const agreed = await (confirm ?? browserConfirm)({
      title,
      text: confirm
        ? `${whose(ids)}. La session reste, seules les réponses sont effacées, pour toute l’équipe et sans retour possible. La ligne Notion n’est pas supprimée.`
        : "(La session reste, seules les réponses sont effacées)",
      action: `Supprimer (${ids.length})`,
    });
    if (!agreed) return;
    setDeleting(true);
    const request = supabase
      .from("sessions")
      .update({ questionnaire_responses: null })
      .in("id", ids);
    // A refused row answers no error: only the rows given back were erased.
    const { data: erased, error } = confirm ? await request.select("id") : { data: null, error: (await request).error };
    if (error) {
      toast.error("Erreur: " + error.message);
    } else {
      if (erased && erased.length < ids.length) toast.warning(`${erased.length} questionnaire(s) effacé(s) sur ${ids.length} : la base a refusé les autres.`);
      else toast.success(`${ids.length} questionnaire(s) effacé(s)`);
      setSelectedIds(new Set());
      onRefresh();
    }
    setDeleting(false);
  }

  const refresh = () => { onRefresh(); readNotion(); };

  return {
    withQ, allRows, rows, hidden, notionOnly, conversational, notion, notionReading, issuesLoading, unreadable, cut, showHidden, setShowHidden,
    selectedIds, setSelectedIds, toggleSelect, toggleAll, deleting, deleteSelected, refresh, rereadIssues,
    setViewId, viewSession, viewRow, viewIssues,
  };
}

export type QuestionnaireAnswersState = ReturnType<typeof useQuestionnaireAnswers>;

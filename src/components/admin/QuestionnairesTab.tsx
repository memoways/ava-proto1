import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import QuestionnaireQuestionsEditor from "./QuestionnaireQuestionsEditor";
import QuestionnaireScoreEditor from "./QuestionnaireScoreEditor";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Trash2, ExternalLink, RefreshCw } from "lucide-react";
import type { SessionRow } from "./SessionsTab";
import { isConversationalQuestionnaire } from "@/services/conversationalQuestionnaire";
import { conversationalRows, DEVICE_LABELS } from "@/services/conversationalQuestionnaireAggregate";
import { ConversationalQuestionnaireDetail, ConversationalQuestionnairesPanel } from "./ConversationalQuestionnairesPanel";
import QuestionnaireSessionIssuesPanel, { IssueBadge } from "./QuestionnaireSessionIssuesPanel";
import {
  buildQuestionnaireRow,
  conversationalData,
  diagnosticText,
  formatDuration,
  formatNote,
  loadNotionIndex,
  notionOnlyRows,
  splitByNotion,
  type NotionIndexState,
  type QuestionnaireListRow,
} from "@/services/questionnaireAdminList";
import { fetchSessionIssues, type SessionFacts, type SessionIssue } from "@/services/questionnaireSessionIssues";
import { isLocale, LOCALE_ADMIN_NAMES } from "@/services/locale/locales";

const fmt = (d: string | null) => d ? new Date(d).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" }) : "—";
const CALL_MODE_LABELS = { streaming_avatar: "Avatar vidéo", tts: "Voix seule" } as const;
const FILM_LABELS = { vu: "Vu avant", pas_vu: "Pas vu", rappel: "Rappel vidéo" } as const;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="break-words font-medium">{value}</p>
    </div>
  );
}

type IssuesLoader = typeof fetchSessionIssues;
type NotionLoader = () => Promise<NotionIndexState>;

interface Props {
  sessions: SessionRow[];
  onRefresh: () => void;
  /** Injected in tests; defaults read Notion and the session traces. */
  loadNotion?: NotionLoader;
  loadIssues?: IssuesLoader;
}

/** Admin › Données › Questionnaires: the answers, the questions that are asked, the proposed note. */
export default function QuestionnairesTab(props: Props) {
  const [tab, setTab] = useState("answers");
  const confirmLeave = useConfirmLeave();
  return (
    <Tabs value={tab} onValueChange={(next) => confirmLeave(() => setTab(next))}>
      <TabsList className="mb-3">
        <TabsTrigger value="answers">Réponses</TabsTrigger>
        <TabsTrigger value="questions">Questions</TabsTrigger>
        <TabsTrigger value="score">Note proposée</TabsTrigger>
      </TabsList>
      <TabsContent value="answers"><QuestionnaireAnswers {...props} /></TabsContent>
      <TabsContent value="questions"><QuestionnaireQuestionsEditor /></TabsContent>
      <TabsContent value="score"><QuestionnaireScoreEditor /></TabsContent>
    </Tabs>
  );
}

function sessionFacts(session: SessionRow): SessionFacts {
  const data = conversationalData(session);
  const context = data?.session_context;
  const gmFallbacks = (session.conversation_log ?? []).flatMap((message, index) =>
    message.gmFallback ? [{ ...message.gmFallback, turn: index }] : []);
  return {
    sessionId: session.id,
    micErrors: context?.mic_errors ?? null,
    avatarFallback: context?.avatar_fallback ?? null,
    gmFallbacks: gmFallbacks as SessionFacts["gmFallbacks"],
  };
}

function localeLabel(locale: string | null): string {
  if (!locale) return "—";
  return isLocale(locale) ? LOCALE_ADMIN_NAMES[locale] : locale;
}

function deviceLabel(device: string | null): string {
  if (!device) return "—";
  return DEVICE_LABELS[device as keyof typeof DEVICE_LABELS] ?? device;
}

function NotionStatus({ state, hidden, notionOnly }: { state: NotionIndexState; hidden: number; notionOnly: number }) {
  if (state.state === "loading") return <p className="text-xs text-muted-foreground">Lecture de Notion…</p>;
  if (state.state === "unavailable") {
    return (
      <p className="text-xs text-destructive" data-testid="notion-status">
        Notion non lu ({state.error}) : toutes les réponses de l'app sont affichées, noms tirés des invitations.
      </p>
    );
  }
  return (
    <p className="text-xs text-muted-foreground" data-testid="notion-status">
      Synchronisé avec Notion « Questionnaire AVA » à {new Date(state.readAt).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" })}
      {hidden > 0 ? ` · ${hidden} réponse${hidden > 1 ? "s" : ""} masquée${hidden > 1 ? "s" : ""} (supprimée${hidden > 1 ? "s" : ""} dans Notion)` : ""}
      {notionOnly > 0 ? ` · ${notionOnly} ligne${notionOnly > 1 ? "s" : ""} Notion sans réponse dans l'app` : ""}
    </p>
  );
}

function QuestionnaireAnswers({ sessions, onRefresh, loadNotion = loadNotionIndex, loadIssues = fetchSessionIssues }: Props) {
  const [viewId, setViewId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [notion, setNotion] = useState<NotionIndexState>({ state: "loading" });
  const [issues, setIssues] = useState<Map<string, SessionIssue[]>>(new Map());
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [unreadable, setUnreadable] = useState<string[]>([]);

  const withQ = useMemo(() => sessions.filter((s) => s.questionnaire_responses), [sessions]);
  const sessionKey = withQ.map((s) => s.id).join(",");

  const readNotion = useCallback(() => {
    setNotion({ state: "loading" });
    void loadNotion().then(setNotion);
  }, [loadNotion]);
  useEffect(() => { readNotion(); }, [readNotion]);

  useEffect(() => {
    let alive = true;
    setIssuesLoading(true);
    void loadIssues(withQ.map((s) => s.id), withQ.map(sessionFacts))
      .then((result) => { if (alive) { setIssues(result.issues); setUnreadable(result.unreadable); } })
      .catch((error) => { if (alive) setUnreadable([error instanceof Error ? error.message : String(error)]); })
      .finally(() => { if (alive) setIssuesLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reread only when the set of sessions changes
  }, [sessionKey, loadIssues]);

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

  async function deleteSelected() {
    if (selectedIds.size === 0) return;
    if (!confirm(`Supprimer les réponses questionnaire de ${selectedIds.size} session(s) ? (La session reste, seules les réponses sont effacées)`)) return;
    setDeleting(true);
    const ids = Array.from(selectedIds);
    const { error } = await supabase
      .from("sessions")
      .update({ questionnaire_responses: null })
      .in("id", ids);
    if (error) {
      toast.error("Erreur: " + error.message);
    } else {
      toast.success(`${ids.length} questionnaire(s) effacé(s)`);
      setSelectedIds(new Set());
      onRefresh();
    }
    setDeleting(false);
  }

  const refresh = () => { onRefresh(); readNotion(); };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Réponses au questionnaire <span className="text-sm font-normal text-muted-foreground">({rows.length})</span></h2>
        <div className="flex flex-wrap gap-2">
          {selectedIds.size > 0 && (
            <Button size="sm" variant="destructive" onClick={deleteSelected} disabled={deleting}>
              <Trash2 className="w-3 h-3 mr-1" /> Supprimer ({selectedIds.size})
            </Button>
          )}
          {hidden.length > 0 && (
            <Button size="sm" variant="outline" onClick={() => setShowHidden((value) => !value)} aria-pressed={showHidden}>
              {showHidden ? "Masquer les absents de Notion" : `Voir aussi les absents de Notion (${hidden.length})`}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={refresh}><RefreshCw className="mr-1 h-3 w-3" /> Rafraîchir</Button>
        </div>
      </div>
      <div className="mb-3"><NotionStatus state={notion} hidden={hidden.length} notionOnly={notionOnly.length} /></div>

      <div className="overflow-x-auto border rounded-lg">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-left text-muted-foreground">
              <th className="p-2 w-8">
                <Checkbox
                  aria-label="Tout sélectionner"
                  checked={rows.length > 0 && selectedIds.size === rows.length}
                  onCheckedChange={toggleAll}
                />
              </th>
              <th className="p-2 font-medium">Personne</th>
              <th className="p-2 font-medium">Date</th>
              <th className="p-2 font-medium">Appareil</th>
              <th className="p-2 font-medium">Langue</th>
              <th className="p-2 font-medium">Mode</th>
              <th className="p-2 text-right font-medium">Durée</th>
              <th className="p-2 text-right font-medium">Répliques</th>
              <th className="p-2 text-right font-medium">Note</th>
              <th className="p-2 font-medium">Bugs</th>
              <th className="p-2 font-medium">Notion</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <QuestionnaireLine
                key={row.sessionId}
                row={row}
                session={withQ.find((s) => s.id === row.sessionId)!}
                selected={selectedIds.has(row.sessionId)}
                issuesLoading={issuesLoading}
                onToggle={() => toggleSelect(row.sessionId)}
                onOpen={() => setViewId(row.sessionId)}
              />
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="p-4 text-muted-foreground text-sm text-center">Aucune réponse au questionnaire</p>
        )}
      </div>

      {notionOnly.length > 0 && (
        <details className="mt-3 rounded-md border p-2 text-sm" data-testid="notion-only">
          <summary className="cursor-pointer">Lignes Notion sans réponse dans l'app ({notionOnly.length})</summary>
          <ul className="mt-2 space-y-1">
            {notionOnly.map((row) => (
              <li key={row.pageId}>
                <a href={row.url} target="_blank" rel="noreferrer" className="underline">{row.people.join(", ") || row.title || row.sessionId}</a>
                <span className="ml-2 text-xs text-muted-foreground">{row.status ?? "sans statut"} · session {row.sessionId.slice(0, 8)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {conversational.length > 0 && <div className="mt-6"><ConversationalQuestionnairesPanel rows={conversational} /></div>}

      <Dialog open={!!viewSession} onOpenChange={(open) => !open && setViewId(null)}>
        <DialogContent className="w-[96vw] max-w-6xl max-h-[92vh] overflow-y-auto">
          {viewSession && viewRow && (
            <QuestionnaireDetailView
              session={viewSession}
              row={viewRow}
              issues={viewIssues}
              issuesLoading={issuesLoading}
              unreadable={unreadable}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function legacyNote(session: SessionRow): string {
  const rating = session.questionnaire_responses?.experience_rating;
  return typeof rating === "number" ? `${rating}/10` : "—";
}

function QuestionnaireLine({ row, session, selected, issuesLoading, onToggle, onOpen }: {
  row: QuestionnaireListRow;
  session: SessionRow;
  selected: boolean;
  issuesLoading: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const conversational = isConversationalQuestionnaire(session.questionnaire_responses);
  const bugCount = row.issues.failures + row.issues.fallbacks;
  return (
    <tr
      className={`cursor-pointer border-b hover:bg-accent/40 focus-visible:bg-accent/40 focus-visible:outline-none ${row.missingInNotion ? "opacity-60" : ""}`}
      onClick={onOpen}
      onKeyDown={(event) => { if (event.key === "Enter") onOpen(); }}
      tabIndex={0}
      aria-label={`Ouvrir le questionnaire de ${row.name}`}
      data-testid={`questionnaire-row-${row.sessionId}`}
    >
      <td className="p-2" onClick={(event) => event.stopPropagation()}>
        <Checkbox aria-label={`Sélectionner ${row.name}`} checked={selected} onCheckedChange={onToggle} />
      </td>
      <td className="p-2">
        <p className="font-medium">{row.name}</p>
        <p className="text-xs text-muted-foreground">
          {row.nameSource === "notion" && row.testerLabel ? `${row.testerLabel} · ` : ""}
          {row.email && row.nameSource !== "email" ? `${row.email} · ` : ""}
          {row.environmentId}
          {row.missingInNotion ? " · absent de Notion" : ""}
        </p>
      </td>
      <td className="p-2 whitespace-nowrap text-xs">{fmt(row.startedAt)}</td>
      <td className="p-2 text-xs">{deviceLabel(row.device)}</td>
      <td className="p-2 text-xs">{localeLabel(row.locale)}</td>
      <td className="p-2 text-xs">{row.callMode ? `${CALL_MODE_LABELS[row.callMode]}${row.avatarFallback ? " (repli)" : ""}` : "—"}</td>
      <td className="p-2 text-right text-xs tabular-nums whitespace-nowrap">{formatDuration(row.durationSeconds)}</td>
      <td className="p-2 text-right text-xs tabular-nums">{row.turnCount ?? "—"}</td>
      <td className="p-2 text-right tabular-nums whitespace-nowrap">{conversational ? formatNote(row.note) : legacyNote(session)}</td>
      <td className="p-2">
        {issuesLoading ? <span className="text-xs text-muted-foreground">…</span> : (
          <div className="flex flex-wrap gap-1">
            {bugCount > 0 && <IssueBadge kind="failure" count={bugCount} />}
            {bugCount === 0 && row.issues.slow === 0 && <span className="text-xs text-muted-foreground">aucun</span>}
            {row.issues.slow > 0 && <IssueBadge kind="slow" count={row.issues.slow} />}
          </div>
        )}
      </td>
      <td className="p-2" onClick={(event) => event.stopPropagation()}>
        {row.notion ? (
          <a href={row.notion.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline" aria-label={`Ouvrir ${row.name} dans Notion`}>
            <ExternalLink className="h-3 w-3" /> ouvrir
          </a>
        ) : <span className="text-xs text-muted-foreground">—</span>}
      </td>
    </tr>
  );
}

function QuestionnaireDetailView({ session, row, issues, issuesLoading, unreadable }: {
  session: SessionRow;
  row: QuestionnaireListRow;
  issues: readonly SessionIssue[];
  issuesLoading: boolean;
  unreadable: readonly string[];
}) {
  const data = conversationalData(session);
  const context = data?.session_context;
  const legacy = session.questionnaire_responses && !data ? session.questionnaire_responses : null;
  const ms = (value: number | null | undefined) => (value == null ? "—" : `${(value / 1000).toFixed(1).replace(".", ",")} s`);
  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle className="text-xl">{row.name}</DialogTitle>
        <DialogDescription>
          {fmt(row.startedAt)} · {deviceLabel(row.device)} · {localeLabel(row.locale)} · {row.environmentId}
          {row.email ? ` · ${row.email}` : ""}
          {row.notion ? <> · <a href={row.notion.url} target="_blank" rel="noreferrer" className="underline">ligne Notion</a></> : ""}
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-4 lg:grid-cols-8" data-testid="questionnaire-context">
        <Stat label="Note" value={data ? formatNote(row.note) : legacyNote(session)} />
        <Stat label="Durée" value={formatDuration(row.durationSeconds)} />
        <Stat label="Répliques" value={String(row.turnCount ?? "—")} />
        <Stat label="Mode" value={row.callMode ? `${CALL_MODE_LABELS[row.callMode]}${row.avatarFallback ? " (repli voix)" : ""}` : "—"} />
        <Stat label="Réponse moyenne" value={ms(context?.avg_latency_ms)} />
        <Stat label="Réponse la plus lente" value={ms(context?.max_latency_ms)} />
        <Stat label="Personnages" value={context?.characters_called?.length ? context.characters_called.map((c) => (c === "max" ? "Max" : "Emma")).join(", ") : "—"} />
        <Stat label="Fin" value={context?.end_reason ?? session.game_over_reason ?? "—"} />
        {context && <Stat label="Film" value={context.film ? FILM_LABELS[context.film] : "—"} />}
        {context && <Stat label="Mains libres" value={context.hands_free ? "Oui" : "Non"} />}
        {context && <Stat label="Erreurs micro" value={String(context.mic_errors ?? 0)} />}
        {data?.choices?.age && <Stat label="Âge" value={data.choices.age} />}
        <Stat label="Testeur" value={row.testerLabel ?? "—"} />
        <Stat label="Session" value={session.id.slice(0, 8)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          {data && <ConversationalQuestionnaireDetail data={data} locale={session.locale} sessionId={session.id} />}
          {legacy && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Stat label="Note expérience" value={`${legacy.experience_rating}/10`} />
                <Stat label="Mot clé" value={legacy.experience_word || "—"} />
                <Stat label="Immersion histoire" value={`${legacy.immersion_story}/5`} />
                <Stat label="Immersion naturel" value={`${legacy.immersion_natural}/5`} />
                <Stat label="Écoute Max" value={`${legacy.mechanic_listening}/5`} />
                <Stat label="Latence gênante" value={legacy.mechanic_latency || "—"} />
                <Stat label="Compris objectif" value={legacy.narration_understood || "—"} />
                <Stat label="Envie continuer" value={`${legacy.narration_continue}/5`} />
              </div>
              {legacy.open_feedback && <p className="rounded bg-muted/20 p-3 text-[15px] leading-relaxed italic">{legacy.open_feedback}</p>}
              {legacy.suggestions && <p className="rounded bg-muted/20 p-3 text-[15px] leading-relaxed italic">{legacy.suggestions}</p>}
            </div>
          )}
        </div>
        <div className="lg:sticky lg:top-0 lg:self-start">
          <QuestionnaireSessionIssuesPanel
            sessionId={session.id}
            issues={issues}
            loading={issuesLoading}
            unreadable={unreadable}
            diagnostic={diagnosticText(row, data, issues)}
          />
        </div>
      </div>
    </div>
  );
}

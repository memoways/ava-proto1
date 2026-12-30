import { displayNameForCharacter } from "@/services/characterRegistry";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import QuestionnaireQuestionsEditor from "./QuestionnaireQuestionsEditor";
import QuestionnaireScoreEditor from "./QuestionnaireScoreEditor";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, ExternalLink, RefreshCw } from "lucide-react";
import type { SessionRow } from "./SessionsTab";
import { isConversationalQuestionnaire } from "@/services/conversationalQuestionnaire";
import { ConversationalQuestionnaireDetail, ConversationalQuestionnairesPanel } from "./ConversationalQuestionnairesPanel";
import QuestionnaireSessionIssuesPanel, { IssueBadge } from "./QuestionnaireSessionIssuesPanel";
import {
  conversationalData,
  diagnosticText,
  formatDuration,
  formatNote,
  type NotionIndexState,
  type QuestionnaireListRow,
} from "@/services/questionnaireAdminList";
import type { SessionIssue } from "@/services/questionnaireSessionIssues";
import { CALL_MODE_LABELS, deviceLabel, FILM_LABELS, fmt, legacyNote, localeLabel, ms } from "./questionnaires/questionnaireText";
import { useQuestionnaireAnswers } from "./questionnaires/useQuestionnaireAnswers";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="break-words font-medium">{value}</p>
    </div>
  );
}

type Props = Omit<Parameters<typeof useQuestionnaireAnswers>[0], "confirm">;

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

function QuestionnaireAnswers(props: Props) {
  const {
    withQ, rows, hidden, notionOnly, conversational, notion, issuesLoading, unreadable, showHidden, setShowHidden,
    selectedIds, toggleSelect, toggleAll, deleting, deleteSelected, refresh, setViewId, viewSession, viewRow, viewIssues,
  } = useQuestionnaireAnswers(props);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Réponses au questionnaire <span className="text-sm font-normal text-muted-foreground">({rows.length})</span></h2>
        <div className="flex flex-wrap gap-2">
          {selectedIds.size > 0 && (
            <Button size="sm" variant="destructive" onClick={() => void deleteSelected()} disabled={deleting}>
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
        <Stat label="Personnages" value={context?.characters_called?.length ? context.characters_called.map(displayNameForCharacter).join(", ") : "—"} />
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

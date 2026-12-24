import { explainMissedMoment, type MissedCatalogVideo, type MissedExplanation } from "@/services/cinematicMissedExplanation";
import { useEffect, useMemo, useState } from "react";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import ToldMomentMissingList from "@/components/ToldMomentMissingList";
import annotationsText from "../../docs/eval/cinematiques_annotations.json?raw";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatUsd } from "@/services/locale/translationDrafts";
import {
  CHANGE_AREAS,
  CHANGE_AREA_LABELS,
  FEEDBACK_TYPES,
  FEEDBACK_TYPE_LABELS,
  MISSING_FIELDS,
  MISSING_FIELD_LABELS,
  STRUCTURING_MODEL,
  buildValidatedVersion,
  cinematicWorkCsv,
  cinematicWorkList,
  emptyStructure,
  estimateStructuring,
  generateStructuredDrafts,
  loadFeedbackBoard,
  missingWorkCsv,
  missingWorkList,
  productionMarkdown,
  splitExtractRows,
  supabaseAdminFeedbackWriter,
  type AdminFeedbackWriter,
  type FeedbackBoard,
  type FeedbackItem,
  type FeedbackType,
  type StructuredFeedback,
} from "@/services/cinematicFeedbackBoard";
import {
  ACTION_HINTS,
  ACTION_LABELS,
  FEEDBACK_ACTIONS,
  UNDECIDED_LABEL,
  benchEntry,
  benchEntryJson,
  buildBoardDecision,
  cardTitle,
  cinematicBlockReasons,
  essentials,
  momentCards,
  parseAnnotations,
  perCinematicDecisions,
  rowsOfTesters,
  testerOf,
  testerRows,
  type AnalysisTurn,
  type FeedbackAction,
  type MomentCard,
} from "@/services/cinematicFeedbackActions";
import { loadCinematicPlans, sendToProduction } from "@/services/cinematicPlansService";
import {
  compactId,
  mentionsMoment,
  momentRef,
  type CinematicPlan,
} from "../../supabase/functions/_shared/cinematicPlans";

const NO_CATALOG: MissedCatalogVideo[] = [];
const ANNOTATIONS = parseAnnotations(annotationsText);
const ANNOTATIONS_FILE = "docs/eval/cinematiques_annotations.json";

function download(name: string, type: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function when(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString("fr-CH", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "";
}

function average(value: number | null): string {
  return value == null ? "—" : value.toFixed(1).replace(".", ",");
}

const ACTION_STYLES: Record<FeedbackAction, string> = {
  algorithm: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100",
  describe: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100",
  redo: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  create: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100",
};

type Show = "todo" | "handled" | "all";

interface Draft {
  structure: StructuredFeedback;
  text: string;
  origin: "llm_draft" | "manual";
}

function StructureView({ structure }: { structure: StructuredFeedback }) {
  return (
    <div className="space-y-0.5 text-xs" data-testid="feedback-structure">
      <p><Badge variant="outline">{FEEDBACK_TYPE_LABELS[structure.type]}</Badge></p>
      {structure.works && <p>Ce qui marche : {structure.works}</p>}
      {structure.fails && <p>Ce qui ne marche pas : {structure.fails}</p>}
      {CHANGE_AREAS.filter((area) => structure.changes[area]).map((area) => (
        <p key={area}>À changer ({CHANGE_AREA_LABELS[area]}) : {structure.changes[area]}</p>
      ))}
      {structure.type === "missing" && MISSING_FIELDS.filter((field) => structure.missing[field]).map((field) => (
        <p key={field}>{MISSING_FIELD_LABELS[field]} : {structure.missing[field]}</p>
      ))}
    </div>
  );
}

function DraftEditor({ draft, onChange, onValidate, onDiscard, busy }: {
  draft: Draft;
  onChange: (next: Draft) => void;
  onValidate: () => void;
  onDiscard: () => void;
  busy: boolean;
}) {
  const set = (patch: Partial<StructuredFeedback>) => onChange({ ...draft, structure: { ...draft.structure, ...patch } });
  return (
    <div className="space-y-2 rounded-md border border-amber-400/60 bg-amber-50/40 p-2 dark:bg-amber-950/20" data-testid="feedback-draft">
      <p className="text-xs font-medium">
        {draft.origin === "llm_draft" ? "Brouillon proposé par le modèle : à relire, rien n'est enregistré avant « Valider »." : "Fiche du retour, à la main."}
      </p>
      <Textarea value={draft.text} onChange={(event) => onChange({ ...draft, text: event.target.value })} aria-label="Texte du commentaire" rows={2} />
      <Select value={draft.structure.type} onValueChange={(value) => set({ type: value as FeedbackType })}>
        <SelectTrigger className="w-48" aria-label="Type de retour"><SelectValue /></SelectTrigger>
        <SelectContent>
          {FEEDBACK_TYPES.map((type) => <SelectItem key={type} value={type}>{FEEDBACK_TYPE_LABELS[type]}</SelectItem>)}
        </SelectContent>
      </Select>
      <div className="grid gap-2 md:grid-cols-2">
        <Input value={draft.structure.works} onChange={(event) => set({ works: event.target.value })} placeholder="Ce qui marche" aria-label="Ce qui marche" />
        <Input value={draft.structure.fails} onChange={(event) => set({ fails: event.target.value })} placeholder="Ce qui ne marche pas" aria-label="Ce qui ne marche pas" />
        {CHANGE_AREAS.map((area) => (
          <Input
            key={area}
            value={draft.structure.changes[area]}
            onChange={(event) => set({ changes: { ...draft.structure.changes, [area]: event.target.value } })}
            placeholder={`À changer : ${CHANGE_AREA_LABELS[area]}`}
            aria-label={`À changer : ${CHANGE_AREA_LABELS[area]}`}
          />
        ))}
      </div>
      {draft.structure.type === "missing" && (
        <div className="grid gap-2 md:grid-cols-2">
          {MISSING_FIELDS.map((field) => (
            <Input
              key={field}
              value={draft.structure.missing[field]}
              onChange={(event) => set({ missing: { ...draft.structure.missing, [field]: event.target.value } })}
              placeholder={MISSING_FIELD_LABELS[field]}
              aria-label={MISSING_FIELD_LABELS[field]}
            />
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" size="sm" disabled={busy} onClick={onValidate}>Valider et enregistrer</Button>
        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onDiscard}>Écarter</Button>
      </div>
    </div>
  );
}

function ActionBadge({ action }: { action: FeedbackAction | null }) {
  return action
    ? <span className={`rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${ACTION_STYLES[action]}`}>{ACTION_LABELS[action]}</span>
    : <span className="rounded bg-muted px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{UNDECIDED_LABEL}</span>;
}

function Bar({ label, count, total }: { label: string; count: number; total: number }) {
  const width = total > 0 ? Math.max(2, Math.round((count / total) * 100)) : 0;
  return (
    <div className="grid grid-cols-[minmax(0,16rem)_1fr_3rem] items-center gap-2 text-xs">
      <span className="truncate" title={label}>{label}</span>
      <span className="h-2 rounded bg-muted"><span className="block h-2 rounded bg-primary/70" style={{ width: `${width}%` }} /></span>
      <span className="text-right tabular-nums">{count}</span>
    </div>
  );
}

const NEW_PLAN = "new";

/**
 * Battery lot 7: the plans of a moment (state, version to test again) and « Envoyer à la production » on « Créer » and
 * « Refaire ». A plan is found again by the call and turn written in its « Retours de conversation ».
 */
function ProductionBlock({ card, plans, videos, busy, onSend }: {
  card: MomentCard;
  plans: readonly CinematicPlan[];
  videos: ReadonlyMap<string, string>;
  busy: boolean;
  onSend: (planId: string | null) => void;
}) {
  const [target, setTarget] = useState(NEW_PLAN);
  const ref = momentRef(card.sessionId, card.turnIndex, card.anchorId);
  const linked = plans.filter((plan) => mentionsMoment(plan.feedback, ref));
  const others = plans.filter((plan) => !linked.includes(plan));
  const sendable = card.action === "redo" || card.action === "create";
  // Once a moment has a plan, only another existing plan may receive it: « Nouveau plan » would be a duplicate.
  const chosen = others.some((plan) => plan.id === target) ? target : linked.length ? "" : NEW_PLAN;
  if (!linked.length && !sendable) return null;
  return (
    <div className="space-y-1 text-xs" data-testid="feedback-production">
      {linked.map((plan) => {
        const online = plan.videoPageId ? videos.get(plan.videoPageId) : undefined;
        return (
          <p key={plan.id}>
            <span className="font-medium">Plan :</span>{" "}
            <a className="underline" href={plan.url} target="_blank" rel="noreferrer">{plan.title}</a>
            {" · "}{plan.state || "sans état"}
            {" · "}
            {online
              ? <strong>Version à retester : « {online} » (en ligne)</strong>
              : plan.videoPageId
                ? <a className="underline" href={plan.videoPageUrl} target="_blank" rel="noreferrer">nouvelle vidéo déposée, pas encore en ligne</a>
                : "pas encore de nouvelle vidéo"}
          </p>
        );
      })}
      {sendable && others.length + (linked.length ? 0 : 1) > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Select value={chosen} onValueChange={setTarget} disabled={busy}>
            <SelectTrigger className="h-8 w-72" aria-label="Plan à créer ou compléter"><SelectValue placeholder="Ajouter à un autre plan" /></SelectTrigger>
            <SelectContent>
              {!linked.length && <SelectItem value={NEW_PLAN}>Nouveau plan</SelectItem>}
              {others.map((plan) => <SelectItem key={plan.id} value={plan.id}>Compléter : {plan.title}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" disabled={busy || !chosen} onClick={() => onSend(chosen === NEW_PLAN ? null : chosen)}>
            Envoyer à la production
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Admin › Décisions vidéo › Retours cinématiques (cinematics-as-memories plan, lot 1): « L'essentiel » first, then one
 * card per moment with the action to take (Algorithme, Décrire, Refaire, Créer), and a read-only « Analyse ». Choices
 * and « Traité » append `source: 'admin'` rows; nothing changes which video plays. « Envoyer à la production » is the
 * only write to Notion (« Plans cinématiques »); « Ajouter au banc » only exports.
 */
/** Lot 4: does the missing cinematic exist (set aside, and why) or is it to be made. */
function MissedWhy({ explanation }: { explanation: MissedExplanation | null }) {
  if (!explanation || !(explanation.choice || explanation.souvenirs.length)) return null;
  return (
    <div className="space-y-1 rounded-md bg-muted/50 p-2 text-xs" data-testid="feedback-missed-why" data-verdict={explanation.verdict}>
      <p className="font-medium">{explanation.headline}</p>
      <p>{explanation.choice}</p>
      {explanation.souvenirs.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

export default function CinematicFeedbackPanel({
  days,
  reloadKey = 0,
  decisionTurns = [],
  decisionsUnread,
  writer = supabaseAdminFeedbackWriter,
  generate = generateStructuredDrafts,
  load = loadFeedbackBoard,
  labeller = "page Retours cinématiques",
  loadPlans = loadCinematicPlans,
  send = sendToProduction,
  onDrafts,
  confirm: ask,
}: {
  days: number;
  reloadKey?: number;
  /** Decisions of the video journal for the same period, for « Analyse ». */
  decisionTurns?: readonly AnalysisTurn[];
  /** New admin: why these decisions are not there yet; said instead of « Aucune décision ». */
  decisionsUnread?: string | null;
  writer?: AdminFeedbackWriter;
  generate?: typeof generateStructuredDrafts;
  load?: typeof loadFeedbackBoard;
  /** Name written as `labelledBy` in a bench entry. */
  labeller?: string;
  loadPlans?: typeof loadCinematicPlans;
  send?: typeof sendToProduction;
  /** New admin: how many sheets hold something typed or proposed that is not recorded. */
  onDrafts?: (count: number) => void;
  /** New admin: asks before such a sheet is thrown away. */
  confirm?: Confirm;
}) {
  const [plans, setPlans] = useState<CinematicPlan[] | null>(null);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [board, setBoard] = useState<FeedbackBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [localReload, setLocalReload] = useState(0);
  const [tester, setTester] = useState("all");
  const [show, setShow] = useState<Show>("todo");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<Map<string, Draft>>(new Map());
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    load({ sinceDays: days })
      .then((next) => { if (!cancelled) setBoard(next); })
      .catch((error: unknown) => {
        if (!cancelled) setBoard({ rows: [], titles: new Map(), sessions: new Map(), zeroRows: false, error: error instanceof Error ? error.message : "lecture impossible" });
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [days, reloadKey, localReload, load]);

  useEffect(() => {
    let cancelled = false;
    loadPlans()
      .then((next) => { if (!cancelled) { setPlans(next); setPlansError(null); } })
      .catch((error: unknown) => { if (!cancelled) setPlansError(error instanceof Error ? error.message : "lecture impossible"); });
    return () => { cancelled = true; };
  }, [reloadKey, loadPlans]);

  /** « Vidéos AVA » page → title of the video the game can play (only « En ligne » videos are synced). */
  const videosByPage = useMemo(() => new Map((board?.videos ?? [])
    .filter((video) => video.notion_id)
    .map((video) => [compactId(video.notion_id as string), video.title] as [string, string])), [board]);

  const context = useMemo(() => ({
    sessions: board?.sessions ?? new Map(),
    titles: board?.titles ?? new Map(),
    videos: board?.videos ?? [...(board?.titles ?? new Map()).entries()].map(([id, title]) => ({ id, title, characters: null })),
    people: board?.people ?? new Map(),
    annotations: ANNOTATIONS,
  }), [board]);
  const allRows = useMemo(() => board?.rows ?? [], [board]);
  const testers = useMemo(() => [...new Set(testerRows(allRows).map((row) => testerOf(row, context)))].sort((a, b) => a.localeCompare(b, "fr")), [allRows, context]);
  const rows = useMemo(() => rowsOfTesters(allRows, tester === "all" ? null : new Set([tester]), context), [allRows, tester, context]);
  const cards = useMemo(() => momentCards(rows, context), [rows, context]);
  const split = useMemo(() => splitExtractRows(rows, board?.catalog ?? []), [rows, board]);
  const summary = useMemo(() => essentials(split.cinematics, cards), [split, cards]);
  const extractSummary = useMemo(() => essentials(split.extracts, []), [split]);
  const cinematics = useMemo(() => cinematicWorkList(split.cinematics, context.titles), [split, context]);
  const extracts = useMemo(() => cinematicWorkList(split.extracts, context.titles), [split, context]);
  const missing = useMemo(() => missingWorkList(rows), [rows]);
  const decisionsByVideo = useMemo(() => perCinematicDecisions(decisionTurns), [decisionTurns]);
  const blocks = useMemo(() => cinematicBlockReasons(decisionTurns), [decisionTurns]);
  const sessionTitles = useMemo(() => new Map([...context.sessions.entries()].map(([id, session]) => [id, session.title])), [context]);

  const items = cards.flatMap((card) => card.items);
  const itemById = new Map(items.map((item) => [item.original.id, item]));
  const chosen = [...selected].map((id) => itemById.get(id)).filter((item): item is FeedbackItem => Boolean(item?.text));
  const estimate = estimateStructuring(chosen);
  const visible = cards.filter((card) => show === "all" || (show === "handled" ? card.handled : !card.handled));

  const startOf = (item: FeedbackItem): Draft => ({ structure: item.structure ?? emptyStructure(item.original), text: item.text, origin: "manual" });
  const edited = (id: string, draft: Draft) => {
    const item = itemById.get(id);
    return draft.origin === "llm_draft" || !item || JSON.stringify(draft) !== JSON.stringify(startOf(item));
  };
  const editedCount = [...drafts].filter(([id, draft]) => edited(id, draft)).length;
  useEffect(() => { onDrafts?.(editedCount); }, [onDrafts, editedCount]);
  const discard = async (id: string, draft: Draft) => {
    if (ask && edited(id, draft) && !(await ask({ title: "Écarter cette fiche ?", text: "Ce qui est écrit dans la fiche est perdu. Le retour d’origine reste.", action: "Écarter" }))) return;
    setDraft(id, null);
  };

  const setDraft = (id: string, draft: Draft | null) => setDrafts((current) => {
    const next = new Map(current);
    if (draft) next.set(id, draft); else next.delete(id);
    return next;
  });
  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const decide = async (card: MomentCard, decision: { action: FeedbackAction | null; handled: boolean }, done: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await writer(buildBoardDecision(card, decision));
      setMessage({ ok: true, text: done });
      setLocalReload((key) => key + 1);
    } catch (error) {
      setMessage({ ok: false, text: `Non enregistré : ${error instanceof Error ? error.message : "erreur"}` });
    } finally {
      setBusy(false);
    }
  };

  const sendCard = async (card: MomentCard, planId: string | null) => {
    setBusy(true);
    setMessage(null);
    const shown = board?.videos?.find((video) => video.id === card.videoId);
    try {
      const result = await send({
        plan_id: planId,
        action: card.action === "redo" ? "Refaire" : "Créer",
        ref: momentRef(card.sessionId, card.turnIndex, card.anchorId),
        testers: card.testers,
        texts: card.texts,
        video_title: card.videoTitle ?? "",
        replaces_page_id: shown?.notion_id ?? "",
      });
      setPlans((current) => [...(current ?? []).filter((plan) => plan.id !== result.plan.id), result.plan]);
      const done = { created: "Plan créé", completed: "Retour ajouté au plan", already: "Ce moment était déjà dans le plan" }[result.status];
      setMessage({ ok: true, text: `${done} : « ${result.plan.title} ».` });
    } catch (error) {
      setMessage({ ok: false, text: `Non envoyé : ${error instanceof Error ? error.message : "erreur"}` });
    } finally {
      setBusy(false);
    }
  };

  const addToBench = async (card: MomentCard) => {
    const entry = benchEntry(card, labeller);
    if (!entry) return;
    const line = benchEntryJson(entry);
    try { await navigator.clipboard?.writeText(line); } catch { /* the download below is enough */ }
    download(`banc-cinematiques-${entry.id.slice(0, 8)}.json`, "application/json;charset=utf-8", `{\n${line}\n}\n`);
    setMessage({ ok: true, text: `Entrée pour le banc prête (copiée et téléchargée) : à ajouter dans ${ANNOTATIONS_FILE}. Rien n'est écrit en base.` });
  };

  const runDrafts = async () => {
    setConfirm(false);
    setBusy(true);
    setMessage(null);
    try {
      const results = await generate(chosen, context.titles);
      let failed = 0;
      for (const result of results) {
        const item = itemById.get(result.originalId);
        if (!item || !result.structure) { failed += 1; continue; }
        setDraft(result.originalId, { structure: result.structure, text: item.text, origin: "llm_draft" });
      }
      setSelected(new Set());
      setMessage({ ok: failed === 0, text: `${results.length - failed} brouillon(s) à relire${failed ? `, ${failed} sans réponse utilisable` : ""}. Rien n'est enregistré avant validation.` });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Structuration impossible." });
    } finally {
      setBusy(false);
    }
  };

  const validate = async (item: FeedbackItem, draft: Draft) => {
    setBusy(true);
    setMessage(null);
    try {
      await writer(buildValidatedVersion({
        original: item.original,
        structure: draft.structure,
        text: draft.text,
        origin: draft.origin,
        model: draft.origin === "llm_draft" ? STRUCTURING_MODEL : null,
      }));
      setDraft(item.original.id, null);
      setMessage({ ok: true, text: "Fiche du retour validée, enregistrée à côté du retour d'origine." });
      setLocalReload((key) => key + 1);
    } catch (error) {
      setMessage({ ok: false, text: `Non enregistré : ${error instanceof Error ? error.message : "erreur"}` });
    } finally {
      setBusy(false);
    }
  };

  const stamp = new Date().toISOString().slice(0, 10);

  if (loading && !board) return <p className="text-sm text-muted-foreground">Lecture des retours…</p>;
  if (board?.error) return <p role="alert" className="text-sm text-destructive">Retours illisibles : {board.error}</p>;

  return (
    <div className="space-y-4" data-testid="cinematic-feedback-panel">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-base font-semibold">Retours cinématiques</h3>
        <Select value={tester} onValueChange={setTester}>
          <SelectTrigger className="w-52" aria-label="Filtrer par testeur"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les testeurs</SelectItem>
            {testers.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {board?.zeroRows && (
        <p className="text-sm text-amber-700 dark:text-amber-300" data-testid="cinematic-feedback-empty">
          Aucun retour sur cette période. Une lecture bloquée par les règles d'accès renvoie aussi zéro ligne, sans erreur.
        </p>
      )}

      <section className="rounded-lg border bg-muted/30 p-3" data-testid="feedback-essentials" aria-label="L'essentiel">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">L'essentiel · {days} derniers jours</p>
        <p className="mt-1 text-sm">
          <strong>{summary.feedback}</strong> retour{summary.feedback > 1 ? "s" : ""}
          {" · "}<strong>{summary.ratings}</strong> note{summary.ratings > 1 ? "s" : ""} (moyenne {average(summary.average)}/5)
          {" · "}<strong className={summary.wrongMoment ? "text-destructive" : ""}>{summary.wrongMoment}</strong> au mauvais moment (note 0)
          {" · "}<strong>{summary.missed}</strong> moment{summary.missed > 1 ? "s" : ""} manqué{summary.missed > 1 ? "s" : ""}
        </p>
        {extractSummary.ratings > 0 && (
          <p className="mt-1 text-sm" data-testid="feedback-extract-summary">
            Extraits du film, comptés à part : <strong>{extractSummary.ratings}</strong> note{extractSummary.ratings > 1 ? "s" : ""} (moyenne {average(extractSummary.average)}/5)
            {" · "}<strong className={extractSummary.wrongMoment ? "text-destructive" : ""}>{extractSummary.wrongMoment}</strong> au mauvais moment (note 0)
          </p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          <span>À traiter :</span>
          {FEEDBACK_ACTIONS.map((action) => (
            <span key={action} className="inline-flex items-center gap-1" title={ACTION_HINTS[action]}>
              <strong>{summary.toDo[action]}</strong> <ActionBadge action={action} />
            </span>
          ))}
          <span className="inline-flex items-center gap-1"><strong>{summary.undecided}</strong> <ActionBadge action={null} /></span>
          {summary.handled > 0 && <span className="text-muted-foreground">· {summary.handled} traité{summary.handled > 1 ? "s" : ""}</span>}
        </p>
      </section>

      {plansError && <p className="text-xs text-amber-700 dark:text-amber-300" data-testid="cinematic-plans-error">Plans de production illisibles : {plansError}</p>}

      {message && <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm text-emerald-700 dark:text-emerald-300" : "text-sm text-destructive"}>{message.text}</p>}

      <Tabs defaultValue="actions">
        <TabsList>
          <TabsTrigger value="actions">Actions</TabsTrigger>
          <TabsTrigger value="analysis">Analyse</TabsTrigger>
        </TabsList>

        <TabsContent value="actions" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(["todo", "handled", "all"] as const).map((value) => (
              <Button key={value} size="sm" variant={show === value ? "default" : "outline"} aria-pressed={show === value} onClick={() => setShow(value)}>
                {value === "todo" ? "À traiter" : value === "handled" ? "Traités" : "Tous"}
              </Button>
            ))}
            <Button className="ml-auto" size="sm" variant="outline" disabled={busy || chosen.length === 0} onClick={() => setConfirm(true)} data-testid="feedback-structure-selected">
              Proposer une fiche par le modèle ({chosen.length}, coût estimé {formatUsd(estimate.costUsd)})
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Une carte par moment d'un appel. L'action est proposée par une règle quand elle est sûre ; sinon elle est « à choisir ».
            Rien ne change en jeu : les choix sont enregistrés à côté des retours, et les vidéos jouées restent les mêmes.
          </p>
          {visible.length === 0 && <p className="text-sm text-muted-foreground">Aucune carte ici.</p>}
          <ul className="space-y-3">
            {visible.map((card) => {
              const entry = benchEntry(card, labeller);
              return (
                <li key={card.key} className={`space-y-2 rounded-lg border p-3 ${card.handled ? "opacity-70" : ""}`} data-testid="feedback-card">
                  <div className="flex flex-wrap items-start gap-2">
                    <ActionBadge action={card.action} />
                    <p className="min-w-0 flex-1 text-sm font-medium">{cardTitle(card)}</p>
                    {card.handled && <Badge variant="secondary">traité</Badge>}
                    {card.onBench && <Badge variant="outline">au banc</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {card.sessionTitle}{card.turnIndex != null ? `, tour ${card.turnIndex}` : ""}
                    {card.environment ? ` · ${card.environment}` : ""}
                    {` · Retour de ${card.testers.join(", ")} · ${when(card.at)}`}
                  </p>
                  {card.videoTitle && (
                    <p className="text-xs">Vidéo montrée : {card.videoTitle}{card.score != null ? ` · note ${card.score}/5` : ""}</p>
                  )}
                  {card.userExcerpt && <p className="text-xs text-muted-foreground">Le joueur : « {card.userExcerpt} »</p>}
                  {card.texts.map((text, index) => <p key={index} className="text-sm">« {text} »</p>)}
                  {card.missed && card.texts.length === 0 && <p className="text-sm text-muted-foreground">« Il en fallait une ici », sans description.</p>}
                  {card.missed && <MissedWhy explanation={explainMissedMoment({ sessionId: card.sessionId, turnIndex: card.turnIndex,
                    events: board?.turnEvents ?? [], catalog: board?.catalog ?? [] })} />}
                  <p className="text-xs">
                    <span className="font-medium">{card.chosenByHuman ? "Choisi à la main." : "Proposé : "}</span>
                    {card.chosenByHuman ? (card.action ? ` ${ACTION_HINTS[card.action]}` : " à choisir.") : card.proposal.reason}
                  </p>
                  {card.alsoAsked.length > 0 && <p className="text-xs">Même scène demandée {card.alsoAsked.length} autre{card.alsoAsked.length > 1 ? "s" : ""} fois.</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={card.action ?? "none"}
                      disabled={busy}
                      onValueChange={(value) => void decide(card, { action: value === "none" ? null : value as FeedbackAction, handled: card.handled }, "Action enregistrée.")}
                    >
                      <SelectTrigger className="h-8 w-44" aria-label="Changer d'action"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {FEEDBACK_ACTIONS.map((action) => <SelectItem key={action} value={action}>{ACTION_LABELS[action]}</SelectItem>)}
                        <SelectItem value="none">{UNDECIDED_LABEL}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant={card.handled ? "outline" : "default"} disabled={busy}
                      onClick={() => void decide(card, { action: card.action, handled: !card.handled }, card.handled ? "Carte rouverte." : "Carte marquée « traité ».")}>
                      {card.handled ? "Rouvrir" : "Traité"}
                    </Button>
                    {entry && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void addToBench(card)}>Ajouter au banc</Button>
                    )}
                  </div>
                  {plans && <ProductionBlock card={card} plans={plans} videos={videosByPage} busy={busy} onSend={(planId) => void sendCard(card, planId)} />}
                  {card.items.filter((item) => item.text).map((item) => {
                    const draft = drafts.get(item.original.id);
                    return (
                      <div key={item.original.id} className="space-y-1 border-t pt-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Checkbox checked={selected.has(item.original.id)} onCheckedChange={() => toggle(item.original.id)} aria-label="Choisir pour une fiche par le modèle" disabled={busy} />
                          <span className="text-muted-foreground">{item.structure ? "Fiche du retour validée" : "Fiche du retour à faire"}</span>
                          {!draft && (
                            <Button size="sm" variant="ghost" className="h-7" disabled={busy}
                              onClick={() => setDraft(item.original.id, startOf(item))}>
                              {item.structure ? "Corriger la fiche" : "Remplir la fiche à la main"}
                            </Button>
                          )}
                        </div>
                        {item.structure && !draft && <StructureView structure={item.structure} />}
                        {draft && (
                          <DraftEditor
                            draft={draft}
                            busy={busy}
                            onChange={(next) => setDraft(item.original.id, next)}
                            onDiscard={() => void discard(item.original.id, draft)}
                            onValidate={() => void validate(item, draft)}
                          />
                        )}
                      </div>
                    );
                  })}
                </li>
              );
            })}
          </ul>
        </TabsContent>

        <TabsContent value="analysis" className="mt-3 space-y-4">
          <p className="text-xs text-muted-foreground">Lecture seule. Une note par cinématique et par appel (la dernière compte). Échelle : 0 au mauvais moment, 5 renforce vraiment le moment.</p>
          <div className="overflow-x-auto rounded-lg border" data-testid="cinematic-work-list">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="p-2">Cinématique</th>
                  <th className="p-2">Moyenne</th>
                  <th className="p-2">Notes</th>
                  <th className="p-2">Mauvais moment</th>
                  <th className="p-2">Commentaires</th>
                  <th className="p-2">Jouée</th>
                  <th className="p-2">Écartée, pourquoi</th>
                </tr>
              </thead>
              <tbody>
                {cinematics.length === 0 && <tr><td className="p-2 text-muted-foreground" colSpan={7}>Aucune cinématique notée ou commentée.</td></tr>}
                {cinematics.map((row) => {
                  const decided = decisionsByVideo.get(row.videoId);
                  return (
                    <tr key={row.videoId} className="border-t align-top">
                      <td className="p-2 font-medium">{row.title}</td>
                      <td className="p-2 tabular-nums">{average(row.average)}</td>
                      <td className="p-2 tabular-nums">{row.ratings}</td>
                      <td className={`p-2 tabular-nums ${row.zeros ? "text-destructive" : ""}`}>{row.zeros}</td>
                      <td className="p-2 tabular-nums">{row.comments}</td>
                      <td className="p-2 tabular-nums">{decisionsUnread ? "non lu" : decided?.played ?? "—"}</td>
                      <td className="p-2">{decisionsUnread ? "non lu" : decided?.setAside.length ? decided.setAside.map((reason) => `${reason.label} (${reason.count})`).join(" · ") : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {extracts.length > 0 && (
            <div className="overflow-x-auto rounded-lg border" data-testid="extract-work-list">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 text-left">
                  <tr><th className="p-2">Extrait du film</th><th className="p-2">Moyenne</th><th className="p-2">Notes</th><th className="p-2">Mauvais moment</th></tr>
                </thead>
                <tbody>
                  {extracts.map((row) => (
                    <tr key={row.videoId} className="border-t align-top">
                      <td className="p-2 font-medium">{row.title}</td>
                      <td className="p-2 tabular-nums">{average(row.average)}</td>
                      <td className="p-2 tabular-nums">{row.ratings}</td>
                      <td className={`p-2 tabular-nums ${row.zeros ? "text-destructive" : ""}`}>{row.zeros}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="space-y-2" data-testid="cinematic-block-reasons">
            <h4 className="text-sm font-medium">Pourquoi des répliques restent sans cinématique</h4>
            {decisionsUnread ? <p className="text-xs text-muted-foreground">{decisionsUnread}</p> : blocks.turns === 0
              ? <p className="text-xs text-muted-foreground">Aucune décision du journal sur cette période.</p>
              : (
                <>
                  <p className="text-xs">{blocks.played} jouée{blocks.played > 1 ? "s" : ""} sur {blocks.turns} répliques examinées.</p>
                  {blocks.reasons.map((reason) => <Bar key={reason.reason} label={reason.label} count={reason.count} total={blocks.turns} />)}
                </>
              )}
          </div>

          <ToldMomentMissingList days={days} reloadKey={reloadKey} catalog={board?.catalog ?? NO_CATALOG} />

          <div className="space-y-2" data-testid="missing-work-list">
            <h4 className="text-sm font-medium">Scènes demandées</h4>
            {missing.length === 0 && <p className="text-xs text-muted-foreground">Aucun moment manqué.</p>}
            <ul className="space-y-1 text-xs">
              {missing.map((group) => (
                <li key={group.occurrences[0].originalId}>
                  {group.label} <span className="text-muted-foreground">· {group.occurrences.length} demande{group.occurrences.length > 1 ? "s" : ""}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => download(`cinematiques-carnet-${stamp}.md`, "text/markdown;charset=utf-8", productionMarkdown({ cinematics, missing, sessionTitles, generatedAt: new Date(), periodLabel: `${days} derniers jours` }))}>
              Carnet de production (Markdown)
            </Button>
            <Button size="sm" variant="outline" onClick={() => download(`cinematiques-notes-${stamp}.csv`, "text/csv;charset=utf-8", cinematicWorkCsv(cinematics))}>
              Tableau des cinématiques (CSV)
            </Button>
            <Button size="sm" variant="outline" onClick={() => download(`cinematiques-scenes-demandees-${stamp}.csv`, "text/csv;charset=utf-8", missingWorkCsv(missing, sessionTitles))}>
              Scènes demandées (CSV)
            </Button>
          </div>
        </TabsContent>
      </Tabs>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Proposer une fiche pour {chosen.length} retour(s) ?</AlertDialogTitle>
            <AlertDialogDescription>
              {estimate.calls} appel(s) au modèle ({STRUCTURING_MODEL}), coût estimé {formatUsd(estimate.costUsd)}. Les brouillons restent à l'écran :
              rien n'est enregistré tant que vous ne les validez pas un par un. Le retour d'origine n'est jamais modifié.
              {estimate.reason ? ` ${estimate.reason}` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction disabled={!estimate.allowed} onClick={() => void runDrafts()}>Lancer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

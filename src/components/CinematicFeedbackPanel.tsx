import { useEffect, useMemo, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CINEMATIC_RATING_LABELS, isCinematicRatingScore } from "@/services/cinematicLiveRating";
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
  feedbackItems,
  generateStructuredDrafts,
  loadFeedbackBoard,
  missingWorkCsv,
  missingWorkList,
  productionMarkdown,
  sourceIdOf,
  supabaseAdminFeedbackWriter,
  type AdminFeedbackWriter,
  type FeedbackBoard,
  type FeedbackItem,
  type FeedbackRecord,
  type FeedbackType,
  type StructuredFeedback,
} from "@/services/cinematicFeedbackBoard";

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

function seconds(ms: number | null | undefined): string | null {
  return ms == null ? null : `à ${(ms / 1000).toFixed(1).replace(".", ",")} s`;
}

type KindFilter = "all" | "rating" | "comment" | "missed" | "unstructured";

interface Draft {
  structure: StructuredFeedback;
  text: string;
  origin: "llm_draft" | "manual";
}

/** One row's context: who said what, which video, where, in which session and environment. */
function Context({ row, board }: { row: FeedbackRecord; board: FeedbackBoard }) {
  const session = board.sessions.get(row.session_id);
  const video = row.video_id ? board.titles.get(row.video_id) ?? row.video_id : null;
  return (
    <div className="space-y-0.5 text-xs text-muted-foreground">
      <p>
        {session?.title ?? row.session_id.slice(0, 8)}
        {session?.environment ? ` · ${session.environment}` : ""}
        {row.turn_index != null ? ` · tour ${row.turn_index}` : ""}
        {` · ${row.source === "admin" ? "après coup" : "en direct"} · ${when(row.created_at)}`}
      </p>
      {video && <p>Vidéo : {video}{seconds(row.video_position_ms) ? ` · ${seconds(row.video_position_ms)}` : ""}</p>}
      {row.user_excerpt && <p>Joueur : « {row.user_excerpt} »</p>}
      {row.reply_excerpt && <p>Personnage : « {row.reply_excerpt} »</p>}
    </div>
  );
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
        {draft.origin === "llm_draft" ? "Brouillon proposé par le modèle : à relire, rien n'est enregistré avant « Valider »." : "Structure à la main."}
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

/**
 * Admin › Décisions vidéo › Retours cinématiques (cinematics lot 4): every rating and comment with its context,
 * structuring (model draft or by hand, always validated by a human), the « à refaire » and « à produire » lists and
 * their exports for production. Writes only append `source: 'admin'` rows; never Notion, never a video sheet.
 */
export default function CinematicFeedbackPanel({
  days,
  reloadKey = 0,
  writer = supabaseAdminFeedbackWriter,
  generate = generateStructuredDrafts,
  load = loadFeedbackBoard,
}: {
  days: number;
  reloadKey?: number;
  writer?: AdminFeedbackWriter;
  generate?: typeof generateStructuredDrafts;
  load?: typeof loadFeedbackBoard;
}) {
  const [board, setBoard] = useState<FeedbackBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [localReload, setLocalReload] = useState(0);
  const [filter, setFilter] = useState<KindFilter>("all");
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

  const rows = useMemo(() => board?.rows ?? [], [board]);
  const items = useMemo(() => feedbackItems(rows), [rows]);
  const itemById = useMemo(() => new Map(items.map((item) => [item.original.id, item])), [items]);
  const ratings = useMemo(() => rows.filter((row) => row.kind === "rating" && isCinematicRatingScore(row.score)).reverse(), [rows]);
  const cinematics = useMemo(() => cinematicWorkList(rows, board?.titles ?? new Map()), [rows, board]);
  const missing = useMemo(() => missingWorkList(rows), [rows]);
  const sessionTitles = useMemo(() => new Map([...(board?.sessions ?? new Map()).entries()].map(([id, session]) => [id, session.title])), [board]);

  const visibleItems = [...items].reverse().filter((item) => {
    if (filter === "comment") return item.original.kind === "comment";
    if (filter === "missed") return item.original.kind === "missed";
    if (filter === "unstructured") return !item.structure;
    return filter === "all";
  });
  const chosen = [...selected].map((id) => itemById.get(id)).filter((item): item is FeedbackItem => Boolean(item) && Boolean(item?.text));
  const estimate = estimateStructuring(chosen);

  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const setDraft = (id: string, draft: Draft | null) => setDrafts((current) => {
    const next = new Map(current);
    if (draft) next.set(id, draft); else next.delete(id);
    return next;
  });

  const runDrafts = async () => {
    setConfirm(false);
    setBusy(true);
    setMessage(null);
    try {
      const results = await generate(chosen, board?.titles ?? new Map());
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
      setMessage({ ok: true, text: "Structure validée, enregistrée à côté du commentaire d'origine." });
      setLocalReload((key) => key + 1);
    } catch (error) {
      setMessage({ ok: false, text: `Non enregistré : ${error instanceof Error ? error.message : "erreur"}` });
    } finally {
      setBusy(false);
    }
  };

  const stamp = new Date().toISOString().slice(0, 10);
  const periodLabel = `${days} derniers jours`;

  if (loading && !board) return <p className="text-sm text-muted-foreground">Lecture des retours…</p>;
  if (board?.error) return <p role="alert" className="text-sm text-destructive">Retours illisibles : {board.error}</p>;

  return (
    <div className="space-y-6" data-testid="cinematic-feedback-panel">
      {board?.zeroRows && (
        <p className="text-sm text-amber-700 dark:text-amber-300" data-testid="cinematic-feedback-empty">
          Aucun retour sur cette période. Une lecture bloquée par les règles d'accès renvoie aussi zéro ligne, sans erreur.
        </p>
      )}

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">Carnet de production</h3>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => download(`cinematiques-carnet-${stamp}.md`, "text/markdown;charset=utf-8", productionMarkdown({ cinematics, missing, sessionTitles, generatedAt: new Date(), periodLabel }))}>
              Export Markdown
            </Button>
            <Button size="sm" variant="outline" onClick={() => download(`cinematiques-a-refaire-${stamp}.csv`, "text/csv;charset=utf-8", cinematicWorkCsv(cinematics))}>
              CSV à refaire
            </Button>
            <Button size="sm" variant="outline" onClick={() => download(`cinematiques-a-produire-${stamp}.csv`, "text/csv;charset=utf-8", missingWorkCsv(missing, sessionTitles))}>
              CSV à produire
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Une note par cinématique et par session (la dernière compte, en direct ou après coup). À refaire : moyenne sous 3, au moins un 0, ou une structure validée « à refaire ».
        </p>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border p-3" data-testid="cinematic-work-list">
            <p className="mb-2 text-sm font-medium">Par cinématique</p>
            {cinematics.length === 0 && <p className="text-xs text-muted-foreground">Aucune cinématique notée ou commentée.</p>}
            <ul className="space-y-2 text-xs">
              {cinematics.map((row) => (
                <li key={row.videoId} className="border-t pt-2">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{row.title}</span>
                    {row.redo && <Badge variant="destructive">à refaire</Badge>}
                    <span className="text-muted-foreground">
                      {row.average == null ? "pas de note" : `${row.average.toFixed(1).replace(".", ",")}/5`} · {row.ratings} note{row.ratings > 1 ? "s" : ""} · {row.zeros} × 0
                      {row.offTopic ? ` · hors sujet ${row.offTopic}` : ""}
                    </span>
                  </p>
                  {CHANGE_AREAS.filter((area) => row.changes[area].length).map((area) => (
                    <p key={area}>À changer ({CHANGE_AREA_LABELS[area]}) : {row.changes[area].join(" ; ")}</p>
                  ))}
                  {row.fails.length > 0 && <p>Ne marche pas : {row.fails.join(" ; ")}</p>}
                  {row.unstructured.length > 0 && <p className="text-muted-foreground">{row.unstructured.length} commentaire(s) à structurer</p>}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border p-3" data-testid="missing-work-list">
            <p className="mb-2 text-sm font-medium">À produire</p>
            {missing.length === 0 && <p className="text-xs text-muted-foreground">Aucune scène manquante signalée.</p>}
            <ul className="space-y-2 text-xs">
              {missing.map((group) => (
                <li key={group.occurrences[0].originalId} className="border-t pt-2">
                  <p className="font-medium">{group.label} <span className="text-muted-foreground">· {group.occurrences.length} occurrence{group.occurrences.length > 1 ? "s" : ""}</span></p>
                  {MISSING_FIELDS.filter((field) => field !== "scene" && group.fields[field].length).map((field) => (
                    <p key={field}>{MISSING_FIELD_LABELS[field]} : {group.fields[field].join(" ; ")}</p>
                  ))}
                  {group.occurrences.map((occurrence) => (
                    <p key={occurrence.originalId} className="text-muted-foreground">
                      {sessionTitles.get(occurrence.sessionId) ?? occurrence.sessionId.slice(0, 8)}{occurrence.turnIndex != null ? `, tour ${occurrence.turnIndex}` : ""}
                      {occurrence.text ? ` : « ${occurrence.text} »` : ""}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-base font-semibold">Commentaires</h3>
          <Select value={filter} onValueChange={(value) => setFilter(value as KindFilter)}>
            <SelectTrigger className="w-52" aria-label="Filtrer les retours"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les commentaires</SelectItem>
              <SelectItem value="comment">Sur une cinématique</SelectItem>
              <SelectItem value="missed">Moments manqués</SelectItem>
              <SelectItem value="unstructured">Non structurés</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" disabled={busy || chosen.length === 0} onClick={() => setConfirm(true)} data-testid="feedback-structure-selected">
            Proposer une structure ({chosen.length}, coût estimé {formatUsd(estimate.costUsd)})
          </Button>
        </div>
        {message && <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm text-emerald-700 dark:text-emerald-300" : "text-sm text-destructive"}>{message.text}</p>}
        {visibleItems.length === 0 && <p className="text-xs text-muted-foreground">Aucun commentaire pour ce filtre.</p>}
        <ul className="space-y-2">
          {visibleItems.map((item) => {
            const draft = drafts.get(item.original.id);
            return (
              <li key={item.original.id} className="space-y-2 rounded-lg border p-3" data-testid="feedback-item">
                <div className="flex flex-wrap items-start gap-2">
                  {item.text && (
                    <Checkbox
                      checked={selected.has(item.original.id)}
                      onCheckedChange={() => toggle(item.original.id)}
                      aria-label="Choisir pour la structuration"
                      disabled={busy}
                    />
                  )}
                  <Badge variant="outline">{item.original.kind === "missed" ? "il en manquait une" : item.original.structured?.kind === "off_topic" ? "hors sujet ici" : "commentaire"}</Badge>
                  {item.structure ? <Badge>structuré</Badge> : <Badge variant="secondary">non structuré</Badge>}
                  <p className="min-w-0 flex-1 text-sm">{item.text ? `« ${item.text} »` : "Sans description"}</p>
                  {!draft && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => setDraft(item.original.id, { structure: item.structure ?? emptyStructure(item.original), text: item.text, origin: "manual" })}>
                      {item.structure ? "Corriger" : "Structurer à la main"}
                    </Button>
                  )}
                </div>
                {board && <Context row={item.original} board={board} />}
                {item.structure && !draft && <StructureView structure={item.structure} />}
                {draft && (
                  <DraftEditor
                    draft={draft}
                    busy={busy}
                    onChange={(next) => setDraft(item.original.id, next)}
                    onDiscard={() => setDraft(item.original.id, null)}
                    onValidate={() => void validate(item, draft)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">Notes</h3>
        {ratings.length === 0 && <p className="text-xs text-muted-foreground">Aucune note sur cette période.</p>}
        <ul className="space-y-2">
          {ratings.filter((row) => !sourceIdOf(row)).map((row) => (
            <li key={row.id} className="rounded-lg border p-3" data-testid="feedback-rating">
              <p className="text-sm font-medium">
                {row.score}/5 · {isCinematicRatingScore(row.score) ? CINEMATIC_RATING_LABELS[row.score] : ""}
              </p>
              {board && <Context row={row} board={board} />}
            </li>
          ))}
        </ul>
      </section>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Proposer une structure pour {chosen.length} commentaire(s) ?</AlertDialogTitle>
            <AlertDialogDescription>
              {estimate.calls} appel(s) LLM ({STRUCTURING_MODEL}), coût estimé {formatUsd(estimate.costUsd)}. Les brouillons restent à l'écran :
              rien n'est enregistré tant que vous ne les validez pas un par un. Le commentaire d'origine n'est jamais modifié.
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

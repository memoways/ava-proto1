import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { BookText, Download, Loader2, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import { ENVIRONMENTS, getActiveEnvironment } from "@/services/environmentContext";
import {
  DEFAULT_LOCALE,
  LOCALE_ADMIN_NAMES,
  TRANSLATABLE_LOCALES,
  TRANSLATION_STATUS_LABELS,
  UI_CATALOG,
  draftRow,
  exportReviewCsv,
  exportReviewJson,
  loadTranslationRowsForAdmin,
  parseReviewImport,
  markStaleTranslations,
  saveTranslationDrafts,
  setTranslationStatus,
  translationCounts,
  translationEditorLines,
  translationValueProblem,
  type TranslatableLocale,
  type TranslationEditorLine,
  type TranslationRow,
  type UiTextKey,
} from "@/services/locale";
import { estimateTranslationDrafts, formatUsd, generateTranslationDrafts } from "@/services/locale/translationDrafts";

const STATE_FILTERS = {
  all: "Tous",
  missing: "Manquants",
  draft: "Brouillons",
  reviewed: "Relus",
  validated: "Validés",
  stale: "Périmés",
} as const;
type StateFilter = keyof typeof STATE_FILTERS;

const ALL_SCREENS = "__all";
const SCREENS = [...new Set(Object.values(UI_CATALOG).map((entry) => entry.screen))];

/** The table does not exist before the M3a migration is applied by Lovable. */
function isMissingTable(error: unknown): boolean {
  const record = error && typeof error === "object" ? error as { code?: string; message?: string } : {};
  return record.code === "42P01" || record.code === "PGRST205" || /translations.*(does not exist|schema cache)/i.test(record.message ?? "");
}

function download(name: string, type: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Lecture du fichier impossible."));
    reader.readAsText(file, "utf-8");
  });
}

function stateBadge(line: TranslationEditorLine) {
  if (line.state === "missing") return <Badge variant="outline">Manquant</Badge>;
  const variant = line.state === "validated" ? "default" : "secondary";
  return <Badge variant={variant}>{TRANSLATION_STATUS_LABELS[line.state]}</Badge>;
}

/**
 * Admin Expérience › Langues, part 3 (multilingual plan, section 3.7, lot M3a):
 * interface texts per language in the active environment. French on the left
 * (catalogue, read-only), the language on the right; draft → reviewed →
 * validated; stale when the French changed. Since lot M3b players read these
 * texts; reviewer files go out (CSV/JSON) and come back as drafts only.
 */
export default function TranslationsPanel() {
  const environmentId = getActiveEnvironment();
  const environment = ENVIRONMENTS.find((candidate) => candidate.id === environmentId);
  const [locale, setLocale] = useState<TranslatableLocale>("en");
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [screen, setScreen] = useState<string>(ALL_SCREENS);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<TranslationRow[]>([]);
  const [edits, setEdits] = useState<Partial<Record<UiTextKey, string>>>({});
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDrafts, setConfirmDrafts] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await loadTranslationRowsForAdmin(environmentId));
      setTableMissing(false);
    } catch (error) {
      if (isMissingTable(error)) setTableMissing(true);
      else toastSaveError(error);
    } finally {
      setLoading(false);
    }
  }, [environmentId]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { setEdits({}); }, [locale]);

  const lines = useMemo(() => translationEditorLines(rows, locale, environmentId), [environmentId, locale, rows]);
  const counts = useMemo(() => translationCounts(lines), [lines]);
  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return lines.filter((line) => {
      if (stateFilter === "stale" ? !line.stale : stateFilter !== "all" && line.state !== stateFilter) return false;
      if (screen !== ALL_SCREENS && line.screen !== screen) return false;
      if (!needle) return true;
      return [line.key, line.french, line.row?.value ?? ""].some((text) => text.toLowerCase().includes(needle));
    });
  }, [lines, screen, search, stateFilter]);

  const pending = useMemo(
    () => (Object.entries(edits) as [UiTextKey, string][]).filter(([key, value]) => {
      const line = lines.find((candidate) => candidate.key === key);
      return value.trim() !== (line?.row?.value ?? "");
    }),
    [edits, lines],
  );
  const missingKeys = useMemo(() => lines.filter((line) => line.state === "missing").map((line) => line.key), [lines]);
  const estimate = useMemo(() => estimateTranslationDrafts(missingKeys), [missingKeys]);
  const staleToRecord = useMemo(
    () => lines.filter((line) => line.stale && line.row && !line.inherited && !line.row.stale).map((line) => line.row!),
    [lines],
  );

  const saveEdits = useCallback(async () => {
    const problems = pending.map(([key, value]) => [key, translationValueProblem(key, value)] as const).filter(([, problem]) => problem);
    if (problems.length > 0) throw new Error(`« ${problems[0][0]} » : ${problems[0][1]}`);
    setBusy("save");
    try {
      await saveTranslationDrafts(pending.map(([key, value]) => draftRow({ key, locale, environmentId, value, origin: "human" })));
      setEdits({});
      toast.success(`${pending.length} traduction(s) enregistrée(s) en brouillon`);
      await reload();
    } finally {
      setBusy(null);
    }
  }, [environmentId, locale, pending, reload]);

  useUnsavedChanges({
    dirty: pending.length > 0,
    label: "Traductions",
    saving: busy === "save",
    save: async () => { try { await saveEdits(); return true; } catch (error) { return toastSaveError(error); } },
  });

  const changeStatus = async (line: TranslationEditorLine, status: "reviewed" | "validated") => {
    if (!line.row) return;
    setBusy(`${line.key}:${status}`);
    try {
      const { data } = await supabase.auth.getUser();
      await setTranslationStatus(line.row, status, data.user?.id ?? null);
      toast.success(`${line.key} : ${TRANSLATION_STATUS_LABELS[status].toLowerCase()}`);
      await reload();
    } catch (error) {
      toastSaveError(error);
    } finally {
      setBusy(null);
    }
  };

  const generateDrafts = async () => {
    setConfirmDrafts(false);
    setBusy("llm");
    try {
      const result = await generateTranslationDrafts(missingKeys, locale);
      const drafted = (Object.entries(result.drafts) as [UiTextKey, string][])
        .map(([key, value]) => draftRow({ key, locale, environmentId, value, origin: "llm" }));
      await saveTranslationDrafts(drafted);
      toast.success(`${drafted.length} brouillon(s) LLM enregistré(s)${result.rejected.length ? `, ${result.rejected.length} refusé(s)` : ""}`);
      await reload();
    } catch (error) {
      toastSaveError(error);
    } finally {
      setBusy(null);
    }
  };

  // Lot M3b: a reviewer file in, drafts only (origin « import »), never validated.
  const exportFile = (format: "csv" | "json") => {
    const name = `ava-traductions-${locale}-${environmentId}.${format}`;
    if (format === "csv") download(name, "text/csv;charset=utf-8", `\uFEFF${exportReviewCsv(lines)}`);
    else download(name, "application/json", exportReviewJson(lines));
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy("import");
    try {
      const result = parseReviewImport({ text: await readText(file), locale, environmentId, rows });
      if (result.rows.length > 0) await saveTranslationDrafts(result.rows);
      const skipped = result.skipped.length > 0
        ? ` ; ${result.skipped.length} ligne(s) ignorée(s), dont « ${result.skipped[0].key} » : ${result.skipped[0].reason}`
        : "";
      toast.success(`${result.rows.length} brouillon(s) importé(s), ${result.unchanged} inchangé(s)${skipped}`);
      await reload();
    } catch (error) {
      toastSaveError(error);
    } finally {
      setBusy(null);
    }
  };

  const recordStale = async () => {
    setBusy("stale");
    try {
      const marked = await markStaleTranslations(staleToRecord);
      toast.success(`${marked} traduction(s) marquée(s) périmée(s)`);
      await reload();
    } catch (error) {
      toastSaveError(error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><BookText className="h-5 w-5" /> Traductions</CardTitle>
        <CardDescription>
          Textes de l'interface joueur dans l'environnement <strong>{environment?.label ?? environmentId}</strong>. Le français
          (à gauche) vient du code et ne se modifie pas ici. Chaque traduction passe par « Brouillon » → « Relu » → « Validé » ;
          elle devient « Périmée » si le français change. Une ligne « héritée de production » se modifie en créant la version
          de cet environnement. Les joueurs ne lisent que les textes validés (et relus en sandbox, pour les testeurs) ; un texte
          manquant s'affiche en français. Export CSV/JSON pour un relecteur (clé, écran, français, traduction, statut) ; l'import
          n'écrit que des brouillons, à relire et valider ici.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {tableMissing ? (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="status">
            La table des traductions n'existe pas encore dans cette base : migration du lot M3a à faire appliquer par le chat
            Lovable (<code>docs/prompt_lovable_translations_m3a.md</code>).
          </p>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="translations-locale">Langue</Label>
            <Select value={locale} onValueChange={(value) => setLocale(value as TranslatableLocale)}>
              <SelectTrigger id="translations-locale" aria-label="Langue des traductions"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TRANSLATABLE_LOCALES.map((option) => <SelectItem key={option} value={option}>{LOCALE_ADMIN_NAMES[option]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="translations-state">Statut</Label>
            <Select value={stateFilter} onValueChange={(value) => setStateFilter(value as StateFilter)}>
              <SelectTrigger id="translations-state" aria-label="Filtre de statut"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(STATE_FILTERS) as StateFilter[]).map((option) => <SelectItem key={option} value={option}>{STATE_FILTERS[option]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="translations-screen">Écran (portée : interface)</Label>
            <Select value={screen} onValueChange={setScreen}>
              <SelectTrigger id="translations-screen" aria-label="Filtre d'écran"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_SCREENS}>Tous les écrans</SelectItem>
                {SCREENS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="translations-search">Rechercher</Label>
            <Input id="translations-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Clé ou texte" />
          </div>
        </div>

        <p className="text-sm text-muted-foreground" data-testid="translations-counts">
          {counts.total} textes : {counts.validated} validés, {counts.reviewed} relus, {counts.draft} brouillons,{" "}
          {counts.missing} manquants, {counts.stale} périmés.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={loading || tableMissing || busy !== null || missingKeys.length === 0 || !estimate.allowed}
            onClick={() => setConfirmDrafts(true)}
          >
            {busy === "llm" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Brouillons LLM ({missingKeys.length} manquants, coût estimé {formatUsd(estimate.costUsd)})
          </Button>
          <Button variant="outline" size="sm" disabled={loading || busy !== null} onClick={() => exportFile("csv")}>
            <Download className="mr-2 h-4 w-4" /> Exporter CSV
          </Button>
          <Button variant="outline" size="sm" disabled={loading || busy !== null} onClick={() => exportFile("json")}>
            <Download className="mr-2 h-4 w-4" /> Exporter JSON
          </Button>
          <Button variant="outline" size="sm" disabled={loading || tableMissing || busy !== null} onClick={() => importInput.current?.click()}>
            {busy === "import" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Importer (brouillons)
          </Button>
          <input
            ref={importInput}
            type="file"
            accept=".csv,.json,text/csv,application/json"
            className="hidden"
            aria-label="Fichier de traductions à importer"
            onChange={(event) => void importFile(event)}
          />
          {staleToRecord.length > 0 ? (
            <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => void recordStale()}>
              Enregistrer les périmés ({staleToRecord.length})
            </Button>
          ) : null}
          <Button
            size="sm"
            className="ml-auto"
            disabled={pending.length === 0 || busy !== null}
            onClick={() => void saveEdits().catch(toastSaveError)}
          >
            {busy === "save" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Enregistrer ({pending.length})
          </Button>
          {!estimate.allowed && missingKeys.length > 0 ? <p className="w-full text-xs text-muted-foreground">{estimate.reason}</p> : null}
        </div>

        {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p> : null}

        <div className="divide-y rounded-lg border" role="table" aria-label="Traductions de l'interface">
          {visible.map((line) => {
            const edited = edits[line.key];
            const value = edited ?? line.row?.value ?? "";
            const isEdited = edited !== undefined && edited.trim() !== (line.row?.value ?? "");
            const ownRow = line.row !== null && !line.inherited;
            const canReview = ownRow && !isEdited && !line.stale && line.state === "draft";
            const canValidate = ownRow && !isEdited && !line.stale && (line.state === "draft" || line.state === "reviewed");
            return (
              <div key={line.key} role="row" className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-testid={`translation-${line.key}`}>
                <div role="cell" className="space-y-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <code>{line.key}</code>
                    <span>· {line.screen}</span>
                  </div>
                  <p lang={DEFAULT_LOCALE}>{line.french}</p>
                  {line.note ? <p className="text-xs text-muted-foreground">{line.note}</p> : null}
                  {line.stale && line.row ? (
                    <p className="text-xs text-amber-600 dark:text-amber-400">Traduit depuis : « {line.row.source_text} »</p>
                  ) : null}
                </div>
                <div role="cell">
                  <Textarea
                    lang={locale}
                    aria-label={`Traduction ${LOCALE_ADMIN_NAMES[locale].toLowerCase()} : ${line.key}`}
                    value={value}
                    rows={Math.min(4, Math.max(1, Math.ceil(line.french.length / 60)))}
                    disabled={tableMissing}
                    onChange={(event) => setEdits((current) => ({ ...current, [line.key]: event.target.value }))}
                  />
                </div>
                <div role="cell" className="flex flex-col items-start gap-1.5 md:items-end">
                  <div className="flex flex-wrap gap-1">
                    {stateBadge(line)}
                    {line.stale ? <Badge variant="destructive">Périmé</Badge> : null}
                    {line.inherited ? <Badge variant="outline">Production</Badge> : null}
                    {line.row?.origin === "llm" && line.state === "draft" ? <Badge variant="outline">LLM</Badge> : null}
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" disabled={!canReview || busy !== null} onClick={() => void changeStatus(line, "reviewed")}>
                      Marquer relu
                    </Button>
                    <Button size="sm" variant="ghost" disabled={!canValidate || busy !== null} onClick={() => void changeStatus(line, "validated")}>
                      Valider
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
          {!loading && visible.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Aucun texte pour ces filtres.</p> : null}
        </div>
      </CardContent>

      <AlertDialog open={confirmDrafts} onOpenChange={setConfirmDrafts}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Générer {missingKeys.length} brouillon(s) en {LOCALE_ADMIN_NAMES[locale].toLowerCase()} ?</AlertDialogTitle>
            <AlertDialogDescription>
              Un appel au modèle de traduction (côté serveur), coût estimé {formatUsd(estimate.costUsd)}
              {" "}(≈ {estimate.inputTokens + estimate.outputTokens} jetons). Les brouillons ne sont jamais montrés aux joueurs
              avant d'être relus puis validés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void generateDrafts()}>Générer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

import { useRef, useState } from "react";
import { BookText, Download, Loader2, Sparkles, Upload } from "lucide-react";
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
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { ALL_SCREENS, SCREENS, STATE_FILTERS, canMoveTo, useUiTranslations, type StateFilter } from "@/components/admin/locales/useUiTranslations";
import {
  DEFAULT_LOCALE,
  LOCALE_ADMIN_NAMES,
  TRANSLATABLE_LOCALES,
  TRANSLATION_STATUS_LABELS,
  type TranslatableLocale,
  type TranslationEditorLine,
  type TranslationRow,
} from "@/services/locale";
import { formatUsd } from "@/services/locale/translationDrafts";

function stateBadge(line: TranslationEditorLine) {
  if (line.state === "missing") return <Badge variant="outline">Manquant</Badge>;
  const variant = line.state === "validated" ? "default" : "secondary";
  return <Badge variant={variant}>{TRANSLATION_STATUS_LABELS[line.state]}</Badge>;
}

/**
 * Admin Diffusion › Langues, part 3 (multilingual plan, section 3.7): interface
 * texts per language, the same for every sandbox and for production (lot M3c).
 * French on the left (catalogue, read-only), the language on the right; draft →
 * reviewed → validated, one line or the filtered selection at once; stale when
 * the French changed. Reviewer files go out (CSV/JSON) and come back as drafts.
 */
export default function TranslationsPanel({ onRowsChange }: { onRowsChange?: (rows: TranslationRow[]) => void } = {}) {
  const [locale, setLocale] = useState<TranslatableLocale>("en");
  const [confirmDrafts, setConfirmDrafts] = useState(false);
  const [confirmBulk, setConfirmBulk] = useState<{ status: "reviewed" | "validated"; rows: TranslationRow[] } | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const {
    stateFilter, setStateFilter, screen, setScreen, search, setSearch, edits, setEdits, loading, tableMissing, busy, statusError,
    counts, visible, pending, missingKeys, estimate, staleToRecord, selection,
    saveEdits, changeStatus, generateDrafts, exportFile, importFile, recordStale,
  } = useUiTranslations({ locale, onRowsChange });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookText className="h-5 w-5" /> Textes des écrans{" "}
          <InfoHint text="Le français (à gauche) ne se modifie pas ici. Chaque traduction passe par « Brouillon », « Relu », « Validé » ; elle devient « Périmée » si le français change. Les joueurs ne lisent que les textes validés (et relus, pour les testeurs invités) ; sinon le français s'affiche. Modifier un texte validé le repasse en brouillon partout. Export CSV ou JSON pour un relecteur ; l'import n'écrit que des brouillons." />
        </CardTitle>
        <CardDescription>
          Ce que le joueur lit à l'écran. <strong>Une traduction vaut pour toutes les sandboxes et la production</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {tableMissing ? (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="status">
            Les traductions sont introuvables dans cette base : prévenir l'équipe technique.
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
            Brouillons IA ({missingKeys.length} manquants, coût estimé {formatUsd(estimate.costUsd)})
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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== null || selection.reviewed.length === 0}
            onClick={() => setConfirmBulk({ status: "reviewed", rows: selection.reviewed })}
          >
            {busy === "status:reviewed" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Marquer relu la sélection ({selection.reviewed.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== null || selection.validated.length === 0}
            onClick={() => setConfirmBulk({ status: "validated", rows: selection.validated })}
          >
            {busy === "status:validated" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Valider la sélection ({selection.validated.length})
          </Button>
          <p className="text-xs text-muted-foreground">La sélection = les lignes affichées par les filtres ci-dessus.</p>
        </div>
        {statusError ? <p className="rounded-md border border-destructive/50 p-3 text-sm text-destructive" role="alert">{statusError}</p> : null}

        {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p> : null}

        <div className="divide-y rounded-lg border" role="table" aria-label="Traductions de l'interface">
          {visible.map((line) => {
            const edited = edits[line.key];
            const value = edited ?? line.row?.value ?? "";
            const isEdited = edited !== undefined && edited.trim() !== (line.row?.value ?? "");
            const canReview = canMoveTo(line, "reviewed", isEdited);
            const canValidate = canMoveTo(line, "validated", isEdited);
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
                    {line.row?.origin === "llm" && line.state === "draft" ? <Badge variant="outline">IA</Badge> : null}
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" disabled={!canReview || busy !== null} onClick={() => void changeStatus([line.row!], "reviewed")}>
                      Marquer relu
                    </Button>
                    <Button size="sm" variant="ghost" disabled={!canValidate || busy !== null} onClick={() => void changeStatus([line.row!], "validated")}>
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

      <AlertDialog open={confirmBulk !== null} onOpenChange={(open) => { if (!open) setConfirmBulk(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmBulk?.status === "validated" ? "Valider" : "Marquer relu"} {confirmBulk?.rows.length} texte(s) en {LOCALE_ADMIN_NAMES[locale].toLowerCase()} ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmBulk?.status === "validated"
                ? "Ces textes seront montrés aux joueurs dans toutes les sandboxes et en production, là où la langue est ouverte."
                : "Ces textes seront montrés aux testeurs invités, dans tous les environnements où la langue est ouverte."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const bulk = confirmBulk; setConfirmBulk(null); if (bulk) void changeStatus(bulk.rows, bulk.status); }}>
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
            <AlertDialogAction onClick={() => { setConfirmDrafts(false); void generateDrafts(); }}>Générer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

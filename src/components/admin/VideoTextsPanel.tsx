import { useState } from "react";
import { Clapperboard, Loader2, Sparkles } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useVideoTexts } from "@/components/admin/locales/useLineTranslations";
import {
  DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, TRANSLATABLE_LOCALES, TRANSLATION_STATUS_LABELS, VIDEO_TEXT_FIELD_LABELS, type TranslatableLocale,
} from "@/services/locale";
import { formatUsd } from "@/services/locale/translationDrafts";

/**
 * Admin Diffusion › Langues, part 6 (multilingual plan, lot M6): the texts of the videos as the
 * selectors read them (title, Contexte, description, AI description, transcription of a spoken extract).
 * Same statuses and same table as the other texts. Only the selection reads them: nothing here is shown
 * to a player, and the videos keep their French texts everywhere else.
 */
export default function VideoTextsPanel() {
  const [locale, setLocale] = useState<TranslatableLocale>(TRANSLATABLE_LOCALES[0]);
  const [confirmDrafts, setConfirmDrafts] = useState(false);
  const {
    videos, selected, setVideoId, missingByVideo, allLines, lines, missing, estimate, pending, busy, loadError,
    textOf, isEdited, setText, saveEdits, generate, changeStatus,
  } = useVideoTexts({ locale });
  const validated = allLines.filter((line) => line.row?.status === "validated").length;
  const missingAll = allLines.filter((line) => !line.row).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clapperboard className="h-5 w-5" /> Textes des vidéos{" "}
          <InfoHint text="Titre, contexte, description, description IA, transcription d'un extrait parlé. Dans une partie dans cette langue, le lien entre la réplique et la vidéo se cherche dans ces traductions. La vidéo, l'admin, Notion et ce que le personnage apprend après la vidéo restent en français. Un texte réécrit dans Notion perd sa traduction et réapparaît ici comme manquant." />
        </CardTitle>
        <CardDescription>
          Ce que le jeu lit d'une vidéo pour choisir quand la montrer ; jamais montré au joueur. <strong>Un texte validé sert aussitôt,
          production comprise.</strong>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={locale} onValueChange={(value) => setLocale(value as TranslatableLocale)}>
            <SelectTrigger className="w-40" aria-label="Langue des textes des vidéos"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TRANSLATABLE_LOCALES.map((option) => <SelectItem key={option} value={option}>{LOCALE_ADMIN_NAMES[option]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={selected?.id ?? ""} onValueChange={setVideoId} disabled={!videos?.length}>
            <SelectTrigger className="w-80" aria-label="Vidéo"><SelectValue placeholder="Aucune vidéo" /></SelectTrigger>
            <SelectContent>
              {(videos ?? []).map((video) => (
                <SelectItem key={video.id} value={video.id}>
                  {video.title}{missingByVideo.get(video.id) ? ` (${missingByVideo.get(video.id)} manquant(s))` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" disabled={busy || loadError || !selected || !estimate.allowed} onClick={() => setConfirmDrafts(true)}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Brouillons de cette vidéo ({missing.length} manquants, coût estimé {formatUsd(estimate.costUsd)})
          </Button>
          <Button size="sm" className="ml-auto" disabled={busy || pending.length === 0} onClick={() => void saveEdits()}>
            Enregistrer les textes ({pending.length})
          </Button>
        </div>
        {loadError ? <p className="text-sm text-destructive" role="alert">Vidéos ou traductions illisibles : rechargez la page.</p> : null}
        <p className="text-sm text-muted-foreground" data-testid="video-texts-counts">
          {videos?.length ?? 0} vidéos, {allLines.length} textes, {validated} validés, {missingAll} manquants.
        </p>
        <div className="divide-y rounded-lg border">
          {lines.map((line) => {
            const edited = isEdited(line);
            const row = line.row;
            return (
              <div key={line.key} className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-testid={`video-text-${line.field}`}>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">{VIDEO_TEXT_FIELD_LABELS[line.field]}</p>
                  <p className="whitespace-pre-wrap text-sm" lang={DEFAULT_LOCALE}>{line.french}</p>
                </div>
                <Textarea aria-label={`Traduction : ${VIDEO_TEXT_FIELD_LABELS[line.field]}`} lang={locale} rows={line.field === "title" ? 1 : 4} value={textOf(line)}
                  onChange={(event) => setText(line, event.target.value)} />
                <div className="flex flex-col items-end gap-2">
                  <Badge variant={!row ? "outline" : row.status === "validated" ? "default" : "secondary"}>
                    {row ? TRANSLATION_STATUS_LABELS[row.status] : "Manquant"}
                  </Badge>
                  {row && !edited && row.status === "draft" ? (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => void changeStatus(row, "reviewed")}>Relu</Button>
                  ) : null}
                  {row && !edited && row.status !== "validated" ? (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => void changeStatus(row, "validated")}>Valider</Button>
                  ) : null}
                </div>
              </div>
            );
          })}
          {selected && !lines.length ? <p className="p-3 text-sm text-muted-foreground">Cette vidéo n'a aucun texte à traduire.</p> : null}
        </div>
      </CardContent>
      <AlertDialog open={confirmDrafts} onOpenChange={setConfirmDrafts}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Générer {missing.length} brouillon(s) ?</AlertDialogTitle>
            <AlertDialogDescription>
              Un appel à l'IA pour « {selected?.title} », coût estimé {formatUsd(estimate.costUsd)}. Les brouillons ne sont lus par aucun
              sélecteur en production tant que vous ne les validez pas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmDrafts(false); void generate(); }}>Générer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

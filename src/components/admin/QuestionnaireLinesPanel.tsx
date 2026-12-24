import { useState } from "react";
import { Loader2, ListChecks, Sparkles } from "lucide-react";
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
import { useQuestionnaireLines } from "@/components/admin/locales/useLineTranslations";
import {
  DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, TRANSLATABLE_LOCALES, TRANSLATION_STATUS_LABELS, questionnaireLineField, type TranslatableLocale,
} from "@/services/locale";
import { formatUsd } from "@/services/locale/translationDrafts";

/**
 * Admin Diffusion › Langues, part 5 (multilingual plan, lot M8): the questions
 * of the spoken questionnaire as written in Admin › Données › Questionnaires.
 * Same statuses and same table as the other texts; a validated question is
 * asked in production as soon as it is validated, in every sandbox too.
 */
export default function QuestionnaireLinesPanel() {
  const [locale, setLocale] = useState<TranslatableLocale>(TRANSLATABLE_LOCALES[0]);
  const [confirmDrafts, setConfirmDrafts] = useState(false);
  const { ready, lines, missing, estimate, pending, busy, loadError, textOf, isEdited, setText, saveEdits, generate, changeStatus } = useQuestionnaireLines({ locale });
  const validated = lines.filter((line) => line.row?.status === "validated").length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ListChecks className="h-5 w-5" /> Questions du questionnaire à la voix{" "}
          <InfoHint text="Sans traduction, la question française est posée et signalée. Une question réécrite en français perd sa traduction et réapparaît ici comme manquante. Les titres, boutons et consentements du questionnaire sont avec les textes des écrans." />
        </CardTitle>
        <CardDescription>
          Les questions écrites dans Données › Questionnaires. <strong>Une question validée est posée aussitôt, production comprise.</strong>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={locale} onValueChange={(value) => setLocale(value as TranslatableLocale)}>
            <SelectTrigger className="w-40" aria-label="Langue des questions"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TRANSLATABLE_LOCALES.map((option) => <SelectItem key={option} value={option}>{LOCALE_ADMIN_NAMES[option]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" disabled={busy || loadError || !ready || !estimate.allowed} onClick={() => setConfirmDrafts(true)}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Brouillons des questions ({missing.length} manquantes, coût estimé {formatUsd(estimate.costUsd)})
          </Button>
          <Button size="sm" className="ml-auto" disabled={busy || pending.length === 0} onClick={() => void saveEdits()}>
            Enregistrer les questions ({pending.length})
          </Button>
        </div>
        {loadError ? <p className="text-sm text-destructive" role="alert">Traductions illisibles : rechargez la page.</p> : null}
        <p className="text-sm text-muted-foreground" data-testid="questionnaire-lines-counts">{lines.length} questions, {validated} validées, {missing.length} manquantes.</p>
        <div className="divide-y rounded-lg border">
          {lines.map((line) => {
            const { french, row } = line;
            const edited = isEdited(line);
            return (
              <div key={french} className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-testid={`question-${questionnaireLineField(french)}`}>
                <p className="text-sm" lang={DEFAULT_LOCALE}>{french}</p>
                <Textarea aria-label={`Traduction de « ${french} »`} lang={locale} rows={2} value={textOf(line)}
                  onChange={(event) => setText(line, event.target.value)} />
                <div className="flex flex-col items-end gap-2">
                  <Badge variant={!row ? "outline" : row.status === "validated" ? "default" : "secondary"}>
                    {row ? TRANSLATION_STATUS_LABELS[row.status] : "Manquante"}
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
        </div>
      </CardContent>
      <AlertDialog open={confirmDrafts} onOpenChange={setConfirmDrafts}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Générer {missing.length} brouillon(s) ?</AlertDialogTitle>
            <AlertDialogDescription>
              Un appel à l'IA, coût estimé {formatUsd(estimate.costUsd)}. Les brouillons ne sont posés à aucun joueur tant que vous
              ne les validez pas.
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

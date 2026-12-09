import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, ListChecks, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import { getQuestionnaireQuestionsSettings, loadQuestionnaireQuestionsSettingsFromDB } from "@/services/settingsService";
import {
  DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, QUESTIONNAIRE_LINE_ENTITY, QUESTIONNAIRE_LINE_SCOPE, TRANSLATABLE_LOCALES,
  TRANSLATION_STATUS_LABELS, loadTranslationRowsForAdmin, questionnaireLineField, questionnaireLineRow,
  questionnaireLineSources, saveTranslationDrafts, setTranslationStatuses,
  type TranslatableLocale, type TranslationRow,
} from "@/services/locale";
import { estimateLineDrafts, formatUsd, generateQuestionnaireDrafts } from "@/services/locale/translationDrafts";

/**
 * Admin Expérience › Langues, part 5 (multilingual plan, lot M8): the questions
 * of the spoken questionnaire as written in Admin › Données › Questionnaires.
 * Same statuses and same table as the other texts; a validated question is
 * asked in production as soon as it is validated, in every sandbox too.
 */
export default function QuestionnaireLinesPanel() {
  const [locale, setLocale] = useState<TranslatableLocale>(TRANSLATABLE_LOCALES[0]);
  const [sources, setSources] = useState<string[] | null>(null);
  const [rows, setRows] = useState<TranslationRow[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmDrafts, setConfirmDrafts] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const reload = useCallback(async () => {
    try {
      setRows(await loadTranslationRowsForAdmin(QUESTIONNAIRE_LINE_SCOPE));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    let active = true;
    void loadQuestionnaireQuestionsSettingsFromDB()
      .catch(() => getQuestionnaireQuestionsSettings())
      .then((settings) => { if (active) setSources(questionnaireLineSources(settings)); });
    return () => { active = false; };
  }, []);
  useEffect(() => { setEdits({}); }, [locale]);

  const lines = useMemo(() => (sources ?? []).map((french) => ({
    french,
    row: rows.find((row) => row.locale === locale && row.entity_id === QUESTIONNAIRE_LINE_ENTITY && row.field === questionnaireLineField(french)) ?? null,
  })), [sources, locale, rows]);
  const missing = useMemo(() => lines.filter((line) => !line.row).map((line) => line.french), [lines]);
  const estimate = useMemo(() => estimateLineDrafts(missing), [missing]);
  const pending = lines.filter((line) => {
    const value = edits[line.french];
    return value !== undefined && value.trim() !== "" && value.trim() !== (line.row?.value ?? "");
  });
  const validated = lines.filter((line) => line.row?.status === "validated").length;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toastSaveError(error);
    } finally {
      await reload();
      setBusy(false);
    }
  };

  const saveEdits = async () => {
    await saveTranslationDrafts(pending.map((line) => questionnaireLineRow({ french: line.french, locale, value: edits[line.french], origin: "human" })));
    setEdits({});
    toast.success(`${pending.length} question(s) enregistrée(s) en brouillon`);
  };

  useUnsavedChanges({
    dirty: pending.length > 0,
    label: "Questions du questionnaire traduites",
    saving: busy,
    save: async () => { try { await saveEdits(); await reload(); return true; } catch (error) { return toastSaveError(error); } },
  });

  const generate = () => run(async () => {
    const drafts = await generateQuestionnaireDrafts(missing, locale);
    await saveTranslationDrafts([...drafts].map(([french, value]) => questionnaireLineRow({ french, locale, value, origin: "llm" })));
    toast.success(`${drafts.size} brouillon(s) LLM enregistré(s)`);
  });

  const changeStatus = (row: TranslationRow, status: "reviewed" | "validated") => run(async () => {
    const { data } = await supabase.auth.getUser();
    const result = await setTranslationStatuses([row], status, data.user?.id ?? null);
    if (result.failed.length) toast.error(result.failed[0].reason);
    else toast.success(`Question : ${TRANSLATION_STATUS_LABELS[status].toLowerCase()}`);
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ListChecks className="h-5 w-5" /> Questions du questionnaire à la voix</CardTitle>
        <CardDescription>
          Les six questions et les questions complémentaires écrites dans Données › Questionnaires. <strong>Une question
          validée est posée en production dès sa validation</strong>, dans toutes les sandboxes aussi. Sans traduction, la question
          française est posée et signalée. Une question réécrite en français n'a plus de traduction : elle réapparaît ici comme manquante.
          Les textes fixes du questionnaire (titres, boutons, consentements) sont dans le catalogue de l'interface, plus haut.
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
          <Button variant="outline" size="sm" disabled={busy || loadError || !sources || !estimate.allowed} onClick={() => setConfirmDrafts(true)}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Brouillons des questions ({missing.length} manquantes, coût estimé {formatUsd(estimate.costUsd)})
          </Button>
          <Button size="sm" className="ml-auto" disabled={busy || pending.length === 0} onClick={() => void run(saveEdits)}>
            Enregistrer les questions ({pending.length})
          </Button>
        </div>
        {loadError ? <p className="text-sm text-destructive" role="alert">Traductions illisibles : rechargez la page.</p> : null}
        <p className="text-sm text-muted-foreground" data-testid="questionnaire-lines-counts">{lines.length} questions, {validated} validées, {missing.length} manquantes.</p>
        <div className="divide-y rounded-lg border">
          {lines.map(({ french, row }) => {
            const value = edits[french] ?? row?.value ?? "";
            const edited = edits[french] !== undefined && edits[french].trim() !== (row?.value ?? "");
            return (
              <div key={french} className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-testid={`question-${questionnaireLineField(french)}`}>
                <p className="text-sm" lang={DEFAULT_LOCALE}>{french}</p>
                <Textarea aria-label={`Traduction de « ${french} »`} lang={locale} rows={2} value={value}
                  onChange={(event) => setEdits((current) => ({ ...current, [french]: event.target.value }))} />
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
              Un appel LLM, coût estimé {formatUsd(estimate.costUsd)}. Les brouillons ne sont posés à aucun joueur tant que vous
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

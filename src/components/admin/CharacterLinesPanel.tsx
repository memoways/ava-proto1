import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, MessageSquareQuote, Sparkles } from "lucide-react";
import { toast } from "sonner";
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
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import { scriptedCharacterSources } from "@/services/characterConversationContinuity";
import { getCharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import {
  CHARACTER_LINE_SCOPE, DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, TRANSLATABLE_LOCALES, TRANSLATION_STATUS_LABELS,
  characterLineField, characterLineRow, loadTranslationRowsForAdmin, saveTranslationDrafts, setTranslationStatuses,
  type TranslatableLocale, type TranslationRow,
} from "@/services/locale";
import { estimateLineDrafts, formatUsd, generateLineDrafts } from "@/services/locale/translationDrafts";

const CHARACTERS = [{ key: "max", name: "Max" }, { key: "emma", name: "Emma" }] as const;
type CharacterKey = (typeof CHARACTERS)[number]["key"];

/**
 * Admin Diffusion › Langues, part 4 (multilingual plan, lot M4): the lines a
 * character says without any model call. Same statuses and same table as the
 * interface texts; never counted in the publication gate of the screens.
 */
export default function CharacterLinesPanel() {
  const [locale, setLocale] = useState<TranslatableLocale>(TRANSLATABLE_LOCALES[0]);
  const [character, setCharacter] = useState<CharacterKey>("max");
  const [openingLines, setOpeningLines] = useState<Record<CharacterKey, string | null> | null>(null);
  const [rows, setRows] = useState<TranslationRow[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmDrafts, setConfirmDrafts] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const reload = useCallback(async () => {
    try {
      setRows(await loadTranslationRowsForAdmin(CHARACTER_LINE_SCOPE));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    let active = true;
    void Promise.all(CHARACTERS.map(({ key }) => getCharacterRuntimeReadiness(key).catch(() => null)))
      .then(([max, emma]) => { if (active) setOpeningLines({ max: max?.openingLine ?? null, emma: emma?.openingLine ?? null }); });
    return () => { active = false; };
  }, []);
  useEffect(() => { setEdits({}); }, [locale, character]);

  const lines = useMemo(() => {
    if (!openingLines) return [];
    return scriptedCharacterSources(character, openingLines[character]).map((french) => ({
      french,
      row: rows.find((row) => row.locale === locale && row.entity_id === character && row.field === characterLineField(french)) ?? null,
    }));
  }, [character, locale, openingLines, rows]);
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
      // The list always shows what the database holds, after a failure too.
      await reload();
      setBusy(false);
    }
  };

  const saveEdits = async () => {
    await saveTranslationDrafts(pending.map((line) => characterLineRow({ character, french: line.french, locale, value: edits[line.french], origin: "human" })));
    setEdits({});
    toast.success(`${pending.length} réplique(s) enregistrée(s) en brouillon`);
  };

  useUnsavedChanges({
    dirty: pending.length > 0,
    label: "Répliques des personnages",
    saving: busy,
    save: async () => { try { await saveEdits(); await reload(); return true; } catch (error) { return toastSaveError(error); } },
  });

  const generate = () => run(async () => {
    const drafts = await generateLineDrafts(missing, CHARACTERS.find((item) => item.key === character)!.name, locale);
    await saveTranslationDrafts([...drafts].map(([french, value]) => characterLineRow({ character, french, locale, value, origin: "llm" })));
    toast.success(`${drafts.size} brouillon(s) IA enregistré(s)`);
  });

  const changeStatus = (row: TranslationRow, status: "reviewed" | "validated") => run(async () => {
    const { data } = await supabase.auth.getUser();
    const result = await setTranslationStatuses([row], status, data.user?.id ?? null);
    if (result.failed.length) toast.error(result.failed[0].reason);
    else toast.success(`Réplique : ${TRANSLATION_STATUS_LABELS[status].toLowerCase()}`);
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquareQuote className="h-5 w-5" /> Répliques scriptées des personnages{" "}
          <InfoHint text="Sans traduction, la phrase française est dite et signalée. La réplique d'ouverture listée est celle de l'environnement affiché." />
        </CardTitle>
        <CardDescription>
          Phrases écrites d'avance : décrochage, rappel, secours en cas de panne. <strong>Une réplique validée est dite aussitôt,
          production comprise.</strong>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={locale} onValueChange={(value) => setLocale(value as TranslatableLocale)}>
            <SelectTrigger className="w-40" aria-label="Langue des répliques"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TRANSLATABLE_LOCALES.map((option) => <SelectItem key={option} value={option}>{LOCALE_ADMIN_NAMES[option]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={character} onValueChange={(value) => setCharacter(value as CharacterKey)}>
            <SelectTrigger className="w-32" aria-label="Personnage des répliques"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CHARACTERS.map((option) => <SelectItem key={option.key} value={option.key}>{option.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" disabled={busy || loadError || !openingLines || !estimate.allowed} onClick={() => setConfirmDrafts(true)}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Brouillons des répliques ({missing.length} manquantes, coût estimé {formatUsd(estimate.costUsd)})
          </Button>
          <Button size="sm" className="ml-auto" disabled={busy || pending.length === 0} onClick={() => void run(saveEdits)}>
            Enregistrer les répliques ({pending.length})
          </Button>
        </div>
        {loadError ? <p className="text-sm text-destructive" role="alert">Traductions illisibles : rechargez la page.</p> : null}
        <p className="text-sm text-muted-foreground" data-testid="character-lines-counts">{lines.length} répliques, {validated} validées, {missing.length} manquantes.</p>
        <div className="divide-y rounded-lg border">
          {lines.map(({ french, row }) => {
            const value = edits[french] ?? row?.value ?? "";
            const edited = edits[french] !== undefined && edits[french].trim() !== (row?.value ?? "");
            return (
              <div key={french} className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-testid={`line-${characterLineField(french)}`}>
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
              Un appel à l'IA, coût estimé {formatUsd(estimate.costUsd)}. Les brouillons ne sont dits à aucun joueur tant que vous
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

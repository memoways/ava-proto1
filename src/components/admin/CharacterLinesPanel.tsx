import { useState } from "react";
import { Loader2, MessageSquareQuote, Sparkles } from "lucide-react";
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
import { LINE_CHARACTERS, useCharacterLines } from "@/components/admin/locales/useLineTranslations";
import { hasScriptedLines } from "@/services/characterConversationContinuity";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { PREPARED_CHARACTERS, type SettingCharacter } from "@/services/characterSettings";
import {
  DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, TRANSLATABLE_LOCALES, TRANSLATION_STATUS_LABELS, characterLineField, type TranslatableLocale,
} from "@/services/locale";
import { formatUsd } from "@/services/locale/translationDrafts";

/**
 * Admin Diffusion › Langues, part 4 (multilingual plan, lot M4): the lines a
 * character says without any model call. Same statuses and same table as the
 * interface texts; never counted in the publication gate of the screens.
 */
/** Every character with written lines: the publication check counts them. */
const OPTIONS = [
  ...LINE_CHARACTERS,
  ...PREPARED_CHARACTERS.filter(hasScriptedLines).map((key) => ({ key, name: displayNameForCharacter(key) })),
];

export default function CharacterLinesPanel() {
  const [locale, setLocale] = useState<TranslatableLocale>(TRANSLATABLE_LOCALES[0]);
  const [confirmDrafts, setConfirmDrafts] = useState(false);
  const {
    character, setCharacter, ready, lines, missing, estimate, pending, busy, loadError, textOf, isEdited, setText, saveEdits, generate, changeStatus,
  } = useCharacterLines({ locale, everyone: true });
  const validated = lines.filter((line) => line.row?.status === "validated").length;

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
          <Select value={character} onValueChange={(value) => setCharacter(value as SettingCharacter)}>
            <SelectTrigger className="w-32" aria-label="Personnage des répliques"><SelectValue /></SelectTrigger>
            <SelectContent>
              {OPTIONS.map((option) => <SelectItem key={option.key} value={option.key}>{option.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" disabled={busy || loadError || !ready || !estimate.allowed} onClick={() => setConfirmDrafts(true)}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Brouillons des répliques ({missing.length} manquantes, coût estimé {formatUsd(estimate.costUsd)})
          </Button>
          <Button size="sm" className="ml-auto" disabled={busy || pending.length === 0} onClick={() => void saveEdits()}>
            Enregistrer les répliques ({pending.length})
          </Button>
        </div>
        {loadError ? <p className="text-sm text-destructive" role="alert">Traductions illisibles : rechargez la page.</p> : null}
        <p className="text-sm text-muted-foreground" data-testid="character-lines-counts">{lines.length} répliques, {validated} validées, {missing.length} manquantes.</p>
        <div className="divide-y rounded-lg border">
          {lines.map((line) => {
            const { french, row } = line;
            const edited = isEdited(line);
            return (
              <div key={french} className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-testid={`line-${characterLineField(french)}`}>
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

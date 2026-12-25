import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { useRead } from "@/components/adminV2/useRead";
import { loadReferenceLines, saveReferenceReply, type ReferenceLine } from "@/services/characterReferenceLines";

const textsOf = (lines: readonly ReferenceLine[]): Record<string, string> => Object.fromEntries(lines.map(({ id, reply }) => [id, reply]));
const named = (lines: readonly ReferenceLine[]) => lines.map(({ question }) => `« ${question} »`).join(", ");

/** The lines of this environment, corrected like the texts of a sheet: only the changed ones are written. */
export function useReferenceTexts() {
  const names = useFieldNames();
  const [lines, setLines] = useState<ReferenceLine[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const refresh = useCallback(async () => {
    const found = await loadReferenceLines();
    setLines(found);
    setDraft(textsOf(found));
    setConflicts([]);
    return true;
  }, []);
  const read = useRead(refresh);
  const saved = useMemo(() => textsOf(lines), [lines]);
  const form = useSettingForm({ value: draft, saved, setValue: setDraft, names });
  const changed = lines.filter(({ id, reply }) => draft[id] !== reply);

  async function save() {
    setSaving(true);
    const done: string[] = [];
    const show = (texts: Record<string, string>, ids: readonly string[]) =>
      setLines((current) => current.map((line) => (ids.includes(line.id) ? { ...line, reply: texts[line.id] } : line)));
    try {
      const empty = changed.filter(({ id }) => !draft[id].trim());
      if (empty.length > 0) throw new Error(`réplique vide : ${named(empty)}. Pour retirer une réplique, décochez-la dans Notion, puis synchronisez.`);
      const now = textsOf(await loadReferenceLines());
      const gone = changed.filter(({ id }) => now[id] === undefined);
      if (gone.length > 0) throw new Error(`une synchronisation a retiré ${named(gone)}. Copiez votre texte, puis rechargez la page.`);
      const theirs = changed.filter(({ id, reply }) => now[id] !== reply && now[id] !== draft[id]);
      if (theirs.length > 0) {
        const ids = theirs.map(({ id }) => id);
        show(now, ids);
        setConflicts(ids);
        throw new Error(`quelqu’un d’autre a changé entre-temps ${named(theirs)}. Votre saisie est gardée : comparez dans la page, puis enregistrez de nouveau pour la garder.`);
      }
      for (const { id } of changed) {
        await saveReferenceReply(id, draft[id]);
        done.push(id);
      }
      setConflicts([]);
      toast.success(`${done.length} ${done.length > 1 ? "répliques enregistrées" : "réplique enregistrée"}`);
    } catch (error) {
      if (done.length === 0) return toastSaveError(error);
      toast.error(`${done.length} sur ${changed.length} enregistrées, les autres restent à enregistrer : ${error instanceof Error ? error.message : String(error)}`);
      return false;
    } finally {
      show(draft, done);
      setSaving(false);
    }
  }

  useUnsavedChanges({ dirty: changed.length > 0, label: "Répliques", saving, save });
  return { lines, conflicts, form, read, refresh, dirty: changed.length > 0 };
}

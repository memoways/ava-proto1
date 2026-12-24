import { useState } from "react";
import { toast } from "sonner";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { getActiveEnvironment } from "@/services/environmentContext";
import { updateVideoTriggerOnNotion, type UpdateVideoTriggerPatch, type VideoTriggerRow } from "@/services/videoTriggerService";

/** What Notion keeps of « Contexte » and « Description » (update-notion-video cuts the rest). */
export const MAX_VIDEO_TEXT = 1900;
const NO_NOTION_ID = "Pas d’ID Notion : synchronise la base.";

/** Themes are compared word for word by the Game Master: small letters, once each. */
export function withTheme(themes: readonly string[], typed: string): string[] {
  const tag = typed.trim().toLowerCase();
  return !tag || themes.includes(tag) ? [...themes] : [...themes, tag];
}

/** One video at a time, whole sheet saved: the current admin. */
export function useVideoDraft(triggers: readonly VideoTriggerRow[], fetchTriggers: () => Promise<void>) {
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<VideoTriggerRow>>({});
  const [newTheme, setNewTheme] = useState("");
  const confirmLeave = useConfirmLeave();

  function startEdit(t: VideoTriggerRow) {
    confirmLeave(() => {
      setEditingId(t.id);
      setDraft({ ...t });
      setNewTheme("");
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft({});
    setNewTheme("");
  }

  function addTheme() {
    if (!newTheme.trim()) return;
    setDraft({ ...draft, themes: withTheme(draft.themes ?? [], newTheme) });
    setNewTheme("");
  }

  function removeTheme(tag: string) {
    setDraft({ ...draft, themes: (draft.themes ?? []).filter((t) => t !== tag) });
  }

  async function saveTrigger() {
    if (!editingId || !draft.title?.trim()) return false;
    const row = triggers.find((t) => t.id === editingId);
    if (!row?.notion_id) {
      toast.error("Cette ligne n'a pas d'ID Notion — re-synchronise la base d'abord.");
      return false;
    }
    setSaving(true);
    try {
      const patch: UpdateVideoTriggerPatch = {
        title: draft.title,
        context: draft.context ?? "",
        description: draft.description ?? "",
        priority: draft.priority ?? 1,
        themes: draft.themes ?? [],
        type: draft.type ?? "interlude",
        transition_style: draft.transition_style ?? "fade_black",
        video_url: draft.video_url || null,
      };
      await updateVideoTriggerOnNotion(row.notion_id, patch);
      toast.success("Enregistré sur Notion ✓");
      cancelEdit();
      await fetchTriggers();
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  const editedRow = triggers.find((t) => t.id === editingId);
  const triggerDirty = Boolean(editedRow) && JSON.stringify(draft) !== JSON.stringify(editedRow);
  useUnsavedChanges({
    dirty: triggerDirty,
    label: `Fiche Notion « ${editedRow?.title ?? ""} »`,
    saving,
    save: saveTrigger,
    discard: cancelEdit,
    blocked: draft.title?.trim() ? (editedRow?.notion_id ? null : NO_NOTION_ID) : "Le titre est vide.",
  });

  return { saving, editingId, draft, setDraft, newTheme, setNewTheme, startEdit, cancelEdit, addTheme, removeTheme, saveTrigger, triggerDirty };
}

/** The editable fields of a sheet. `null`: nothing written in Notion yet, shown as such. */
export interface VideoFields {
  title: string;
  type: string | null;
  themes: string[];
  video_url: string;
  priority: number | null;
  transition_style: string | null;
  context: string;
  description: string;
}
export type VideoSheets = Record<string, VideoFields>;

const videoFields = (row: VideoTriggerRow): VideoFields => ({
  title: row.title ?? "",
  type: row.type ?? null,
  themes: row.themes ?? [],
  video_url: row.video_url ?? "",
  priority: row.priority ?? null,
  transition_style: row.transition_style ?? null,
  context: row.context ?? "",
  description: row.description ?? "",
});
const FIELDS = ["title", "type", "themes", "video_url", "priority", "transition_style", "context", "description"] as const satisfies readonly (keyof VideoFields)[];
const changedVideoFields = (before: VideoFields, after: VideoFields): Partial<VideoFields> =>
  Object.fromEntries(FIELDS.filter((name) => JSON.stringify(before[name]) !== JSON.stringify(after[name])).map((name) => [name, after[name]]));

/** Same row whatever the reading: its Notion page, else its own id. */
export const videoKey = (row: VideoTriggerRow) => row.notion_id ?? row.id;

interface Edit { row: VideoTriggerRow; fields: Partial<VideoFields> }

/**
 * Several videos at once, only the changed fields saved: the new admin. A draft holds what the person changed and
 * nothing else, so that a colleague's change to another field or another video is neither hidden nor written over.
 */
export function useVideoDrafts({ triggers, fetchTriggers, patchRow }: {
  triggers: readonly VideoTriggerRow[];
  fetchTriggers: () => Promise<void>;
  patchRow: (id: string, patch: Partial<VideoTriggerRow>) => void;
}, openKey: string | null) {
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [saving, setSaving] = useState(false);

  const byKey = new Map(triggers.map((row) => [videoKey(row), row]));
  const keys = [...new Set([...Object.keys(edits), ...(openKey && byKey.has(openKey) ? [openKey] : [])])];
  const rowOf = (key: string) => byKey.get(key) ?? edits[key].row;
  const saved: VideoSheets = Object.fromEntries(keys.map((key) => [key, videoFields(rowOf(key))]));
  const sheetsOf = (current: Record<string, Edit>): VideoSheets => Object.fromEntries(keys.map((key) => [key, { ...saved[key], ...current[key]?.fields }]));
  const value = sheetsOf(edits);
  const changesOf = (key: string) => (key in value ? changedVideoFields(saved[key], value[key]) : {});
  const isChanged = (key: string) => Object.keys(changesOf(key)).length > 0;
  const dirtyKeys = keys.filter(isChanged);

  const setValue = (update: (current: VideoSheets) => VideoSheets) =>
    setEdits((current) => Object.fromEntries(Object.entries(update(sheetsOf(current))).flatMap(([key, sheet]) => {
      const fields = changedVideoFields(saved[key], sheet);
      return Object.keys(fields).length > 0 ? [[key, { row: rowOf(key), fields }]] : [];
    })));
  const discard = (key?: string) => setEdits((current) => {
    if (!key) return {};
    const { [key]: _dropped, ...rest } = current;
    return rest;
  });

  const problemOf = (key: string): string | null =>
    !value[key]?.title.trim() ? "Le titre est vide." : rowOf(key).notion_id ? null : NO_NOTION_ID;

  /** One video, or all of them. What Notion refuses stays a draft. */
  async function save(only?: string) {
    const wanted = only ? dirtyKeys.filter((key) => key === only) : dirtyKeys;
    setSaving(true);
    let written = 0;
    const failed: string[] = [];
    for (const key of wanted) {
      const row = rowOf(key);
      const fields = changesOf(key);
      const problem = problemOf(key);
      try {
        if (problem || !row.notion_id) throw new Error(problem ?? NO_NOTION_ID);
        const patch = { ...fields, ...("video_url" in fields ? { video_url: fields.video_url || null } : {}) } as UpdateVideoTriggerPatch;
        await updateVideoTriggerOnNotion(row.notion_id, patch);
        written += 1;
        patchRow(row.id, patch);
        // A field typed again during the save stays a draft.
        setEdits((current) => {
          const { [key]: mine, ...rest } = current;
          const left = Object.fromEntries(Object.entries(mine?.fields ?? {}).filter(([name, now]) => JSON.stringify(now) !== JSON.stringify(fields[name as keyof VideoFields])));
          return Object.keys(left).length > 0 ? { ...rest, [key]: { row, fields: left } } : rest;
        });
      } catch (err) {
        failed.push(`« ${row.title} » : ${(err as Error).message}`);
      }
    }
    if (written > 0) {
      toast.success(written > 1 ? `${written} fiches enregistrées sur Notion ✓` : "Enregistré sur Notion ✓");
      await fetchTriggers();
    }
    setSaving(false);
    if (failed.length === 0) return;
    if (written === 0) return toastSaveError(new Error(failed.join(" ; ")));
    toast.error(`Pas enregistré : ${failed.join(" ; ")}`);
    return false;
  }

  const blockedKey = dirtyKeys.find(problemOf);
  useUnsavedChanges({
    dirty: dirtyKeys.length > 0,
    label: `${dirtyKeys.length > 1 ? `${dirtyKeys.length} fiches Notion` : `Fiche Notion « ${dirtyKeys[0] ? rowOf(dirtyKeys[0]).title : ""} »`}${getActiveEnvironment() === "prod" ? "" : " (change aussi la production)"}`,
    saving,
    save: () => save(),
    discard: () => discard(),
    blocked: blockedKey ? `« ${rowOf(blockedKey).title} » : ${problemOf(blockedKey)}` : null,
  });

  return { value, saved, setValue, saving, isChanged, problemOf, save, discard, dirtyKeys };
}

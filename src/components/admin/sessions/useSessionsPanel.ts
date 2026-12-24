import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { sessionDeviceKey } from "@/services/deviceClass";
import { sessionLocaleKey } from "@/services/locale/locales";
import { sessionCharacterMetadata, sessionCharacterOptions } from "@/services/sessionCharacters";
import { downloadSessionMarkdown, prepareSessionsMarkdown } from "@/services/sessionMarkdownDownload";
import { autoSessionTitle } from "../sessionTitle";
import { matchesSearch } from "./sessionSearch";
import { useSessionTelemetry } from "./sessionReads";
import type { SessionRow } from "./sessionTypes";

export interface SessionsPanelProps {
  sessions: SessionRow[];
  selectedSessionId: string | null;
  onSelectSession: (sessionId: string | null) => void;
  onRefresh: () => void;
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;
const FIELD_WORDS = { name: "Nom", admin_note: "Note" } as const;

/**
 * State and actions of the sessions history. With `confirm` (new admin), a deletion is asked in a window and its
 * result is read back, and a name or a note changed by someone else meanwhile is never replaced without asking.
 */
export function useSessionsPanel({ sessions, selectedSessionId, onSelectSession, onRefresh }: SessionsPanelProps, { confirm }: { confirm?: Confirm } = {}) {
  const [selected, setSelected] = useState<SessionRow | null>(null);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");
  /** What was stored when the edit began. */
  const nameBefore = useRef<string | null>(null);
  const noteBefore = useRef<string | null>(null);
  const [saving, setSaving] = useState(false);
  const openId = useRef(selectedSessionId);
  openId.current = selectedSessionId;
  const confirmLeave = useConfirmLeave();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [environmentFilter, setEnvironmentFilter] = useState("all");
  const [contextFilter, setContextFilter] = useState("all");
  const [characterFilter, setCharacterFilter] = useState("all");
  const [deviceFilter, setDeviceFilter] = useState("all");
  const [localeFilter, setLocaleFilter] = useState("all");
  /** New admin only: the current screen has no search. */
  const [search, setSearch] = useState("");
  const characterOptions = useMemo(() => sessionCharacterOptions(sessions), [sessions]);
  const visibleSessions = useMemo(() => sessions.filter((session) => (
    (environmentFilter === "all" || session.environment_id === environmentFilter)
    && (contextFilter === "all" || session.context_type === contextFilter)
    && (characterFilter === "all" || sessionCharacterMetadata(session).character_keys.includes(characterFilter))
    && (deviceFilter === "all" || sessionDeviceKey(session) === deviceFilter)
    && (localeFilter === "all" || sessionLocaleKey(session) === localeFilter)
    && matchesSearch(session, search)
  )), [characterFilter, contextFilter, deviceFilter, environmentFilter, localeFilter, search, sessions]);

  useEffect(() => {
    if (!selectedSessionId) {
      setSelected(null);
      return;
    }
    const session = sessions.find((candidate) => candidate.id === selectedSessionId);
    if (session) setSelected(session);
  }, [selectedSessionId, sessions]);

  const pins = usePinnedQuestions(selected);
  const telemetry = useSessionTelemetry(selected);

  // window.confirm() est bloqué silencieusement dans l'iframe de prévisualisation :
  // confirmation par double clic (le 1er clic arme, le 2e dans les 4 s supprime).
  const [armedDelete, setArmedDelete] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [armedBulk, setArmedBulk] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [preparedExport, setPreparedExport] = useState<{ blob: Blob; filename: string } | null>(null);
  const selectionKey = [...checkedIds].sort().join(",");
  useEffect(() => { setPreparedExport(null); }, [selectionKey]);
  async function exportChecked() {
    if (preparedExport) {
      await downloadSessionMarkdown(preparedExport.blob, preparedExport.filename);
      return;
    }
    const selection = sessions.filter(session => checkedIds.has(session.id));
    if (!selection.length) return;
    setExporting(true);
    try {
      const result = await prepareSessionsMarkdown(selection);
      setPreparedExport(result);
      if (result.warningCount) toast.warning("Export prêt ; certains diagnostics sont indisponibles et signalés dans le document.");
      else toast.success("Export Markdown prêt à télécharger");
    } catch (error) {
      toast.error(`Export impossible : ${error instanceof Error ? error.message : String(error)}`);
    } finally { setExporting(false); }
  }
  function toggleChecked(id: string, on: boolean) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  /** Erases and reads back what is really gone: a refused row answers without an error. */
  async function eraseChecked(ids: string[]): Promise<{ erased: Set<string>; message: string | null }> {
    const erased = new Set<string>();
    let message: string | null = null;
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await supabase.from("sessions").delete().in("id", ids.slice(i, i + 100)).select("id");
      if (error) message = error.message;
      for (const row of data ?? []) erased.add(row.id);
    }
    return { erased, message };
  }
  async function askAndErase(ask: Confirm, rows: SessionRow[], hidden: number) {
    if (!rows.length) return;
    const production = rows.filter((row) => row.environment_id === "prod").length;
    const one = rows.length === 1;
    const agreed = await ask({
      title: one ? "Supprimer cette partie ?" : `Supprimer ${rows.length} parties ?`,
      text: [
        one ? `« ${rows[0].name || autoSessionTitle(rows[0])} ».` : null,
        production ? (one ? "Elle vient de la production." : `Dont ${production} de la production.`) : null,
        hidden ? `Dont ${hidden} hors du filtre actuel.` : null,
        `La conversation, la note, le questionnaire, les traces et les questions gardées pour le laboratoire sont effacés pour de bon, pour toute l’équipe.`,
      ].filter(Boolean).join(" "),
      action: "Supprimer",
    });
    if (!agreed) return;
    setBulkDeleting(true);
    const ids = rows.map((row) => row.id);
    const { erased, message } = await eraseChecked(ids).catch((error: unknown) => ({ erased: null, message: error instanceof Error ? error.message : String(error) }));
    setBulkDeleting(false);
    if (!erased) toast.error(`Suppression interrompue : ${message}. La liste est relue pour voir ce qui reste.`, { duration: 12_000 });
    else {
      const left = ids.length - erased.size;
      const gone = plural(erased.size, "partie supprimée", "parties supprimées");
      if (!left) toast.success(gone);
      else toast.error(`${erased.size ? `${gone}, ` : ""}${plural(left, "partie non supprimée", "parties non supprimées")} : ${message ?? "refus de la base, ou partie déjà effacée"}.`, { duration: 12_000 });
      setCheckedIds((current) => new Set([...current].filter((id) => !erased.has(id))));
      if (openId.current && erased.has(openId.current)) onSelectSession(null);
      if (editingName && erased.has(editingName)) setEditingName(null);
      if (editingNote && erased.has(editingNote)) setEditingNote(null);
    }
    onRefresh();
  }

  async function deleteChecked() {
    if (confirm) {
      const rows = sessions.filter((session) => checkedIds.has(session.id));
      return askAndErase(confirm, rows, rows.filter((row) => !visibleSessions.includes(row)).length);
    }
    if (!armedBulk) {
      setArmedBulk(true);
      toast.warning("Cliquez à nouveau pour confirmer la suppression");
      setTimeout(() => setArmedBulk(false), 4000);
      return;
    }
    setArmedBulk(false);
    setBulkDeleting(true);
    const ids = [...checkedIds];
    let failed = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await supabase.from("sessions").delete().in("id", ids.slice(i, i + 100));
      if (error) { failed += 1; toast.error("Erreur suppression: " + error.message); }
    }
    if (!failed) toast.success(`${ids.length} session(s) supprimée(s)`);
    if (selected && checkedIds.has(selected.id)) onSelectSession(null);
    setCheckedIds(new Set());
    setBulkDeleting(false);
    onRefresh();
  }
  async function deleteSession(id: string) {
    if (confirm) return askAndErase(confirm, [sessions.find((session) => session.id === id) ?? selected].filter((row): row is SessionRow => row?.id === id), 0);
    if (armedDelete !== id) {
      setArmedDelete(id);
      toast.warning("Cliquez à nouveau sur Supprimer pour confirmer");
      setTimeout(() => setArmedDelete((cur) => (cur === id ? null : cur)), 4000);
      return;
    }
    setArmedDelete(null);
    setDeleting(id);
    const { error } = await supabase.from("sessions").delete().eq("id", id);
    if (error) {
      toast.error("Erreur suppression: " + error.message);
    } else {
      toast.success("Session supprimée");
      if (selected?.id === id) onSelectSession(null);
      onRefresh();
    }
    setDeleting(null);
  }

  /** New admin: true when the field may be written, after reading what is stored now. */
  async function mayWrite(ask: Confirm, id: string, field: keyof typeof FIELD_WORDS, before: string | null, next: string | null): Promise<boolean> {
    const { data, error } = await supabase.from("sessions").select(field).eq("id", id).maybeSingle();
    if (error) return toastSaveError(error);
    if (!data) return toastSaveError(new Error("cette partie n’existe plus."));
    const now = ((data as Partial<Record<typeof field, string | null>>)[field] ?? null) || null;
    if (now === (before || null) || now === next) return true;
    return ask({
      title: `${FIELD_WORDS[field]} changé${field === "admin_note" ? "e" : ""} entre-temps`,
      text: `Quelqu’un d’autre a enregistré : ${now ? `« ${now} »` : "un texte vide"}. Le remplacer par ${next ? `« ${next} »` : "un texte vide"} ?`,
      action: "Remplacer",
    });
  }
  async function guarded(write: () => Promise<false | void>): Promise<false | void> {
    if (!confirm) return write();
    setSaving(true);
    try { return await write(); }
    catch (error) { return toastSaveError(error); }
    finally { setSaving(false); }
  }

  const saveName = (id: string) => guarded(async () => {
    if (confirm && !(await mayWrite(confirm, id, "name", nameBefore.current, nameInput || null))) return false;
    const request = supabase.from("sessions").update({ name: nameInput || null }).eq("id", id);
    const { data, error } = confirm ? await request.select("id") : await request;
    if (error) {
      return toastSaveError(error);
    }
    if (confirm && !data?.length) return toastSaveError(new Error("la base a refusé ce changement."));
    toast.success("Nom mis à jour");
    setSelected((current) => (current?.id === id ? { ...current, name: nameInput || null } : current));
    onRefresh();
    setEditingName(null);
  });

  const saveNote = (id: string) => guarded(async () => {
    if (confirm && !(await mayWrite(confirm, id, "admin_note", noteBefore.current, noteInput || null))) return false;
    const request = supabase.from("sessions").update({ admin_note: noteInput || null }).eq("id", id);
    const { data, error } = confirm ? await request.select("id") : await request;
    if (error) {
      return toastSaveError(error);
    }
    if (confirm && !data?.length) return toastSaveError(new Error("la base a refusé ce changement."));
    toast.success("Note mise à jour");
    setSelected((current) => (current?.id === id ? { ...current, admin_note: noteInput || null } : current));
    onRefresh();
    setEditingNote(null);
  });

  const noteDirty = editingNote !== null && noteInput !== (sessions.find((s) => s.id === editingNote)?.admin_note || "");
  const nameDirty = editingName !== null && nameInput !== (sessions.find((s) => s.id === editingName)?.name || "");
  /** New admin: a name and a note are edited side by side; only the draft it would replace is asked about. */
  const begin = (replaces: boolean, action: () => void) => (confirm && !replaces ? action() : confirmLeave(action));
  const startName = (s: SessionRow) => begin(nameDirty, () => { nameBefore.current = s.name; setEditingName(s.id); setNameInput(s.name || ""); });
  const startNote = (s: SessionRow) => begin(noteDirty, () => { noteBefore.current = s.admin_note; setEditingNote(s.id); setNoteInput(s.admin_note || ""); });
  useUnsavedChanges({
    dirty: noteDirty, label: "Note de session", save: () => saveNote(editingNote!), discard: () => setEditingNote(null), saving,
  });
  useUnsavedChanges({
    dirty: nameDirty, label: "Nom de session", save: () => saveName(editingName!), discard: () => setEditingName(null), saving,
  });

  return {
    selected, setSelected,
    environmentFilter, setEnvironmentFilter, contextFilter, setContextFilter, characterFilter, setCharacterFilter,
    deviceFilter, setDeviceFilter, localeFilter, setLocaleFilter, search, setSearch, characterOptions, visibleSessions,
    checkedIds, setCheckedIds, toggleChecked, exporting, preparedExport, exportChecked, armedBulk, bulkDeleting, deleteChecked, deleting, deleteSession,
    editingName, setEditingName, nameInput, setNameInput, nameDirty, startName, saveName,
    editingNote, setEditingNote, noteInput, setNoteInput, noteDirty, startNote, saveNote,
    ...pins, ...telemetry,
  };
}

/** Questions of the open session kept for the memory laboratory. */
function usePinnedQuestions(selected: SessionRow | null) {
  const [pinnedMessageIndexes, setPinnedMessageIndexes] = useState<Set<number>>(new Set());
  const [pinningMessageIndexes, setPinningMessageIndexes] = useState<Set<number>>(new Set());
  const [pinnedStorageReady, setPinnedStorageReady] = useState<boolean | null>(null);
  const openId = useRef(selected?.id);
  openId.current = selected?.id;

  useEffect(() => {
    if (!selected) {
      setPinnedMessageIndexes(new Set());
      setPinnedStorageReady(null);
      return;
    }
    let active = true;
    setPinnedMessageIndexes(new Set());
    setPinnedStorageReady(null);
    void supabase
      .from("rag_lab_pinned_questions")
      .select("message_index")
      .eq("session_id", selected.id)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setPinnedMessageIndexes(new Set());
          setPinnedStorageReady(false);
          return;
        }
        setPinnedMessageIndexes(new Set((data || []).map((row) => row.message_index)));
        setPinnedStorageReady(true);
      });
    return () => { active = false; };
  }, [selected]);

  async function toggleRAGLabQuestion(messageIndex: number, question: string, checked: boolean) {
    if (!selected || pinningMessageIndexes.has(messageIndex)) return;
    setPinningMessageIndexes((current) => new Set(current).add(messageIndex));
    try {
      const request = checked
        ? supabase.from("rag_lab_pinned_questions").insert({
            session_id: selected.id,
            message_index: messageIndex,
            question: question.trim().slice(0, 600),
            character_name: selected.personnage_appele || "Max",
          })
        : supabase.from("rag_lab_pinned_questions").delete().eq("session_id", selected.id).eq("message_index", messageIndex);
      const { error } = await request;
      if (error) throw new Error(error.message);
      // The answer of a session left meanwhile does not mark the one now open.
      if (openId.current === selected.id) setPinnedMessageIndexes((current) => {
        const next = new Set(current);
        if (checked) next.add(messageIndex);
        else next.delete(messageIndex);
        return next;
      });
      toast.success(checked ? "Question envoyée au Laboratoire RAG" : "Question retirée du Laboratoire RAG");
    } catch (error) {
      if (openId.current === selected.id) setPinnedStorageReady(false);
      toast.error(`Laboratoire RAG indisponible : ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setPinningMessageIndexes((current) => {
        const next = new Set(current);
        next.delete(messageIndex);
        return next;
      });
    }
  }

  return { pinnedMessageIndexes, pinningMessageIndexes, pinnedStorageReady, toggleRAGLabQuestion };
}

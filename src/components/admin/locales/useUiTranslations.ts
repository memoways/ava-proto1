import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import {
  TRANSLATION_STATUS_LABELS,
  UI_CATALOG,
  draftRow,
  exportReviewCsv,
  exportReviewJson,
  loadTranslationRowsForAdmin,
  markStaleTranslations,
  parseReviewImport,
  saveTranslationDrafts,
  setTranslationStatuses,
  translationCounts,
  translationEditorLines,
  translationValueProblem,
  type TranslatableLocale,
  type TranslationEditorLine,
  type TranslationRow,
  type UiTextKey,
} from "@/services/locale";
import { estimateTranslationDrafts, generateTranslationDrafts } from "@/services/locale/translationDrafts";

export const STATE_FILTERS = {
  all: "Tous",
  missing: "Manquants",
  draft: "Brouillons",
  reviewed: "Relus",
  validated: "Validés",
  stale: "Périmés",
} as const;
export type StateFilter = keyof typeof STATE_FILTERS;

export const ALL_SCREENS = "__all";
export const SCREENS = [...new Set(Object.values(UI_CATALOG).map((entry) => entry.screen))];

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

export /** Lines a bulk action or a line button may move to this status. */
function canMoveTo(line: TranslationEditorLine, status: "reviewed" | "validated", edited: boolean): boolean {
  if (!line.row || line.stale || edited) return false;
  return line.state === "draft" || (status === "validated" && line.state === "reviewed");
}

interface Options {
  locale: TranslatableLocale;
  onRowsChange?: (rows: TranslationRow[]) => void;
  /** Reads the database again when it changes; what is being typed is kept. */
  refresh?: number;
  /** Name in the bar of unsaved changes. */
  label?: string;
}

/** Screen texts of one language, shared by the two admins. */
export function useUiTranslations({ locale, onRowsChange, refresh, label = "Traductions" }: Options) {
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [screen, setScreen] = useState<string>(ALL_SCREENS);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<TranslationRow[]>([]);
  const [edits, setEdits] = useState<Partial<Record<UiTextKey, string>>>({});
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const onRowsChangeRef = useRef(onRowsChange);
  onRowsChangeRef.current = onRowsChange;

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await loadTranslationRowsForAdmin();
      setRows(loaded);
      onRowsChangeRef.current?.(loaded);
      setTableMissing(false);
    } catch (error) {
      if (isMissingTable(error)) setTableMissing(true);
      else toastSaveError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload, refresh]);
  useEffect(() => { setEdits({}); }, [locale]);

  const lines = useMemo(() => translationEditorLines(rows, locale), [locale, rows]);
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
    () => lines.filter((line) => line.stale && line.row && !line.row.stale).map((line) => line.row!),
    [lines],
  );
  const selection = useMemo(() => {
    const edited = new Set(pending.map(([key]) => key));
    const rowsFor = (status: "reviewed" | "validated") => visible
      .filter((line) => canMoveTo(line, status, edited.has(line.key)))
      .map((line) => line.row!);
    return { reviewed: rowsFor("reviewed"), validated: rowsFor("validated") };
  }, [pending, visible]);

  const saveEdits = useCallback(async () => {
    const problems = pending.map(([key, value]) => [key, translationValueProblem(key, value)] as const).filter(([, problem]) => problem);
    if (problems.length > 0) throw new Error(`« ${problems[0][0]} » : ${problems[0][1]}`);
    setBusy("save");
    try {
      await saveTranslationDrafts(pending.map(([key, value]) => draftRow({ key, locale, value, origin: "human" })));
      setEdits({});
      toast.success(`${pending.length} traduction(s) enregistrée(s) en brouillon`);
      await reload();
    } finally {
      setBusy(null);
    }
  }, [locale, pending, reload]);

  useUnsavedChanges({
    dirty: pending.length > 0,
    label,
    saving: busy === "save",
    save: async () => { try { await saveEdits(); return true; } catch (error) { return toastSaveError(error); } },
  });

  const changeStatus = async (targets: TranslationRow[], status: "reviewed" | "validated") => {
    if (targets.length === 0) return;
    setBusy(`status:${status}`);
    setStatusError(null);
    const label = TRANSLATION_STATUS_LABELS[status].toLowerCase();
    try {
      const { data } = await supabase.auth.getUser();
      const result = await setTranslationStatuses(targets, status, data.user?.id ?? null);
      if (result.failed.length > 0) {
        const [first] = result.failed;
        const message = `${result.confirmed.length} sur ${targets.length} enregistré(s) « ${label} » ; ${result.failed.length} en échec, dont « ${first.key} » : ${first.reason}.`;
        setStatusError(message);
        toast.error(message);
      } else {
        toast.success(targets.length === 1 ? `${targets[0].field} : ${label}` : `${result.confirmed.length} texte(s) enregistré(s) « ${label} », relus en base`);
      }
    } catch (error) {
      setStatusError(`Statut non enregistré : ${error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error)}`);
      toastSaveError(error);
    } finally {
      // The list always shows what the database holds, after a failure too.
      await reload();
      setBusy(null);
    }
  };

  const generateDrafts = async () => {
    setBusy("llm");
    try {
      const result = await generateTranslationDrafts(missingKeys, locale);
      const drafted = (Object.entries(result.drafts) as [UiTextKey, string][])
        .map(([key, value]) => draftRow({ key, locale, value, origin: "llm" }));
      await saveTranslationDrafts(drafted);
      toast.success(`${drafted.length} brouillon(s) IA enregistré(s)${result.rejected.length ? `, ${result.rejected.length} refusé(s)` : ""}`);
      await reload();
    } catch (error) {
      toastSaveError(error);
    } finally {
      setBusy(null);
    }
  };

  // Lot M3b: a reviewer file in, drafts only (origin « import »), never validated.
  const exportFile = (format: "csv" | "json") => {
    const name = `ava-traductions-${locale}.${format}`;
    if (format === "csv") download(name, "text/csv;charset=utf-8", `\uFEFF${exportReviewCsv(lines)}`);
    else download(name, "application/json", exportReviewJson(lines));
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy("import");
    try {
      const result = parseReviewImport({ text: await readText(file), locale, rows });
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

  return {
    stateFilter, setStateFilter, screen, setScreen, search, setSearch, edits, setEdits, loading, tableMissing, busy, statusError,
    lines, counts, visible, pending, missingKeys, estimate, staleToRecord, selection,
    saveEdits, changeStatus, generateDrafts, exportFile, importFile, recordStale,
  };
}

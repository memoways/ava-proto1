import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clearSystemPromptCache } from "@/agents/maxAgent";
import { compileRichCharacterSections } from "@/agents/maxRichPromptCompiler";
import { useSheetCheck } from "@/components/admin/characters/sheets/useSheetCheck";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import {
  CHARACTER_PROMPT_FIELDS,
  type CharacterPrompt,
  buildCharacterPromptSections,
  loadCharacterPrompt,
  saveCharacterPrompt,
} from "@/services/characterPromptService";
import { foldCharacterName } from "@/services/characterRegistry";
import { observeCharacterPrompt, type CharacterSyncReport } from "@/services/characterSyncReport";
import { playableKey } from "@/services/characterSheetCheck";
import { getActiveEnvironment } from "@/services/environmentContext";
import { getCachedSession } from "@/services/gameAuth";
import { AVA_NOTION_DATABASES } from "@/services/ragService";
import { compileCharacterRelationshipPolicy } from "@/services/relationshipEngine";
import { getGameplaySettings } from "@/services/settingsService";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

type EditableCharacterPrompt = Omit<CharacterPrompt, "character_id" | "name" | "updated_at">;

interface SyncNotionResponse {
  per_character?: Array<{
    mapping_warnings?: Array<{ message: string }>;
    prompt_fields_filled?: number;
    summary_chars?: number;
  }>;
  mapping_warnings?: Array<{ message: string }>;
  sync_errors?: string[];
}

const FIELD_TOTAL = CHARACTER_PROMPT_FIELDS.length + 1;

/** Messages of the current admin; the new one has its own. */
const WORDS = {
  sheet: (name: string) => `Champs éditoriaux de ${name}`,
  sheetSaved: "Champs éditoriaux enregistrés ✓",
  legacy: (name: string) => `Prompt legacy de ${name}`,
  legacySaved: "Prompt legacy enregistré pour le rollback",
  partial: (first: string) => `Resync partiel : ${first}`,
  warnings: (count: number) => `Resync OK mais ${count} champ(s) Notion non récupéré(s) — détails ci-dessous`,
  synced: (filled: number, total: number, situation: number) => `Champs éditoriaux resyncés : ${filled}/${total} champs, situation actuelle ${situation} car. (RAG inchangé)`,
  failed: (detail: string) => `Resync échoué : ${detail}`,
  failedHelp: ". Vérifie la connexion Notion, tes droits admin, puis relance.",
};
export type SheetWords = typeof WORDS;

export type SheetField = (typeof CHARACTER_PROMPT_FIELDS)[number]["key"];

/** Someone else changed the same fields since the sheet was read. Nothing was saved. */
export class SheetConflict extends Error {
  constructor(message: string, readonly now: CharacterPrompt, readonly fields: SheetField[]) { super(message); }
}

/** What the new admin adds: failed reads are said, and only what was typed is replaced. */
export interface SheetGuards {
  /** Throws when the sheet or the former text cannot be read. */
  check: (characterId: string) => Promise<unknown>;
  /** Saves the changed fields over the sheet read just before; throws `SheetConflict` when one of them changed there too. */
  saveFields: (characterId: string, draft: Partial<CharacterPrompt>, loaded: CharacterPrompt) => Promise<void>;
  /** Throws when the former text was not saved. */
  saveLegacy: (characterId: string, text: string) => Promise<void>;
  /** Asks before the texts of Notion replace the ones of this environment, and before a sandbox changes a text of production. */
  confirm: Confirm;
  words: SheetWords;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Editorial fields of one character, their synchronisation and the former text, shared by the two admins. */
export function useCharacterSheet(characterId: string | null, characterName?: string, guards?: SheetGuards) {
  const [resolvedId, setResolvedId] = useState<string | null>(characterId);
  const [prompt, setPrompt] = useState<CharacterPrompt | null>(null);
  const [draft, setDraft] = useState<Partial<CharacterPrompt>>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resyncing, setResyncing] = useState(false);
  const [legacyPrompt, setLegacyPrompt] = useState("");
  const [savedLegacyPrompt, setSavedLegacyPrompt] = useState("");
  const [savingLegacy, setSavingLegacy] = useState(false);
  const [conflicts, setConflicts] = useState<SheetField[]>([]);
  const [syncReport, setSyncReport] = useState<CharacterSyncReport | null>(null);
  const [mappingWarnings, setMappingWarnings] = useState<string[]>([]);
  const [syncErrors, setSyncErrors] = useState<string[]>([]);
  const confirmLeave = useConfirmLeave();
  const sheetCheck = useSheetCheck();
  const words = guards?.words ?? WORDS;
  const name = prompt?.name ?? ((guards && characterName) || "ce personnage");
  const legacyDirty = useRef(false);
  legacyDirty.current = legacyPrompt !== savedLegacyPrompt;

  // Resolve character id from name if necessary
  useEffect(() => {
    if (characterId) {
      setResolvedId(characterId);
      return;
    }
    if (!characterName) return;
    (async () => {
      const { data } = await supabase
        .from("characters")
        .select("id")
        .eq("name", characterName)
        .maybeSingle();
      setResolvedId(data?.id || null);
    })();
  }, [characterId, characterName]);

  const { reset: resetSheetCheck } = sheetCheck;
  useEffect(() => {
    resetSheetCheck();
    if (!resolvedId) return;
    void loadActive(resolvedId);
  }, [resolvedId, resetSheetCheck]);

  /** After each change of the sheet: can the character still answer? Its page never waits for it. */
  function checkSheet(sheetName: string | undefined) {
    const key = playableKey(sheetName ?? characterName ?? prompt?.name);
    if (key) void sheetCheck.run([key]);
  }

  async function loadActive(id: string) {
    setLoading(true);
    try {
      await guards?.check(id);
    } catch (error) {
      setLoadError(errorMessage(error));
      setLoading(false);
      return undefined;
    }
    const [p, legacyResult] = await Promise.all([
      loadCharacterPrompt(id),
      supabase.from("characters").select("system_prompt").eq("id", id).maybeSingle(),
    ]);
    setLoadError(null);
    setPrompt(p);
    setDraft(p || {});
    setConflicts([]);
    setSyncReport(p ? observeCharacterPrompt(id, p) : null);

    const legacy = legacyResult.data?.system_prompt || "";
    // Saving the fields must not drop a former text still being typed.
    if (!guards || !legacyDirty.current) setLegacyPrompt(legacy);
    setSavedLegacyPrompt(legacy);
    setLoading(false);
    return p?.name;
  }

  const hasChanges = prompt && CHARACTER_PROMPT_FIELDS.some(
    (f) => draft[f.key] !== prompt[f.key],
  );

  async function handleSave() {
    if (!resolvedId) return;
    setSaving(true);
    try {
      if (guards && prompt) await guards.saveFields(resolvedId, draft, prompt);
      else {
        const partial: Partial<EditableCharacterPrompt> = {};
        CHARACTER_PROMPT_FIELDS.forEach((f) => { partial[f.key] = draft[f.key] || ""; });
        await saveCharacterPrompt(resolvedId, partial);
      }
      clearSystemPromptCache();
      toast.success(words.sheetSaved);
      checkSheet(await loadActive(resolvedId));
    } catch (error: unknown) {
      if (error instanceof SheetConflict && prompt) {
        // The next save starts from what the other person wrote: their other fields appear, ours stay marked as changed.
        const ours = CHARACTER_PROMPT_FIELDS.filter(({ key }) => draft[key] !== prompt[key]).map(({ key }) => [key, draft[key]]);
        setPrompt(error.now);
        setDraft({ ...error.now, ...Object.fromEntries(ours) });
        setSyncReport(observeCharacterPrompt(resolvedId, error.now));
        setConflicts(error.fields);
      }
      setSaving(false);
      return toastSaveError(error);
    }
    setSaving(false);
  }

  async function runResync() {
    if (!resolvedId) return;
    setResyncing(true);
    try {
      const { data: charRow } = await supabase
        .from("characters")
        .select("notion_id")
        .eq("id", resolvedId)
        .maybeSingle();
      const notionId = charRow?.notion_id;
      if (!notionId) throw new Error("Personnage sans notion_id");

      const cachedAuthSession = await getCachedSession();
      const token = cachedAuthSession?.access_token;
      const res = await fetch(`${SUPABASE_URL}/functions/v1/sync-notion`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          databases: { characters: AVA_NOTION_DATABASES.characters },
          only_notion_id: notionId,
          mode: "fields_only",
          environment_id: getActiveEnvironment(),
        }),
      });
      if (!res.ok) {
        const raw = await res.text();
        let detail = raw;
        try {
          const parsed = JSON.parse(raw) as { error?: unknown };
          detail = typeof parsed.error === "string" ? parsed.error : raw;
        } catch { /* texte brut */ }
        throw new Error(detail);
      }
      const data = await res.json() as SyncNotionResponse;
      const item = data.per_character?.[0];
      const returnedErrors: string[] = data.sync_errors || [];
      if (guards && !item && returnedErrors.length === 0) throw new Error("aucune fiche « En cours » pour ce personnage dans Notion");
      const warnings: { message: string }[] = item?.mapping_warnings || data.mapping_warnings || [];
      setMappingWarnings(warnings.map((w) => w.message));
      setSyncErrors(returnedErrors);
      if (returnedErrors.length > 0) {
        toast.error(words.partial(returnedErrors[0]));
      } else if (warnings.length > 0) {
        toast.warning(words.warnings(warnings.length));
      } else {
        toast.success(words.synced(item?.prompt_fields_filled || 0, FIELD_TOTAL, item?.summary_chars || 0));
      }
      clearSystemPromptCache();
      // Nothing came from Notion: reading again would only replace the draft by the former text.
      if (!guards || item || returnedErrors.length === 0) checkSheet(await loadActive(resolvedId));
    } catch (error: unknown) {
      const detail = errorMessage(error);
      setSyncErrors([`${words.failed(detail)}${words.failedHelp}`]);
      toast.error(words.failed(detail));
    }
    setResyncing(false);
  }

  // A resync reloads both fields: ask before it replaces a draft.
  const handleResync = async () => {
    if (!guards) return confirmLeave(() => void runResync());
    if (await guards.confirm({
      title: `Relire la fiche de ${name} dans Notion ?`,
      text: `Les textes de Notion remplacent ceux de cet environnement${hasChanges ? ", et ce que vous venez d’écrire sans l’enregistrer" : ""}. Les souvenirs ne changent pas, et rien n’est écrit dans Notion.`,
      action: "Relire dans Notion",
    })) await runResync();
  };

  async function handleSaveLegacy() {
    if (!resolvedId) return;
    if (guards && getActiveEnvironment() !== "prod" && !await guards.confirm({
      title: `Enregistrer l’ancien texte de ${name} pour tous les environnements ?`,
      text: "Ce texte est partagé avec la production : il y change aussitôt.",
      action: "Enregistrer partout",
    })) return false;
    setSavingLegacy(true);
    if (guards) {
      try {
        await guards.saveLegacy(resolvedId, legacyPrompt);
      } catch (error) {
        return toastSaveError(error);
      } finally {
        setSavingLegacy(false);
      }
    } else {
      const { error } = await supabase
        .from("characters")
        .update({ system_prompt: legacyPrompt })
        .eq("id", resolvedId);
      setSavingLegacy(false);
      if (error) return toastSaveError(error);
    }
    setSavedLegacyPrompt(legacyPrompt);
    clearSystemPromptCache();
    toast.success(words.legacySaved);
  }

  useUnsavedChanges({
    dirty: Boolean(hasChanges), label: words.sheet(name), saving, save: handleSave,
  });
  useUnsavedChanges({
    dirty: Boolean(prompt) && legacyPrompt !== savedLegacyPrompt, label: words.legacy(name),
    saving: savingLegacy, save: handleSaveLegacy,
  });

  const preview = prompt ? buildCharacterPromptSections({ ...prompt, ...draft }) : "";
  const promptVariant = getGameplaySettings().MAX_PROMPT_VARIANT;
  const richPreview = prompt ? compileRichCharacterSections({ ...prompt, ...draft }) : null;
  const relationshipPreview = prompt
    ? compileCharacterRelationshipPolicy({ ...prompt, ...draft }, foldCharacterName(prompt.name?.split(/\s+/)[0] ?? "") || "character")
    : null;

  return {
    resolvedId, prompt, draft, setDraft, loading, loadError, reload: () => { if (resolvedId) void loadActive(resolvedId); },
    hasChanges, conflicts, saving, handleSave, resyncing, handleResync, syncReport, mappingWarnings, syncErrors, sheetCheck,
    legacyPrompt, setLegacyPrompt, savedLegacyPrompt, savingLegacy, handleSaveLegacy,
    preview, promptVariant, richPreview, relationshipPreview,
  };
}

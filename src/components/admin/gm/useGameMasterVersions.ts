import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { resolveDirectorSystemPrompt } from "@/agents/gameMasterPRD4";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import { applySettingChanges } from "@/services/adminSettingsRow";
import {
  archiveOrchestrationVersion, createOrchestrationDraft, DEFAULT_DIRECTOR_CONFIG, listOrchestrationVersions, normalizeDirectorConfig,
  publishOrchestrationVersion, updateOrchestrationDraft, type ExperienceOrchestrationVersion,
} from "@/services/experienceOrchestration";
import { GM_RUNTIME_OUTPUT_INSTRUCTIONS } from "@/services/gameMasterContract";
import { getGameplaySettings, loadGameplaySettingsFromDB, type GameplaySettings } from "@/services/settingsService";
import type { ExperienceDirectorConfig } from "@/types";
import { assertGmDraft, draftPrompt, GmDraftConflict, gmDraftOf, GmSaveUnconfirmed, readGmVersion, saveGmDraftChanges, type GmDraft } from "./gmVersions";

interface SessionVersionRow { orchestration_version_id: string | null }

/** What the new admin adds: its pages edit the same version, one at a time. */
export interface SharedDraftOptions {
  confirm: Confirm;
  environmentLabel: string;
  /** Name of a field, for the messages. */
  nameOf: (path: readonly string[]) => string;
}

interface Options {
  /** Dev preview only: fixed versions, no reading. */
  previewVersions?: ExperienceOrchestrationVersion[];
  /** Absent: exactly the current admin. */
  shared?: SharedDraftOptions;
}

/** Version last opened in the new admin: the next page that edits it opens the same one. */
let lastOpened: string | null = null;

/** The base answers with plain objects, not with `Error`. */
const reason = (error: unknown): string => (error as { message?: string } | null)?.message ?? String(error);

const EMPTY: GmDraft = { name: "", config: DEFAULT_DIRECTOR_CONFIG };

/** Versions of the Game Master: reading, drafts, publication. One logic for the current admin and the new one. */
export function useGameMasterVersions({ previewVersions, shared }: Options = {}) {
  const [versions, setVersions] = useState<ExperienceOrchestrationVersion[]>([]);
  const [sessionsByVersion, setSessionsByVersion] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<GmDraft>(EMPTY);
  const [gameplay, setGameplay] = useState<GameplaySettings>(getGameplaySettings());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const confirmLeave = useConfirmLeave();
  /** Set by the trial: its last result belongs to the version that was open. */
  const onSelect = useRef<() => void>(() => {});
  const isShared = Boolean(shared);
  const { name } = draft;
  // The pages of the new admin keep the text as typed (a space at the end); what is sent is always normalised.
  const config = useMemo(() => (isShared ? normalizeDirectorConfig(draft.config) : draft.config), [draft.config, isShared]);

  const selected = useMemo(
    () => versions.find((version) => version.id === selectedId) ?? null,
    [selectedId, versions],
  );
  const saved = useMemo(() => (selected ? gmDraftOf(selected) : EMPTY), [selected]);
  const generatedPrompt = useMemo(() => draftPrompt(config), [config]);
  // What the GM actually receives at runtime: stored prompt (or builtin) plus
  // the settings block compiled from the version's config.
  const gmReceivedPrompt = useMemo(() => {
    const stored = selected?.status === "draft" ? generatedPrompt : selected?.prompt;
    return `${resolveDirectorSystemPrompt(stored, config)}\n${GM_RUNTIME_OUTPUT_INSTRUCTIONS}`;
  }, [config, generatedPrompt, selected]);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [nextVersions, nextGameplay, sessions] = previewVersions
        ? [previewVersions, getGameplaySettings(), { data: [] }]
        : await Promise.all([
          listOrchestrationVersions(),
          loadGameplaySettingsFromDB(),
          // The new admin counts them apart, and says when they cannot be read.
          shared ? { data: [] } : supabase.from("sessions").select("orchestration_version_id"),
        ]);
      setVersions(nextVersions);
      setGameplay(nextGameplay);
      const counts: Record<string, number> = {};
      for (const row of (sessions.data ?? []) as unknown as SessionVersionRow[]) {
        if (row.orchestration_version_id) counts[row.orchestration_version_id] = (counts[row.orchestration_version_id] ?? 0) + 1;
      }
      setSessionsByVersion(counts);
      const byId = (id: string | null) => nextVersions.find((version) => version.id === id);
      const current = byId(selectedId)
        ?? (shared ? byId(lastOpened) ?? nextVersions.find((version) => version.status === "draft") : undefined)
        ?? nextVersions.find((version) => version.status === "published")
        ?? nextVersions[0]
        ?? null;
      setSelectedId(current?.id ?? null);
      setDraft({ name: current?.name ?? "Orchestration GM", config: normalizeDirectorConfig(current?.config) });
    } catch (error) {
      setLoadError(shared ? reason(error) : error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selectVersion = (version: ExperienceOrchestrationVersion) => {
    if (shared) lastOpened = version.id;
    setSelectedId(version.id);
    setDraft(gmDraftOf(version));
    onSelect.current();
  };

  const createDraft = async (source = selected) => {
    setSaving(true);
    try {
      const sourceConfig = normalizeDirectorConfig(source?.config);
      const created = await createOrchestrationDraft({
        name: source ? `${source.name} — brouillon` : "Orchestration GM — brouillon",
        prompt: draftPrompt(sourceConfig),
        config: sourceConfig,
        sourceVersionId: source?.id ?? null,
      });
      toast.success(shared ? "Brouillon créé, sans effet sur les parties en cours" : "Brouillon créé sans impact sur les sessions live");
      await load();
      selectVersion(created);
    } catch (error) {
      toast.error(shared ? `Création impossible : ${reason(error)}` : error instanceof Error ? error.message : "Création impossible");
    } finally {
      setSaving(false);
    }
  };

  const saveShared = async (id: string, { nameOf }: SharedDraftOptions) => {
    try {
      const after = await saveGmDraftChanges(id, saved, draft, nameOf);
      setVersions((current) => current.map((version) => (version.id === id ? after : version)));
      setDraft(gmDraftOf(after));
    } catch (error) {
      if (error instanceof GmDraftConflict) {
        // The next save starts from what the other person wrote: their other fields appear, ours stay marked as changed.
        const { version, changes } = error;
        setVersions((current) => current.map((item) => (item.id === id ? version : item)));
        setDraft(applySettingChanges(gmDraftOf(version), changes));
      }
      throw error;
    }
  };

  const saveDraft = async () => {
    if (!selected || selected.status !== "draft") return;
    setSaving(true);
    try {
      if (shared) await saveShared(selected.id, shared);
      else await updateOrchestrationDraft(selected.id, { name, prompt: generatedPrompt, config });
      toast.success("Brouillon enregistré");
      if (!shared) await load();
    } catch (error) {
      if (error instanceof GmSaveUnconfirmed) { toast.error(error.message); return false; }
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  /** Never publishes or archives something else than what is on the screen. */
  const assertUnchanged = async (version: ExperienceOrchestrationVersion) => {
    const fresh = await readGmVersion(version.id);
    assertGmDraft(fresh);
    if (fresh.updated_at !== version.updated_at) throw new Error("ce brouillon a été modifié entre-temps par quelqu’un d’autre. La page montre maintenant sa dernière version : relisez-la.");
  };

  /** One change of status, read again first in the new admin, and always told. */
  const changeStatus = async (run: (id: string) => Promise<void>, done: string, failed: string) => {
    if (!selected || selected.status === "published") return;
    setSaving(true);
    try {
      if (shared) await assertUnchanged(selected);
      await run(selected.id);
      toast.success(done);
      await load();
    } catch (error) {
      if (shared) {
        toast.error(`${failed} : ${reason(error)}`);
        await load();
      } else toast.error(error instanceof Error ? error.message : failed);
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    const online = versions.find((version) => version.status === "published");
    if (shared && selected && !await shared.confirm({
      title: `Publier la version ${selected.version_number} (${selected.name}) ?`,
      text: `Environnement : ${shared.environmentLabel}. Tous les joueurs de cet environnement l’auront dès leur prochaine partie. Les parties en cours gardent leur version.${online ? ` La version ${online.version_number}, en ligne aujourd’hui, sera archivée.` : ""}`,
      action: "Publier",
    })) return;
    await changeStatus(
      publishOrchestrationVersion,
      shared ? `Version publiée (${shared.environmentLabel}) : les parties en cours gardent la leur` : "Version publiée — les sessions en cours gardent leur version épinglée",
      "Publication impossible",
    );
  };

  const archive = async () => {
    if (shared && selected && !await shared.confirm({
      title: `Archiver la version ${selected.version_number} (${selected.name}) ?`,
      text: "Elle ne se modifiera plus. Ses réglages restent lisibles, et un nouveau brouillon peut repartir d’elle.",
      action: "Archiver",
    })) return;
    await changeStatus(archiveOrchestrationVersion, "Version archivée", "Archivage impossible");
  };

  const draftDirty = selected?.status === "draft"
    && (name !== selected.name || JSON.stringify(draft.config) !== JSON.stringify(saved.config));
  const discardDraft = () => { if (selected) selectVersion(selected); };
  useUnsavedChanges({
    dirty: draftDirty,
    label: shared ? `Game Master, brouillon ${selected?.version_number ?? ""}` : `Réglages GM — brouillon v${selected?.version_number ?? ""}`,
    saving,
    save: saveDraft,
    discard: discardDraft,
  });
  // Runs after « Enregistrer et continuer »: reads the version as it is then.
  const latest = useRef({ createDraft, publish, archive });
  latest.current = { createDraft, publish, archive };

  return {
    versions, sessionsByVersion, selected, selectedId, draft, setDraft, saved, name, config, gameplay, loading, saving, loadError,
    generatedPrompt, gmReceivedPrompt, draftDirty, confirmLeave, load, selectVersion, createDraft, saveDraft, publish, archive, discardDraft, latest, onSelect,
    setName: (next: string) => setDraft((current) => ({ ...current, name: next })),
    setConfig: (update: (current: ExperienceDirectorConfig) => ExperienceDirectorConfig) => setDraft((current) => ({ ...current, config: update(current.config) })),
  };
}

export type GameMasterVersions = ReturnType<typeof useGameMasterVersions>;

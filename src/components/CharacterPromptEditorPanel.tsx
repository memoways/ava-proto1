import { getActiveEnvironment } from "@/services/environmentContext";
import { getCachedSession } from "@/services/gameAuth";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  CHARACTER_PROMPT_FIELDS,
  type CharacterPrompt,
  loadCharacterPrompt,
  saveCharacterPrompt,
  buildCharacterPromptSections,
} from "@/services/characterPromptService";
import { clearSystemPromptCache } from "@/agents/maxAgent";
import {
  compileRichCharacterSections,
  renderRichSections,
  RICH_V2_CONVERSATION_CONTRACT,
} from "@/agents/maxRichPromptCompiler";
import { AVA_NOTION_DATABASES } from "@/services/ragService";
import { supabase } from "@/integrations/supabase/client";
import { getGameplaySettings } from "@/services/settingsService";
import { compileCharacterRelationshipPolicy } from "@/services/relationshipEngine";
import {
  observeCharacterPrompt,
  formatSyncDate,
  type CharacterSyncReport,
} from "@/services/characterSyncReport";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";


const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface Props {
  /** UUID of the character to edit (from `characters` table). */
  characterId: string | null;
  /** When set and characterId is null, the panel will auto-resolve the character by name. */
  characterName?: string;
  /** Heading icon + label. Defaults to "🎭 {name}". */
  titlePrefix?: string;
  /** Hide the header entirely (when caller already provides one). */
  hideHeader?: boolean;
}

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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function CharacterPromptEditorPanel({ characterId, characterName, titlePrefix, hideHeader }: Props) {
  const [resolvedId, setResolvedId] = useState<string | null>(characterId);
  const [prompt, setPrompt] = useState<CharacterPrompt | null>(null);
  const [draft, setDraft] = useState<Partial<CharacterPrompt>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resyncing, setResyncing] = useState(false);
  const [legacyPrompt, setLegacyPrompt] = useState("");
  const [savedLegacyPrompt, setSavedLegacyPrompt] = useState("");
  const [savingLegacy, setSavingLegacy] = useState(false);
  const [syncReport, setSyncReport] = useState<CharacterSyncReport | null>(null);
  const [mappingWarnings, setMappingWarnings] = useState<string[]>([]);
  const [syncErrors, setSyncErrors] = useState<string[]>([]);
  const confirmLeave = useConfirmLeave();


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

  useEffect(() => {
    if (!resolvedId) return;
    void loadActive(resolvedId);
  }, [resolvedId]);

  async function loadActive(id: string) {
    setLoading(true);
    const [p, legacyResult] = await Promise.all([
      loadCharacterPrompt(id),
      supabase.from("characters").select("system_prompt").eq("id", id).maybeSingle(),
    ]);
    setPrompt(p);
    setDraft(p || {});
    setSyncReport(p ? observeCharacterPrompt(id, p) : null);

    const legacy = legacyResult.data?.system_prompt || "";
    setLegacyPrompt(legacy);
    setSavedLegacyPrompt(legacy);
    setLoading(false);
  }

  const hasChanges = prompt && CHARACTER_PROMPT_FIELDS.some(
    (f) => draft[f.key] !== prompt[f.key],
  );

  async function handleSave() {
    if (!resolvedId) return;
    setSaving(true);
    try {
      const partial: Partial<EditableCharacterPrompt> = {};
      CHARACTER_PROMPT_FIELDS.forEach((f) => { partial[f.key] = draft[f.key] || ""; });
      await saveCharacterPrompt(resolvedId, partial);
      clearSystemPromptCache();
      toast.success("Champs éditoriaux enregistrés ✓");
      await loadActive(resolvedId);
    } catch (error: unknown) {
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
      const warnings: { message: string }[] = item?.mapping_warnings || data.mapping_warnings || [];
      setMappingWarnings(warnings.map((w) => w.message));
      setSyncErrors(returnedErrors);
      if (returnedErrors.length > 0) {
        toast.error(`Resync partiel : ${returnedErrors[0]}`);
      } else if (warnings.length > 0) {
        toast.warning(`Resync OK mais ${warnings.length} champ(s) Notion non récupéré(s) — détails ci-dessous`);
      } else {
        toast.success(`Champs éditoriaux resyncés : ${item?.prompt_fields_filled || 0}/${CHARACTER_PROMPT_FIELDS.length + 1} champs, situation actuelle ${item?.summary_chars || 0} car. (RAG inchangé)`);
      }
      clearSystemPromptCache();
      await loadActive(resolvedId);
    } catch (error: unknown) {
      const detail = errorMessage(error);
      setSyncErrors([`Resync échoué : ${detail}. Vérifie la connexion Notion, tes droits admin, puis relance.`]);
      toast.error("Resync échoué : " + detail);
    }
    setResyncing(false);
  }

  // A resync reloads both fields: ask before it replaces a draft.
  const handleResync = () => confirmLeave(() => void runResync());

  async function handleSaveLegacy() {
    if (!resolvedId) return;
    setSavingLegacy(true);
    const { error } = await supabase
      .from("characters")
      .update({ system_prompt: legacyPrompt })
      .eq("id", resolvedId);
    setSavingLegacy(false);
    if (error) return toastSaveError(error);
    setSavedLegacyPrompt(legacyPrompt);
    clearSystemPromptCache();
    toast.success("Prompt legacy enregistré pour le rollback");
  }

  useUnsavedChanges({
    dirty: Boolean(hasChanges), label: `Champs éditoriaux de ${prompt?.name ?? "ce personnage"}`, saving, save: handleSave,
  });
  useUnsavedChanges({
    dirty: Boolean(prompt) && legacyPrompt !== savedLegacyPrompt, label: `Prompt legacy de ${prompt?.name ?? "ce personnage"}`,
    saving: savingLegacy, save: handleSaveLegacy,
  });


  const preview = prompt ? buildCharacterPromptSections({ ...prompt, ...draft }) : "";
  const promptVariant = getGameplaySettings().MAX_PROMPT_VARIANT;
  const richPreview = prompt ? compileRichCharacterSections({ ...prompt, ...draft }) : null;
  const relationshipPreview = prompt
    ? compileCharacterRelationshipPolicy({ ...prompt, ...draft }, prompt.name?.split(/\s+/)[0]?.toLocaleLowerCase("fr") || "character")
    : null;

  if (!resolvedId) {
    return <p className="text-sm text-muted-foreground">Personnage introuvable. Lance une sync Notion.</p>;
  }
  if (loading) {
    return <p className="text-sm text-muted-foreground">Chargement…</p>;
  }
  if (!prompt) {
    return (
      <div className="border rounded-lg p-6 space-y-3">
        <p className="text-sm">Ce personnage n'a pas encore de champs éditoriaux.</p>
        <Button onClick={handleResync} disabled={resyncing}>
          {resyncing ? "Sync en cours…" : "Resync depuis Notion"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-lg font-semibold">{titlePrefix || `🎭 ${prompt.name}`}</h2>
            <p className="text-xs text-muted-foreground">
              Les champs ci-dessous sont synchronisés depuis Notion et injectés dans le system prompt à chaque tour.
              Les modifs locales seront écrasées au prochain sync.
            </p>
            {promptVariant !== "legacy" && (
              <p className="text-xs text-emerald-400 mt-1">
                {promptVariant === "rich_v2"
                  ? "Rich v2 actif : ces champs structurés sont l’unique source éditoriale du live ; characters.system_prompt est legacy et n’est pas lu."
                  : "Compact v1 actif : ces champs structurés sont l’unique source éditoriale du live."}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleResync} disabled={resyncing}>
              {resyncing ? "Sync…" : "↻ Resync Notion"}
            </Button>
            <SaveButton dirty={Boolean(hasChanges)} saving={saving} onClick={() => void handleSave()} />
          </div>
        </div>
      )}

      {hideHeader && (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleResync} disabled={resyncing}>
            {resyncing ? "Sync…" : "↻ Resync Notion"}
          </Button>
          <SaveButton dirty={Boolean(hasChanges)} saving={saving} onClick={() => void handleSave()} />
        </div>
      )}

      {syncErrors.length > 0 && (
        <div className="rounded border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive space-y-1">
          <p className="font-medium">⛔ Le dernier resync Notion a échoué (données non mises à jour)</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {syncErrors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}

      {mappingWarnings.length > 0 && (
        <div className="rounded border border-yellow-700/50 bg-yellow-900/30 px-3 py-2 text-xs text-yellow-300 space-y-1">
          <p className="font-medium">⚠️ Champs Notion non récupérés au dernier resync</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {mappingWarnings.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
        </div>
      )}

      {/* Dernier sync + diff */}
      <div className="border rounded-lg p-4 space-y-2 bg-muted/10">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Label className="text-sm font-semibold">Dernier sync Notion</Label>
          <span className="text-xs text-muted-foreground">
            {formatSyncDate(prompt.updated_at)}
          </span>
        </div>
        {syncReport && syncReport.at === (prompt.updated_at || "") ? (
          syncReport.changes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Sync effectué, aucun changement de contenu détecté (versions comparées :{" "}
              {formatSyncDate(syncReport.previousAt)} → {formatSyncDate(syncReport.at)}).
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Comparé à la version précédente vue ici ({formatSyncDate(syncReport.previousAt)}) ·
                total {syncReport.totalBefore} → {syncReport.totalAfter} caractères (
                {syncReport.totalAfter - syncReport.totalBefore >= 0 ? "+" : ""}
                {syncReport.totalAfter - syncReport.totalBefore}).
              </p>
              <ul className="text-xs space-y-1">
                {syncReport.changes.map((c) => (
                  <li key={c.key} className="flex justify-between gap-3">
                    <span>{c.label}</span>
                    <span className={c.delta > 0 ? "text-emerald-400" : "text-amber-400"}>
                      {c.before} → {c.after} car. ({c.delta > 0 ? "+" : ""}
                      {c.delta})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )
        ) : (
          <p className="text-xs text-muted-foreground">
            Aucun diff disponible : la version actuelle sert de référence. Le prochain sync affichera
            ici le détail des champs modifiés (nombre de caractères).
          </p>
        )}
      </div>


      {/* Situation summary (read-only) */}
      <div className="space-y-2 border rounded-lg p-4 bg-muted/20">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-semibold">Situation actuelle</Label>
          <span className="text-xs text-muted-foreground">{prompt.situation_summary.length} chars</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Copiée mot pour mot du champ Notion « Situation actuelle » lors du sync.
          Le personnage reçoit ce texte en tête de ses instructions à chaque tour.
        </p>
        <ScrollArea className="h-32 border rounded p-3 bg-background/50">
          <pre className="text-xs whitespace-pre-wrap">{prompt.situation_summary || "(vide — remplis le champ Notion puis relance un sync)"}</pre>
        </ScrollArea>
      </div>

      <div className="space-y-2 border rounded-lg p-4 bg-muted/20">
        <Label className="text-sm font-semibold">États de parole ({prompt.speech_states?.length || 0})</Label>
        <p className="text-xs text-muted-foreground">
          Lus à la synchronisation depuis la liste « Tes états de parole » du champ Manière de parler.
        </p>
        {prompt.speech_states?.length ? (
          <ul className="text-xs space-y-1">
            {prompt.speech_states.map((s) => (
              <li key={s.name}><span className="font-semibold">{s.name}</span> : {s.description}</li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-destructive">Aucun état trouvé — vérifie la liste dans Notion puis relance la synchronisation.</p>
        )}
      </div>



      {relationshipPreview && (
        <div className="space-y-2 border rounded-lg p-4 bg-muted/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-sm font-semibold">Relation compilée</Label>
            <span className="text-xs text-muted-foreground">
              version {relationshipPreview.version}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Construite depuis Dynamique de la conversation et Sujets sensibles. {relationshipPreview.sensitiveTopics.length} condition(s) de sujet · {relationshipPreview.openingSignals.length} signe(s) d’ouverture · {relationshipPreview.closingSignals.length} signe(s) de fermeture.
          </p>
        </div>
      )}

      {/* Champs éditoriaux synchronisés + situation actuelle */}
      <div className="space-y-5 border rounded-lg p-4">
        {CHARACTER_PROMPT_FIELDS.map((f) => (
          <div key={f.key} className="space-y-2">
            <Label htmlFor={`${resolvedId}-${f.key}`}>{f.label}</Label>
            <p className="text-xs text-muted-foreground">{f.hint}</p>
            <Textarea
              id={`${resolvedId}-${f.key}`}
              value={draft[f.key] || ""}
              onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
              className="min-h-[100px] font-mono text-sm"
            />
          </div>
        ))}
      </div>

      {/* Preview rich_v2 */}
      <details className="border border-emerald-700/40 rounded-lg p-3">
        <summary className="cursor-pointer text-sm font-semibold text-emerald-300">
          Prévisualiser le noyau statique <code>rich_v2</code>
          {richPreview ? ` — ${richPreview.staticChars} caractères statiques` : ""}
        </summary>
        {richPreview && (
          <div className="mt-3 space-y-2">
            <ul className="text-xs text-muted-foreground space-y-1">
              {richPreview.sections.map((section) => (
                <li key={section.key}>
                  <strong>{section.title}</strong> — source {section.originalChars} car., injecté {section.includedChars} car.,{" "}
                  {section.subparts.filter((sub) => sub.included).length}/{section.subparts.length} sous-parties
                  {section.subparts.filter((sub) => !sub.included).length
                    ? ` · omis : ${section.subparts.filter((sub) => !sub.included).map((sub) => sub.label).join(" | ")}`
                    : ""}
                </li>
              ))}
            </ul>
            {richPreview.depthSelection && (
              <p className="text-xs text-emerald-300">
                Profondeur ancrée : {richPreview.depthSelection.level} ({richPreview.depthSelection.reason}) · niveaux représentés :{" "}
                {richPreview.depthSelection.levelsRepresented.join(", ")}
              </p>
            )}
            {richPreview.timelineEvents.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Timeline retenue : {richPreview.timelineEvents.length} événements, aujourd’hui/hier en priorité.
              </p>
            )}
            <ScrollArea className="h-72 border rounded p-3 bg-background/50">
              <pre className="text-xs whitespace-pre-wrap">{renderRichSections(richPreview.sections)}\n\n{RICH_V2_CONVERSATION_CONTRACT}</pre>
            </ScrollArea>
          </div>
        )}
      </details>

      {/* Preview system prompt */}
      <details className="border rounded-lg p-3">
        <summary className="cursor-pointer text-sm font-semibold">Prévisualiser les sections injectées dans le system prompt</summary>
        <ScrollArea className="h-72 mt-3 border rounded p-3 bg-background/50">
          <pre className="text-xs whitespace-pre-wrap">{preview || "(aucune section non vide)"}</pre>
        </ScrollArea>
      </details>

      <details className="border border-amber-700/40 rounded-lg p-3">
        <summary className="cursor-pointer text-sm font-semibold text-amber-300">
          Prompt legacy <span className="font-normal text-muted-foreground">— characters.system_prompt</span>
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            {promptVariant === "compact_v1"
              ? "Non lu par le live en compact_v1. Conservé et modifiable uniquement pour un rollback temporaire."
              : "Variante legacy active : ce texte est à nouveau concaténé au prompt live."}
          </p>
          <Textarea
            value={legacyPrompt}
            onChange={(event) => setLegacyPrompt(event.target.value)}
            className="min-h-[220px] font-mono text-xs"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{legacyPrompt.length} caractères</span>
            <SaveButton
              dirty={legacyPrompt !== savedLegacyPrompt}
              saving={savingLegacy}
              label="Enregistrer le rollback legacy"
              onClick={() => void handleSaveLegacy()}
            />
          </div>
        </div>
      </details>
    </div>
  );
}

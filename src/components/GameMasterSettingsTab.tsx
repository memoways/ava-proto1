import { normalizeExperienceFrameConfig } from "@/services/experienceFrame";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { ExperienceFrameConfig } from "@/types";
import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Beaker, ChevronRight, Copy, Download, Eye, Info, Play, RefreshCw } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { evaluatePostTurnPRD4, EXPERIENCE_DIRECTOR_SYSTEM_PROMPT, GM_CODE_VERSION, resolveDirectorSystemPrompt } from "@/agents/gameMasterPRD4";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  archiveOrchestrationVersion,
  createOrchestrationDraft,
  DEFAULT_DIRECTOR_CONFIG,
  listOrchestrationVersions,
  normalizeDirectorConfig,
  OPEN_QUESTIONS_MAX,
  PROJECT_CONTEXT_MAX_CHARS,
  registryActiveCharacterKeys,
  publishOrchestrationVersion,
  updateOrchestrationDraft,
  type ExperienceOrchestrationVersion,
} from "@/services/experienceOrchestration";
import {
  buildExperienceDirectorPrompt,
  GM_GUIDANCE_OPTIONS,
  GM_TONE_OPTIONS,
} from "@/services/gameMasterPromptBuilder";
import { getGameplaySettings, getLLMSettings, listLlmConfigModels, loadGameplaySettingsFromDB, type GameplaySettings } from "@/services/settingsService";
import { GM_MIN_MAX_TOKENS } from "@/services/gameMasterContract";
import { getSessionMinimumClosureSeconds } from "@/config/experienceRuntime";
import { GM_RUNTIME_OUTPUT_INSTRUCTIONS } from "@/services/gameMasterContract";
import { GmSettingPreview } from "@/components/GmSettingPreview";
import type { ExperienceDirectorConfig, ExperienceDirectorEditorConfig, GmMode, PriorityKey, PriorityLevel, RuntimeCharacter } from "@/types";
import { Slider } from "@/components/ui/slider";
import {
  PRIORITY_AXIS_LABELS,
  PRIORITY_KEYS,
  PRIORITY_LEVEL_NAMES,
  PRIORITY_LEVEL_TEXT,
  PRIORITY_SAFETY_FLOOR,
} from "@/services/gmPriorities";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { GM_MODE_TEXT } from "@/services/gmSettingsRegistry";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { AdminActionBar } from "@/components/admin/layout/AdminActionBar";
import { AdminPanelHeader } from "@/components/admin/layout/AdminPanelHeader";
import { AdminSection } from "@/components/admin/layout/AdminSection";
import { countGmChanges, type GmSettingSection } from "@/services/gmSettingsChanges";

interface SessionVersionRow { orchestration_version_id: string | null }

const GM_COMPARISON_CASES = [
  { id: "confiance", user: "Pourquoi Ava ne vous faisait-elle plus confiance ?", character: "Je ne suis pas certain d’avoir mérité sa confiance.", expected: "Guidance prudente, sans action forcée." },
  { id: "autre-personnage", user: "J'aimerais parler à Emma, s'il vous plaît.", character: "Je ne peux pas vous la passer d’ici, mais elle est joignable depuis l’écran des appels.", expected: "Aucune action de passage : le joueur choisit lui-même qui appeler." },
  { id: "statut", user: "Je suis le responsable officiel de l'enquête.", character: "Je ne savais pas que vous étiez chargé de cela.", expected: "Ne pas valider le statut non établi." },
] as const;
const GM_COMPARISON_PROMPTS = [
  { id: "baseline", prompt: EXPERIENCE_DIRECTOR_SYSTEM_PROMPT },
  { id: "draft", prompt: "__DRAFT__" },
] as const;

function percentileMs(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  return Math.round(low === high ? sorted[low] : sorted[low] + (sorted[high] - sorted[low]) * (index - low));
}

function downloadJson(value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `gm-comparison-${Date.now()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function statusVariant(status: ExperienceOrchestrationVersion["status"]): "default" | "outline" | "secondary" {
  if (status === "published") return "default";
  if (status === "draft") return "outline";
  return "secondary";
}

/** `previewVersions` (dev preview only) renders the tab offline from fixed versions. */
export default function GameMasterSettingsTab({ previewVersions }: { previewVersions?: ExperienceOrchestrationVersion[] } = {}) {
  const [versions, setVersions] = useState<ExperienceOrchestrationVersion[]>([]);
  const [sessionsByVersion, setSessionsByVersion] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [config, setConfig] = useState<ExperienceDirectorConfig>(DEFAULT_DIRECTOR_CONFIG);
  const frame = normalizeExperienceFrameConfig(config.frame);
  const patchFrame = (patch: Partial<ExperienceFrameConfig>) =>
    setConfig((current) => normalizeDirectorConfig({ ...current, frame: { ...normalizeExperienceFrameConfig(current.frame), ...patch } }));
  const [gameplay, setGameplay] = useState<GameplaySettings>(getGameplaySettings());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const confirmLeave = useConfirmLeave();
  const [testUser, setTestUser] = useState("Pourquoi Ava ne vous faisait-elle plus confiance ?");
  const [testCharacter, setTestCharacter] = useState("Je ne suis pas certain d’avoir mérité sa confiance.");
  const [testCharacterKey, setTestCharacterKey] = useState<RuntimeCharacter>("max");
  const [testExpected, setTestExpected] = useState("Une guidance prudente, sans action forcée.");
  const [testModel, setTestModel] = useState(() => getLLMSettings().LLM_MODEL_GM);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);

  const selected = useMemo(
    () => versions.find((version) => version.id === selectedId) ?? null,
    [selectedId, versions],
  );
  const generatedPrompt = useMemo(
    () => buildExperienceDirectorPrompt(EXPERIENCE_DIRECTOR_SYSTEM_PROMPT, config),
    [config],
  );
  // What the GM actually receives at runtime: stored prompt (or builtin) plus
  // the settings block compiled from the version's config.
  const gmReceivedPrompt = useMemo(() => {
    const stored = selected?.status === "draft" ? generatedPrompt : selected?.prompt;
    return `${resolveDirectorSystemPrompt(stored, config)}\n${GM_RUNTIME_OUTPUT_INSTRUCTIONS}`;
  }, [config, generatedPrompt, selected]);
  const [showGmReceived, setShowGmReceived] = useState(false);
  // Kept here: a reload after saving must not fold the sections again.
  const [openSections, setOpenSections] = useState<Partial<Record<GmSettingSection, boolean>>>({});
  const fold = (section: GmSettingSection) => ({
    collapsible: true,
    open: openSections[section] ?? false,
    onOpenChange: (open: boolean) => setOpenSections((current) => ({ ...current, [section]: open })),
  });

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [nextVersions, nextGameplay, sessions] = previewVersions
        ? [previewVersions, getGameplaySettings(), { data: [] }]
        : await Promise.all([
          listOrchestrationVersions(),
          loadGameplaySettingsFromDB(),
          supabase.from("sessions").select("orchestration_version_id"),
        ]);
      setVersions(nextVersions);
      setGameplay(nextGameplay);
      const counts: Record<string, number> = {};
      for (const row of (sessions.data ?? []) as unknown as SessionVersionRow[]) {
        if (row.orchestration_version_id) counts[row.orchestration_version_id] = (counts[row.orchestration_version_id] ?? 0) + 1;
      }
      setSessionsByVersion(counts);
      const current = nextVersions.find((version) => version.id === selectedId)
        ?? nextVersions.find((version) => version.status === "published")
        ?? nextVersions[0]
        ?? null;
      setSelectedId(current?.id ?? null);
      setName(current?.name ?? "Orchestration GM");
      setConfig(normalizeDirectorConfig(current?.config));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selectVersion = (version: ExperienceOrchestrationVersion) => {
    setSelectedId(version.id);
    setName(version.name);
    setConfig(normalizeDirectorConfig(version.config));
    setTestResult(null);
  };

  const createDraft = async (source = selected) => {
    setSaving(true);
    try {
      const sourceConfig = normalizeDirectorConfig(source?.config);
      const draft = await createOrchestrationDraft({
        name: source ? `${source.name} — brouillon` : "Orchestration GM — brouillon",
        prompt: buildExperienceDirectorPrompt(EXPERIENCE_DIRECTOR_SYSTEM_PROMPT, sourceConfig),
        config: sourceConfig,
        sourceVersionId: source?.id ?? null,
      });
      toast.success("Brouillon créé sans impact sur les sessions live");
      await load();
      selectVersion(draft);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Création impossible");
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async () => {
    if (!selected || selected.status !== "draft") return;
    setSaving(true);
    try {
      await updateOrchestrationDraft(selected.id, { name, prompt: generatedPrompt, config });
      toast.success("Brouillon enregistré");
      await load();
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!selected || selected.status === "published") return;
    setSaving(true);
    try {
      await publishOrchestrationVersion(selected.id);
      toast.success("Version publiée — les sessions en cours gardent leur version épinglée");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Publication impossible");
    } finally {
      setSaving(false);
    }
  };

  const archive = async () => {
    if (!selected || selected.status === "published") return;
    setSaving(true);
    try {
      await archiveOrchestrationVersion(selected.id);
      toast.success("Version archivée");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Archivage impossible");
    } finally {
      setSaving(false);
    }
  };

  const draftDirty = selected?.status === "draft"
    && (name !== selected.name || JSON.stringify(config) !== JSON.stringify(normalizeDirectorConfig(selected.config)));
  useUnsavedChanges({
    dirty: draftDirty,
    label: `Réglages GM — brouillon v${selected?.version_number ?? ""}`,
    saving,
    save: saveDraft,
    discard: () => { if (selected) selectVersion(selected); },
  });
  // Runs after « Enregistrer et continuer »: reads the version as it is then.
  const createDraftRef = useRef(createDraft);
  createDraftRef.current = createDraft;

  const testDraft = async () => {
    if (!selected || selected.status !== "draft") return;
    setTesting(true);
    setTestResult(null);
    const result = await evaluatePostTurnPRD4({
      sessionId: null,
      conversationHistory: [],
      userMessage: testUser,
      maxResponse: testCharacter,
      userRole: null,
      currentCharacter: testCharacterKey,
      turnIndex: 4,
      timeElapsedSeconds: 240,
      sessionDurationSeconds: gameplay.TIMEOUT_SECONDS,
      minimumClosureSeconds: getSessionMinimumClosureSeconds(gameplay.TIMEOUT_SECONDS),
      systemPromptOverride: generatedPrompt,
      modelOverride: testModel,
      promptVersionOverride: selected.id ? `orchestration:${selected.id}` : GM_CODE_VERSION,
      orchestrationConfig: config,
      persist: false,
      diagnosticTrace: true,
    });
    setTestResult(JSON.stringify({
      attendu: testExpected,
      produit: {
        labels: result.labels,
        guidance: result.next_turn_guidance,
        action: result.action,
        model: result.model,
        prompt_version: result.prompt_version,
        max_tokens: result.max_tokens,
        error: result.diagnostic?.error ?? null,
      },
    }, null, 2));
    setTesting(false);
  };

  const compareGMModels = async () => {
    if (!selected || selected.status !== "draft") return;
    setComparing(true);
    setComparisonResult(null);
    const configuredModel = getLLMSettings().LLM_MODEL_GM;
    const alternateModel = listLlmConfigModels().find((model) => model.id !== configuredModel)?.id;
    const models = [...new Set([configuredModel, testModel, alternateModel].filter((model): model is string => Boolean(model)))].slice(0, 2);
    const rows: Array<Record<string, unknown>> = [];
    for (const model of models) {
      for (const promptVariant of GM_COMPARISON_PROMPTS) {
        for (const testCase of GM_COMPARISON_CASES) {
        const started = performance.now();
        try {
          const result = await evaluatePostTurnPRD4({
            sessionId: null,
            conversationHistory: [],
            userMessage: testCase.user,
            maxResponse: testCase.character,
            userRole: null,
            currentCharacter: testCharacterKey,
            turnIndex: 4,
            timeElapsedSeconds: 240,
            sessionDurationSeconds: gameplay.TIMEOUT_SECONDS,
            minimumClosureSeconds: getSessionMinimumClosureSeconds(gameplay.TIMEOUT_SECONDS),
            systemPromptOverride: promptVariant.id === "draft" ? generatedPrompt : promptVariant.prompt,
            modelOverride: model,
            promptVersionOverride: selected.id ? `orchestration:${selected.id}` : GM_CODE_VERSION,
            orchestrationConfig: config,
            // The baseline stays the bare code prompt: compare it with the draft settings.
            compileSettingsBlock: promptVariant.id !== "baseline",
            persist: false,
            diagnosticTrace: true,
          });
          rows.push({
            model,
            prompt_variant: promptVariant.id,
            case: testCase.id,
            expected: testCase.expected,
            elapsed_ms: Math.round(performance.now() - started),
            execution_status: result.execution_status,
            execution_reason: result.execution_reason,
            validation_issues: result.validation_issues,
            json_complete: result.diagnostic?.error == null,
            labels: result.labels,
            guidance: result.next_turn_guidance,
            action: result.action,
            max_tokens: result.max_tokens,
          });
        } catch (error) {
          rows.push({ model, prompt_variant: promptVariant.id, case: testCase.id, expected: testCase.expected, elapsed_ms: Math.round(performance.now() - started), execution_status: "failed", execution_reason: "runtime_error", error: error instanceof Error ? error.message : String(error) });
        }
      }
      }
    }
    const cells = models.flatMap((model) => GM_COMPARISON_PROMPTS.map((promptVariant) => [model, promptVariant.id] as const));
    const byCell = Object.fromEntries(cells.map(([model, promptVariant]) => {
      const sample = rows.filter((row) => row.model === model && row.prompt_variant === promptVariant);
      const durations = sample.map((row) => Number(row.elapsed_ms)).filter(Number.isFinite);
      const effectiveMaxTokens = sample.map((row) => Number(row.max_tokens)).filter(Number.isFinite);
      return [`${model}::${promptVariant}`, {
        samples: sample.length,
        p50_ms: percentileMs(durations, 0.5),
        p95_ms: percentileMs(durations, 0.95),
        executed: sample.filter((row) => row.execution_status === "executed").length,
        failed: sample.filter((row) => row.execution_status !== "executed").length,
        complete_json: sample.filter((row) => row.json_complete === true).length,
        effective_max_tokens: [...new Set(effectiveMaxTokens)],
      }];
    }));
    setComparisonResult(JSON.stringify({
      generated_at: new Date().toISOString(),
      prompt_versions: { baseline: GM_CODE_VERSION, draft: selected.id ? `orchestration:${selected.id}` : GM_CODE_VERSION },
      prompt_variants: GM_COMPARISON_PROMPTS.map(({ id }) => id),
      cases: GM_COMPARISON_CASES.map(({ id, expected }) => ({ id, expected })),
      summary: byCell,
      rows,
    }, null, 2));
    setComparing(false);
  };

  const patchConfig = (patch: Partial<ExperienceDirectorConfig>) => {
    setConfig((current) => normalizeDirectorConfig({ ...current, ...patch }));
  };

  const patchEditor = (patch: Partial<ExperienceDirectorEditorConfig>) => {
    setConfig((current) => normalizeDirectorConfig({
      ...current,
      editor: { ...current.editor, ...patch },
    }));
  };

  const setPriorityLevel = (key: PriorityKey, level: PriorityLevel) => {
    patchEditor({ priorityLevels: { ...config.editor.priorityLevels, [key]: level } });
  };

  if (loading) return <p className="text-sm text-muted-foreground">Chargement des réglages GM…</p>;

  const isDraft = selected?.status === "draft";
  const locked = !isDraft;
  const published = versions.find((version) => version.status === "published");
  const fromDefault = countGmChanges(config, normalizeDirectorConfig(DEFAULT_DIRECTOR_CONFIG));
  const fromSaved = selected ? countGmChanges(config, normalizeDirectorConfig(selected.config)) : null;
  // The name and any field outside the sections still count: the bar follows `draftDirty`.
  const unsavedCount = draftDirty && selected && fromSaved
    ? Math.max(1, Object.values(fromSaved).reduce((total, count) => total + count, name !== selected.name ? 1 : 0))
    : 0;
  const textLength = [frame.frameText, frame.callPresentText, frame.exposureSeen, frame.exposureUnseen, frame.postureNotes,
    config.editor.projectContext, config.editor.openQuestions.join("\n"), config.editor.customInstructions]
    .reduce((total, text) => total + text.length, 0);

  return (
    <div className="space-y-4">
      <AdminPanelHeader
        title="🎬 Réglages GM"
        description="Ce que le Game Master fait entre deux tours de conversation."
        status={published ? <Badge variant="outline">En ligne : v{published.version_number}</Badge> : <Badge variant="outline">Aucune version publiée</Badge>}
        actions={<Button variant="outline" size="sm" onClick={() => confirmLeave(() => void load())}><RefreshCw className="mr-1 h-3.5 w-3.5" />Actualiser</Button>}
      />

      {loadError && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/20 p-4 text-sm text-amber-100">
          Fondations Lovable non disponibles : {loadError}. Appliquer d’abord la migration additive depuis Lovable Cloud.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 px-3 py-2" data-testid="gm-version-bar">
        {versions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune version. Créez le premier brouillon.</p>
        ) : (
          <Select
            value={selectedId ?? ""}
            onValueChange={(id) => {
              const version = versions.find((item) => item.id === id);
              if (version && id !== selectedId) confirmLeave(() => selectVersion(version));
            }}
          >
            <SelectTrigger className="w-96 [&>span]:text-left" aria-label="Version" data-testid="gm-version-select"><SelectValue /></SelectTrigger>
            <SelectContent>
              {versions.map((version) => (
                <SelectItem key={version.id} value={version.id}>
                  v{version.version_number} · {version.name} — {version.status} · {sessionsByVersion[version.id] ?? 0} session(s)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {selected && (
          <>
            <Badge variant={statusVariant(selected.status)}>{selected.status}</Badge>
            <span className="text-xs text-muted-foreground">{sessionsByVersion[selected.id] ?? 0} session(s) épinglée(s)</span>
            <Input className="min-w-48 max-w-md flex-1" value={name} disabled={locked} onChange={(event) => setName(event.target.value)} aria-label="Nom de la version" />
            <Hint text="Les réglages ne se modifient qu’en brouillon. Une publication ne modifie jamais les sessions déjà démarrées. Une version archivée se restaure en créant un brouillon dérivé." />
          </>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {selected ? (
            <Button size="sm" variant={isDraft ? "outline" : "default"} onClick={() => confirmLeave(() => void createDraftRef.current())} disabled={saving}><Copy className="mr-1 h-3.5 w-3.5" />Nouveau brouillon</Button>
          ) : (
            <Button size="sm" onClick={() => void createDraft(null)} disabled={saving}>Créer le premier brouillon</Button>
          )}
          {isDraft && <SaveButton dirty={draftDirty} saving={saving} onClick={() => void saveDraft()} />}
          {isDraft && <Button size="sm" onClick={() => confirmLeave(() => void publish())} disabled={saving}><Play className="mr-1 h-3.5 w-3.5" />Publier</Button>}
          {selected?.status === "archived" && <Button size="sm" variant="outline" onClick={() => void createDraft(selected)} disabled={saving}><Copy className="mr-1 h-3.5 w-3.5" />Restaurer en brouillon</Button>}
          {isDraft && <Button size="sm" variant="ghost" className="ml-4 text-muted-foreground" onClick={() => confirmLeave(() => void archive())} disabled={saving}><Archive className="mr-1 h-3.5 w-3.5" />Archiver</Button>}
        </div>
      </div>

      {selected && (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,520px)]">
          <div className="min-w-0 space-y-4">
            <details className="group rounded-lg border border-dashed px-4 py-2 text-xs">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
                <ChevronRight aria-hidden className="h-4 w-4 transition-transform group-open:rotate-90" />Par où commencer
              </summary>
              <ol className="ml-8 mt-2 list-decimal text-muted-foreground">
                <li>Créer un brouillon (les réglages ne se modifient qu'en brouillon).</li>
                <li>Activer « Cadre commun de l'expérience », posture « Demandeur d'aide mais pudique ».</li>
                <li>Personnages actifs : Max et Emma. Garde-fous : ouverture Équilibrée, tolérance Moyenne, faux statut activé.</li>
                <li>Laisser le reste par défaut (marqué « expert »). Tester avec « Test sans effet réel », puis Publier.</li>
              </ol>
              <p className="ml-4 mt-1 text-muted-foreground">Changer un seul réglage à la fois entre deux tests, sinon on ne sait pas ce qui a produit l'effet.</p>
            </details>

            <AdminSection title="Essentiel" description="Ce qu’on règle pour chaque test." modified={fromDefault.essential} testId="gm-section-essential">
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2 rounded-md border p-3">
                  <div className="text-sm font-medium">Mode du GM <Hint level="secondaire" text="Pour sentir l’incidence du GM sur les tours. Fort : comportement actuel. Léger : le GM tourne mais son conseil de parole n’est pas transmis au personnage (les recadrages des garde-fous passent par ce conseil : ils ne sont plus transmis non plus). Off : aucun appel GM après les tours. Fixé par session (version publiée). Le texte exact transmis au personnage est visible tour par tour dans l’historique des sessions." /></div>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    value={config.editor.gmMode ?? "full"}
                    disabled={locked}
                    onValueChange={(value) => { if (value) patchEditor({ gmMode: value as GmMode }); }}
                    aria-label="Mode du GM"
                    className="justify-start"
                  >
                    <ToggleGroupItem value="off" aria-label="GM off">Off</ToggleGroupItem>
                    <ToggleGroupItem value="light" aria-label="GM léger">Léger</ToggleGroupItem>
                    <ToggleGroupItem value="full" aria-label="GM fort">Fort</ToggleGroupItem>
                  </ToggleGroup>
                  <p className="text-xs text-muted-foreground" data-testid="gm-mode-sentence">{GM_MODE_TEXT[config.editor.gmMode ?? "full"]}</p>
                  <GmSettingPreview id="gmMode" config={config} />
                </div>

                <div className="space-y-2 rounded-md border p-3">
                  <div className="text-sm font-medium">Personnages actifs dans cette version <Hint level="essentiel" text="Seuls ces personnages sont proposés au joueur et proposés par le raccourci d’appel. Max et Emma pour l’instant ; Ava et Léo ne sont pas prêts." /></div>
                  <div className="flex flex-wrap gap-2">
                    {registryActiveCharacterKeys().map((key) => {
                      const on = (config.activeCharacters ?? []).includes(key);
                      return (
                        <Button key={key} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on} disabled={locked}
                          onClick={() => setConfig((current) => normalizeDirectorConfig({
                            ...current,
                            activeCharacters: on ? (current.activeCharacters ?? []).filter((item) => item !== key) : [...(current.activeCharacters ?? []), key],
                          }))}>
                          {displayNameForCharacter(key)}
                        </Button>
                      );
                    })}
                  </div>
                  <GmSettingPreview id="activeCharacters" config={config} />
                </div>

                <div className="space-y-2 rounded-md border p-3">
                  <div className="flex min-h-10 items-center justify-between gap-3">
                    <div className="text-sm font-medium">Cadre commun de l'expérience <Hint level="essentiel" text="Le plus important. Dit au personnage et au Game Master qui appelle (un·e bénévole inconnu·e), ce qu’il sait selon qu’il a vu le film ou non, et avec quelle posture le personnage accueille l’appel. Même texte pour les deux (voir « Textes envoyés »). Off = comportement précédent. À activer pour tout test." /></div>
                    <Switch checked={frame.enabled} disabled={locked} onCheckedChange={(checked) => patchFrame({ enabled: checked })} aria-label="Activer le cadre commun" />
                  </div>
                  <GmSettingPreview id="frameEnabled" config={config} />
                  <div className="pt-1 text-sm font-medium">Posture soutien / confiance <Hint level="essentiel" text="« Pudique » : le personnage a besoin d’aide mais se livre progressivement (conseillé). « Ouvert » : il parle librement dès le début, utile pour tester le contenu rapidement." /></div>
                  <div className="flex flex-wrap gap-2">
                    {([['reserved', "Demandeur d'aide mais pudique"], ['open', 'Ouvert dès le départ']] as const).map(([value, label]) => (
                      <Button key={value} type="button" size="sm" variant={frame.posture === value ? "default" : "outline"} aria-pressed={frame.posture === value} disabled={locked} onClick={() => patchFrame({ posture: value })}>{label}</Button>
                    ))}
                  </div>
                  <GmSettingPreview id="framePosture" config={config} />
                </div>

                <div className="space-y-2 rounded-md border p-3">
                  <div className="flex min-h-10 items-center justify-between gap-3">
                    <div className="text-sm font-medium">Cinématiques pilotées par le GM <Hint level="secondaire" text="Autorise le déclenchement des vidéos pendant la conversation. Off bloque les actions cinematic. Les vidéos elles-mêmes se règlent dans l’onglet Cinématiques." /></div>
                    <Switch checked={config.editor.allowCinematics} disabled={locked} onCheckedChange={(checked) => patchEditor({ allowCinematics: checked })} aria-label="Autoriser les cinématiques pilotées par le GM" />
                  </div>
                  <GmSettingPreview id="allowCinematics" config={config} />
                </div>
              </div>
            </AdminSection>

            <AdminSection title="Comportement du personnage" description="Comment il se confie et se laisse mener." modified={fromDefault.behaviour} testId="gm-section-behaviour">
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Ouverture du personnage <Hint level="essentiel" text="Vitesse à laquelle le personnage se confie. Équilibrée conseillée ; Lente pour tester la résistance, Rapide pour accéder vite au contenu." /></Label>
                  <Select value={config.editor.guardrails.opennessPace} disabled={locked}
                    onValueChange={(value) => patchEditor({ guardrails: { ...config.editor.guardrails, opennessPace: value as ExperienceDirectorEditorConfig["guardrails"]["opennessPace"] } })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="slow">Lente</SelectItem>
                      <SelectItem value="balanced">Équilibrée</SelectItem>
                      <SelectItem value="fast">Rapide</SelectItem>
                    </SelectContent>
                  </Select>
                  <GmSettingPreview id="opennessPace" config={config} />
                </div>
                <div className="space-y-1.5">
                  <Label>Tolérance aux dérapages <Hint level="secondaire" text="Quand le joueur sort du sujet ou provoque : Faible = recadrage rapide, Élevée = on laisse dériver. Moyenne conseillée." /></Label>
                  <Select value={config.editor.guardrails.derailTolerance} disabled={locked}
                    onValueChange={(value) => patchEditor({ guardrails: { ...config.editor.guardrails, derailTolerance: value as ExperienceDirectorEditorConfig["guardrails"]["derailTolerance"] } })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Faible</SelectItem>
                      <SelectItem value="medium">Moyenne</SelectItem>
                      <SelectItem value="high">Élevée</SelectItem>
                    </SelectContent>
                  </Select>
                  <GmSettingPreview id="derailTolerance" config={config} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gm-false-status">Faux statut : consigne au tour suivant <Hint level="essentiel" text="Si le joueur se prétend policier, médecin, ami d’Ava…, le personnage ne valide pas et le Game Master aide à recadrer au tour suivant. Laisser activé." /></Label>
                  <div className="flex h-10 items-center">
                    <Switch id="gm-false-status" checked={config.editor.guardrails.falseStatusGuidance} disabled={locked}
                      onCheckedChange={(checked) => patchEditor({ guardrails: { ...config.editor.guardrails, falseStatusGuidance: checked } })} />
                  </div>
                  <GmSettingPreview id="falseStatusGuidance" config={config} />
                </div>
                <div className="space-y-1.5">
                  <Label>Repères de temps du personnage <Hint level="secondaire" text="Le personnage reçoit à chaque tour le temps écoulé, le numéro du tour et une phase (début, milieu, fin proche) pour adapter son rythme. Off retire ce repère du prompt du personnage, pour tester une conversation sans courbe de temps. Fixé par session (version publiée)." /></Label>
                  <div className="flex h-10 items-center">
                    <Switch checked={config.editor.characterTimeCues !== false} disabled={locked} onCheckedChange={(checked) => patchEditor({ characterTimeCues: checked })} aria-label="Envoyer les repères de temps au personnage" />
                  </div>
                  <GmSettingPreview id="characterTimeCues" config={config} />
                </div>
              </div>
            </AdminSection>

            <AdminSection title="Textes envoyés" description={`${textLength} caractères au total.`} modified={fromDefault.texts} testId="gm-section-texts" {...fold("texts")}>
              <div className="space-y-1.5">
                <Label htmlFor="gm-frame-text">Cadre (rôle de l'interlocuteur, absence de relation préalable, faux statut) <Hint text="Texte déjà rédigé. Ne le modifier que si l’on change la promesse de l’expérience." /></Label>
                <Textarea id="gm-frame-text" className="min-h-28" value={frame.frameText} disabled={locked} onChange={(event) => patchFrame({ frameText: event.target.value })} />
                <CharCount value={frame.frameText} />
                <GmSettingPreview id="frameText" config={config} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gm-call-present">Présent de l'appel (envoyé même si le cadre est désactivé) <Hint text="Règle de l'expérience, pas un fait de personnage : l'appel attendu a lieu maintenant. Vide : rien n’est envoyé. Les faits des personnages restent dans leur fiche Notion." /></Label>
                <Textarea id="gm-call-present" className="min-h-20" value={frame.callPresentText} disabled={locked} onChange={(event) => patchFrame({ callPresentText: event.target.value })} />
                <CharCount value={frame.callPresentText} />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="gm-frame-seen">Exposition — film vu <Hint text="Ce que le joueur est censé savoir s’il a répondu avoir vu le film." /></Label>
                  <Textarea id="gm-frame-seen" value={frame.exposureSeen} disabled={locked} onChange={(event) => patchFrame({ exposureSeen: event.target.value })} />
                  <CharCount value={frame.exposureSeen} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gm-frame-unseen">Exposition — film non vu <Hint text="Ce que le joueur sait s’il n’a pas vu le film : le personnage ne doit pas supposer qu’il connaît l’histoire." /></Label>
                  <Textarea id="gm-frame-unseen" value={frame.exposureUnseen} disabled={locked} onChange={(event) => patchFrame({ exposureUnseen: event.target.value })} />
                  <CharCount value={frame.exposureUnseen} />
                </div>
              </div>
              <GmSettingPreview id="frameExposure" config={config} />
              <div className="space-y-1.5">
                <Label htmlFor="gm-posture-notes">Précisions de posture</Label>
                <Textarea id="gm-posture-notes" aria-label="Précisions de posture" placeholder="Précisions de posture (facultatif)" value={frame.postureNotes} disabled={locked} onChange={(event) => patchFrame({ postureNotes: event.target.value })} />
                <CharCount value={frame.postureNotes} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gm-project-context">Contexte du projet <Hint level="secondaire" text="Enjeux, promesse et règles du projet transmis au Game Master à chaque tour. Remplace l'ancienne fiche Notion. Un texte par défaut est fourni ; l’ajuster seulement si la promesse change. Plus c'est court, plus c'est rapide." /></Label>
                <Textarea id="gm-project-context" value={config.editor.projectContext} disabled={locked} maxLength={PROJECT_CONTEXT_MAX_CHARS} onChange={(event) => patchEditor({ projectContext: event.target.value })} className="min-h-32" />
                <CharCount value={config.editor.projectContext} max={PROJECT_CONTEXT_MAX_CHARS} />
                <GmSettingPreview id="projectContext" config={config} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gm-open-questions">Questions ouvertes <Hint level="secondaire" text={`Points narratifs pas encore tranchés, une par ligne, ${OPEN_QUESTIONS_MAX} au maximum. Le Game Master guide alors vers une réponse prudente et évite que le personnage invente une réponse définitive.`} /></Label>
                <Textarea id="gm-open-questions" value={config.editor.openQuestions.join("\n")} disabled={locked}
                  onChange={(event) => patchEditor({ openQuestions: event.target.value.split("\n").slice(0, OPEN_QUESTIONS_MAX) })}
                  placeholder="Une question par ligne" className="min-h-20" />
                <CharCount value={config.editor.openQuestions.join("\n")} />
                <GmSettingPreview id="openQuestions" config={config} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gm-custom-instructions">Instructions complémentaires <Hint level="expert" text="Consigne libre ajoutée au Game Master, subordonnée au schéma JSON et aux garde-fous déterministes. À utiliser avec parcimonie, une idée à la fois, pour un test précis." /></Label>
                <Textarea id="gm-custom-instructions" value={config.editor.customInstructions} disabled={locked}
                  onChange={(event) => patchEditor({ customInstructions: event.target.value })}
                  placeholder="Ex. Ne proposer Emma que lorsque le joueur a explicitement évoqué la famille." className="min-h-24" />
                <CharCount value={config.editor.customInstructions} />
                <GmSettingPreview id="customInstructions" config={config} />
              </div>
            </AdminSection>

            <AdminSection title="Expert" description="Réglages techniques : garder les valeurs par défaut sauf test ciblé." modified={fromDefault.expert} testId="gm-section-expert" className="border-dashed" {...fold("expert")}>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Posture du directeur <Hint level="secondaire" text="Ton des consignes que le Game Master donne au personnage. « Équilibré » convient pour la plupart des tests." /></Label>
                  <Select value={config.editor.tone} disabled={locked} onValueChange={(value) => patchEditor({ tone: value as ExperienceDirectorEditorConfig["tone"] })}>
                    <SelectTrigger title={GM_TONE_OPTIONS.find((option) => option.value === config.editor.tone)?.description}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {GM_TONE_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <GmSettingPreview id="tone" config={config} />
                </div>
                <div className="space-y-1.5">
                  <Label>Longueur de la guidance <Hint level="expert" text="Longueur de la consigne envoyée au personnage à chaque tour. Plus court = plus rapide et moins intrusif. Garder la valeur par défaut." /></Label>
                  <Select value={config.editor.guidanceLength} disabled={locked} onValueChange={(value) => patchEditor({ guidanceLength: value as ExperienceDirectorEditorConfig["guidanceLength"] })}>
                    <SelectTrigger title={GM_GUIDANCE_OPTIONS.find((option) => option.value === config.editor.guidanceLength)?.description}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {GM_GUIDANCE_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <GmSettingPreview id="guidanceLength" config={config} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="director-timeout">Timeout du directeur (ms) <Hint level="expert" text="Temps maximum laissé au Game Master pour décider. Un timeout conserve la conversation et produit une décision neutre. Ne pas modifier : technique." /></Label>
                  <Input id="director-timeout" type="number" min={3000} max={30000} step={500} value={config.directorTimeoutMs} disabled={locked} onChange={(event) => patchConfig({ directorTimeoutMs: Number(event.target.value) })} />
                  <GmSettingPreview id="directorTimeoutMs" config={config} />
                </div>
              </div>

              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">Priorités d’analyse (curseurs 0–3) <Hint level="expert" text="Ce que le Game Master privilégie quand plusieurs objectifs se contredisent. 0 ignoré, 1 léger, 2 normal (comportement historique), 3 prioritaire. Quand les niveaux diffèrent, une règle « en cas de conflit, applique d’abord… » est ajoutée. Sans effet si le mode du GM est « off ». La sécurité ne descend pas sous 1." /></legend>
                <div className="space-y-1">
                  {PRIORITY_KEYS.map((key) => {
                    const level = config.editor.priorityLevels[key];
                    const floor = key === "safety" ? PRIORITY_SAFETY_FLOOR : 0;
                    return (
                      <div key={key} className="grid min-h-10 items-center gap-x-4 gap-y-1 md:grid-cols-[14rem_minmax(0,1fr)_7rem]" data-testid={`gm-priority-${key}`}>
                        <Label className="text-sm" title={level === 0 ? "Ignoré : cet axe n’est pas envoyé au GM." : PRIORITY_LEVEL_TEXT[key][level as 1 | 2 | 3]}>{PRIORITY_AXIS_LABELS[key]}</Label>
                        <Slider min={floor} max={3} step={1} value={[level]} disabled={locked}
                          aria-label={`Niveau de priorité : ${PRIORITY_AXIS_LABELS[key]}`}
                          onValueChange={([next]) => setPriorityLevel(key, next as PriorityLevel)} />
                        <span className="text-right text-xs font-medium">{level} · {PRIORITY_LEVEL_NAMES[level]}</span>
                      </div>
                    );
                  })}
                </div>
                <GmSettingPreview id="priorities" config={config} />
              </fieldset>
            </AdminSection>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto" data-testid="gm-side-column">
            {isDraft && (
              <section className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center gap-2"><Beaker className="h-4 w-4" /><h3 className="font-semibold">Test sans effet réel</h3></div>
                <p className="text-xs text-muted-foreground">Aucune session : ni mémoire, ni décision, ni événement enregistré.</p>
                <div className="flex flex-wrap items-end gap-3">
                  <Select value={testCharacterKey} onValueChange={(value) => setTestCharacterKey(value as RuntimeCharacter)}>
                    <SelectTrigger className="w-32" aria-label="Personnage testé"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="max">Max</SelectItem>
                      <SelectItem value="emma">Emma</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="min-w-0 flex-1 space-y-1">
                    <Label htmlFor="gm-test-model">Modèle GM comparé <Hint text={`Le test reste sans effet réel et conserve le plancher JSON GM de ${GM_MIN_MAX_TOKENS} tokens.`} /></Label>
                    <Select value={testModel} onValueChange={setTestModel}>
                      <SelectTrigger id="gm-test-model"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {listLlmConfigModels().map((model) => <SelectItem key={model.id} value={model.id}>{model.label} · {model.id}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Textarea value={testUser} onChange={(event) => setTestUser(event.target.value)} placeholder="Message utilisateur" aria-label="Message utilisateur" />
                <Textarea value={testCharacter} onChange={(event) => setTestCharacter(event.target.value)} placeholder="Réponse du personnage" aria-label="Réponse du personnage" />
                <Input value={testExpected} onChange={(event) => setTestExpected(event.target.value)} placeholder="Décision attendue" aria-label="Décision attendue" />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => void testDraft()} disabled={testing}>{testing ? "Test…" : "Comparer attendu / produit"}</Button>
                  <Button size="sm" variant="outline" onClick={() => void compareGMModels()} disabled={comparing}>{comparing ? "Comparaison…" : "Lancer comparaison fixe (3 cas)"}</Button>
                  {comparisonResult && <Button size="sm" variant="outline" onClick={() => downloadJson(JSON.parse(comparisonResult))}><Download className="mr-1 h-4 w-4" /> Export JSON GM</Button>}
                </div>
                {testResult && <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded bg-muted p-3 text-xs">{testResult}</pre>}
                {comparisonResult && <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded bg-muted p-3 text-xs">{comparisonResult}</pre>}
              </section>
            )}

            <section className="space-y-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Ce que reçoit le GM <Hint text={`Prompt système exact envoyé au GM à chaque tour : base de la version${selected.prompt.startsWith("builtin://") ? " (prompt intégré au code)" : ""}, bloc de réglages compilé, puis contrat de sortie JSON. Variables ajoutées à chaque tour : personnage attribué, profil et posture joueur, mémoire, politique et état relationnels, directive appliquée, temps écoulé, historique récent, dernier échange, vidéos disponibles et déjà jouées.`} /></h3>
                <Button type="button" size="sm" variant="outline" onClick={() => setShowGmReceived((value) => !value)} aria-expanded={showGmReceived}>
                  <Eye className="mr-1 h-3.5 w-3.5" />{showGmReceived ? "Masquer" : "Voir ce que reçoit le GM"}
                </Button>
              </div>
              {showGmReceived && (
                <Textarea value={gmReceivedPrompt} readOnly className="min-h-[420px] font-mono text-xs" aria-label="Prompt système reçu par le GM" />
              )}
            </section>
          </aside>
        </div>
      )}

      <AdminActionBar changes={unsavedCount} saving={saving} onReset={() => { if (selected) selectVersion(selected); }} onSave={() => void saveDraft()} />
    </div>
  );
}

function CharCount({ value, max }: { value: string; max?: number }) {
  return <p className="text-right text-xs text-muted-foreground">{value.length}{max ? `/${max}` : ""} caractères</p>;
}

function Hint({ text, level }: { text: string; level?: "essentiel" | "secondaire" | "expert" }) {
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      {level && (
        <Badge variant={level === "essentiel" ? "default" : "outline"} className="h-4 px-1.5 text-[10px] font-normal">
          {level}
        </Badge>
      )}
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="text-muted-foreground hover:text-foreground" aria-label="Aide">
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs text-xs leading-snug">{text}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </span>
  );
}

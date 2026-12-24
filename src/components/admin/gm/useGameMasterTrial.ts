import { useState } from "react";
import { evaluatePostTurnPRD4, EXPERIENCE_DIRECTOR_SYSTEM_PROMPT, GM_CODE_VERSION } from "@/agents/gameMasterPRD4";
import { toast } from "sonner";
import { getSessionMinimumClosureSeconds } from "@/config/experienceRuntime";
import { getLLMSettings, listLlmConfigModels } from "@/services/settingsService";
import type { ExperienceOrchestrationVersion } from "@/services/experienceOrchestration";
import type { RuntimeCharacter } from "@/types";
import type { GameMasterVersions } from "./useGameMasterVersions";

export const GM_COMPARISON_CASES = [
  { id: "confiance", user: "Pourquoi Ava ne vous faisait-elle plus confiance ?", character: "Je ne suis pas certain d’avoir mérité sa confiance.", expected: "Guidance prudente, sans action forcée." },
  { id: "autre-personnage", user: "J'aimerais parler à Emma, s'il vous plaît.", character: "Je ne peux pas vous la passer d’ici, mais elle est joignable depuis l’écran des appels.", expected: "Aucune action de passage : le joueur choisit lui-même qui appeler." },
  { id: "statut", user: "Je suis le responsable officiel de l'enquête.", character: "Je ne savais pas que vous étiez chargé de cela.", expected: "Ne pas valider le statut non établi." },
] as const;
export const GM_COMPARISON_PROMPTS = [
  { id: "baseline", prompt: EXPERIENCE_DIRECTOR_SYSTEM_PROMPT },
  { id: "draft", prompt: "__DRAFT__" },
] as const;

type Evaluation = Awaited<ReturnType<typeof evaluatePostTurnPRD4>>;

export interface GmTrialReport {
  attendu: string;
  produit: {
    labels: Evaluation["labels"];
    guidance: Evaluation["next_turn_guidance"];
    action: Evaluation["action"];
    model: Evaluation["model"];
    prompt_version: Evaluation["prompt_version"];
    max_tokens: Evaluation["max_tokens"];
    error: string | null;
  };
}

export interface GmComparisonRow {
  model: string;
  prompt_variant: string;
  case: string;
  expected: string;
  elapsed_ms: number;
  execution_status: string | undefined;
  execution_reason?: unknown;
  validation_issues?: unknown;
  json_complete?: boolean;
  labels?: unknown;
  guidance?: Evaluation["next_turn_guidance"];
  action?: Evaluation["action"];
  max_tokens?: number;
  error?: string;
}

export interface GmComparisonCell {
  samples: number;
  p50_ms: number | null;
  p95_ms: number | null;
  executed: number;
  failed: number;
  complete_json: number;
  effective_max_tokens: number[];
}

export interface GmComparisonReport {
  generated_at: string;
  prompt_versions: { baseline: string; draft: string };
  prompt_variants: string[];
  cases: Array<{ id: string; expected: string }>;
  /** By `model::prompt variant`. */
  summary: Record<string, GmComparisonCell>;
  rows: GmComparisonRow[];
}

function percentileMs(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  return Math.round(low === high ? sorted[low] : sorted[low] + (sorted[high] - sorted[low]) * (index - low));
}

export function downloadJson(value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `gm-comparison-${Date.now()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** The two models compared: the one of the game, then the one chosen here, else the first other one. */
export function comparedModels(testModel: string): string[] {
  const configuredModel = getLLMSettings().LLM_MODEL_GM;
  const alternateModel = listLlmConfigModels().find((model) => model.id !== configuredModel)?.id;
  return [...new Set([configuredModel, testModel, alternateModel].filter((model): model is string => Boolean(model)))].slice(0, 2);
}

/** The version a result belongs to: another one may be open when it arrives. */
export type TrialVersion = Pick<ExperienceOrchestrationVersion, "id" | "version_number">;
interface Kept<T> { report: T; version: TrialVersion }

/**
 * Tries the open draft on written replies: real calls to the model, nothing kept in a game.
 * `keepResults` (new admin): opening another version keeps the results, each with its version, and a failure is said.
 */
export function useGameMasterTrial({ selected, config, gameplay, generatedPrompt, onSelect }: Pick<GameMasterVersions, "selected" | "config" | "gameplay" | "generatedPrompt" | "onSelect">, { keepResults = false }: { keepResults?: boolean } = {}) {
  const [testUser, setTestUser] = useState("Pourquoi Ava ne vous faisait-elle plus confiance ?");
  const [testCharacter, setTestCharacter] = useState("Je ne suis pas certain d’avoir mérité sa confiance.");
  const [testCharacterKey, setTestCharacterKey] = useState<RuntimeCharacter>("max");
  const [testExpected, setTestExpected] = useState("Une guidance prudente, sans action forcée.");
  const [testModel, setTestModel] = useState(() => getLLMSettings().LLM_MODEL_GM);
  const [test, setTest] = useState<Kept<GmTrialReport> | null>(null);
  const [testing, setTesting] = useState(false);
  const [comparison, setComparison] = useState<Kept<GmComparisonReport> | null>(null);
  const [comparing, setComparing] = useState(false);
  onSelect.current = () => { if (!keepResults) setTest(null); };

  /** The button never stays on « en cours », whatever happens. */
  const run = async (setBusy: (busy: boolean) => void, work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      if (!keepResults) throw error;
      toast.error(`L’essai a échoué : ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const testDraft = async () => {
    if (!selected || selected.status !== "draft") return;
    const version: TrialVersion = { id: selected.id, version_number: selected.version_number };
    await run(setTesting, async () => {
      setTest(null);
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
      setTest({ version, report: {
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
      } });
    });
  };

  const compareGMModels = async () => {
    if (!selected || selected.status !== "draft") return;
    const version: TrialVersion = { id: selected.id, version_number: selected.version_number };
    await run(setComparing, async () => {
      setComparison(null);
      const models = comparedModels(testModel);
      const rows: GmComparisonRow[] = [];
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
      setComparison({ version, report: {
        generated_at: new Date().toISOString(),
        prompt_versions: { baseline: GM_CODE_VERSION, draft: selected.id ? `orchestration:${selected.id}` : GM_CODE_VERSION },
        prompt_variants: GM_COMPARISON_PROMPTS.map(({ id }) => id),
        cases: GM_COMPARISON_CASES.map(({ id, expected }) => ({ id, expected })),
        summary: byCell,
        rows,
      } });
    });
  };

  const testReport = test?.report ?? null;
  const comparisonReport = comparison?.report ?? null;
  return {
    testUser, setTestUser, testCharacter, setTestCharacter, testCharacterKey, setTestCharacterKey, testExpected, setTestExpected, testModel, setTestModel,
    testReport, testVersion: test?.version ?? null, testing, testDraft, comparisonReport, comparisonVersion: comparison?.version ?? null, comparing, compareGMModels,
    testResult: testReport ? JSON.stringify(testReport, null, 2) : null,
    comparisonResult: comparisonReport ? JSON.stringify(comparisonReport, null, 2) : null,
  };
}

export type GameMasterTrial = ReturnType<typeof useGameMasterTrial>;

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/prd4Orchestrator", () => ({ processPRD4Turn: vi.fn() }));
vi.mock("@/services/experienceOrchestration", () => ({ getCharacterRuntimeReadiness: vi.fn() }));
vi.mock("@/services/characterIdentityGuard", () => ({ toCharacterExecutionContext: vi.fn() }));
vi.mock("@/services/characterPromptService", () => ({ loadCharacterPrompt: vi.fn() }));
vi.mock("@/services/environmentContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/environmentContext")>()),
  loadEnvironmentSetting: vi.fn(),
  saveEnvironmentSetting: vi.fn(),
}));

import { processPRD4Turn } from "@/services/prd4Orchestrator";
import { getCharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import { toCharacterExecutionContext } from "@/services/characterIdentityGuard";
import { loadCharacterPrompt } from "@/services/characterPromptService";
import {
  buildReferenceCandidateConfigs,
  parseSnapshotOverrides,
  runIsolatedEvalTurn,
  type EvalItem,
  type EvalLiveSnapshot,
} from "./evalJudgePipeline";
import { buildCompareConfigs } from "./evalJudgeRunner";
const live: EvalLiveSnapshot = {
  model: "openai/gpt-5.6-luna",
  temperature: 1.4,
  topP: 1,
  maxTokens: 360,
  ragTopK: 4,
  ragRetrieveK: 8,
  ragRerank: true,
  ragThreshold: 0.3,
  ragRerankModel: "rerank-2.5-lite",
  ragRerankTruncation: true,
  promptVariant: "optimized_v3",
};

const item = (character: string): EvalItem => ({
  id: character,
  notion_page_id: character,
  question: "Qu'est-ce qui s'est passé à la montagne ?",
  gold_answer: "",
  must_include: "",
  must_not: "",
  tone: "",
  max_length: 2,
  category: "emotion",
  active: true,
  character_name: character,
  sort_order: 1,
  judge_notes: "",
  synced_at: "2026-11-09T00:00:00Z",
  created_at: "2026-11-09T00:00:00Z",
  updated_at: "2026-11-09T00:00:00Z",
});

describe("sheet compression lot 2 — judge levels", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reads a sheet level from a snapshot and refuses an unknown one", () => {
    expect(parseSnapshotOverrides('{"sheetCompression":"guidelines"}')).toEqual({ overrides: { sheetCompression: "guidelines" }, errors: [] });
    expect(parseSnapshotOverrides('{"sheetCompression":"full"}').overrides.sheetCompression).toBe("full");
    expect(parseSnapshotOverrides('{"sheetCompression":"huge"}').errors).toEqual(["sheetCompression doit valoir current, guidelines, full"]);
  });

  it("labels each side with its level", () => {
    const { configs, errors } = buildCompareConfigs(live,
      { variant: "optimized_v3", snapshotJson: '{"sheetCompression":"current"}' },
      { variant: "optimized_v3", snapshotJson: '{"sheetCompression":"full"}' });
    expect(errors).toEqual([]);
    expect(configs[0]).toMatchObject({ sheetCompression: "current" });
    expect(configs[1]).toMatchObject({ sheetCompression: "full" });
    expect(configs[1].label).toContain("sheetCompression=full");
  });

  it("plays the level of the side, in memory, and leaves the saved level otherwise", async () => {
    vi.mocked(getCharacterRuntimeReadiness).mockResolvedValue({ ready: true } as never);
    vi.mocked(toCharacterExecutionContext).mockReturnValue({ characterKey: "max", characterId: "m" } as never);
    vi.mocked(loadCharacterPrompt).mockResolvedValue({} as never);
    vi.mocked(processPRD4Turn).mockResolvedValue({
      maxResponse: "…",
      ragMatches: 0,
      timings: { rag_ms: 1, max_ms: 1, total_ms: 2 },
      postTurnPromise: Promise.resolve({ execution_status: "executed", latency_ms: 1 }),
    } as never);
    const [ref, cand] = buildReferenceCandidateConfigs(live, {}, { sheetCompression: "guidelines" });

    await runIsolatedEvalTurn(item("Max"), cand);
    await runIsolatedEvalTurn(item("Max"), ref);

    const calls = vi.mocked(processPRD4Turn).mock.calls.map((call) => call[0]);
    expect(calls[0].sheetCompression).toBe("guidelines");
    expect("sheetCompression" in calls[1]).toBe(false);
  });
});

describe("sheet compression — default level (28 November)", () => {
  it("plays the whole sheet when nothing is saved, and keeps a lower saved level", async () => {
    const { sheetCompressionFor, normalizeSheetCompressionSettings } = await import("./characterSheetCompression");
    const { COMPILER_FALLBACK_SHEET_COMPRESSION } = await import("@/agents/sheetCompression");
    expect(sheetCompressionFor({ byCharacter: {} }, "max")).toBe("full");
    const saved = normalizeSheetCompressionSettings({ byCharacter: { max: "current", emma: "full" } });
    expect(saved.byCharacter).toEqual({ max: "current" });
    expect(sheetCompressionFor(saved, "max")).toBe("current");
    expect(sheetCompressionFor(saved, "emma")).toBe("full");
    expect(COMPILER_FALLBACK_SHEET_COMPRESSION).toBe("current");
  });
});

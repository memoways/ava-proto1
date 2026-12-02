import { beforeEach, describe, expect, it, vi } from "vitest";
import publishedV7Prompt from "./fixtures/gm-published-sandbox-v7.txt?raw";
vi.mock("@/services/openRouterLLM", () => ({ callLLMWithUsage: vi.fn(), LLMProxyRequestError: class extends Error {} }));
vi.mock("@/services/settingsService", () => ({ getLLMSettings: () => ({ LLM_MODEL_GM: "existing-gm", LLM_MAX_TOKENS_GM: 950 }) }));
vi.mock("@/services/videoTriggerService", () => ({ getVideoTriggersCached: vi.fn().mockResolvedValue([]) }));
vi.mock("@/services/sessionConversationMemory", () => ({ persistPostTurnMemory: vi.fn().mockResolvedValue(null) }));
import { callLLMWithUsage } from "@/services/openRouterLLM";
import { evaluatePostTurnPRD4, EXPERIENCE_DIRECTOR_SYSTEM_PROMPT } from "./gameMasterPRD4";
import { buildExperienceDirectorPrompt } from "@/services/gameMasterPromptBuilder";
import { DEFAULT_DIRECTOR_CONFIG } from "@/services/experienceOrchestration";

// What an older GM version used to return: a passage proposal and an assessment. Nothing reads them any more.
const historicalJson = {
  engagement_delta: 1, confusion_detected: false, role_usage_quality: "high", topics_covered: ["max"],
  transition_recommended: false, cinematic_hint: null, next_turn_guidance: "Continue.", end_recommended: false,
  moderation_flag: false, notes: "historique", trigger_video_id: null,
  labels: { themes: [], topics: ["max"], intentions: [] }, memory_delta: null,
  action: { type: "handoff", targetCharacter: "max", reason: "accord", proposalGuidance: "Appeler Max" },
  player_switch_request: { targetCharacter: "max", stance: "accept" },
  handoff_assessment: { schemaVersion: 1, consent: { stance: "accept", evidence: "d'accord" } },
};
const llmMetadata = { model: "existing-gm", usage: null, generationId: null, latencyMs: 1, diagnosticTrace: null };
const input = {
  sessionId: null, conversationHistory: [], userMessage: "Je veux parler à Max", maxResponse: "Je suis là.",
  userRole: null, currentCharacter: "emma" as const, turnIndex: 11, timeElapsedSeconds: 100,
  sessionDurationSeconds: 900, minimumClosureSeconds: 600, orchestrationVersionId: "v6",
};

describe("GM without any call transfer", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([{ label: "code", prompt: undefined }, { label: "published v7", prompt: publishedV7Prompt }])(
    "turns a historical handoff answer into no action, under the $label prompt", async ({ prompt }) => {
      vi.mocked(callLLMWithUsage).mockResolvedValueOnce({ content: JSON.stringify(historicalJson), ...llmMetadata });
      const result = await evaluatePostTurnPRD4({ ...input, systemPromptOverride: prompt });
      expect(result.execution_status).toBe("executed");
      expect(result.action).toEqual({ type: "none" });
      expect(result.player_switch_request ?? null).toBeNull();
      expect(result.handoff_assessment ?? null).toBeNull();
      expect(callLLMWithUsage).toHaveBeenCalledOnce();
    },
  );

  it("keeps the code-owned prompt free of passage evaluation and tells the GM never to propose one", () => {
    const prompt = buildExperienceDirectorPrompt(EXPERIENCE_DIRECTOR_SYSTEM_PROMPT, DEFAULT_DIRECTOR_CONFIG);
    for (const text of [EXPERIENCE_DIRECTOR_SYSTEM_PROMPT, prompt]) {
      expect(text).not.toContain("handoff_assessment");
      expect(text).not.toContain("player_switch_request");
      expect(text).not.toMatch(/"type": ?"handoff"/);
    }
    expect(EXPERIENCE_DIRECTOR_SYSTEM_PROMPT).toContain("Ne propose jamais de passer la ligne");
  });

  it("sends one call with the unchanged budget", async () => {
    vi.mocked(callLLMWithUsage).mockResolvedValueOnce({ content: JSON.stringify(historicalJson), ...llmMetadata });
    await evaluatePostTurnPRD4(input);
    expect(vi.mocked(callLLMWithUsage).mock.calls[0][1]).toMatchObject({ max_tokens: 1600, timeoutMs: 12000 });
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/openRouterLLM", () => ({ callLLMWithUsage: vi.fn(), LLMProxyRequestError: class extends Error {} }));
vi.mock("@/services/settingsService", () => ({
  getLLMSettings: () => ({ LLM_MODEL_GM: "openai/gpt-4.1-mini", LLM_MAX_TOKENS_GM: 800 }),
}));
vi.mock("@/services/videoTriggerService", () => ({ getVideoTriggersCached: vi.fn().mockResolvedValue([]) }));
vi.mock("@/services/sessionConversationMemory", () => ({ persistPostTurnMemory: vi.fn() }));

import { callLLMWithUsage } from "@/services/openRouterLLM";
import { LOCALES } from "@/services/locale/locales";
import { resetSessionLocaleForTests, setSessionLocale } from "@/services/locale/runtime";
import { evaluatePostTurnPRD4 } from "./gameMasterPRD4";

async function sentMessages() {
  vi.mocked(callLLMWithUsage).mockClear();
  vi.mocked(callLLMWithUsage).mockRejectedValue(new Error("stop"));
  await evaluatePostTurnPRD4({
    sessionId: null, conversationHistory: [], userMessage: "Where is Ava?", maxResponse: "I don't know.", userRole: null,
    turnIndex: 1, timeElapsedSeconds: 30, sessionDurationSeconds: 600, minimumClosureSeconds: 300,
    currentCharacter: "max", videoVocabulary: null,
  } as Parameters<typeof evaluatePostTurnPRD4>[0]).catch(() => null);
  return vi.mocked(callLLMWithUsage).mock.calls[0][0];
}

afterEach(() => resetSessionLocaleForTests());

describe("Game Master and the session language", () => {
  it("adds nothing in French and one note, in the data message only, otherwise", async () => {
    const french = await sentMessages();
    expect(french[1].content).not.toContain("LANGUE DE LA SESSION");
    setSessionLocale(LOCALES[1]);
    const english = await sentMessages();
    expect(english[0].content).toBe(french[0].content);
    expect(english[1].content).toContain("Cite les mots du joueur tels quels, en anglais");
    expect(english[1].content.replace(/## LANGUE DE LA SESSION\n[^\n]*\n\n/, "")).toBe(french[1].content);
  });
});

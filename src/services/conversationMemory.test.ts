import { describe, expect, it } from "vitest";
import { NON_HISTORY_MESSAGES, selectOptimizedConversation, selectRecentConversation, selectUnsummarizedConversation } from "@/services/conversationMemory";
import type { ConversationMessage } from "@/types";
import { PROXY_LLM_MAX_MESSAGES } from "../../supabase/functions/_shared/proxyLlmLimits";

function makeConversation(turns: number): ConversationMessage[] {
  return Array.from({ length: turns }, (_, index) => index + 1).flatMap((turn) => [
    { role: "user" as const, content: `question-${turn}`, timestamp: turn * 2 },
    { role: "max" as const, content: `response-${turn}`, timestamp: turn * 2 + 1 },
  ]);
}

describe("conversationMemory", () => {
  it("caps the live LLM context to ten recent messages", () => {
    const recent = selectRecentConversation(makeConversation(35));

    expect(recent).toHaveLength(10);
    expect(recent[0].content).toBe("question-31");
    expect(recent.at(-1)?.content).toBe("response-35");
  });

  it("sends only turns newer than the persisted summary", () => {
    const pending = selectUnsummarizedConversation(makeConversation(36), 32);

    expect(pending).toHaveLength(8);
    expect(pending[0].content).toBe("question-33");
    expect(pending.at(-1)?.content).toBe("response-36");
  });

  it("stays bounded across thirty virtual 35-turn sessions", () => {
    for (let session = 0; session < 30; session += 1) {
      expect(selectRecentConversation(makeConversation(35))).toHaveLength(10);
      expect(selectUnsummarizedConversation(makeConversation(35), 0)).toHaveLength(24);
    }
  });
});

describe("selectOptimizedConversation (whole call)", () => {
  it("sends the whole call, word for word and in order", () => {
    const conversation = makeConversation(40);

    expect(selectOptimizedConversation(conversation)).toEqual(conversation);
  });

  it("drops only the oldest exchanges, whole, once a runaway call exceeds the safety limit", () => {
    const conversation = makeConversation(40).map((message) => ({ ...message, content: message.content.padEnd(1_000, "x") }));

    const selected = selectOptimizedConversation(conversation);

    expect(selected).toEqual(conversation.slice(-24));
    expect(selected[0].role).toBe("user");
  });

  it("never sends more messages than proxy-llm accepts, however long the call and however short its lines", () => {
    const conversation = makeConversation(600).map((message) => ({ ...message, content: "Oui." }));

    const selected = selectOptimizedConversation(conversation);

    expect(selected.length + NON_HISTORY_MESSAGES).toBeLessThanOrEqual(PROXY_LLM_MAX_MESSAGES);
    expect(selected).toEqual(conversation.slice(-selected.length));
    expect(selected[0].role).toBe("user");
  });

  it("keeps a call twice as long as the longest measured one (79 messages) whole and accepted", () => {
    const conversation = makeConversation(80);

    const selected = selectOptimizedConversation(conversation);

    expect(selected).toEqual(conversation);
    expect(selected.length + NON_HISTORY_MESSAGES).toBeLessThanOrEqual(PROXY_LLM_MAX_MESSAGES);
  });

  it("keeps the last exchange, cut to the budget, when it alone exceeds it", () => {
    const conversation: ConversationMessage[] = [
      ...makeConversation(2),
      { role: "user", content: "Q".repeat(400), timestamp: 10 },
      { role: "max", content: "R".repeat(1_200), timestamp: 11 },
    ];

    const selected = selectOptimizedConversation(conversation, 1_200);

    expect(selected).toHaveLength(2);
    expect(selected[0].role).toBe("user");
    expect(selected[1].role).toBe("max");
    expect(selected[0].content.startsWith("QQQ")).toBe(true);
    expect(selected[1].content.endsWith("…")).toBe(true);
    const total = selected.reduce((sum, message) => sum + message.content.length, 0);
    expect(total).toBeLessThanOrEqual(1_200);
    expect(total).toBeGreaterThan(1_100);
  });

  it("does not truncate when an earlier exchange already fits", () => {
    const conversation: ConversationMessage[] = [
      { role: "user", content: "court", timestamp: 1 },
      { role: "max", content: "réponse", timestamp: 2 },
    ];

    expect(selectOptimizedConversation(conversation)).toEqual(conversation);
  });

  it("returns nothing for an empty conversation", () => {
    expect(selectOptimizedConversation([])).toEqual([]);
  });
});

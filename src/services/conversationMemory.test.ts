import { describe, expect, it } from "vitest";
import { countCutMessages, NON_HISTORY_MESSAGES, selectCutConversationToSummarize, selectOptimizedConversation, selectRecentConversation, selectUnsummarizedConversation } from "@/services/conversationMemory";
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

describe("selectCutConversationToSummarize", () => {
  const exchange = (turn: number, chars: number): ConversationMessage[] => [
    { role: "user", content: `q${turn} `.padEnd(chars, "x"), timestamp: turn * 2 },
    { role: "max", content: `r${turn} `.padEnd(chars, "x"), timestamp: turn * 2 + 1 },
  ];
  const call = (turns: number, chars: number) => Array.from({ length: turns }, (_, index) => exchange(index + 1, chars)).flat();

  it("asks for nothing while the whole call fits", () => {
    expect(selectCutConversationToSummarize([], 0)).toBeNull();
    expect(selectCutConversationToSummarize(call(24, 500), 0)).toBeNull(); // 24 000 characters exactly.
  });

  it("gives the oldest twelve exchanges first, then only what follows, within the margin", () => {
    const conversation = call(30, 500); // Six exchanges cut.
    expect(selectCutConversationToSummarize(conversation, 0)).toEqual({ messages: conversation.slice(0, 24), throughTurn: 12 });
    expect(selectCutConversationToSummarize(conversation, 12)).toBeNull();
    expect(selectCutConversationToSummarize(conversation, 9)).toEqual({ messages: conversation.slice(18, 42), throughTurn: 21 });
  });

  it("keeps the character's opening line, and never counts half an exchange as read", () => {
    const opening: ConversationMessage = { role: "max", content: "Allô ?", timestamp: 0 };
    const conversation = [opening, ...call(30, 500)];
    // 24 messages end in the middle of exchange 12: it waits for the next request.
    expect(selectCutConversationToSummarize(conversation, 0)).toEqual({ messages: conversation.slice(0, 23), throughTurn: 11 });
  });

  it("counts a last exchange sent shortened as cut", () => {
    const conversation = call(1, 20_000);
    expect(countCutMessages(conversation, selectOptimizedConversation(conversation))).toBe(2);
    expect(selectCutConversationToSummarize(conversation, 0)).toEqual({ messages: conversation, throughTurn: 1 });
    expect(selectCutConversationToSummarize(conversation, 1)).toBeNull();
  });
});

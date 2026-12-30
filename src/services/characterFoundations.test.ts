/**
 * Ava and Léo jouables, lot A1: the four keys are told apart everywhere a conversation is read. Nothing opens here
 * (the registry keeps them unavailable); what is checked is that neither is ever treated as Max.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/openRouterLLM", () => ({ callLLMWithUsage: vi.fn(), LLMProxyRequestError: class extends Error {} }));
vi.mock("@/services/settingsService", () => ({ getLLMSettings: () => ({ LLM_MODEL_GM: "gm", LLM_MAX_TOKENS_GM: 950 }) }));
vi.mock("@/services/videoTriggerService", () => ({ getVideoTriggersCached: vi.fn().mockResolvedValue([]) }));
vi.mock("@/services/sessionConversationMemory", () => ({ persistPostTurnMemory: vi.fn().mockResolvedValue(null) }));

import { evaluatePostTurnPRD4 } from "@/agents/gameMasterPRD4";
import { neutralPortrait } from "@/components/prd4/neutralPortrait";
import { callStateFromHistory, selectAlreadySaidBlock, selectCrescendoExchange, selectIsRecall } from "@/services/callState";
import { asRuntimeCharacter, sliceConversationForCharacter } from "@/services/characterConversation";
import { characterRecallGreeting, characterRecoveryLine, initialGreetingLines, scriptedCharacterSources } from "@/services/characterConversationContinuity";
import { parseHandoffState } from "@/services/characterHandoffState";
import { assertCharacterExecutionContext, guardCharacterResponse, type CharacterExecutionContext } from "@/services/characterIdentityGuard";
import { playableKey } from "@/services/characterSheetCheck";
import { buildSessionContext } from "@/services/conversationalQuestionnaire";
import { describeContextForFollowUp } from "@/services/conversationalFollowUp";
import { createEmptyConversationMemory, filterConversationMemoryForCharacter, formatConversationMemory, mergeConversationMemory, normalizeConversationMemory } from "@/services/conversationMemoryV1";
import { callLLMWithUsage } from "@/services/openRouterLLM";
import { normalizeDeliveries } from "@/services/responseDelivery";
import type { ConversationMessage, ConversationMemoryV1, RuntimeCharacter } from "@/types";

const LONG_LINE = "Je suis retourné près de la vieille cabane hier soir.";
const NEW_CHARACTERS = [["ava", "Ava"], ["leo", "Léo"]] as const;

/** A memory where Max holds facts in the former top-level fields, as old sessions do. */
function maxMemory(): ConversationMemoryV1 {
  const fact = (id: string) => [{ id, text: `secret de Max (${id})`, sourceTurn: 1 }];
  return {
    ...createEmptyConversationMemory(), lastTurn: 1,
    interlocutor: { name: "Romed", role: null, traits: fact("trait") },
    userFacts: fact("fait"), maxDisclosures: fact("aveu"), commitments: fact("promesse"),
    openThreads: fact("fil"), topics: fact("sujet"), lastExchange: "secret de Max (échange)",
  };
}

const context = (characterKey: RuntimeCharacter, displayName: string): CharacterExecutionContext => ({
  characterKey, displayName, characterId: "11111111-1111-4111-8111-111111111111",
  notionPageId: "30362322e5958011ad7bffb1ed6772bc", environmentId: "sandbox-ulrich", promptUpdatedAt: "2026-12-30T08:00:00.000Z",
});

afterEach(() => vi.clearAllMocks());

describe.each(NEW_CHARACTERS)("%s is told apart from Max and Emma", (key, name) => {
  const history: ConversationMessage[] = [
    { role: "max", content: "Ici Max, je garde mes mots.", timestamp: 1 },
    { role: "user", content: "Tu es là ?", timestamp: 2 },
    { role: key, content: "Oui, je suis là.", timestamp: 3 },
  ];

  it("keeps their own replies in their own conversation", () => {
    expect(asRuntimeCharacter(key)).toBe(key);
    expect(sliceConversationForCharacter(history, key).map((m) => m.timestamp)).toEqual([2, 3]);
    expect(sliceConversationForCharacter(history, "max").map((m) => m.timestamp)).toEqual([1]);
  });

  it("counts their replies in the call state", () => {
    const state = callStateFromHistory(history);
    expect(selectCrescendoExchange(state, key)).toBe(2);
    const said = selectAlreadySaidBlock(callStateFromHistory([...history, { role: key, content: LONG_LINE, timestamp: 4 }]), key);
    expect(said).toContain(LONG_LINE);
    expect(said).not.toContain("Ici Max");
    expect(selectIsRecall(state, key)).toBe(false);
  });

  it("inherits nothing from Max's memory", () => {
    const filtered = filterConversationMemoryForCharacter(maxMemory(), key);
    expect(JSON.stringify(filtered)).not.toContain("secret de Max");
    expect(formatConversationMemory(filtered, 3_000, name)).not.toContain("secret de Max");
    expect(filtered.interlocutor.name).toBe("Romed");
  });

  it("keeps their private memory through a normalisation, apart from Max's", () => {
    const merged = mergeConversationMemory(maxMemory(), { userFacts: ["habite Sion"], characterItems: [{ text: "détail privé" }] }, 2, key);
    const reread = normalizeConversationMemory(JSON.parse(JSON.stringify(merged)));
    expect(reread.characterStates?.[key]?.userFacts.map((item) => item.text)).toEqual(["habite Sion"]);
    expect(reread.characterItems?.map((item) => item.sourceCharacter)).toContain(key);
    expect(JSON.stringify(filterConversationMemoryForCharacter(reread, key))).not.toContain("secret de Max");
    expect(JSON.stringify(filterConversationMemoryForCharacter(reread, "max"))).not.toContain("habite Sion");
  });

  it("keeps their delivery receipts and resume state", () => {
    const receipt = { turnId: "t1", turnIndex: 1, character: key, intent: null, generated: "Oui.", delivered: "Oui." };
    expect(normalizeDeliveries({ [key]: [receipt] })[key]).toHaveLength(1);
    expect(parseHandoffState({ schemaVersion: 2, state: "none", revision: "r", sessionId: "s", sourceCharacter: key,
      orchestrationVersionId: "v", turnId: "t", turnIndex: 1 })?.sourceCharacter).toBe(key);
  });

  it("is named to the Game Master under their own name", async () => {
    vi.mocked(callLLMWithUsage).mockResolvedValueOnce({ content: "{}", model: "gm", latencyMs: 1, usage: null, generationId: null, diagnosticTrace: null } as never);
    await evaluatePostTurnPRD4({
      sessionId: null, conversationHistory: history, userMessage: "Tu es là ?", maxResponse: "Oui.", userRole: null,
      currentCharacter: key, characterContext: context(key, name), turnIndex: 2, timeElapsedSeconds: 30,
      sessionDurationSeconds: 900, minimumClosureSeconds: 600, persist: false, videoVocabulary: null,
      conversationMemoryBefore: filterConversationMemoryForCharacter(maxMemory(), key),
    });
    const sent = vi.mocked(callLLMWithUsage).mock.calls[0][0][1].content as string;
    expect(sent).toContain(`${name.toLocaleUpperCase("fr")}: Oui, je suis là.`);
    // Max's earlier line stays his: only that one is filed under MAX.
    expect(sent.match(/^MAX: .*$/gm)).toEqual(["MAX: Ici Max, je garde mes mots."]);
    expect(sent).not.toContain("secret de Max");
  });

  it("has no scripted line of Max or Emma", () => {
    const lines = [...initialGreetingLines(key, null), characterRecoveryLine(key, history),
      characterRecallGreeting(key, history, null), ...scriptedCharacterSources(key, null)];
    expect(lines.join(" ")).not.toMatch(/Max|Emma|à qui ai-je affaire/);
    expect(lines.length).toBeGreaterThan(3);
  });

  it("shows their initial, not a face, without a portrait", () => {
    expect(decodeURIComponent(neutralPortrait(key))).toContain(`>${name.charAt(0)}</text>`);
  });

  it("is named in the questionnaire facts", () => {
    const session = buildSessionContext({
      sessionId: null, film: null, teaserSeen: false, teaserSkipped: false, startingCharacter: key, conversation: history.slice(1),
      watchedVideos: [], durationSeconds: 60, turnLatenciesMs: [], micErrors: 0, handsFree: false, endReason: null,
      deviceClass: "desktop", callMode: "tts", avatarFallback: false, roleProfile: null, posture: null,
    });
    expect(session.characters_called).toEqual([key]);
    expect(describeContextForFollowUp(session)).toContain(`Personnages entendus : ${name}.`);
  });
});

describe("« Léo » and the key leo are one name", () => {
  it("accepts the accented display name, and still refuses another one", () => {
    expect(() => assertCharacterExecutionContext(context("leo", "Léo Lorenzo"))).not.toThrow();
    expect(() => assertCharacterExecutionContext(context("leo", "Max Lorenzo"))).toThrow();
    expect(guardCharacterResponse("Je suis Léo.", context("leo", "Léo")).blocked).toBe(false);
    expect(guardCharacterResponse("Je suis Max.", context("leo", "Léo")).blocked).toBe(true);
  });

  it("keeps the sheet check limited to the characters that can be called", () => {
    expect(playableKey("Léo")).toBe("leo");
    expect(playableKey("Max Lorenzo")).toBe("max");
  });
});

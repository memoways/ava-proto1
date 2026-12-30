import { MAX_RECENT_CONVERSATION_MESSAGES } from "@/config/experienceRuntime";
import type { ConversationMessage } from "@/types";
import { PROXY_LLM_MAX_MESSAGES } from "../../supabase/functions/_shared/proxyLlmLimits";

export function selectRecentConversation(
  conversation: ConversationMessage[],
  maxMessages = MAX_RECENT_CONVERSATION_MESSAGES,
): ConversationMessage[] {
  if (maxMessages <= 0) return [];
  return conversation.slice(-maxMessages);
}

/**
 * Keeps only exchanges not already represented by the persisted summary.
 * The caller can append the current user/Max pair before invoking this helper.
 */
export function selectUnsummarizedConversation(
  conversation: ConversationMessage[],
  lastSummarizedTurn: number,
  maxMessages = 24,
): ConversationMessage[] {
  let userTurn = 0;
  const unsummarized: ConversationMessage[] = [];

  for (const message of conversation) {
    if (message.role === "user") userTurn += 1;
    if (userTurn > lastSummarizedTurn) unsummarized.push(message);
  }

  return unsummarized.slice(-maxMessages);
}

/** Cuts a message to `budget` characters, ending with an ellipsis when it was shortened. */
function truncateMessage(message: ConversationMessage, budget: number): ConversationMessage {
  if (message.content.length <= budget) return message;
  return { ...message, content: `${message.content.slice(0, Math.max(0, budget - 1)).trimEnd()}…` };
}

/**
 * Latency lot 3: the last exchange alone can exceed the budget. Instead of sending no
 * history at all, keep it, each message cut in proportion to its length.
 */
function truncateExchange(exchange: ConversationMessage[], targetChars: number): ConversationMessage[] {
  const total = exchange.reduce((sum, message) => sum + message.content.length, 0);
  if (total <= targetChars) return exchange;
  return exchange.map((message) =>
    truncateMessage(message, Math.max(1, Math.floor((targetChars * message.content.length) / total))),
  );
}

/**
 * The whole call, word for word: 24 000 characters is twice the longest call measured
 * (79 messages, 12 262 characters, 26 December 2026). Only a runaway call loses its oldest exchanges.
 */
export const OPTIMIZED_HISTORY_MAX_CHARS = 24_000;

/** What `simulateMaxResponse` sends around the history: system prompt, player's words, private header reminder. */
export const NON_HISTORY_MESSAGES = 3;

/** `proxy-llm` refuses a longer request, and the character would then only say its rescue line. */
export const OPTIMIZED_HISTORY_MAX_MESSAGES = PROXY_LLM_MAX_MESSAGES - NON_HISTORY_MESSAGES;

/**
 * optimized_v3 : garde tout l'appel, échange par échange depuis le plus récent,
 * dans la limite des caractères et du nombre de messages accepté par `proxy-llm`.
 * Si le dernier échange dépasse à lui seul le budget, il est gardé tronqué.
 */
export function selectOptimizedConversation(
  conversation: ConversationMessage[],
  targetChars = OPTIMIZED_HISTORY_MAX_CHARS,
  maxMessages = OPTIMIZED_HISTORY_MAX_MESSAGES,
): ConversationMessage[] {
  const selected: ConversationMessage[] = [];
  let usedChars = 0;
  for (let index = conversation.length - 1; index >= 0; index -= 2) {
    const exchange = conversation.slice(Math.max(0, index - 1), index + 1);
    const exchangeChars = exchange.reduce((sum, message) => sum + message.content.length, 0);
    if (usedChars + exchangeChars > targetChars || selected.length + exchange.length > maxMessages) break;
    selected.unshift(...exchange);
    usedChars += exchangeChars;
  }
  if (selected.length === 0 && conversation.length > 0 && targetChars > 0) {
    return truncateExchange(conversation.slice(-2), targetChars);
  }
  return selected;
}

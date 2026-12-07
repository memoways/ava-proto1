import type { ConversationMessage, RuntimeCharacter } from "@/types";
import { responseClaimsForeignIdentity } from "@/services/characterIdentityGuard";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { combineTranscriptParts } from "@/services/stt/finalization";
import { audibleReplyMs, HEARD_REPLY_MIN_AUDIBLE_MS } from "@/services/responseDelivery";

/**
 * Fixed rule for every character (not a setting): the call stays between the character and the player. The player
 * picks who to call from the call screen or the grid; a character never offers to pass the line.
 */
export const CHARACTER_NO_TRANSFER_INSTRUCTIONS = "Règle de procédure prioritaire sur toute guidance contraire : ne propose jamais de passer la ligne ni de transférer l'appel à un autre personnage ; le joueur choisit lui-même qui appeler. Tu peux parler des autres personnages.";

export function otherCharacter(character: RuntimeCharacter): RuntimeCharacter {
  return character === "max" ? "emma" : "max";
}

export function characterDisplayName(character: RuntimeCharacter): string {
  return displayNameForCharacter(character);
}

export function asRuntimeCharacter(value: unknown): RuntimeCharacter | null {
  return value === "emma" || value === "max" ? value : null;
}

export function tagSpokenWith(
  message: ConversationMessage,
  character: RuntimeCharacter,
): ConversationMessage {
  return { ...message, spokenWith: character };
}

export function inferSpokenWith(
  messages: ConversationMessage[],
  index: number,
  fallback?: RuntimeCharacter,
): RuntimeCharacter | null {
  const current = messages[index];
  if (current?.spokenWith === "max" || current?.spokenWith === "emma") return current.spokenWith;
  if (current?.role === "max" || current?.role === "emma") return current.role;
  for (let cursor = index + 1; cursor < messages.length; cursor += 1) {
    const next = messages[cursor];
    if (next.spokenWith === "max" || next.spokenWith === "emma") return next.spokenWith;
    if (next.role === "max" || next.role === "emma") return next.role;
  }
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const previous = messages[cursor];
    if (previous.spokenWith === "max" || previous.spokenWith === "emma") return previous.spokenWith;
    if (previous.role === "max" || previous.role === "emma") return previous.role;
  }
  return fallback ?? null;
}

export function sliceConversationForCharacter(
  messages: ConversationMessage[],
  character: RuntimeCharacter,
): ConversationMessage[] {
  return messages.filter((message, index) => {
    if (inferSpokenWith(messages, index) !== character) return false;
    if (message.role !== "user" && responseClaimsForeignIdentity(message.content, character)) return false;
    return true;
  });
}

export function hasSpokenWithCharacter(
  messages: ConversationMessage[],
  character: RuntimeCharacter,
): boolean {
  return messages.some((message, index) => inferSpokenWith(messages, index) === character && message.role !== "user");
}

/**
 * One spoken block is one turn. The player kept talking after the application decided
 * the end of speech: the turn in flight was cancelled before the character was heard,
 * so its last user message has no reply. The next recognised text continues that
 * message instead of opening another turn.
 * Returns null when the last message is not that cancelled player message.
 */
export function continueCancelledPlayerTurn(
  messages: ConversationMessage[],
  cancelledTimestamp: number | null,
  nextText: string,
): { messages: ConversationMessage[]; removed: ConversationMessage; text: string } | null {
  if (cancelledTimestamp == null) return null;
  const last = messages.at(-1);
  if (!last || last.role !== "user" || last.timestamp !== cancelledTimestamp) return null;
  const text = combineTranscriptParts(last.content, nextText);
  return { messages: messages.slice(0, -1), removed: last, text };
}

/** The player spoke over this reply before any of it was heard (an unknown duration is not "unheard"). */
export function cutBeforeHeard(message: ConversationMessage): boolean {
  const receipt = message.delivery;
  if (!receipt?.cutByPlayer || message.callStart || receipt.delivered.trim()) return false;
  const audible = audibleReplyMs(receipt);
  return audible != null && audible < HEARD_REPLY_MIN_AUDIBLE_MS;
}

/**
 * Same rule once the reply was ready: the player cut it before hearing it, so the sentence goes on. Only what the
 * turn reads is joined (character, GM, search); the saved log and the screen keep both sentences and the cut reply.
 * `history` is the active character's conversation with its receipts, without the current sentence.
 */
export function joinUnheardPlayerTurn(
  history: ConversationMessage[],
  nextText: string,
): { history: ConversationMessage[]; text: string } {
  let end = history.length;
  let text = nextText;
  while (end >= 2 && history[end - 1].role !== "user" && cutBeforeHeard(history[end - 1]) && history[end - 2].role === "user") {
    text = combineTranscriptParts(history[end - 2].content, text);
    end -= 2;
  }
  return end === history.length ? { history, text } : { history: history.slice(0, end), text };
}

/** French lines the app itself speaks for Max and Emma (greetings, recalls, recoveries), normalized: never the model's words. */
import { normalizeTicText } from "@/services/replyTics";

export async function scriptedLineTexts(): Promise<Set<string>> {
  const { recallLinesInformal, recoveryLinesInformal, scriptedCharacterSources } = await import("@/services/characterConversationContinuity");
  return new Set((["max", "emma"] as const).flatMap((who) =>
    [...scriptedCharacterSources(who, null), ...recoveryLinesInformal[who], ...recallLinesInformal[who]]).map(normalizeTicText));
}

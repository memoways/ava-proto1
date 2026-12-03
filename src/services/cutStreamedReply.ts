import { heardPrefix, type ResponseDeliveryReceipt } from "./responseDelivery";
import type { StreamedOutputSink } from "./streamedOutputSink";
import type { ResponseOutputResult } from "./streamingAvatar/types";
import type { RuntimeCharacter } from "@/types";

/**
 * Speech lot 10: receipt of a streamed reply cut while the model was still writing. Written twice for the
 * same turn: at the cut (no `output` yet: nothing is confirmed), then once the voice is silent.
 */
export function cutStreamedReceipt(input: {
  turnId: string;
  turnIndex: number;
  character: RuntimeCharacter;
  written: StreamedOutputSink["written"];
  byPlayer: boolean;
  /** How long the voice was audible; undefined while a soft interruption still lets it speak. */
  audibleMs: number | undefined;
  output?: Pick<ResponseOutputResult, "heardSegments" | "soft">;
}): ResponseDeliveryReceipt | null {
  const { sent, generated: raw, intent } = input.written;
  if (!sent.length) return null;
  // The model's raw text is kept when every segment sent to the voice is in it, in order (not after a recovery).
  let sentEnd = 0;
  for (const segment of sent) {
    const at = raw?.indexOf(segment.trim(), sentEnd) ?? -1;
    if (at < 0) { sentEnd = -1; break; }
    sentEnd = at + segment.trim().length;
  }
  const generated = sentEnd < 0 ? sent.join(" ") : raw!;
  if (sentEnd < 0) sentEnd = generated.length;
  const soft = input.output?.soft;
  const { delivered } = heardPrefix(generated.slice(0, sentEnd), soft?.heardTexts ?? input.output?.heardSegments ?? []);
  const rest = generated.slice(delivered.length, sentEnd);
  const uncertain = rest.trim() ? rest : "";
  return {
    turnId: input.turnId, turnIndex: input.turnIndex, character: input.character, intent, generated, delivered, uncertain,
    privateContinuation: generated.slice(delivered.length + uncertain.length),
    status: input.byPlayer && !(soft && !delivered) ? "interrupted" : "cancelled",
    scheduledSamples: null, playedSamples: null, sampleRate: null,
    ...(input.audibleMs === undefined ? {} : { audibleMs: Math.max(0, Math.round(input.audibleMs)) }),
  };
}

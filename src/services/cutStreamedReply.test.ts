import { describe, expect, it } from "vitest";
import { cutStreamedReceipt } from "./cutStreamedReply";
import { normalizeDeliveries } from "./responseDelivery";
import { createStreamedOutputSink } from "./streamedOutputSink";

const base = { turnId: "t1", turnIndex: 1, character: "max" as const, byPlayer: true };
const written = { sent: ["Première phrase.", "Deuxième phrase."], generated: "Première phrase. Deuxième phrase. Et ensu", intent: null };

describe("receipt of a streamed reply cut while the model writes (speech lot 10)", () => {
  it("confirms nothing at the cut: what the voice got is uncertain, the rest private", () => {
    const receipt = cutStreamedReceipt({ ...base, written, audibleMs: 2_500.4 })!;
    expect(receipt).toMatchObject({ status: "interrupted", delivered: "", uncertain: "Première phrase. Deuxième phrase.",
      privateContinuation: " Et ensu", audibleMs: 2_500 });
    expect(normalizeDeliveries({ max: [receipt] }).max?.[0]).toEqual(receipt);
  });

  it("delivers the segments played to the end", () => {
    const receipt = cutStreamedReceipt({ ...base, written, audibleMs: 3_000, output: { heardSegments: ["Première phrase."] } })!;
    expect(receipt).toMatchObject({ delivered: "Première phrase.", uncertain: " Deuxième phrase.", privateContinuation: " Et ensu" });
    expect(normalizeDeliveries({ max: [receipt] }).max?.[0]).toEqual(receipt);
  });

  it("leaves the duration unknown during a soft interruption, and cancels one that heard nothing to the end", () => {
    expect(cutStreamedReceipt({ ...base, written, audibleMs: undefined })).not.toHaveProperty("audibleMs");
    expect(cutStreamedReceipt({ ...base, written, audibleMs: 900, output: { soft: { heardTexts: [], cutMidSegment: true } } })!.status).toBe("cancelled");
  });

  it("uses the segments sent when the raw text is not there yet or no longer holds them", () => {
    for (const generated of [null, "Texte de reprise."]) {
      expect(cutStreamedReceipt({ ...base, byPlayer: false, written: { ...written, generated }, audibleMs: 0 }))
        .toMatchObject({ status: "cancelled", generated: "Première phrase. Deuxième phrase.", privateContinuation: "" });
    }
  });

  it("writes nothing when no segment reached the voice", () => {
    expect(cutStreamedReceipt({ ...base, written: { sent: [], generated: "Rien.", intent: null }, audibleMs: 0 })).toBeNull();
  });

  it("reads what the sink sent, and the model's text once the generation is cut", () => {
    const sink = createStreamedOutputSink(() => new Promise(() => {}));
    sink.onEvent({ type: "segment", text: "Première phrase." });
    expect(sink.written).toEqual({ sent: ["Première phrase."], generated: null, intent: null });
    sink.onEvent({ type: "interrupted", intent: null, generated: "Première phrase. Et", error: new Error("cut") });
    expect(sink.written.generated).toBe("Première phrase. Et");
  });
});

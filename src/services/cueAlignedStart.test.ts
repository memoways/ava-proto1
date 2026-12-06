import { describe, expect, it } from "vitest";
import { OVERLAY_SPEECH_CHARS_PER_SECOND } from "@/services/cinematicTransition";
import { CUE_START_LEAD_MS, CUE_START_MAX_DELAY_MS, cueStartDelayMs, cueStartOffsetMs } from "./cueAlignedStart";

const reply = "Oui… l'hôtel. On y est allés il y a deux jours, Anne et moi. Le parking était vide, vraiment vide. "
  + "Anne avait déjà sorti son pistolet. Alors j'ai pris le fusil, et on est entrés. La porte était ouverte.";

describe("cue aligned start", () => {
  it("places the cue at the start of its sentence, from the voice speed", () => {
    const before = reply.indexOf("Alors j'ai pris le fusil");
    expect(cueStartOffsetMs(reply, "j'ai pris le fusil, et on est entrés")).toBe(Math.round(before / OVERLAY_SPEECH_CHARS_PER_SECOND * 1000) - 0);
    expect(cueStartOffsetMs(reply, "Oui l'hôtel")).toBe(0);
  });

  it("returns null for a cue the reply does not hold (start now)", () => {
    expect(cueStartOffsetMs(reply, "la neige tombait sur le chalet")).toBeNull();
    expect(cueStartOffsetMs(reply, "")).toBeNull();
    expect(cueStartDelayMs({ replyText: reply, replyCue: "la neige tombait", speechStartedAt: 0, now: 3_000 })).toBe(0);
  });

  it("waits until shortly before the cue sentence, minus what already elapsed", () => {
    const offset = cueStartOffsetMs(reply, "j'ai pris le fusil, et on est entrés")!;
    expect(cueStartDelayMs({ replyText: reply, replyCue: "j'ai pris le fusil, et on est entrés", speechStartedAt: 1_000, now: 4_000 }))
      .toBe(offset - 3_000 - CUE_START_LEAD_MS);
    // Not audible yet: nothing elapsed.
    expect(cueStartDelayMs({ replyText: reply, replyCue: "j'ai pris le fusil, et on est entrés", speechStartedAt: null, now: 4_000 }))
      .toBe(offset - CUE_START_LEAD_MS);
  });

  it("starts now when the cue is already there or the wait is not worth a timer", () => {
    expect(cueStartDelayMs({ replyText: reply, replyCue: "j'ai pris le fusil, et on est entrés", speechStartedAt: 0, now: 60_000 })).toBe(0);
    expect(cueStartDelayMs({ replyText: reply, replyCue: "Oui l'hôtel", speechStartedAt: 0, now: 100 })).toBe(0);
  });

  it("caps a very long wait", () => {
    const long = `${"Une phrase de remplissage assez longue pour durer. ".repeat(40)}Alors l'homme roux est apparu dans la cuisine.`;
    expect(cueStartDelayMs({ replyText: long, replyCue: "l'homme roux est apparu", speechStartedAt: null, now: 0 })).toBe(CUE_START_MAX_DELAY_MS);
  });

  it("picks the sentence sharing most words with the cue, not the first mention", () => {
    const text = "Le fusil était lourd. Je ne savais pas quoi faire. Anne a pris le fusil et elle a visé l'homme roux.";
    const offset = cueStartOffsetMs(text, "Anne a pris le fusil et elle a visé l'homme roux")!;
    expect(offset).toBe(Math.round(text.indexOf("Anne a pris") / OVERLAY_SPEECH_CHARS_PER_SECOND * 1000));
  });
});

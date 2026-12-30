import { describe, expect, it } from "vitest";
import type { WrittenCharacter } from "@/services/characterSettings";
import type { CallLine } from "./replyTics";
import { aiFormulasOf, CROSS_CALL_WINDOW, formatVarietyReport, measureVariety, replyStart, voiceDistance, type VarietyCall } from "./conversationVariety";

const line = (character: WrittenCharacter, text: string, kind: CallLine["kind"] = "reply"): CallLine =>
  ({ character, text, kind, turn: kind === "reply" ? 1 : 0, question: "", timestamp: 0 });
const call = (index: number, lines: CallLine[]): VarietyCall => ({ env: "sandbox-ulrich", session: `s${index}`, startedAt: index, lines });

describe("conversationVariety", () => {
  it("compares starts without accents, case nor punctuation", () => {
    expect(replyStart("Là… je tiens, mais")).toBe("la je tiens");
    expect(replyStart("Oui.")).toBe("oui");
  });

  it("counts repeated starts and runs inside a call, first reply and openings left out", () => {
    const { max } = measureVariety([call(1, [
      line("max", "Bonjour, je vous écoute maintenant.", "opening"),
      line("max", "Je me souviens du froid sur la route."),
      line("max", "Je me souviens, et il y avait le froid sur la route du col."),
      line("max", "Bonjour, je vous écoute maintenant."),
    ])]).byCharacter;
    expect(max.replies).toBe(3);
    expect(max.sameStart).toEqual({ count: 1, total: 2 });
    expect(max.repeatedInCall).toEqual({ count: 0, total: 2 });
    const repeated = measureVariety([call(1, [line("max", "On a marché toute la nuit."), line("max", "Tu sais, on a marché toute la nuit sans parler.")])]);
    expect(repeated.byCharacter.max.repeatedInCall).toEqual({ count: 1, total: 1 });
  });

  it("keeps one character's words apart from the other's", () => {
    const { emma, max } = measureVariety([call(1, [line("max", "On a marché toute la nuit."), line("emma", "On a marché toute la nuit.")])]).byCharacter;
    expect(emma.borrowedFromOther).toEqual({ count: 1, total: 1 });
    expect(emma.repeatedInCall.total).toBe(0);
    expect(max.borrowedFromOther.total).toBe(0);
  });

  it("looks back over a fixed number of calls, in call order", () => {
    const filler = Array.from({ length: CROSS_CALL_WINDOW }, (_, index) => call(index + 1, [line("max", `Phrase numéro ${index} sans rien de commun ${index}.`)]));
    const last = (index: number) => call(index, [line("max", "On a marché toute la nuit.")]);
    const inside = measureVariety([last(6), ...filler.slice(1), call(1, [line("max", "On a marché toute la nuit.")])]);
    expect(inside.byCharacter.max.repeatedAcrossCalls).toEqual({ count: 1, total: 1 });
    const outside = measureVariety([call(0, [line("max", "On a marché toute la nuit.")]), ...filler, last(6)]);
    expect(outside.byCharacter.max.repeatedAcrossCalls.count).toBe(0);
    expect(inside.formulas[0]).toMatchObject({ run: "a marche toute la nuit", calls: 2, characters: ["max"] });
  });

  it("counts the formulas of the Bible once each", () => {
    expect(aiFormulasOf("Je comprends. Et je ne sais pas comment lui parler.", "")).toEqual(["aveu_fin", "accuse"]);
    expect(aiFormulasOf("Elle est dans la cuisine.", "")).toEqual(["dans la cuisine"]);
    expect(aiFormulasOf("Il pleuvait.", "")).toEqual([]);
  });

  it("tells two voices apart, and not the same voice twice", () => {
    const own = { max: "Bof, moi la neige, les bottes trempées, j'avance.", emma: "Écoutez, doucement, votre silence pèse tellement ici." };
    const build = (texts: Record<WrittenCharacter, string>) => Array.from({ length: 6 }, (_, index) =>
      call(index, Array.from({ length: 5 }, () => [line("max", texts.max), line("emma", texts.emma)]).flat()));
    const distinct = voiceDistance(build(own))!;
    expect(distinct.attribution).toBe(1);
    expect(distinct.similarity).toBeLessThan(0.2);
    expect(distinct.selfSimilarity).toBeCloseTo(1);
    const same = voiceDistance(build({ max: own.max, emma: own.max }))!;
    expect(same.similarity).toBeCloseTo(same.selfSimilarity);
    expect(same.attribution).toBeLessThanOrEqual(0.5);
    expect(voiceDistance(build(own).slice(0, 2))).toBeNull();
  });

  it("writes a report even with nothing to compare", () => {
    const report = formatVarietyReport({ title: "T", date: "2026-12-19", corpus: [], variety: measureVariety([]) });
    expect(report).toContain("Trop peu d'appels");
    expect(report).toContain("| Formules « IA » par réplique | 0,00 | 0,00 |");
  });
});

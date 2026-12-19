import { describe, expect, it } from "vitest";
import { buildPairPrompt, matchByLength, pairPoints, parsePairReading, summarizePairs, type PairReading } from "./naturalnessPairs";

const pair = { id: "1", first: { question: "Ça va ?", reply: "Bof." }, second: { question: "Ça va ?", reply: "Je ressens une grande tristesse." } };
const reading = (choice: PairReading["choice"]): PairReading => ({ choice, reason: "" });

describe("naturalnessPairs", () => {
  it("swaps the sides and shows a shared question once", () => {
    const straight = buildPairPrompt({ ...pair, context: "Joueur : Allô" }, false);
    expect(straight).toContain("RÉPONSE A : « Bof. »");
    expect(straight).toContain("Avant, dans l'appel :\nJoueur : Allô");
    expect(straight.split("Ça va ?")).toHaveLength(2);
    expect(buildPairPrompt(pair, true)).toContain("RÉPONSE B : « Bof. »");
  });

  it("gives the point only to a preference that survives the swap", () => {
    expect(pairPoints(reading("A"), reading("B"))).toBe(1);
    expect(pairPoints(reading("A"), reading("A"))).toBe(0.5);
    expect(pairPoints(reading("B"), reading("tie"))).toBe(0);
    expect(pairPoints(reading("A"), null)).toBeNull();
  });

  it("refuses an unreadable choice", () => {
    expect(parsePairReading('ok {"better":"B","reason":"sec"}')).toEqual({ choice: "B", reason: "sec" });
    expect(parsePairReading('{"better":"C"}')).toBeNull();
    expect(parsePairReading("B")).toBeNull();
  });

  it("leaves unread pairs out of the rate", () => {
    const summary = summarizePairs([1, 1, 0.5, 0, null]);
    expect(summary).toMatchObject({ pairs: 5, won: 2, tied: 1, lost: 1, unread: 1, rate: 0.625 });
    expect(summary.interval![0]).toBeLessThan(0.5);
    expect(summarizePairs([null]).rate).toBeNull();
  });

  it("matches replies of the closest length, each used once", () => {
    const side = (reply: string) => ({ question: "", reply });
    const pairs = matchByLength([side("un deux trois"), side("un deux trois quatre")], [side("a"), side("a b c"), side("a b c d e")]);
    expect(pairs.map(([, other]) => other.reply)).toEqual(["a b c", "a b c d e"]);
  });
});

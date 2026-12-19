import { describe, expect, it } from "vitest";
import type { BenchReply, BenchRun } from "./conversationBench";
import { measureModelQuality, pairRuns } from "./speechModelComparison";

const reply = (text: string, faithful = 2, error: string | null = null): BenchReply => ({
  text, error, measure: { words: text.split(" ").length } as BenchReply["measure"],
  judge: error ? null : { answers: 2, inCharacter: 1, faithful, inventions: [], rationale: "" },
});
const run = (scenarios: Array<[string, BenchReply[]]>) => ({
  scenarios: scenarios.map(([id, runs]) => ({ id, kind: "question_directe", character: "max", question: "Et alors", origin: reply("x"), runs })),
}) as unknown as BenchRun;

describe("speechModelComparison", () => {
  it("counts failures apart, and a model repeating itself from one question to another", () => {
    const same = "la porte du chalet restait ouverte";
    const quality = measureModelQuality(run([["a", [reply(same), reply("", 0, "HTTP 500")]], ["b", [reply(`Non, ${same}.`, 0), reply("Rien du tout.")]]]),
      (id) => (id === "a" ? [`Je sais que ${same}`] : []));
    expect(quality).toMatchObject({ replies: 4, errors: 1, unfaithful: { count: 1, total: 3 } });
    expect(quality.repeatsItself).toEqual({ count: 2, total: 3 });
    expect(quality.repeatsCall).toEqual({ count: 1, total: 3 });
    expect(quality.grid.inCharacter).toBe(1);
  });

  it("does not count the same question asked again as a repetition", () => {
    const same = "la porte du chalet restait ouverte";
    expect(measureModelQuality(run([["a", [reply(same), reply(same)]]]), () => []).repeatsItself.count).toBe(0);
  });

  it("pairs the same turn and pass, failed replies left out", () => {
    const pairs = pairRuns(run([["a", [reply("un"), reply("deux")]], ["z", [reply("seul")]]]), run([["a", [reply("trois"), reply("", 0, "vide")]]]));
    expect(pairs.map(({ id, candidate, reference }) => [id, candidate, reference])).toEqual([["a#1", "un", "trois"]]);
  });
});

import { describe, expect, it } from "vitest";
import { buildBlindReading, cleanRate, factFaultRate, inventsTooMuch, measureRepetition, measureSpread, parseClaimCheck, percentile, type FinalistReply, type JudgedReply } from "./speechFinalists";

const reply = (text: string, over: Partial<FinalistReply> = {}): FinalistReply => ({
  arm: "a", item: "q", character: "max", pass: 1, turn: 1, question: "Et alors ?", text, error: null, formatError: null, calls: 1, ms: 900, provider: null, costUsd: 0, ...over,
});

describe("speechFinalists", () => {
  it("compares the passes of one question, never two questions or two arms", () => {
    const same = measureSpread([reply("La porte du chalet restait ouverte."), reply("La porte du chalet restait ouverte.", { pass: 2 })]);
    expect(same).toMatchObject({ pairs: 1, sameStart: { count: 1, total: 1 }, sharedRun: { count: 1, total: 1 }, distance: 0 });
    expect(measureSpread([reply("Oui."), reply("Oui.", { item: "z" }), reply("Oui.", { arm: "b" })]).pairs).toBe(0);
    expect(measureSpread([reply("Porte ouverte."), reply("Neige partout.", { pass: 2 })]).distance).toBe(1);
  });

  it("finds a run repeated inside a conversation, not between two passes", () => {
    const line = "La porte du chalet restait ouverte.";
    expect(measureRepetition([reply(line), reply(`Oui. ${line}`, { turn: 2 })]).repeatedInCall).toEqual({ count: 1, total: 1 });
    expect(measureRepetition([reply(line), reply(line, { pass: 2 })]).repeatedInCall.total).toBe(0);
  });

  it("counts a reply as clean only when the game read the first answer", () => {
    expect(cleanRate([reply("Oui."), reply("Non.", { formatError: "Structured data in speech" }), reply("", { error: "HTTP 500" })])).toEqual({ count: 1, total: 3 });
  });

  it("counts the judge's flags, then only what the second reading keeps", () => {
    const verdict = { id: "R1", contradictions: [{ fact: "fiche", quote: "", why: "" }], inventions: [] };
    const claim = { quote: "", why: "", proof: "" };
    const judged = [{ ...reply("x"), verdict }, { ...reply("y"), verdict, claims: [{ ...claim, status: "soutenu" }] }, { ...reply("z"), verdict: null }] as JudgedReply[];
    expect(factFaultRate(judged, "contredit")).toEqual({ count: 1, total: 2 });
    expect(factFaultRate(judged, "absent")).toEqual({ count: 0, total: 2 });
    expect(inventsTooMuch({ count: 8, total: 100 }, { count: 2, total: 100 })).toBe(true);
    expect(inventsTooMuch({ count: 6, total: 100 }, { count: 2, total: 100 })).toBe(false);
  });

  it("refuses a second reading that leaves a sentence out or answers something else", () => {
    expect(parseClaimCheck('{"results":[{"id":"P1","status":"absent","proof":"rien"}]}', ["P1"])?.get("P1")?.status).toBe("absent");
    expect(parseClaimCheck('{"results":[{"id":"P1","status":"peut-être"}]}', ["P1"])).toBeNull();
    expect(parseClaimCheck("illisible", ["P1"])).toBeNull();
  });

  it("hides the models behind letters and keeps the key apart", () => {
    const items = ["q1", "q2", "q3", "q4", "q5", "q6"].map((id) => ({ id, character: "max" as const, before: [], question: id, replies: ["luna", "sol", "deepseek"].map((arm) => ({ arm, text: `${arm} ${id}`.replace(arm, "…") })) }));
    const { questions, key } = buildBlindReading(items, 42);
    expect(JSON.stringify(questions)).not.toMatch(/luna|sol|deepseek/);
    for (const id of Object.keys(key)) expect(Object.values(key[id]).sort()).toEqual(["deepseek", "luna", "sol"]);
    expect(new Set(Object.values(key).map((letters) => letters.A)).size).toBeGreaterThan(1);
  });

  it("interpolates a percentile", () => {
    expect(percentile([3, 1, 2], 0.5)).toBe(2);
    expect(percentile([], 0.5)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { BENCH_CANDIDATES } from "./llmLatencyBench";
import { copyRate, type FinalistReply } from "./speechFinalists";
import { overrideCharacterModel, parseArm, rewriteCharacterBody } from "../../scripts/eval-judge/characterModelOverride";
import { examplesBlock, insertExamples, linesOf, splitLines, type ReferenceRow } from "../../scripts/eval-judge/referenceLines";

// Invented lines: the real ones never enter this public repository.
const rows: ReferenceRow[] = [
  { character: "Max", question: "Il fait froid ?", reply: "1. Un peu, oui. <br /> 2. Je mets\nun pull $& voilà.", alternative: "Ça va." },
  { character: "Max", question: "Tu as faim ?", reply: "Pas vraiment." },
  { character: "Emma", question: "Il fait froid ?", reply: "Moi, non." },
];
const frame = "\n\n# CADRE DE L'APPEL — PRIORITAIRE\n";
const prompt = `# IDENTITÉ ACTIVE\n${"x".repeat(20_000)}${frame}suite`;

describe("referenceLines", () => {
  it("separates the numbered lines of a cell and keeps their words", () => {
    expect(linesOf(rows[0])).toEqual(["Un peu, oui.", "Je mets un pull $& voilà.", "Ça va."]);
    expect(splitLines("Une seule, dite en 2 temps.")).toEqual(["Une seule, dite en 2 temps."]);
    expect(splitLines(undefined)).toEqual([]);
  });

  it("shows one line per question of the character, or every line of the closest question", () => {
    const fixed = examplesBlock(rows, "Max", "fixed", null)!;
    expect(fixed).toContain("Un peu, oui.");
    expect(fixed).toContain("Pas vraiment.");
    expect(fixed).not.toContain("un pull");
    expect(fixed).not.toContain("Moi, non.");
    const chosen = examplesBlock(rows, "Max", "chosen", "Il fait froid ?")!;
    expect(chosen).toContain("un pull");
    expect(chosen).not.toContain("Pas vraiment.");
    expect(examplesBlock(rows, "Max", "chosen", null)).toBeNull();
    expect(() => examplesBlock(rows, "Emma", "chosen", "Tu as faim ?")).toThrow();
  });

  it("adds the examples after the sheet, word for word, and refuses a prompt with no single place", () => {
    const block = examplesBlock(rows, "Max", "chosen", "Il fait froid ?")!;
    const candidate = BENCH_CANDIDATES.find(({ id }) => id === "luna-latency")!;
    const body = { model: "m", messages: [{ role: "system", content: prompt }, { role: "user", content: "?" }] };
    const sent = rewriteCharacterBody(body, "m", candidate, {}, undefined, block)!.messages!;
    expect(sent[0].content).toBe(prompt.replace(frame, () => `\n\n${block}${frame}`));
    expect(sent[1]).toEqual(body.messages[1]);
    expect(rewriteCharacterBody(body, "m", candidate)!.messages![0].content).toBe(prompt);
    expect(() => insertExamples("sans cadre", block)).toThrow();
    expect(() => insertExamples(prompt + frame, block)).toThrow();
    expect(parseArm("luna-latency@examples=fixed").examples).toBe("fixed");
    expect(() => parseArm("luna-latency@examples=autre")).toThrow();
  });

  it("counts the replies that take back five words in a row from their own character's lines", () => {
    const reply = (character: "max" | "emma", text: string) => ({ arm: "a", item: "repliques-x", character, pass: 1, turn: 1, question: "?", text, error: null, formatError: null }) as FinalistReply;
    const lines = { max: ["Je mets un gros pull bleu."], emma: ["Rien à voir ici."] };
    expect(copyRate([reply("max", "Attends, je mets un gros pull."), reply("max", "Je mets un pull."), reply("emma", "Je mets un gros pull.")], lines)).toEqual({ count: 1, total: 3 });
  });
});

describe("overrideCharacterModel", () => {
  it("counts a request sent without an answer, and not one it could not rewrite", async () => {
    const live = globalThis.fetch;
    globalThis.fetch = (async () => { throw new Error("timeout"); }) as typeof fetch;
    try {
      let block: string | null = null;
      const candidate = BENCH_CANDIDATES.find(({ id }) => id === "luna-latency")!;
      const tally = overrideCharacterModel(() => ({ id: "a", candidate, sampling: {}, examplesBlock: block }), "m");
      const ask = (content: string) => fetch("https://x.test/functions/v1/proxy-llm", { method: "POST", body: JSON.stringify({ model: "m", messages: [{ role: "system", content }] }) });
      await expect(ask(prompt)).rejects.toThrow("timeout");
      expect(tally).toMatchObject({ sent: 1, calls: 0 });
      block = "# X";
      await expect(ask(prompt.replace(frame, ""))).rejects.toThrow("Place des exemples");
      expect(tally.sent).toBe(1);
    } finally { globalThis.fetch = live; }
  });
});

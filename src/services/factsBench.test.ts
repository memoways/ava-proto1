import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ConversationMemoryV1 } from "@/types/conversationMemory";
import {
  buildFactsJudgePrompt,
  cutSelfCopyFromMemory,
  factsVariants,
  formatFactsReport,
  parseFactsJudge,
  sheetTextForJudge,
  shuffledLabels,
  tallyVariant,
  validateFactsFile,
  type FactsFile,
  type FactsRun,
} from "./factsBench";

const item = (text: string) => ({ id: text, text, sourceTurn: 1 });

function memory(): ConversationMemoryV1 {
  return {
    version: 1, lastTurn: 7,
    interlocutor: { name: "Romed", role: null, traits: [] },
    userFacts: [item("Romed est bénévole")],
    maxDisclosures: [item("Max a tiré sur Philippe")],
    commitments: [], openThreads: [], topics: [item("la cuisine de l'hôtel")],
    relationship: { depth: "surface" } as ConversationMemoryV1["relationship"],
    lastExchange: "Max confirme qu'il s'agissait de Philippe.",
    characterItems: [
      { id: "c", text: "Peter était armé", sourceTurn: 3, sourceCharacter: "max", visibility: "private", visibleTo: ["max"], provenance: "character" },
      { id: "u", text: "Romed a vu l'extrait", sourceTurn: 3, sourceCharacter: "max", visibility: "private", visibleTo: ["max"], provenance: "user" },
    ],
    characterStates: {
      max: { userFacts: [], characterDisclosures: [item("Anne et Louise sont venues avec Max")], commitments: [], openThreads: [], topics: [],
        relationship: { depth: "surface" } as ConversationMemoryV1["relationship"], lastExchange: "Max confirme." },
    },
  } as ConversationMemoryV1;
}

describe("facts bench F1", () => {
  it("the Romed register is valid and every answer cites a source", () => {
    const file = JSON.parse(readFileSync(path.resolve(__dirname, "../../docs/eval/faits_romed_20261208.json"), "utf8")) as FactsFile;
    expect(validateFactsFile(file)).toEqual([]);
    expect(file.questions.filter((question) => question.character === "max").length).toBeGreaterThanOrEqual(12);
    expect(file.questions.some((question) => question.character === "emma")).toBe(true);
  });

  it("rejects an expected answer without a quoted source", () => {
    const errors = validateFactsFile({ version: "x", description: "", source: { session: "s", env: "e", tester: "t", notionTask: "n" },
      questions: [{ id: "q", character: "max", question: "?", expected: "oui", evidence: [{ source: "mémoire", quote: "" }], forbidden: [], origin: "" }] });
    expect(errors.join(" ")).toMatch(/cite sa source/);
    expect(errors.join(" ")).toMatch(/interdite/);
  });

  it("cuts what the character said about itself and keeps what the player said", () => {
    const cut = cutSelfCopyFromMemory(memory());
    expect(cut.maxDisclosures).toEqual([]);
    expect(cut.lastExchange).toBeNull();
    expect(cut.characterStates?.max?.characterDisclosures).toEqual([]);
    expect(cut.characterStates?.max?.lastExchange).toBeNull();
    expect(cut.characterItems?.map((entry) => entry.id)).toEqual(["u"]);
    expect(cut.userFacts).toHaveLength(1);
    expect(cut.topics).toHaveLength(1);
  });

  it("defines the four variants of the plan", () => {
    expect(factsVariants(0.7).map((variant) => [variant.id, variant.temperature, variant.cutSelfCopy])).toEqual([
      ["a", null, false], ["b", 0.7, false], ["c", null, true], ["d", 0.7, true],
    ]);
  });

  it("gives the judge the whole sheet and the register, without the variant names", () => {
    const sheet = sheetTextForJudge({ situation_summary: "Hier, quatre morts.", timeline: "J-2.08 La poêle d'Anne", maniere_de_parler: "voix grave" });
    expect(sheet).toContain("Hier, quatre morts.");
    expect(sheet).toContain("J-2.08");
    expect(sheet).not.toContain("voix grave");
    const prompt = buildFactsJudgePrompt({ characterName: "Max", sheetText: sheet, playerQuestion: "Qui as-tu tué ?",
      register: [{ id: "tue_cuisine_hotel", character: "max", question: "Qui ?", expected: "L'homme à la casquette",
        evidence: [{ source: "souvenir:MAX J-2.08", quote: "tu lui as tiré en pleine poitrine" }], forbidden: ["Philippe"], origin: "" }],
      replies: [{ label: "R1", text: "J'ai tiré sur Philippe." }] });
    expect(prompt).toContain("tue_cuisine_hotel");
    expect(prompt).toContain('<reponse id="R1">');
    expect(prompt).not.toMatch(/variante|température/i);
  });

  it("reads the judge JSON and refuses a verdict list that misses a reply", () => {
    const raw = 'ok {"verdicts":[{"id":"R1","contradictions":[{"fact":"tue_cuisine_hotel","quote":"J\'ai tiré sur Philippe.","why":"x"}],"inventions":[]},{"id":"R2","contradictions":[],"inventions":[]}]}';
    expect(parseFactsJudge(raw, ["R1", "R2"])?.[0].contradictions[0].fact).toBe("tue_cuisine_hotel");
    expect(parseFactsJudge(raw, ["R1", "R2", "R3"])).toBeNull();
    expect(parseFactsJudge("pas de json", ["R1"])).toBeNull();
  });

  it("shuffles labels deterministically", () => {
    const first = shuffledLabels(["a", "b", "c", "d"], 42).map(({ label, item }) => `${label}${item}`);
    expect(shuffledLabels(["a", "b", "c", "d"], 42).map(({ label, item }) => `${label}${item}`)).toEqual(first);
    expect(first.map((entry) => entry.slice(0, 2))).toEqual(["R1", "R2", "R3", "R4"]);
  });

  it("tallies contradictions per variant and writes the report", () => {
    const verdict = (fact?: string) => ({ id: "R", contradictions: fact ? [{ fact, quote: "q", why: "" }] : [], inventions: [] });
    const run: FactsRun = {
      version: "v", date: "2026-12-09", session: "6fed1959-x", env: "sandbox-romed", codeSha: "abc", dryRun: false, judgeModel: "j",
      characterModel: "m", liveTemperature: 1.4, variants: factsVariants(0.7), repeats: 2, estimateUsd: 1, costUsd: 0.9, differences: ["d"],
      register: [], turns: [{ turn: 8, character: "max", question: "Qui ?", facts: ["tue_cuisine_hotel"], judgeError: null, replies: [
        { variant: "origin", pass: 0, text: "Philippe", error: null, souvenirs: [], verdict: verdict("tue_cuisine_hotel") },
        { variant: "a", pass: 1, text: "Philippe", error: null, souvenirs: [], verdict: verdict("tue_cuisine_hotel") },
        { variant: "a", pass: 2, text: "casquette", error: null, souvenirs: [], verdict: verdict() },
        { variant: "d", pass: 1, text: "casquette", error: null, souvenirs: [], verdict: verdict() },
      ] }],
    };
    expect(tallyVariant(run.turns, "a")).toMatchObject({ replies: 2, judged: 2, withContradiction: 1, byFact: { tue_cuisine_hotel: 1 } });
    expect(tallyVariant(run.turns, "d").withContradiction).toBe(0);
    const report = formatFactsReport(run);
    expect(report).toContain("| (a) tel quel | 2/2 | 1 (50 %) | 1 | 0 |");
    expect(report).toContain("Tour 8");
  });
});

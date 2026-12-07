import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BENCH_KINDS,
  buildBenchJudgePrompt,
  checkChronology,
  compareBenchRuns,
  compareMetric,
  detectLanguage,
  formatBenchReport,
  measureBenchReply,
  metricStats,
  parseBenchJudge,
  souvenirOverlap,
  stripHistory,
  validateBenchFile,
  type BenchFile,
  type BenchReply,
  type BenchRun,
  type BenchScenario,
  type BenchScenarioResult,
} from "@/services/conversationBench";
import { createEmptyConversationMemory } from "@/services/conversationMemoryV1";
import type { ConversationMessage } from "@/types";

const ABRI = "J-3.16 Je l'avais attaché sous le vieil abri à bois. Quand je suis revenu, le toit effondré écrasait son visage. J'ai recouvert le corps avec des branches de sapin avant de rentrer au chalet.";

function scenario(overrides: Partial<BenchScenario> = {}): BenchScenario {
  return {
    id: "suite_abri",
    kind: "suite_recit",
    character: "max",
    source: { env: "sandbox-ulrich", session: "5e2ea123-0000-0000-0000-000000000000", turn: 5, startedAt: "2026-12-07T12:40:00.000Z" },
    expect: { note: "Continue après l'abri effondré.", chronology: ["attach", "effondr", "branches"] },
    userMessage: "Et puis,",
    history: [
      { role: "user", content: "Et l'abri ?", timestamp: 1 },
      { role: "max", content: "Je l'avais attaché sous le vieil abri à bois. Le toit effondré écrasait son visage.", timestamp: 2 },
    ],
    original: { generated: "Après ça, j'ai recouvert le corps.", heard: "Après ça, j'ai recouvert le corps.", status: "completed" },
    souvenirs: [{ id: "s1", label: "J-3.16", content: ABRI, source_table: "souvenirs", source_id: "x", character_id: "max" }],
    injected: { text: "", speechState: null, topicsCovered: [] },
    characterStateUsed: null,
    memory: createEmptyConversationMemory(),
    recentSpeechStates: [],
    timeElapsedSeconds: 120,
    directorVersionId: "v1",
    summary: null,
    session: { hasSeenFilm: null, userPostureRaw: null, promptVersion: null, speechRuntime: null },
    notes: [],
    ...overrides,
  };
}

const reply = (text: string, judge: [number, number, number] | null, words = text.split(/\s+/).length, tics = 0): BenchReply => ({
  text,
  error: null,
  judge: judge ? { answers: judge[0], inCharacter: judge[1], faithful: judge[2], inventions: [], rationale: "" } : null,
  measure: { words, sentences: 1, tics: Array.from({ length: tics }, () => "suspension" as const), repeated: [], souvenirsUsed: [], souvenirsRepeated: [], chronology: null, language: "français", nonLatin: [], overLength: false },
});

const result = (id: string, runs: BenchReply[]): BenchScenarioResult => ({ id, kind: "question_directe", character: "max", question: "?", origin: runs[0], runs });

describe("conversation bench — scenarios", () => {
  it("keeps only what the orchestrator reads in the history", () => {
    const message = { role: "max", content: "Oui.", timestamp: 3, pipeline: { totalMs: 900 }, validation: {}, labels: { themes: [] }, spokenWith: "max" } as unknown as ConversationMessage;
    expect(stripHistory([message])).toEqual([{ role: "max", content: "Oui.", timestamp: 3, spokenWith: "max" }]);
  });

  it("refuses a file with duplicates, unknown kinds, missing configurations or no expectation", () => {
    const file: BenchFile = {
      description: "", version: "x", configs: {},
      scenarios: [scenario(), scenario({ kind: "bavardage" as never, expect: { note: " " } })],
    };
    const errors = validateBenchFile(file);
    expect(errors.join("\n")).toMatch(/en double/);
    expect(errors.join("\n")).toMatch(/catégorie inconnue/);
    expect(errors.join("\n")).toMatch(/configuration v1 absente/);
    expect(errors.join("\n")).toMatch(/attente non écrite/);
  });

  it("versions about twenty valid sandbox scenarios covering every kind, Max and Emma, without keys", () => {
    const raw = readFileSync(path.resolve(__dirname, "../../scripts/eval-judge/benchScenarios.json"), "utf8");
    const file = JSON.parse(raw) as BenchFile;
    expect(validateBenchFile(file)).toEqual([]);
    expect(file.scenarios.length).toBeGreaterThanOrEqual(18);
    expect(new Set(file.scenarios.map((item) => item.kind))).toEqual(new Set(BENCH_KINDS));
    expect(new Set(file.scenarios.map((item) => item.character))).toEqual(new Set(["max", "emma"]));
    expect(file.scenarios.every((item) => item.source.env.startsWith("sandbox-"))).toBe(true);
    expect(raw).not.toMatch(/sk-[A-Za-z0-9]{8,}|eyJ[A-Za-z0-9_-]{20,}|service_role|"pipeline"/);
  });
});

describe("conversation bench — measures", () => {
  it("detects French, other languages and characters outside the Latin alphabet", () => {
    expect(detectLanguage("Je ne sais pas, c'est compliqué depuis hier.")).toEqual({ language: "français", nonLatin: [] });
    expect(detectLanguage("Ja, ich verstehe Deutsch und du kannst mit mir sprechen.").language).toBe("allemand");
    expect(detectLanguage("Je ne comprends pas מה").nonLatin).toEqual(["מ", "ה"]);
  });

  it("checks the order of the told markers only when two or more are said", () => {
    expect(checkChronology("Je l'ai attaché, puis l'abri s'est effondré, puis les branches.", ["attach", "effondr", "branches"])).toEqual({ found: ["attach", "effondr", "branches"], inOrder: true });
    expect(checkChronology("J'ai mis des branches. Avant, je l'avais attaché.", ["attach", "effondr", "branches"])?.inOrder).toBe(false);
    expect(checkChronology("Rien de tout ça.", ["attach"])).toEqual({ found: [], inOrder: true });
    expect(checkChronology("texte", undefined)).toBeNull();
  });

  it("counts a souvenir as told on shared pairs of content words, and as given twice when an earlier heard reply told it", () => {
    expect(souvenirOverlap("Le toit effondré écrasait son visage.", ABRI)).toBeGreaterThanOrEqual(2);
    expect(souvenirOverlap("Je ne sais pas quoi dire.", ABRI)).toBe(0);
    const measure = measureBenchReply("Je l'avais attaché ; le toit effondré écrasait son visage, puis les branches.", scenario());
    expect(measure.souvenirsUsed).toEqual(["J-3.16"]);
    expect(measure.souvenirsRepeated).toEqual(["J-3.16"]);
    expect(measure.chronology?.inOrder).toBe(true);
    const fresh = measureBenchReply("Après, je suis rentré sans rien dire à Emma.", scenario());
    expect(fresh.souvenirsUsed).toEqual([]);
    expect(fresh.repeated).toEqual([]);
  });

  it("flags a reply longer than the scenario allows", () => {
    expect(measureBenchReply("Salut. À bientôt.", scenario({ expect: { note: "court", maxWords: 2 } })).overLength).toBe(true);
  });
});

describe("conversation bench — judge", () => {
  it("writes the three criteria with the souvenirs, the GM text and the player's sentence", () => {
    const prompt = buildBenchJudgePrompt(scenario({ injected: { text: "Reste sur l'abri.", speechState: null, topicsCovered: [] } }), "Après, je suis rentré.");
    for (const part of ["answers", "inCharacter", "faithful", "J-3.16", "Reste sur l'abri.", "Et puis,", "Après, je suis rentré.", "Continue après l'abri effondré."]) expect(prompt).toContain(part);
  });

  it("reads the verdict, clamps scores and refuses incomplete answers", () => {
    expect(parseBenchJudge('```json\n{"answers":2,"inCharacter":3,"faithful":-1,"inventions":["une voiture rouge",""],"rationale":"ok"}\n```'))
      .toEqual({ answers: 2, inCharacter: 2, faithful: 0, inventions: ["une voiture rouge"], rationale: "ok" });
    expect(parseBenchJudge('{"answers":2,"inCharacter":2}')).toBeNull();
    expect(parseBenchJudge("pas de JSON")).toBeNull();
  });
});

describe("conversation bench — before / after", () => {
  it("takes the noise from the spread between passes", () => {
    const stats = metricStats([result("a", [reply("x", [6, 0, 0]), reply("x", [4, 0, 0])]), result("b", [reply("x", [5, 0, 0]), reply("x", [5, 0, 0])])], "judge");
    expect(stats.mean).toBe(5);
    expect(stats.replies).toBe(4);
    expect(stats.noise).toBeCloseTo(Math.SQRT2 / 2, 5);
  });

  it("calls a difference only when it exceeds twice the noise, in the direction of the metric", () => {
    const steady = (value: number) => ({ mean: value, noise: 0.1, noiseOfMean: 0.05, replies: 4 });
    expect(compareMetric(steady(4), steady(5), "judge").verdict).toBe("mieux");
    expect(compareMetric(steady(2), steady(3), "tics").verdict).toBe("moins bien");
    expect(compareMetric(steady(4), steady(4.05), "judge").verdict).toBe("pareil");
    expect(compareMetric(steady(40), steady(60), "words").verdict).toBe("pareil");
  });

  it("compares two runs on their common scenarios and reports before / after with the cost", () => {
    const before = [result("a", [reply("x", [3, 2, 1], 40, 2), reply("x", [3, 2, 1], 40, 2)])];
    const after = [result("a", [reply("y", [5, 0, 1], 20, 0), reply("y", [4, 2, 0], 22, 0)]), result("new", [reply("z", [6, 0, 0])])];
    const rows = compareBenchRuns(before, after);
    expect(rows.find((row) => row.metric === "words")?.after).toBe(21);
    expect(rows.find((row) => row.metric === "tics")?.verdict).toBe("mieux");
    const run: BenchRun = {
      version: "x", date: "2026-12-07", label: "test", codeSha: "abc12345", env: "sandbox-ulrich", judgeModel: "judge", repeats: 2,
      estimateUsd: 0.1, costUsd: 0.0842, differences: ["Code : test"], scenarios: after,
    };
    const markdown = formatBenchReport(run);
    expect(markdown).toContain("## Avant / après");
    expect(markdown).toContain("Origine (appel)");
    expect(markdown).toContain("0.0842 $");
    expect(formatBenchReport({ ...run, costUsd: null })).toContain("Simulation : aucun appel de modèle");
  });
});

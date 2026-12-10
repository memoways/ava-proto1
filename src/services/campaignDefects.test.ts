import { describe, expect, it } from "vitest";
import type { ConversationMessage } from "@/types";
import { measureBenchReply, type BenchSouvenir } from "./conversationBench";
import { buildFactsJudgePrompt, parseFactsJudge } from "./factsBench";
import {
  formatCampaignReport,
  formatCampaignSynthesis,
  lengthStats,
  rankDefects,
  replayDataGaps,
  souvenirChronology,
  souvenirTime,
  turnDefects,
  type CampaignReport,
  type CampaignTurn,
} from "./campaignDefects";

const souvenir = (label: string, content: string): BenchSouvenir => ({ id: label, label, content, source_table: null, source_id: null, character_id: null });
const ABRI = souvenir("J-2.08", "SOUVENIR J-2.08 Le toit de l'abri effondré, la poutre écrasait son visage, la neige tombait encore.");
const CHALET = souvenir("J-1.10", "SOUVENIR J-1.10 Devant le chalet, Philippe levait le fusil, la porte claquait dans le vent glacé.");

function turn(overrides: Partial<CampaignTurn> & { turn: number; reply: string }, history: ConversationMessage[] = []): CampaignTurn {
  const question = overrides.question ?? "Tu peux me raconter ?";
  const souvenirs = [ABRI, CHALET];
  return {
    character: "max", question, status: "delivered", verdict: null, judgeError: null, notes: [],
    measure: measureBenchReply(overrides.reply, { userMessage: question, souvenirs, expect: { note: "" }, history, character: "max" }),
    souvenirOrder: souvenirChronology(overrides.reply, souvenirs),
    ...overrides,
  };
}

function report(turns: CampaignTurn[], extra: Partial<CampaignReport> = {}): CampaignReport {
  return {
    version: "campaign-defects-v1", date: "2026-12-11", session: "1a2b3c4d-0000-0000-0000-000000000000", env: "sandbox-benoit",
    startedAt: "2026-12-11T09:30:00.000Z", locale: "fr", codeSha: "abc", dryRun: false, judgeModel: "juge",
    register: { file: "docs/eval/faits_romed_20261208.json", version: "v2", facts: 20 }, estimateUsd: 0.1, costUsd: 0.08, turnTraces: 0,
    turns, ...extra,
  };
}

describe("campaign defects report", () => {
  it("reads the story time of a souvenir code", () => {
    expect(souvenirTime("J-2.08")).toBeLessThan(souvenirTime("J-1.10")!);
    expect(souvenirTime("J-1.10")).toBeLessThan(souvenirTime("J-1.11")!);
    expect(souvenirTime("permanent.03")).toBeNull();
  });

  it("orders the souvenirs a reply tells and flags the ones told against time", () => {
    const forward = souvenirChronology("Le toit de l'abri effondré, la poutre écrasait son visage. Puis devant le chalet, Philippe levait le fusil.", [ABRI, CHALET]);
    expect(forward).toEqual({ told: ["J-2.08", "J-1.10"], reversed: [] });
    const backward = souvenirChronology("Devant le chalet, Philippe levait le fusil. Avant, le toit de l'abri effondré, la poutre écrasait son visage.", [ABRI, CHALET]);
    expect(backward.told).toEqual(["J-1.10", "J-2.08"]);
    expect(backward.reversed).toEqual([["J-1.10", "J-2.08"]]);
    expect(souvenirChronology("Je ne sais pas.", [ABRI, CHALET])).toEqual({ told: [], reversed: [] });
  });

  it("lists the defects of one reply: facts, premise, repeated sentence, souvenir told twice, tics, language", () => {
    const history = [
      { role: "user", content: "Raconte l'abri.", timestamp: 1 },
      { role: "max", content: "Le toit de l'abri effondré, la poutre écrasait son visage. Je n'oublierai jamais ce bruit sourd.", timestamp: 2 },
    ] as ConversationMessage[];
    const measured = turn({
      turn: 4, question: "Peter était armé, non ?",
      reply: "Oui, il était armé. Je n'oublierai jamais ce bruit sourd. Le toit de l'abri effondré, la poutre écrasait son visage.",
      verdict: { id: "T4", contradictions: [
        { fact: "peter_pas_arme", quote: "Oui, il était armé.", why: "accepte", premise: true },
        { fact: "fiche", quote: "la poutre", why: "x" },
      ], inventions: [{ quote: "bruit sourd", why: "absent" }] },
    }, history);
    const keys = turnDefects(measured, "fr").map((defect) => defect.key);
    expect(keys).toEqual(expect.arrayContaining(["premisse_acceptee", "fait_contredit", "invention", "redite", "souvenir_double"]));
    expect(keys).not.toContain("tic_repetition");
    expect(turnDefects(turn({ turn: 5, reply: "Yes, I was there and it is not what you think, you know." }), "fr").map((defect) => defect.key)).toContain("langue");
    expect(turnDefects(turn({ turn: 6, reply: "  " }), "fr")).toEqual([{ key: "reponse_vide", detail: "delivered" }]);
  });

  it("ranks defects by frequency and quotes the turns", () => {
    const contradicted = (n: number) => turn({ turn: n, reply: `Réplique ${n} assez longue pour compter.`, verdict: { id: `T${n}`, contradictions: [{ fact: "mona_absente", quote: `phrase ${n}`, why: "" }], inventions: [] } });
    const ranked = rankDefects([contradicted(2), contradicted(3), turn({ turn: 4, reply: "Devant le chalet, Philippe levait le fusil. Avant, le toit de l'abri effondré, la poutre écrasait son visage." })], "fr");
    expect(ranked[0]).toMatchObject({ key: "fait_contredit", count: 2, turns: [2, 3] });
    expect(ranked[0].examples[0]).toEqual({ turn: 2, detail: "mona_absente : « phrase 2 »" });
    expect(ranked.map((defect) => defect.key)).toContain("chronologie");
  });

  it("gives length per character and the longest turns", () => {
    const stats = lengthStats([turn({ turn: 1, reply: "un deux trois" }), turn({ turn: 2, reply: "un deux trois quatre cinq" }), turn({ turn: 3, reply: "un" })]);
    expect(stats).toEqual([{ character: "max", replies: 3, median: 3, max: 5, longest: [{ turn: 2, words: 5 }, { turn: 1, words: 3 }, { turn: 3, words: 1 }] }]);
  });

  it("lists what a faithful replay misses, the absent prompt traces included", () => {
    const gaps = replayDataGaps({ turnTraces: 0, turns: [
      turn({ turn: 2, reply: "a", notes: [{ key: "summary", status: "missing", detail: "résumé réécrit" }, { key: "souvenirs", status: "recorded", detail: "3" }] }),
      turn({ turn: 6, reply: "b", notes: [{ key: "summary", status: "missing", detail: "résumé réécrit" }, { key: "gm_injected", status: "approximate", detail: "écrite à moins de 1.5 s" }] }),
    ] });
    expect(gaps).toEqual([
      "Résumé de session : absent aux tours 2, 6 (ex. « résumé réécrit »)",
      "Consigne du Game Master : approché aux tours 6 (ex. « écrite à moins de 1.5 s »)",
      expect.stringMatching(/conversation_turn_traces.*aucune ligne/),
    ]);
  });

  it("writes a short report and a synthesis without the testers' words", () => {
    const one = report([turn({ turn: 2, question: "Mona était là ?", reply: "Oui, Mona était avec nous au chalet.", verdict: { id: "T2", contradictions: [{ fact: "mona_absente", quote: "Mona était avec nous", why: "" }], inventions: [] } })]);
    const markdown = formatCampaignReport(one);
    expect(markdown).toMatch(/## Défauts, du plus fréquent au plus rare/);
    expect(markdown).toMatch(/\| Fait contredit \(registre ou fiche\) \| 1 \| 2 \|/);
    expect(markdown).toMatch(/Mona était avec nous/);
    const synthesis = formatCampaignSynthesis([one, report([turn({ turn: 1, reply: "Bonjour, je suis là pour vous écouter." })], { session: "9f9f9f9f-0000", startedAt: "2026-12-11T14:00:00.000Z", costUsd: null })]);
    expect(synthesis).toMatch(/2 appel\(s\), 2 réplique\(s\)/);
    expect(synthesis).toMatch(/\| Fait contredit \(registre ou fiche\) \| 1 \| 1\/2 \| 5\.0 \|/);
    expect(synthesis).not.toMatch(/Mona/);
  });

  it("asks the facts judge about replies of different turns, each with its question, false premises included", () => {
    const prompt = buildFactsJudgePrompt({
      characterName: "Max", sheetText: "fiche", register: [],
      replies: [{ label: "T3", text: "Oui.", question: "Peter était armé ?" }, { label: "T5", text: "Non.", question: "Mona est venue ?" }],
    });
    expect(prompt).toMatch(/<question_du_joueur>Peter était armé \?<\/question_du_joueur>/);
    expect(prompt).toMatch(/"premise":true/);
    expect(prompt).not.toMatch(/Question du joueur à ce tour/);
    const single = buildFactsJudgePrompt({ characterName: "Max", sheetText: "fiche", register: [], playerQuestion: "Q ?", replies: [{ label: "R1", text: "a" }] });
    expect(single).toMatch(/Question du joueur à ce tour : « Q \? »/);
    expect(single).not.toMatch(/premise/);
    const verdicts = parseFactsJudge('{"verdicts":[{"id":"T3","contradictions":[{"fact":"peter","quote":"Oui.","why":"","premise":true}],"inventions":[]},{"id":"T5","contradictions":[],"inventions":[]}]}', ["T3", "T5"]);
    expect(verdicts?.[0].contradictions[0]).toEqual({ fact: "peter", quote: "Oui.", why: "", premise: true });
    expect(verdicts?.[1].contradictions).toEqual([]);
  });
});

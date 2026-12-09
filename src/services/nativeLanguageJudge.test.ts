import { describe, expect, it } from "vitest";
import corpus from "../../scripts/eval-judge/languageCorpus.en.json";
import { buildNativeLanguageJudgePrompt, formatNativeLanguageReport, parseNativeLanguageVerdict } from "./nativeLanguageJudge";

describe("native_language criterion", () => {
  it("has ten English questions per character", () => {
    expect(corpus.characters.max).toHaveLength(10);
    expect(corpus.characters.emma).toHaveLength(10);
  });

  it("states the language and reads only a valid verdict", () => {
    expect(buildNativeLanguageJudgePrompt({ language: "English", character: "Max", question: "Hi?", reply: "Hello." })).toContain("in English");
    expect(parseNativeLanguageVerdict('```json\n{"score":1,"french_words":[],"calques":["I am agree"],"reason":"calque"}\n```'))
      .toMatchObject({ score: 1, calques: ["I am agree"] });
    expect(parseNativeLanguageVerdict('{"score":3}')).toBeNull();
    expect(parseNativeLanguageVerdict("no")).toBeNull();
  });

  it("reports counts per character", () => {
    const report = formatNativeLanguageReport({
      date: "2026-12-08", language: "English", environment: "sandbox-ulrich", codeSha: "abc", model: "m", judgeModel: "j",
      estimateUsd: 0.3, costUsd: null,
      exchanges: [{ character: "Max", question: "Hi | there", reply: "Hello.", error: null, verdict: { score: 2, frenchWords: [], calques: [], reason: "" } }],
    });
    expect(report).toContain("| Max | 1 | 1 | 1 | 0 | 0 | 0 |");
    expect(report).toContain("Hi \\| there");
  });

  it("names the language code and the corpus, and totals both characters with their native share (lot M10)", () => {
    const verdict = (score: 0 | 1 | 2) => ({ score, frenchWords: [], calques: [], reason: "" });
    const report = formatNativeLanguageReport({
      date: "2026-12-09", language: "English", locale: "en", corpus: "scripts/eval-judge/languageCorpus.en.json",
      environment: "sandbox-ulrich", codeSha: "abc", model: "m", judgeModel: "j", estimateUsd: 0.3, costUsd: null,
      exchanges: [
        { character: "Max", question: "a", reply: "A.", error: null, verdict: verdict(2) },
        { character: "Max", question: "b", reply: "B.", error: null, verdict: verdict(1) },
        { character: "Emma", question: "c", reply: "C.", error: null, verdict: verdict(2) },
        { character: "Emma", question: "d", reply: "", error: "timeout", verdict: null },
      ],
    });
    expect(report).toContain("# Critère `native_language` — English (`en`), 2026-12-09");
    expect(report).toContain("Corpus : `scripts/eval-judge/languageCorpus.en.json`.");
    expect(report).toContain("| Max | 2 | 2 | 1 | 1 | 0 | 0 | 50 % |");
    expect(report).toContain("| Emma | 2 | 1 | 1 | 0 | 0 | 1 | 100 % |");
    expect(report).toContain("| **Total** | 4 | 3 | 2 | 1 | 0 | 1 | 67 % |");
  });
});

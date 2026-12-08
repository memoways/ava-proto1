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
});

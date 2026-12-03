import { describe, expect, it } from "vitest";
import { formatLengthReport, summarizeReplyLengths, type LengthLine } from "@/services/replyLength";

const reply = (text: string, question = "Comment tu vas", character: "max" | "emma" = "max"): LengthLine => ({ character, kind: "reply", question, text });
const words = (count: number) => Array.from({ length: count }, () => "mot").join(" ");

describe("reply length figures", () => {
  it("counts short and long replies, the median and short player sentences", () => {
    const summary = summarizeReplyLengths([
      reply(words(10)),
      reply(words(40), "Qu'est-ce qui s'est passé hier devant le grand chalet"),
      reply(`${words(80)} ?`),
      reply(""),
      { ...reply("Allô."), kind: "opening" },
      reply(words(5), "Oui", "emma"),
    ], "max");
    expect(summary).toMatchObject({ replies: 3, medianWords: 40, maxWords: 80, short: 1, long: 1, shortQuestions: 2, medianWordsOnShortQuestions: 10, endsWithQuestion: 1 });
  });

  it("spots the door image but not an ordinary door", () => {
    const summary = summarizeReplyLengths([
      reply("La porte qui claque, je l'entends encore."),
      reply("Elle a donné un coup de pied dans la porte."),
      reply("Je suis devant la porte de sa chambre."),
    ], "max");
    expect(summary.doorImage).toBe(2);
  });

  it("writes a dash for a character without reply", () => {
    expect(formatLengthReport([reply(words(10))])).toContain("| Médiane (mots) | 10 (≈ 4 s de voix) | – |");
  });
});

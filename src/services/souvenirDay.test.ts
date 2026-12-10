import { describe, expect, it } from "vitest";
import type { ConversationMessage } from "@/types";
import { orderBySouvenirDay, selectSouvenirDay, souvenirDayOf } from "./souvenirDay";
import { setSessionLocale } from "@/services/locale/runtime";

const greeting: ConversationMessage = { role: "max", content: "Oui, c’est Max.", callStart: true } as unknown as ConversationMessage;

/** The day read at each sentence of a call, as the turn sees it. */
function daysOf(sentences: string[]): Array<string | null> {
  return sentences.map((sentence, index) => selectSouvenirDay(
    [greeting, ...sentences.slice(0, index).flatMap((content) => [{ role: "user", content } as ConversationMessage,
      { role: "max", content: "…" } as ConversationMessage])],
    "max", sentence));
}

describe("selectSouvenirDay", () => {
  it("keeps yesterday through the account of session 215eba71", () => {
    expect(daysOf([
      "Bonjour Max, j'aimerais savoir comment je peux aider. Je, j'essaie ce qui s'est passé. Tu peux me raconter ce qui s'est passé hier apparemment",
      "c'était assez intense, assez violent.",
      "Ouais, dis-moi.",
      "Apprends pourquoi tu avais un fusil Comment ça se fait que tu avais un fusil",
      "Il s'est passé quoi Raconte-moi.",
      "Mais là, ne comprends pas que tu viens de me raconter là.",
    ])).toEqual(["J-1", null, null, null, "J-1", "J-1"]);
  });

  it("follows the chalet and leaves the hotel alone in session f014f1db", () => {
    expect(daysOf([
      "Oui, ben, qu'est-ce qui s'est passé devant le chalet hier",
      "Oui, mais qu'est-ce que, qu'est-ce que, je ne comprends plus rien là. Qu'est-ce qui s'est passé finalement devant le chalet",
      "Et puis en fait, et puis en fait, j'aimerais savoir ce qui s'est passé devant à l'hôtel en fait.",
      "D'accord. Puis après",
      "D'accord. Et puis, en fait, comment tu te sens en fait",
      "Et puis, en fait, et puis, en fait, qu'est-ce qui s'est passé devant le chalet",
      "Ok, d'accord, vas-y.",
    ])).toEqual(["J-1", "J-1", null, null, null, "J-1", "J-1"]);
  });

  it("reads the day words, a change of day and going back before", () => {
    expect(daysOf(["Et avant-hier ?", "Raconte-moi", "Et il y a trois jours ?", "Et puis après", "Et avant ça ?", "Raconte"]))
      .toEqual(["J-2", "J-2", "J-3", "J-3", null, null]);
    expect(daysOf(["Ce n'était pas hier"])).toEqual([null]);
    expect(daysOf(["C'était hier ou il y a trois jours ?"])).toEqual([null]);
    expect(daysOf(["Comment tu vas aujourd'hui ?"])).toEqual([null]);
    expect(daysOf(["Raconte-moi ce qui s'est passé aujourd'hui"])).toEqual(["aujourd'hui"]);
  });

  it("starts again with a new call", () => {
    const history = [greeting, { role: "user", content: "Raconte-moi hier" }, greeting] as ConversationMessage[];
    expect(selectSouvenirDay(history, "max", "Raconte-moi")).toBeNull();
  });

  it("reads English and German", () => {
    try {
      setSessionLocale("en");
      expect(daysOf(["Tell me what happened the day before yesterday", "And then what?"])).toEqual(["J-2", "J-2"]);
      setSessionLocale("de");
      expect(daysOf(["Erzähl mir, was gestern passiert ist", "Und dann?"])).toEqual(["J-1", "J-1"]);
    } finally {
      setSessionLocale("fr");
    }
  });
});

describe("orderBySouvenirDay", () => {
  const souvenir = (code: string) => ({ content: `### SOUVENIR MAX ${code} / devant le chalet / jour — Titre\nQuand : …` });

  it("puts the asked day first and keeps the search order", () => {
    const matches = ["J-3.08", "J-1.06", "J-2.08", "J-1.14"].map(souvenir);
    expect(orderBySouvenirDay(matches, "J-1").map((m) => souvenirDayOf(m.content))).toEqual(["J-1", "J-1", "J-3", "J-2"]);
    expect(orderBySouvenirDay(matches, "J-1")[0]).toBe(matches[1]);
    expect(orderBySouvenirDay(matches, "J-5")).toEqual(matches);
    expect(souvenirDayOf(souvenir("aujourd'hui.01").content)).toBe("aujourd'hui");
  });
});

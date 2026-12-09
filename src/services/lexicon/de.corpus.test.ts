/**
 * German corpus of the engine rules (lot M9a): what each rule must catch, and the ordinary sentences it must
 * leave alone. Read through the same functions as the live call, with the session in German. Both registers,
 * « du » and « Sie », are read.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isGravityBreach } from "@/agents/gravity";
import { acceptsAccount, asksForAccount, continuesAccount } from "@/services/accountRequest";
import { containsFarewell, DEFAULT_CALL_FAREWELL_PHRASES } from "@/services/callFarewell";
import { responseClaimsForeignIdentity } from "@/services/characterIdentityGuard";
import { playerNamesHimself } from "@/services/conversationMemoryV1";
import { extractQuestionBlock } from "@/services/extractSelection";
import { isHesitantEnding } from "@/services/handsFreeVoice";
import { LOCALES } from "@/services/locale/locales";
import { resetSessionLocaleForTests, setSessionLocale } from "@/services/locale/runtime";
import { readPastRecount } from "@/services/pastRecount";
import { safeSentenceEnd } from "@/services/responseIntentStream";
import { addressesInterlocutor } from "@/services/speechPace";
import { getLexicon } from "./index";
import { deLexicon } from "./de";
import { enLexicon } from "./en";
import { frLexicon } from "./fr";

beforeAll(() => setSessionLocale(LOCALES[2]));
afterAll(() => resetSessionLocaleForTests());

describe("lexicon per session language", () => {
  it("reads German in a German session, and keeps French and English as they are", () => {
    expect(LOCALES[2]).toBe("de");
    expect(getLexicon()).toBe(deLexicon);
    expect(getLexicon(LOCALES[0])).toBe(frLexicon);
    expect(getLexicon(LOCALES[1])).toBe(enLexicon);
  });
});

describe("asking to be told", () => {
  it.each([
    "Erzähl mir, was passiert ist.", "Erzähl mal.", "Erzählen Sie mir von dieser Nacht.", "Kannst du mir das erzählen?",
    "Könnten Sie das bitte erklären?", "Beschreib das Zimmer.", "Also, mach weiter.", "Ich will es im Detail.",
    "von Anfang an bitte", "Ich möchte mehr darüber wissen.", "Was ist passiert?", "Was ist denn da genau passiert?",
    "Was geschah?",
  ])("asks: %s", (text) => expect(asksForAccount(text)).toBe(true));

  it.each([
    "Sag mir deinen Namen.", "Warum schläfst du nicht?", "Du musst mir nichts erzählen.", "Erzählen Sie mir nichts.",
    "Hör auf, mir das zu erzählen.", "Ich erzähle dir, was ich gesehen habe.", "Bist du noch da?",
    "Ich will dich mehr als alles sehen.",
  ])("does not ask: %s", (text) => expect(asksForAccount(text)).toBe(false));

  it("reads a sentence that only asks for the next part", () => {
    for (const text of ["Und dann?", "OK, und was dann?", "Wie ging es weiter?", "Erzähl weiter.", "Hütte. Und danach,"]) {
      expect(continuesAccount(text), text).toBe(true);
    }
    expect(continuesAccount("Und dann habe ich die Polizei gerufen")).toBe(false);
  });

  it("takes a short yes to being told, never a bare yes", () => {
    for (const text of ["Warum nicht.", "Ich sagte, warum nicht", "Ja, nur zu.", "OK, ich höre dir zu", "Gerne.", "Ja, ich höre Ihnen zu."]) {
      expect(acceptsAccount(text), text).toBe(true);
    }
    for (const text of ["Ja.", "OK klar.", "Warum nicht die Polizei rufen?", "Nur zu, leg doch auf"]) {
      expect(acceptsAccount(text), text).toBe(false);
    }
  });
});

describe("gravity", () => {
  it.each(["Haha, Entschuldigung.", "Das ist ein witziger Gedanke.", "Ich habe nur Scherze gemacht.", "Riechst du den Kaffee?", "Meine Tasse ist kalt geworden.", "Die Türklinke bewegte sich."])(
    "breaks it: %s", (text) => expect(isGravityBreach(text)).toBe(true));

  it.each(["Ich halte das nicht mehr aus.", "Er legte das Messer weg.", "Das Auto fuhr ohne Kennzeichen.", "Ich musste es unterschreiben.", "Nichts riecht mehr richtig."])(
    "keeps it: %s", (text) => expect(isGravityBreach(text)).toBe(false));
});

describe("identity of the character who answers", () => {
  it.each([
    "Ich bin Emma.", "Ich bin Emma und ich erinnere mich.", "Ich heiße Emma.", "Mein Name ist Emma.", "Nenn mich Emma.",
    "Hier ist Emma.", "Hier spricht Emma.", "Emma hier.", "Ich bin's, Emma.", "Hallo Max, hier ist Emma.",
  ])("blocks Max saying: %s", (text) => expect(responseClaimsForeignIdentity(text, "max")).toBe(true));

  it.each([
    "Ich bin nicht Emma.", "Ich bin Emmas Freundin.", "Ich bin Emma gestern begegnet.", "Emma ist weg.",
    "Sie sagte am Telefon \"Ich bin Emma\".", "Nenn mich nicht Emma.", "Das ist Emmas Haus.",
  ])("leaves Max saying: %s", (text) => expect(responseClaimsForeignIdentity(text, "max")).toBe(false));
});

describe("the player", () => {
  it("hears the player give their name", () => {
    for (const text of ["Mein Name ist Romed.", "Ich bin Romed", "Ich heiße Romed.", "Ich bin's, Romed.", "Man nennt mich Romed."]) {
      expect(playerNamesHimself(text, "Romed"), text).toBe(true);
    }
    expect(playerNamesHimself("Ich suche Romed.", "Romed")).toBe(false);
  });

  it("keeps a possible introduction for a later call, never a story name", () => {
    expect(deLexicon.player.selfIntroduction.test("Hallo, hier ist Tagada")).toBe(true);
    expect(deLexicon.player.selfIntroduction.test("Ich bin's, Paul")).toBe(true);
    expect(deLexicon.player.selfIntroduction.test("Ich bin müde")).toBe(false);
    expect(deLexicon.player.selfIntroduction.test("Hier ist Emma")).toBe(false);
  });

  it("recognises a German goodbye next to the editable list", () => {
    for (const text of ["OK, auf Wiedersehen.", "Tschüss!", "Ich muss jetzt los.", "Bis bald, Max", "Mach's gut."]) {
      expect(containsFarewell(text, DEFAULT_CALL_FAREWELL_PHRASES), text).toBe(true);
    }
    for (const text of ["Bis dann war alles vorbei.", "Ich melde mich bei der Polizei.", "Er ging nach Hause."]) {
      expect(containsFarewell(text, DEFAULT_CALL_FAREWELL_PHRASES), text).toBe(false);
    }
  });

  it("waits longer after a hesitation, not after a pronoun or a particle at the end", () => {
    for (const text of ["Ich glaube, dass ähm", "und dann der", "weil", "Ich wollte mit dem"]) expect(isHesitantEnding(text), text).toBe(true);
    for (const text of ["Ich habe sie gestern gesehen", "Das weiß ich", "Hör auf", "Das verstehe ich nicht", "Was ist passiert?"]) {
      expect(isHesitantEnding(text), text).toBe(false);
    }
  });
});

describe("speech", () => {
  it("knows a sentence spoken to the other person, in both registers", () => {
    expect(addressesInterlocutor("Glaubst du mir?")).toBe(true);
    expect(addressesInterlocutor("Glauben Sie mir?")).toBe(true);
    expect(addressesInterlocutor("Was hätte ich tun sollen?")).toBe(false);
    expect(addressesInterlocutor("Sie war nicht da?")).toBe(false);
  });

  it("does not cut on an abbreviation or a date, and does cut after a word", () => {
    expect(safeSentenceEnd("Fragen Sie Dr. ", false)).toBe(0);
    expect(safeSentenceEnd("Am 3. Dezember ", false)).toBe(0);
    expect(safeSentenceEnd("Es war z. B. ", false)).toBe(0);
    expect(safeSentenceEnd("Ich auch nicht. Dann ", false)).toBe("Ich auch nicht.".length);
  });

  it("lists the satisfaction checks that are never spoken", () => {
    const { satisfactionCheck } = deLexicon.speech;
    for (const text of ["Ist es das, was du wissen wolltest?", "Haben Sie noch andere Fragen?", "Soll ich weitererzählen?", "Noch Fragen?"]) {
      expect(satisfactionCheck.test(text), text).toBe(true);
    }
    for (const text of ["Ist es das, was er dir gesagt hat?", "Soll ich sie anrufen?"]) expect(satisfactionCheck.test(text), text).toBe(false);
  });
});

describe("video answers", () => {
  it("offers no extract for a question on feelings or only on who someone is", () => {
    expect(extractQuestionBlock("Wie fühlst du dich dabei?")).toBe("extract_feeling_question");
    expect(extractQuestionBlock("Was empfinden Sie?")).toBe("extract_feeling_question");
    expect(extractQuestionBlock("Wer ist Peter?")).toBe("extract_identity_question");
    expect(extractQuestionBlock("Peter, wer ist das?")).toBe("extract_identity_question");
    expect(extractQuestionBlock("Wie fühlst du dich? Erzähl mir, was passiert ist.")).toBeNull();
    expect(extractQuestionBlock("Peter ist tot, wer ist Peter")).toBeNull();
    expect(extractQuestionBlock("Wer ist Ihr Vater?")).toBeNull();
    expect(extractQuestionBlock("Hat sie das gesagt?")).toBeNull();
  });

  it("holds the cinematics while past facts are recounted", () => {
    const account = "Ich bin in jener Nacht in die Hütte gegangen. Er stand am Fenster. Sie sagte mir, ich solle gehen.";
    expect(readPastRecount({ userText: "Was hast du gesehen?", replyText: account })).toMatchObject({ holds: true, reason: "reply_in_past" });
    expect(readPastRecount({ userText: "Wie fühlst du dich?", replyText: account }).reason).toBe("player_asks_feeling_now");
    const now = "Ich kann nicht aufhören, daran zu denken. Ich bin so müde. Es tut heute noch weh.";
    expect(readPastRecount({ userText: "Bist du da?", replyText: now }).holds).toBe(false);
  });
});

describe("the French and English rules stay apart", () => {
  it("reads no German in a French or English session", () => {
    expect(frLexicon.account.requests.some((pattern) => pattern.test("Erzähl mir, was passiert ist."))).toBe(false);
    expect(enLexicon.player.farewellPhrases).not.toContain("tschüss");
  });
});

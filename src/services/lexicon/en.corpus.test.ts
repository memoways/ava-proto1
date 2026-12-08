/**
 * English corpus of the engine rules (lot M5): what each rule must catch, and the ordinary sentences it must
 * leave alone. Read through the same functions as the live call, with the session in English.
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
import { enLexicon } from "./en";
import { frLexicon } from "./fr";

beforeAll(() => setSessionLocale(LOCALES[1]));
afterAll(() => resetSessionLocaleForTests());

describe("lexicon per session language", () => {
  it("reads English in an English session, and keeps French for the others", () => {
    expect(getLexicon()).toBe(enLexicon);
    expect(getLexicon(LOCALES[0])).toBe(frLexicon);
    expect(getLexicon(LOCALES[2])).toBe(frLexicon);
  });
});

describe("asking to be told", () => {
  it.each([
    "Tell me what happened.", "tell me more about that night", "Can you tell me the story?", "Could you please explain",
    "Describe the room.", "So, go on.", "Walk me through it", "I want it in detail", "from the beginning please",
    "I'd like to know more", "What happened exactly?", "What exactly happened to her?",
  ])("asks: %s", (text) => expect(asksForAccount(text)).toBe(true));

  it.each([
    "Tell me your name.", "Why don't you sleep?", "You don't have to tell me anything.", "Please don't explain.",
    "No need to go on about it.", "I'll tell you what I saw.", "I want to see you more than anything.", "Are you there?",
  ])("does not ask: %s", (text) => expect(asksForAccount(text)).toBe(false));

  it("reads a sentence that only asks for the next part", () => {
    for (const text of ["And then?", "OK, and then what?", "What happened next?", "Go on.", "cabin. And after that,"]) {
      expect(continuesAccount(text), text).toBe(true);
    }
    expect(continuesAccount("And then I called the police")).toBe(false);
  });

  it("takes a short yes to being told, never a bare yes", () => {
    for (const text of ["Why not.", "I said why not", "Yes, go ahead.", "OK, I'm listening", "Sure, please do."]) {
      expect(acceptsAccount(text), text).toBe(true);
    }
    for (const text of ["Yes.", "OK sure.", "Why not call the police?", "Go ahead and hang up on me"]) {
      expect(acceptsAccount(text), text).toBe(false);
    }
  });
});

describe("gravity", () => {
  it.each(["Haha, sorry.", "That's a funny one.", "I was joking.", "Do you smell the coffee?", "My cup went cold.", "The door handle turned."])(
    "breaks it: %s", (text) => expect(isGravityBreach(text)).toBe(true));

  it.each(["I can't handle it anymore.", "He put the knife down.", "The car left without plates.", "I had to sign it.", "Nothing smells right to me."])(
    "keeps it: %s", (text) => expect(isGravityBreach(text)).toBe(false));
});

describe("identity of the character who answers", () => {
  it.each([
    "I'm Emma.", "I am Emma and I remember it.", "My name is Emma.", "Call me Emma.", "It's Emma.", "This is Emma speaking.",
    "Emma here.", "Speaking as Emma, no.", "Hello Max, it's Emma.",
  ])("blocks Max saying: %s", (text) => expect(responseClaimsForeignIdentity(text, "max")).toBe(true));

  it.each([
    "I'm not Emma.", "I'm Emma's friend.", "It's Emma I'm worried about.", "It's Emma who called me.",
    "Don't call me Emma.", "Emma is gone.", "She said \"I'm Emma\" on the phone.", "This is Emma's house.",
  ])("leaves Max saying: %s", (text) => expect(responseClaimsForeignIdentity(text, "max")).toBe(false));
});

describe("the player", () => {
  it("hears the player give their name", () => {
    for (const text of ["My name is Romed.", "I'm Romed", "Call me Romed.", "It's me, Romed.", "They call me Romed."]) {
      expect(playerNamesHimself(text, "Romed"), text).toBe(true);
    }
    expect(playerNamesHimself("I'm looking for Romed.", "Romed")).toBe(false);
  });

  it("keeps a possible introduction for a later call, never a story name", () => {
    expect(enLexicon.player.selfIntroduction.test("Hi, it's Tagada")).toBe(true);
    expect(enLexicon.player.selfIntroduction.test("This is Paul again")).toBe(true);
    expect(enLexicon.player.selfIntroduction.test("I'm worried")).toBe(false);
    expect(enLexicon.player.selfIntroduction.test("It's Emma")).toBe(false);
  });

  it("recognises an English goodbye next to the editable list", () => {
    for (const text of ["OK, goodbye.", "Bye!", "I have to go.", "Talk to you soon, Max", "I'll call you back."]) {
      expect(containsFarewell(text, DEFAULT_CALL_FAREWELL_PHRASES), text).toBe(true);
    }
    for (const text of ["I can't see you.", "Did he take care of her?", "It took so long.", "By the lake?"]) {
      expect(containsFarewell(text, DEFAULT_CALL_FAREWELL_PHRASES), text).toBe(false);
    }
  });

  it("waits longer after a hesitation", () => {
    for (const text of ["I think that, um", "and then the", "because", "I wanted to"]) expect(isHesitantEnding(text), text).toBe(true);
    for (const text of ["I saw her yesterday", "What happened?"]) expect(isHesitantEnding(text), text).toBe(false);
  });
});

describe("speech", () => {
  it("knows a sentence spoken to the other person", () => {
    expect(addressesInterlocutor("Do you believe me?")).toBe(true);
    expect(addressesInterlocutor("What was I supposed to do?")).toBe(false);
  });

  it("does not cut on an abbreviation, and does cut after « I »", () => {
    expect(safeSentenceEnd("Ask Mr. ", false)).toBe(0);
    expect(safeSentenceEnd("Neither did I. Then ", false)).toBe("Neither did I.".length);
  });

  it("lists the satisfaction checks that are never spoken", () => {
    const { satisfactionCheck } = enLexicon.speech;
    for (const text of ["Is that what you wanted to know?", "Do you have any other questions?", "Do you want me to go on?"]) {
      expect(satisfactionCheck.test(text), text).toBe(true);
    }
    for (const text of ["Is that what he told you?", "Do you want me to call her?"]) expect(satisfactionCheck.test(text), text).toBe(false);
  });
});

describe("video answers", () => {
  it("offers no extract for a question on feelings or only on who someone is", () => {
    expect(extractQuestionBlock("How does that make you feel?")).toBe("extract_feeling_question");
    expect(extractQuestionBlock("Who's Peter?")).toBe("extract_identity_question");
    expect(extractQuestionBlock("Peter, who is that?")).toBe("extract_identity_question");
    expect(extractQuestionBlock("How do you feel? Tell me what happened.")).toBeNull();
    expect(extractQuestionBlock("Peter is dead, who's Peter")).toBeNull();
    expect(extractQuestionBlock("Does that make you think of something?")).toBeNull();
  });

  it("holds the cinematics while past facts are recounted", () => {
    const account = "I walked into the cabin that night. He was standing by the window. She told me to leave.";
    expect(readPastRecount({ userText: "What did you see?", replyText: account })).toMatchObject({ holds: true, reason: "reply_in_past" });
    expect(readPastRecount({ userText: "How do you feel?", replyText: account }).reason).toBe("player_asks_feeling_now");
    const now = "I can't stop thinking about it. I'm so tired. It still hurts today.";
    expect(readPastRecount({ userText: "Are you there?", replyText: now }).holds).toBe(false);
  });
});

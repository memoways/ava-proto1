import { describe, expect, it, vi } from "vitest";
import { createUnheardVoice, foreignLocaleOf, languageLockTexts, lockedLanguageCode, restartUrl, UNHEARD_COOLDOWN_MS, UNHEARD_SETTLE_MS } from "./languageLock";

describe("locked language code", () => {
  it("is the session language or a regional form of it, nothing else", () => {
    expect(lockedLanguageCode("fr", "")).toBe("fr");
    expect(lockedLanguageCode("fr", "multi")).toBe("fr");
    expect(lockedLanguageCode("fr", "en")).toBe("fr");
    expect(lockedLanguageCode("en", "en-GB")).toBe("en-GB");
  });
});

describe("another language in the recognised words", () => {
  it.each([
    ["Yes, of course.", "en"],
    ["Do you speak english", "en"],
    ["Ich verstehe nicht, was du sagst.", "de"],
    ["No entiendo lo que dices, pero hablar español sí", "es"],
  ] as const)("French session: %s → %s", (text, heard) => expect(foreignLocaleOf(text, "fr")).toBe(heard));

  it.each([
    "Oui.", "Non.", "D'accord.", "Ok, super, on fait comme ça.", "Elle est partie où, Ava ?", "Max, c'est qui Mona ?",
    "Tu as vu The Last of Us ?", "The Last of Us.", "Allô, vous êtes Ava.", "J'ai dit what the fuck is that", "Emma.", "", "Hello, Max.",
  ])("French session keeps: %s", (text) => expect(foreignLocaleOf(text, "fr")).toBeNull());

  it("English and German sessions: their own language passes, another one is named", () => {
    expect(foreignLocaleOf("Can you tell me where Ava is?", "en")).toBeNull();
    expect(foreignLocaleOf("Je ne comprends pas ce que vous dites", "en")).toBe("fr");
    expect(foreignLocaleOf("Was ist gestern passiert, kannst du mir das sagen?", "de")).toBeNull();
    expect(foreignLocaleOf("What happened to you last night?", "de")).toBe("en");
  });
});

describe("a voice without any recognised word", () => {
  const setup = () => {
    const onUnheard = vi.fn();
    const guard = createUnheardVoice(onUnheard);
    let at = 0;
    const play = (ms: number, voiced: boolean) => { for (let t = 0; t < ms; t += 20) { at += 20; guard.voice(voiced, at); } };
    return { guard, onUnheard, play, say: (ms: number) => { play(ms, true); play(UNHEARD_SETTLE_MS + 100, false); } };
  };

  it("one long utterance, or two shorter ones in a row", () => {
    const long = setup(); long.say(2000);
    expect(long.onUnheard).toHaveBeenCalledTimes(1);
    const short = setup(); short.say(1000);
    expect(short.onUnheard).not.toHaveBeenCalled();
    short.say(1000);
    expect(short.onUnheard).toHaveBeenCalledTimes(1);
  });

  it("recognised words, a cough and a pause inside the sentence say nothing", () => {
    const { guard, onUnheard, play, say } = setup();
    say(1000);
    play(800, true); guard.words(); play(2000, true); play(UNHEARD_SETTLE_MS + 100, false);
    say(1000); // counted from zero again
    say(300); say(300); say(300);
    expect(onUnheard).not.toHaveBeenCalled();
  });

  it("the character's voice is never counted, and the notice does not come back at once", () => {
    const { guard, onUnheard, play, say } = setup();
    play(5000, true); guard.skip(); play(3000, false);
    expect(onUnheard).not.toHaveBeenCalled();
    say(2000); say(2000);
    expect(onUnheard).toHaveBeenCalledTimes(1);
    play(UNHEARD_COOLDOWN_MS, false); say(2000);
    expect(onUnheard).toHaveBeenCalledTimes(2);
  });

  it("push to talk: two holds without a word", () => {
    const { guard, onUnheard } = setup();
    guard.held(9000, 10_000);
    expect(onUnheard).not.toHaveBeenCalled();
    guard.held(900, 20_000);
    expect(onUnheard).toHaveBeenCalledTimes(1);
  });
});

describe("notice", () => {
  it("speaks the session language, then the language heard, and offers only the other open languages", () => {
    const texts = languageLockTexts("fr", "en", ["fr", "en", "de"], "Max");
    expect(texts.lines.map((line) => line.locale)).toEqual(["fr", "en"]);
    expect(texts.lines[0].text).toContain("se joue en français. Max ne comprend pas");
    expect(texts.lines[1].text).toContain("played in French. Max doesn’t understand");
    expect(texts.restarts.map((item) => item.locale)).toEqual(["en", "de"]);
    expect(languageLockTexts("fr", null, ["fr"], "Emma")).toMatchObject({ restarts: [], close: "Continuer" });
  });

  it("restarts at the welcome screen in that language", () => {
    expect(restartUrl("https://ava.example/?lang=fr&x=1", "de")).toBe("https://ava.example/?lang=de&x=1");
  });
});

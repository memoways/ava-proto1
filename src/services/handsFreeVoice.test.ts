import { describe, expect, it } from "vitest";
import {
  END_OF_SPEECH_VOICE_HOLD_MAX_MS,
  endOfSpeechDelayMs,
  continuesUnheardTurn,
  endOfTurnStep,
  staleRejectedWords,
  withoutRejectedPrefix,
  isHesitantEnding,
  normalizeHandsFreeSettings,
  shouldBargeIn,
} from "./handsFreeVoice";

const on = normalizeHandsFreeSettings({ enabled: true, endOfSpeechMs: 900, hesitationExtraMs: 700, bargeInMinWords: 2 });

describe("hands-free voice", () => {
  it("is off by default and clamps the silence window to 300–3000 ms", () => {
    expect(normalizeHandsFreeSettings(undefined).enabled).toBe(false);
    expect(normalizeHandsFreeSettings({ endOfSpeechMs: 20 }).endOfSpeechMs).toBe(300);
    expect(normalizeHandsFreeSettings({ endOfSpeechMs: 9000 }).endOfSpeechMs).toBe(3000);
  });

  it("waits longer when the player hesitates", () => {
    expect(isHesitantEnding("Je voulais vous dire que euh")).toBe(true);
    expect(isHesitantEnding("Je pense à Ava et")).toBe(true);
    expect(isHesitantEnding("Bonjour,")).toBe(true);
    expect(isHesitantEnding("Comment allez-vous ?")).toBe(false);
    expect(endOfSpeechDelayMs("Je pense que", on)).toBe(1600);
    expect(endOfSpeechDelayMs("Bonjour Max.", on)).toBe(900);
  });

  it("interrupts only with enough words that are not the character's own echo", () => {
    const max = "Je ne sais pas où est Ava, personne ne me dit rien.";
    expect(shouldBargeIn("Attendez", max, on)).toBe(false);
    expect(shouldBargeIn("Attendez Max, une seconde", max, on)).toBe(true);
    expect(shouldBargeIn("où est Ava personne", max, on)).toBe(false);
    expect(shouldBargeIn("Attendez Max", max, { ...on, bargeInEnabled: false })).toBe(false);
  });
});

describe("softInterruptMs (interruption douce)", () => {
  it("is off by default and when absent", () => {
    expect(normalizeHandsFreeSettings(undefined).softInterruptMs).toBe(0);
    expect(normalizeHandsFreeSettings({ enabled: true }).softInterruptMs).toBe(0);
  });
  it("is clamped to 0–5000 ms", () => {
    expect(normalizeHandsFreeSettings({ softInterruptMs: 2000 }).softInterruptMs).toBe(2000);
    expect(normalizeHandsFreeSettings({ softInterruptMs: 99999 }).softInterruptMs).toBe(5000);
    expect(normalizeHandsFreeSettings({ softInterruptMs: -5 }).softInterruptMs).toBe(0);
    expect(normalizeHandsFreeSettings({ softInterruptMs: "x" as unknown as number }).softInterruptMs).toBe(0);
  });
});

describe("endOfTurnStep (fin de tour, lot 4 de l'audit de latence)", () => {
  const words = normalizeHandsFreeSettings({ enabled: true, endOfSpeechMs: 850, hesitationExtraMs: 650 });
  const voice = normalizeHandsFreeSettings({ enabled: true, endOfSpeechMs: 850, hesitationExtraMs: 650, endOfSpeechFrom: "voice" });
  const base = { text: "Max, tu te souviens de la ferme ?", detector: true, voiceActive: false };

  it("keeps the current rule when the setting is absent", () => {
    expect(normalizeHandsFreeSettings(undefined).endOfSpeechFrom).toBe("words");
    expect(normalizeHandsFreeSettings({ endOfSpeechFrom: "other" as never }).endOfSpeechFrom).toBe("words");
    // Words arrived 400 ms after the voice stopped: the silence still counts from the words.
    expect(endOfTurnStep({ ...base, settings: words, now: 1_000, wordsAt: 1_000, voiceEndAt: 600 })).toEqual({ decide: false, waitMs: 850 });
    expect(endOfTurnStep({ ...base, settings: words, now: 1_850, wordsAt: 1_000, voiceEndAt: 600 }))
      .toEqual({ decide: true, from: "words", forced: false, neededMs: 850 });
  });

  it("words rule: a voice still heard holds, and the turn starts as soon as the voice stops", () => {
    expect(endOfTurnStep({ ...base, settings: words, now: 1_850, wordsAt: 1_000, voiceEndAt: 1_800, voiceActive: true }))
      .toEqual({ decide: false, waitMs: 100 });
    // Old behaviour kept: 200 ms after the voice stops, the turn is decided.
    expect(endOfTurnStep({ ...base, settings: words, now: 2_200, wordsAt: 1_000, voiceEndAt: 2_000 }).decide).toBe(true);
  });

  it("voice rule: counts the silence from the real end of the voice", () => {
    // Example: the voice stops at 600, the last words show up at 1 000. Decision at 600 + 850 = 1 450, not 1 850.
    expect(endOfTurnStep({ ...base, settings: voice, now: 1_000, wordsAt: 1_000, voiceEndAt: 600 })).toEqual({ decide: false, waitMs: 450 });
    expect(endOfTurnStep({ ...base, settings: voice, now: 1_450, wordsAt: 1_000, voiceEndAt: 600 }))
      .toEqual({ decide: true, from: "voice", forced: false, neededMs: 850 });
  });

  it("voice rule: a short pause inside a sentence never starts the turn", () => {
    // Words quiet for 2 s, the voice stopped only 250 ms ago: wait for the full silence.
    expect(endOfTurnStep({ ...base, settings: voice, now: 3_000, wordsAt: 1_000, voiceEndAt: 2_750 })).toEqual({ decide: false, waitMs: 600 });
    expect(endOfTurnStep({ ...base, settings: voice, now: 3_000, wordsAt: 1_000, voiceEndAt: 2_900, voiceActive: true }))
      .toEqual({ decide: false, waitMs: 100 });
  });

  it("voice rule: waits longer on a hesitant ending", () => {
    expect(endOfTurnStep({ ...base, text: "Je pense que", settings: voice, now: 1_450, wordsAt: 1_000, voiceEndAt: 600 }))
      .toEqual({ decide: false, waitMs: 650 });
  });

  it("voice rule: falls back to the words when the detector did not hear the voice behind them", () => {
    const noDetector = { ...base, detector: false, settings: voice, now: 1_450, wordsAt: 1_000, voiceEndAt: 600 };
    expect(endOfTurnStep(noDetector)).toEqual({ decide: false, waitMs: 400 });
    const neverHeard = { ...base, settings: voice, now: 1_000, wordsAt: 1_000, voiceEndAt: Number.NEGATIVE_INFINITY };
    expect(endOfTurnStep(neverHeard)).toEqual({ decide: false, waitMs: 850 });
    // A voice heard long before these words (echo, earlier sentence) is not their voice.
    const stale = { ...base, settings: voice, now: 10_000, wordsAt: 10_000, voiceEndAt: 5_000 };
    expect(endOfTurnStep(stale)).toEqual({ decide: false, waitMs: 850 });
  });

  it("both rules: persistent noise cannot hold the turn forever", () => {
    for (const settings of [words, voice]) {
      const now = 1_000 + 850 + END_OF_SPEECH_VOICE_HOLD_MAX_MS;
      expect(endOfTurnStep({ ...base, settings, now, wordsAt: 1_000, voiceEndAt: now, voiceActive: true }))
        .toMatchObject({ decide: true, forced: true });
    }
  });
});

describe("end of a sentence said after its turn was closed", () => {
  const settings = normalizeHandsFreeSettings({ enabled: true, bargeInMinWords: 3 });
  const base = { heardText: "chalet", settings, replyHeard: false, voiceSinceDecision: true };

  it("gives one late word back to its turn while nothing of the reply was heard", () => {
    expect(continuesUnheardTurn(base)).toBe(true);
    expect(continuesUnheardTurn({ ...base, heardText: "Wald?" })).toBe(true);
  });

  it("restarts nothing once the reply is heard, without a voice, or on a hesitation alone", () => {
    expect(continuesUnheardTurn({ ...base, replyHeard: true })).toBe(false);
    expect(continuesUnheardTurn({ ...base, voiceSinceDecision: false })).toBe(false);
    expect(continuesUnheardTurn({ ...base, heardText: "euh…" })).toBe(false);
    expect(continuesUnheardTurn({ ...base, heardText: " ? " })).toBe(false);
    expect(continuesUnheardTurn({ ...base, settings: { ...settings, bargeInEnabled: false } })).toBe(false);
  });

  it("does not put words refused long before in front of the next sentence", () => {
    const rejected = { text: "D'accord.", at: 1_000 };
    expect(staleRejectedWords(rejected, 2_000)).toBe(""); // the same sentence goes on
    expect(withoutRejectedPrefix("D'accord. Et le chien ?", staleRejectedWords(rejected, 6_000))).toBe("Et le chien ?");
    expect(staleRejectedWords(null, 6_000)).toBe("");
  });
});

import { describe, expect, it } from "vitest";
import { CINEMATIC_OVERLAY_REVEAL_MS, OVERLAY_MIN_REMAINING_SPEECH_MS, OVERLAY_SPEECH_CHARS_PER_SECOND } from "@/services/cinematicTransition";
import {
  CUE_LATEST_SAFETY_MS,
  CUE_SPEECH_POLL_MS,
  CUE_SPEECH_WAIT_MAX_MS,
  CUE_START_LEAD_MS,
  CUE_START_MAX_DELAY_MS,
  cueShowOffsetMs,
  cueStartDelayMs,
  cueStartOffsetMs,
  cueStartsNow,
  scheduleCueStart,
} from "./cueAlignedStart";

const ms = (chars: number) => Math.round((chars / OVERLAY_SPEECH_CHARS_PER_SECOND) * 1000);
const reply = "Oui… l'hôtel. On y est allés il y a deux jours, Anne et moi. Le parking était vide, vraiment vide. "
  + "Anne avait déjà sorti son pistolet. Alors j'ai pris le fusil, et on est entrés. La porte était ouverte.";
const FUSIL = "j'ai pris le fusil, et on est entrés";
const endOf = (text: string, sentence: string) => text.indexOf(sentence) + sentence.length;

describe("cue aligned start", () => {
  it("finds the start of the cue sentence, from the voice speed", () => {
    expect(cueStartOffsetMs(reply, FUSIL)).toBe(ms(reply.indexOf("Alors j'ai pris le fusil")));
    expect(cueStartOffsetMs(reply, "Oui l'hôtel")).toBe(0);
    expect(cueStartOffsetMs(reply, "la neige tombait sur le chalet")).toBeNull();
  });

  it("shows the video once the cue sentence is said, not before it starts (lot 14)", () => {
    const longer = `${reply} Il faisait froid dans le hall et personne ne répondait à nos appels.`;
    expect(cueShowOffsetMs(longer, FUSIL)).toBe(ms(endOf(longer, "Alors j'ai pris le fusil, et on est entrés.")));
    // The hotel case of the listening call: the cue is the first sentence, the video waits for its end.
    const hotel = "À l'hôtel, il n'y avait personne. Juste le silence, et la cuisine au fond. Anne est passée devant moi. "
      + "Et là, l'homme est tombé, d'un coup, sur le carrelage.";
    expect(cueShowOffsetMs(hotel, "À l'hôtel, il n'y avait personne")).toBe(ms(endOf(hotel, "À l'hôtel, il n'y avait personne.")));
    expect(cueStartDelayMs({ replyText: hotel, replyCue: "À l'hôtel, il n'y avait personne", speechStartedAt: 0, now: 0 }))
      .toBe(ms(endOf(hotel, "À l'hôtel, il n'y avait personne.")) - CUE_START_LEAD_MS);
  });

  it("waits for the end of the first real sentence when the cue cannot be found", () => {
    const first = endOf(reply, "On y est allés il y a deux jours, Anne et moi.");
    expect(cueShowOffsetMs(reply, "la neige tombait sur le chalet")).toBe(ms(first));
    expect(cueShowOffsetMs(reply, "")).toBe(ms(first));
    expect(cueShowOffsetMs("   ", "fusil")).toBeNull();
  });

  it("pulls the target earlier only to leave the overlay its time on screen, never before the cue sentence", () => {
    const text = "On marchait depuis des heures dans la forêt, sans rien dire du tout. Puis le fusil.";
    const total = ms(text.trim().length);
    const latest = total - OVERLAY_MIN_REMAINING_SPEECH_MS - CINEMATIC_OVERLAY_REVEAL_MS + CUE_START_LEAD_MS - CUE_LATEST_SAFETY_MS;
    expect(cueShowOffsetMs(text, "le fusil")).toBe(Math.max(ms(text.indexOf("Puis le fusil")), Math.min(ms(text.length), latest)));
    expect(cueShowOffsetMs(text, "le fusil")!).toBeGreaterThanOrEqual(ms(text.indexOf("Puis le fusil")));
  });

  it("subtracts what was already spoken and the loading lead", () => {
    const target = cueShowOffsetMs(reply, FUSIL)!;
    expect(cueStartDelayMs({ replyText: reply, replyCue: FUSIL, speechStartedAt: 1_000, now: 4_000 })).toBe(target - 3_000 - CUE_START_LEAD_MS);
    expect(cueStartDelayMs({ replyText: reply, replyCue: FUSIL, speechStartedAt: null, now: 4_000 })).toBe(target - CUE_START_LEAD_MS);
    expect(cueStartDelayMs({ replyText: reply, replyCue: FUSIL, speechStartedAt: 0, now: 60_000 })).toBe(0);
  });

  it("caps a very long wait", () => {
    const long = `${"Une phrase de remplissage assez longue pour durer. ".repeat(40)}Alors l'homme roux est apparu dans la cuisine. Et puis plus rien du tout.`;
    expect(cueStartDelayMs({ replyText: long, replyCue: "l'homme roux est apparu", speechStartedAt: null, now: 0 })).toBe(CUE_START_MAX_DELAY_MS);
  });

  it("picks the sentence sharing most words with the cue, not the first mention", () => {
    const text = "Le fusil était lourd. Je ne savais pas quoi faire. Anne a pris le fusil et elle a visé l'homme roux.";
    expect(cueStartOffsetMs(text, "Anne a pris le fusil et elle a visé l'homme roux")).toBe(ms(text.indexOf("Anne a pris")));
  });

  it("starts now only when the voice is audible and the target is reached", () => {
    expect(cueStartsNow(0, 1_000)).toBe(true);
    expect(cueStartsNow(0, null)).toBe(false);
    expect(cueStartsNow(500, 1_000)).toBe(false);
  });
});

describe("scheduleCueStart", () => {
  function clock() {
    let now = 0;
    const timers: { at: number; run: () => void }[] = [];
    const advance = (to: number) => {
      for (;;) {
        timers.sort((a, b) => a.at - b.at);
        const next = timers[0];
        if (!next || next.at > to) break;
        timers.shift();
        now = next.at;
        next.run();
      }
      now = to;
    };
    return { now: () => now, setTimer: (run: () => void, wait: number) => timers.push({ at: now + wait, run }), advance };
  }

  it("never fires before the voice is audible, then waits the delay from the real speech start", () => {
    const c = clock();
    let speech: number | null = null;
    const fired: number[] = [];
    scheduleCueStart({ delayMs: (started, now) => Math.max(0, started + 3_000 - now), speechStartedAt: () => speech, now: c.now,
      fire: (waited) => fired.push(waited), setTimer: c.setTimer });
    c.advance(2_000);
    expect(fired).toEqual([]);
    speech = 2_000;
    c.advance(2_000 + CUE_SPEECH_POLL_MS);
    expect(fired).toEqual([]);
    c.advance(5_000 + CUE_SPEECH_POLL_MS);
    expect(fired).toEqual([5_000]);
  });

  it("fires at once when the voice is there and the delay is over", () => {
    const c = clock();
    const fired: number[] = [];
    scheduleCueStart({ delayMs: () => 0, speechStartedAt: () => 0, now: c.now, fire: (waited) => fired.push(waited), setTimer: c.setTimer });
    expect(fired).toEqual([0]);
  });

  it("gives up waiting for the voice after a bound without firing the video", () => {
    const c = clock();
    const fired: number[] = [];
    const timedOut: number[] = [];
    scheduleCueStart({ delayMs: () => 0, speechStartedAt: () => null, now: c.now, fire: (waited) => fired.push(waited),
      onVoiceTimeout: (waited) => timedOut.push(waited), setTimer: c.setTimer });
    c.advance(CUE_SPEECH_WAIT_MAX_MS + CUE_SPEECH_POLL_MS);
    expect(fired).toEqual([]);
    expect(timedOut).toHaveLength(1);
    expect(timedOut[0]).toBeGreaterThanOrEqual(CUE_SPEECH_WAIT_MAX_MS);
  });
});

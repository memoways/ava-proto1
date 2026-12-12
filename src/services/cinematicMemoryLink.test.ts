import { describe, expect, it } from "vitest";
import {
  chronologyVerdict, hasCharacterLink, memoryLevelOfSelection, memoryLinkJournal, memorySelectorCandidates, ownMemoryRefs,
  planMemoryCinematics, toldDay, type MemoryLinkVideo,
} from "./cinematicMemoryLink";
import { planCinematicTurn } from "./cinematicSelectionRules";

const video = (id: string, extra: Partial<MemoryLinkVideo> = {}): MemoryLinkVideo =>
  ({ id, characters: ["max"], memory_refs: [], priority: 5, nature: "transformed", ...extra });

// Real cases of the catalogue (12 Dec 2026).
const collapse = video("collapse", { title: "Max s'effondre fin du film", memory_refs: ["max:J-1.14", "max:J-1.15"] });
const car = video("car", { title: "Max avec la voiture qui s'ouvre", memory_refs: ["max:J-4.10"] });
const fire = video("fire", { characters: ["max", "emma"], film_day: "J-1" });
const candle = video("candle", { characters: ["max", "emma"], memory_refs: ["max:permanent.06"] });
const fog = video("fog", { characters: ["all"] });
const snow = video("snow", { characters: ["max"] });

describe("told day and own souvenirs", () => {
  it("keeps the character's souvenirs in rank order and reads the day of the first dated one", () => {
    const refs = ownMemoryRefs(["emma:J-1.14", "max:permanent.06", "max:J-4.10", "max:J-1.15", "max:J-4.10"], "Max");
    expect(refs).toEqual(["max:permanent.06", "max:J-4.10", "max:J-1.15"]);
    expect(toldDay(refs)).toBe("J-4");
    expect(toldDay(["max:permanent.06"])).toBeNull();
  });
});

describe("chronological guard", () => {
  it("never lets an anchored video come after the day told", () => {
    expect(chronologyVerdict(fire, "J-4")).toBe("later_than_told");
    expect(chronologyVerdict(fire, "J-1")).toBe("fits");
    expect(chronologyVerdict(car, "J-1")).toBe("fits");
    expect(chronologyVerdict(collapse, "aujourd'hui")).toBe("fits");
  });

  it("knows an anchored video without a day, and does not apply to an abstract ambiance", () => {
    expect(chronologyVerdict(candle, "J-4")).toBe("anchored_no_day");
    expect(chronologyVerdict(snow, "J-4")).toBe("free");
    expect(chronologyVerdict(fire, null)).toBe("told_day_unknown");
  });
});

describe("character link for an ambiance", () => {
  it("needs the character named or one of its souvenirs, never « all »", () => {
    expect(hasCharacterLink(snow, "max")).toBe(true);
    expect(hasCharacterLink(fog, "max")).toBe(false);
    expect(hasCharacterLink(video("x", { characters: ["emma"], memory_refs: ["max:J-3.16"] }), "max")).toBe(true);
    expect(hasCharacterLink(snow, "emma")).toBe(false);
  });
});

describe("planMemoryCinematics", () => {
  const all = [collapse, car, fire, candle, fog, snow];

  it("picks the cinematic of a souvenir sent this turn, without any model", () => {
    const plan = planMemoryCinematics(all, { character: "max", sentRefs: ["max:J-4.10", "max:J-4.11"], replyText: "Le thermos était dans la vieille voiture." });
    expect(plan.souvenir).toEqual({ video: car, ref: "max:J-4.10" });
    expect(plan.toldDay).toBe("J-4");
  });

  it("follows the search rank, then the priority", () => {
    const early = video("early", { title: "Max s'effondre devant le chalet", memory_refs: ["max:J-1.14"], priority: 1 });
    const plan = planMemoryCinematics([collapse, early, car], { character: "max", sentRefs: ["max:J-1.14", "max:J-4.10"], replyText: "Je me suis effondré." });
    expect(plan.souvenir?.video.id).toBe("early");
  });

  it("ignores another character's souvenirs and film extracts", () => {
    const extract = video("extract", { nature: "extract", memory_refs: ["max:J-4.10"] });
    expect(planMemoryCinematics([extract], { character: "max", sentRefs: ["max:J-4.10"], replyText: "La voiture." }).souvenir).toBeNull();
    expect(planMemoryCinematics(all, { character: "emma", sentRefs: ["max:J-4.10"], replyText: "La voiture." }).souvenir).toBeNull();
  });

  it("refuses a souvenir video dated after the day told, and an undated one", () => {
    const later = video("later", { title: "La voiture", memory_refs: ["max:J-4.10"], film_day: "J-1" });
    const plan = planMemoryCinematics([later, candle], { character: "max", sentRefs: ["max:J-4.10", "max:permanent.06"], replyText: "La voiture." });
    expect(plan.souvenir).toBeNull();
    expect(plan.refused).toEqual(expect.arrayContaining([
      { id: "later", level: "souvenir", reason: "later_than_told" },
      { id: "candle", level: "souvenir", reason: "anchored_no_day" },
      { id: "later", level: "illustration", reason: "later_than_told" },
    ]));
    // The undated video stays offered to the illustration level.
    expect(plan.illustration.map((entry) => entry.id)).toEqual(["candle"]);
  });

  it("takes the souvenir's own day when no better ranked souvenir is dated", () => {
    const plan = planMemoryCinematics([car], { character: "max", sentRefs: ["max:permanent.02", "max:J-4.10"], replyText: "La voiture s'ouvre." });
    expect(plan.souvenir?.video.id).toBe("car");
  });

  it("keeps « fire » away from a story of J-4 (the « bien plus tard » case)", () => {
    const plan = planMemoryCinematics(all, { character: "max", sentRefs: ["max:J-4.17"], replyText: "Le feu, devant la cheminée." });
    expect(plan.illustration.map((entry) => entry.id)).not.toContain("fire");
    expect(plan.illustration.map((entry) => entry.id)).toContain("car");
  });

  it("offers an ambiance only from abstract or ticked videos of the character", () => {
    const ticked = video("ticked", { memory_refs: ["max:J-1.14"], ambiance: true });
    const plan = planMemoryCinematics([...all, ticked], { character: "max", sentRefs: ["max:J-4.10"], replyText: "J'ai peur." });
    expect(plan.ambiance.map((entry) => entry.id)).toEqual(["snow", "ticked"]);
    // The ticked video is later than J-4: an ambiance only, never an illustration.
    expect(plan.illustration.map((entry) => entry.id)).not.toContain("ticked");
    expect(memorySelectorCandidates(plan, false).map((entry) => entry.id)).not.toContain("ticked");
    expect(memorySelectorCandidates(plan, true).map((entry) => entry.id)).toContain("ticked");
    expect(memoryLevelOfSelection(plan, { videoId: "ticked", link: "ambiance" })).toEqual({ ok: true, level: "ambiance" });
    expect(memoryLevelOfSelection(plan, { videoId: "ticked" })).toEqual({ ok: false, reason: "later_than_told" });
    expect(memoryLevelOfSelection(plan, { videoId: "fog", link: "ambiance" })).toEqual({ ok: false, reason: "ambiance_not_allowed" });
    expect(memoryLevelOfSelection(plan, { videoId: "car" })).toEqual({ ok: true, level: "illustration" });
  });

  it("never takes a souvenir that the reply does not echo (c206c164, turn 5)", () => {
    const dead = video("dead", { title: "Max regarde le mort", context: "Max sous l'abri effondré, la tôle au sol", memory_refs: ["max:J-3.16"] });
    const plan = planMemoryCinematics([dead], { character: "max", sentRefs: ["max:J-3.08", "max:J-3.16"],
      replyText: "Le fusil, je l'ai pointé sur Emma, puis sur Ava. Léo me l'a pris des mains.", characterName: "Max" });
    expect(plan.souvenir).toBeNull();
    expect(plan.refused).toContainEqual({ id: "dead", level: "souvenir", reason: "not_echoed_by_reply" });
    expect(plan.illustration.map((entry) => entry.id)).toEqual(["dead"]);
    const told = planMemoryCinematics([dead], { character: "max", sentRefs: ["max:J-3.16"],
      replyText: "L'abri s'était effondré, son corps dépassait dessous.", characterName: "Max" });
    expect(told.souvenir?.video.id).toBe("dead");
  });

  it("does not count a word that many videos share (« mains »)", () => {
    const lost = video("lost", { title: "Max perdu devant le mort", description: "Il regarde vers le bas, les mains ouvertes.", memory_refs: ["max:J-3.16"] });
    const hands = [1, 2, 3, 4].map((n) => video(`hands${n}`, { description: "Une personne tient un objet dans ses mains." }));
    const reply = "Le fusil, je l'ai pointé sur Emma. Léo me l'a pris des mains.";
    expect(planMemoryCinematics([lost, ...hands], { character: "max", sentRefs: ["max:J-3.16"], replyText: reply }).souvenir).toBeNull();
    expect(planMemoryCinematics([lost], { character: "max", sentRefs: ["max:J-3.16"], replyText: reply }).souvenir?.video.id).toBe("lost");
  });

  it("ignores the automatic image description", () => {
    const lost = video("lost", { title: "Max perdu devant le mort", ai_description: "Il regarde vers le bas, les mains ouvertes.", memory_refs: ["max:J-3.16"] });
    expect(planMemoryCinematics([lost], { character: "max", sentRefs: ["max:J-3.16"], replyText: "Léo me l'a pris des mains." }).souvenir).toBeNull();
  });

  it("writes a short journal of the levels", () => {
    const plan = planMemoryCinematics(all, { character: "max", sentRefs: ["max:J-4.10"], replyText: "La voiture." });
    expect(memoryLinkJournal(plan, "souvenir").memoryLink).toMatchObject({ level: "souvenir", toldDay: "J-4",
      souvenir: { videoId: "car", ref: "max:J-4.10" }, refs: ["max:J-4.10"] });
  });
});

describe("planCinematicTurn with the lot 3 switch", () => {
  const neutral = { userText: "Tu es où ?", replyText: "Dans la cuisine, près de la fenêtre." };
  const emotional = { userText: "Ça va ?", replyText: "J'ai peur, maintenant." };

  it("switch off: the current behaviour, no memory link", () => {
    expect(planCinematicTurn({ ...neutral, switches: {}, path: "unseen" })).toEqual({ ambiance: false, memoryLink: false });
    expect(planCinematicTurn({ ...neutral, switches: { AMBIANCE_LINK: true }, path: "unseen" })).toEqual({ ambiance: true, memoryLink: false });
  });

  it("switch on: an ambiance needs a present emotion, on both paths", () => {
    const switches = { MEMORY_LINK: true };
    expect(planCinematicTurn({ ...neutral, switches, path: "unseen" })).toEqual({ ambiance: false, memoryLink: true });
    expect(planCinematicTurn({ ...emotional, switches, path: "seen" })).toEqual({ ambiance: true, memoryLink: true });
    expect(planCinematicTurn({ ...emotional, switches, path: "unseen" })).toEqual({ ambiance: true, memoryLink: true });
  });
});

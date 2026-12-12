import { describe, expect, it } from "vitest";
import { explainMissedMoment, type MissedTurnEvent } from "./cinematicMissedExplanation";

const S = "6c80fb87";
const event = (partial: Partial<MissedTurnEvent>): MissedTurnEvent => ({
  sessionId: S, turnIndex: null, eventType: "cinematic_blocked", blockedReason: null, videoId: null, stage: null, startMissing: null,
  guardReasons: null, rules: null, memoryRefs: null, ...partial,
});
const catalog = [
  { id: "coup", title: "Max, Emma et Leo figés avec coup de feu", nature: "transformed", memory_refs: ["max:J-1.14", "emma:J-1.14"] },
  { id: "regarde", title: "Max regarde le mort", nature: "transformed", memory_refs: ["max:J-3.16"] },
  { id: "abri", title: "Max découvre l'homme inconnu sous l'abri effondré", nature: "extract", memory_refs: ["max:J-3.16", "max:J-3.19"] },
];

describe("explainMissedMoment (real call of 12 Dec 2026)", () => {
  it("turn 4: the cinematic exists, the spacing kept the turn free, one souvenir has none", () => {
    const out = explainMissedMoment({ sessionId: S, turnIndex: 4, catalog, events: [event({ turnIndex: 4, blockedReason: "overlay_no_allowed_video",
      guardReasons: { cinematic_cooldown: 34, ineligible: 51 }, rules: { lastVideoTurn: 2, minTurnsBetween: 3 },
      memoryRefs: ["max:J-1.14", "max:J-1.13", "max:J-3.11"] })] });
    expect(out?.verdict).toBe("exists_set_aside");
    expect(out?.choice).toContain("dernière cinématique au tour 2, 3 tours d'écart");
    expect(out?.souvenirs[0]).toContain("J-1.14 (Max) : la cinématique existe, « Max, Emma et Leo figés avec coup de feu »");
    expect(out?.souvenirs[1]).toContain("J-1.13 (Max) : aucune vidéo ne le montre : cinématique à créer");
  });

  it("turn 11: chosen but not loaded in time, shown at the next turn", () => {
    const out = explainMissedMoment({ sessionId: S, turnIndex: 11, catalog, events: [
      event({ turnIndex: 11, eventType: "cinematic_recommended", videoId: "regarde", memoryRefs: ["max:J-3.16"] }),
      event({ turnIndex: 11, blockedReason: "transition_cancelled", videoId: "regarde", stage: "overlay_waiting", startMissing: "media" }),
      event({ turnIndex: 12, eventType: "cinematic_played", videoId: "regarde" }),
    ] });
    expect(out?.verdict).toBe("exists_not_loaded");
    expect(out?.choice).toBe("« Max regarde le mort » avait été choisie, mais elle n'a pas eu le temps de se charger : elle est arrivée au tour suivant.");
    expect(out?.souvenirs[0]).toContain("aussi en extrait du film, « Max découvre l'homme inconnu sous l'abri effondré »");
  });

  it("a souvenir shown only by a film extract is a cinematic to make", () => {
    const out = explainMissedMoment({ sessionId: S, turnIndex: 3, catalog, events: [event({ turnIndex: 3,
      blockedReason: "overlay_selection_weak_link", memoryRefs: ["max:J-3.19"] })] });
    expect(out?.verdict).toBe("to_create");
    expect(out?.choice).toContain("aucune cinématique assez proche");
    expect(out?.souvenirs[0]).toContain("seulement un extrait du film");
  });

  it("without the souvenir setting, it says the souvenirs are unknown", () => {
    const out = explainMissedMoment({ sessionId: S, turnIndex: 2, catalog, events: [] });
    expect(out?.verdict).toBe("no_trace");
    expect(out?.souvenirs[0]).toContain("était éteint");
  });

  it("no turn, no explanation", () => {
    expect(explainMissedMoment({ sessionId: S, turnIndex: null, catalog, events: [] })).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import annotationsText from "../../docs/eval/cinematiques_annotations.json?raw";
import { feedbackItems, missingWorkList, type FeedbackRecord } from "@/services/cinematicFeedbackBoard";
import {
  benchEntry,
  benchEntryJson,
  buildBoardDecision,
  cardTitle,
  cinematicBlockReasons,
  essentials,
  latestDecisions,
  momentCards,
  namedVideos,
  parseAnnotations,
  perCinematicDecisions,
  playsFor,
  productionSheet,
  proposeAction,
  rowsOfTesters,
  testerOf,
  type CardContext,
  type MomentCard,
} from "@/services/cinematicFeedbackActions";
import { REAL_PEOPLE, REAL_ROWS, REAL_SESSIONS, REAL_VIDEOS, ROMED, SESSIONS, ULRICH } from "@/services/__fixtures__/cinematicFeedback20261212";

const annotations = parseAnnotations(annotationsText);
const context: CardContext = {
  sessions: REAL_SESSIONS,
  titles: new Map(REAL_VIDEOS.map((video) => [video.id, video.title])),
  videos: REAL_VIDEOS,
  people: REAL_PEOPLE,
  annotations,
};

function cardOf(cards: MomentCard[], anchorPrefix: string): MomentCard {
  const card = cards.find((entry) => entry.items.some((item) => item.original.id.startsWith(anchorPrefix)) || entry.anchorId.startsWith(anchorPrefix));
  if (!card) throw new Error(`no card ${anchorPrefix}`);
  return card;
}

describe("actions on the real feedback of 10-11 December", () => {
  const cards = momentCards(REAL_ROWS, context);

  it("proposes the actions the plan expects", () => {
    expect(cardOf(cards, "f9aee020")).toMatchObject({ action: "algorithm", chosenByHuman: false });
    expect(cardOf(cards, "f9aee020").named.map((video) => video.title)).toEqual(["Max s'effondre fin du film"]);
    expect(cardOf(cards, "1470d324").action).toBe("algorithm");
    expect(cardOf(cards, "1470d324").named.map((video) => video.title)).toEqual(["Max avec la voiture qui s'ouvre"]);
    expect(cardOf(cards, "7c0080ea").action).toBe("algorithm");
    expect(cardOf(cards, "02a7aff0")).toMatchObject({ action: "describe" });
    expect(cardOf(cards, "02a7aff0").proposal.reason).toMatch(/réserve à emma/);
    expect(cardOf(cards, "b3890a00")).toMatchObject({ action: "redo", changeArea: "acting" });
    expect(cardOf(cards, "d619eee4").action).toBe("create");
    expect(cardOf(cards, "a7d842ef").action).toBe("create");
    expect(cardOf(cards, "bc8a0b0f").action).toBe("create");
  });

  it("a 0 and its comment make one card for the moment, proposed « Algorithme »", () => {
    const zero = cardOf(cards, "f311b345");
    expect(zero.items.map((item) => item.original.id)).toEqual(["dcb87123-bac9-4e32-8537-c2feecae1931"]);
    expect(zero).toMatchObject({ score: 0, action: "algorithm", videoTitle: "Emma regard feu avec Max", turnIndex: 3 });
  });

  it("leaves vague moments to a human and keeps good scores out of the actions", () => {
    expect(cardOf(cards, "79299b05").action).toBeNull();
    expect(cardOf(cards, "cede30b4").action).toBeNull();
    expect(cardOf(cards, "76ee91bc").action).toBeNull();
    expect(cards.some((card) => card.anchorId.startsWith("50b0528d"))).toBe(false);
    expect(cards).toHaveLength(13);
  });

  it("says who gave each feedback", () => {
    expect(cardOf(cards, "b3890a00").testers).toEqual(["Romed"]);
    expect(cardOf(cards, "f9aee020").testers).toEqual(["Ulrich"]);
  });

  it("links the two hotel requests across calls, never two turns of one call", () => {
    expect(cardOf(cards, "d619eee4").alsoAsked).toEqual([{ sessionId: SESSIONS.f, turnIndex: 1 }]);
    const groups = missingWorkList(REAL_ROWS);
    const shelter = groups.find((group) => group.occurrences.some((occurrence) => occurrence.originalId.startsWith("7c0080ea")));
    expect(shelter?.occurrences).toHaveLength(1);
  });

  it("sums up the essentials of the plan's mock-up", () => {
    const summary = essentials(REAL_ROWS, cards);
    expect(summary).toMatchObject({ feedback: 19, ratings: 6, average: 4, wrongMoment: 1, missed: 10, handled: 0 });
    expect(summary.toDo).toEqual({ algorithm: 4, describe: 1, redo: 1, create: 3 });
    expect(summary.undecided).toBe(4);
  });

  it("filters by tester and keeps page decisions", () => {
    const decision = { ...buildBoardDecision(cardOf(cards, "f9aee020"), { action: "algorithm", handled: true }), id: "d1", created_at: "2026-12-12T10:00:00Z", rater: ULRICH } as FeedbackRecord;
    const romedOnly = rowsOfTesters([...REAL_ROWS, decision], new Set(["Romed"]), context);
    expect(romedOnly.filter((row) => row.rater === ROMED)).toHaveLength(2);
    expect(romedOnly).toContain(decision);
    expect(momentCards(romedOnly, context)).toHaveLength(2);
  });
});

describe("rules", () => {
  it("never guesses a named video without « elle existe »", () => {
    expect(namedVideos("il manque Max qui s'effondre", REAL_VIDEOS)).toEqual([]);
    expect(namedVideos("elle existe : Max qui s'effondre", REAL_VIDEOS).map((video) => video.title)).toEqual(["Max s'effondre fin du film"]);
  });

  it("a video plays for the characters of its sheet or for all", () => {
    expect(playsFor({ characters: ["emma"] }, "max")).toBe(false);
    expect(playsFor({ characters: ["all"] }, "max")).toBe(true);
    expect(playsFor({ characters: ["max", "emma"] }, "Max")).toBe(true);
    expect(playsFor({ characters: null }, "max")).toBe(true);
  });

  it("orders the rules: Décrire, Algorithme, Refaire, Créer, else à choisir", () => {
    const base = { character: "max", texts: [], missed: false, score: null, named: [], annotation: null, catalog: REAL_VIDEOS };
    expect(proposeAction({ ...base, score: 0, texts: ["le jeu est raté"] }).action).toBe("algorithm");
    expect(proposeAction({ ...base, texts: ["mauvais cadrage"] })).toMatchObject({ action: "redo", changeArea: "framing" });
    expect(proposeAction({ ...base, texts: ["revoir le prompt"] })).toMatchObject({ action: "redo", changeArea: "prompt" });
    expect(proposeAction({ ...base, texts: ["c'est bien"] }).action).toBeNull();
    expect(proposeAction({ ...base, missed: true, texts: ["vidéo onirique à l'hôtel"] }).action).toBe("create");
    expect(proposeAction({ ...base, missed: true, texts: ["la nuit, la neige"] }).action).toBeNull();
  });
});

describe("decisions", () => {
  const card = momentCards(REAL_ROWS, context)[0];

  it("appends a decision as a new admin comment without text, pointing at the moment", () => {
    const row = buildBoardDecision(card, { action: "create", handled: false });
    expect(row).toMatchObject({ source: "admin", kind: "comment", comment_text: null, score: null, structured: { kind: "board_decision", source_id: card.anchorId, decision: { action: "create", handled: false } } });
    expect(() => buildBoardDecision(card, { action: "nope" as never, handled: false })).toThrow();
  });

  it("the latest decision wins and overrides the proposal; it never counts as feedback", () => {
    const first = { ...buildBoardDecision(card, { action: "describe", handled: false }), id: "d1", created_at: "2026-12-12T10:00:00Z" } as FeedbackRecord;
    const second = { ...buildBoardDecision(card, { action: "describe", handled: true }), id: "d2", created_at: "2026-12-12T10:01:00Z" } as FeedbackRecord;
    expect(latestDecisions([second, first]).get(card.anchorId)).toMatchObject({ action: "describe", handled: true });
    const rows = [...REAL_ROWS, first, second];
    const after = momentCards(rows, context).find((entry) => entry.anchorId === card.anchorId)!;
    expect(after).toMatchObject({ action: "describe", handled: true, chosenByHuman: true });
    expect(essentials(rows, momentCards(rows, context)).feedback).toBe(19);
    expect(feedbackItems(rows)).toHaveLength(feedbackItems(REAL_ROWS).length);
  });

  it("keeps the latest valid decision when a malformed stored row follows it", () => {
    const valid = { ...buildBoardDecision(card, { action: "describe", handled: true }), id: "d1", created_at: "2026-12-12T10:00:00Z" } as FeedbackRecord;
    const malformed = {
      ...buildBoardDecision(card, { action: "redo", handled: false }),
      id: "d2",
      created_at: "2026-12-12T10:01:00Z",
      structured: { kind: "board_decision", source_id: card.anchorId, decision: { action: "unknown", handled: false } },
    } as FeedbackRecord;

    expect(latestDecisions([valid, malformed]).get(card.anchorId)).toMatchObject({ action: "describe", handled: true });
  });
});

describe("exports", () => {
  const cards = momentCards(REAL_ROWS, context);

  it("« Ajouter au banc » writes an entry for the annotations file", () => {
    const thermos = benchEntry(cardOf(cards, "1470d324"), "Ulrich");
    expect(thermos).toEqual({ id: "1470d324-37b5-4a1f-aa80-b12b52bfce76", annotation: expect.objectContaining({ missed: "named", expectedVideoIds: ["607bae4e-060c-43b7-99af-ee3da127a5ca"], labelledBy: "Ulrich" }) });
    const line = benchEntryJson(thermos!);
    expect(JSON.parse(`{${line}}`)).toEqual({ [thermos!.id]: thermos!.annotation });
    expect(benchEntry(cardOf(cards, "d619eee4"), "Ulrich")?.annotation.missed).toBe("to_produce");
    expect(benchEntry(cardOf(cards, "b3890a00"), "Romed")).toBeNull();
  });

  it("« Préparer » writes a sheet for production", () => {
    const sheet = productionSheet(cardOf(cards, "b3890a00"), new Date("2026-12-12T10:00:00Z"));
    expect(sheet).toMatch(/^# Refaire : Max : « Oui… mais pas tout en même temps\. »/);
    expect(sheet).toMatch(/Retour de : Romed/);
    expect(sheet).toMatch(/À changer : jeu/);
    expect(sheet).toMatch(/sans faire rejouer les acteurs/);
    const create = productionSheet(cardOf(cards, "d619eee4"), new Date("2026-12-12T10:00:00Z"));
    expect(create).toMatch(/## À créer/);
    expect(create).toMatch(/Demandé aussi : 1 autre fois/);
    expect(create).toMatch(/lieu : à compléter/);
  });

  it("titles a card by what the character says", () => {
    expect(cardTitle(cardOf(cards, "f9aee020"))).toBe("Max : « Je me suis… effondré. »");
  });
});

describe("analysis", () => {
  const turns = [
    { mechanism: "overlay", outcome: "played" as const, reason: null, reasonLabel: "", videoId: "v1" },
    { mechanism: "overlay", outcome: "skipped" as const, reason: "overlay_selection_weak_link", reasonLabel: "lien trop faible", videoId: "v1" },
    { mechanism: "overlay", outcome: "skipped" as const, reason: "cinematic_cooldown", reasonLabel: "espacement trop court", videoId: null },
    { mechanism: "overlay", outcome: "skipped" as const, reason: "cinematic_cooldown", reasonLabel: "espacement trop court", videoId: null },
    { mechanism: "extract", outcome: "skipped" as const, reason: "extract_spacing", reasonLabel: "espacement des extraits", videoId: "x" },
  ];

  it("counts why cinematic turns stayed without video, extracts apart", () => {
    expect(cinematicBlockReasons(turns)).toEqual({ turns: 4, played: 1, reasons: [
      { reason: "cinematic_cooldown", label: "espacement trop court", count: 2 },
      { reason: "overlay_selection_weak_link", label: "lien trop faible", count: 1 },
    ] });
    expect(perCinematicDecisions(turns).get("v1")).toEqual({ played: 1, setAside: [{ reason: "overlay_selection_weak_link", label: "lien trop faible", count: 1 }] });
    expect(perCinematicDecisions(turns).has("x")).toBe(false);
  });

  it("reads the tester from the rater, the call or the sandbox", () => {
    expect(testerOf({ rater: ROMED, session_id: "x" }, context)).toBe("Romed");
    expect(testerOf({ rater: null, session_id: SESSIONS.a }, context)).toBe("Ulrich");
    expect(testerOf({ rater: null, session_id: "y" }, { sessions: new Map([["y", { title: "", environment: "sandbox-benoit", startedAt: null }]]), people: new Map() })).toBe("Benoit");
  });

  it("an unreadable annotations file gives none", () => {
    expect(parseAnnotations("{oops")).toEqual({});
    expect(Object.keys(annotations).length).toBeGreaterThanOrEqual(9);
  });
});

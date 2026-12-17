import { describe, expect, it, vi } from "vitest";
import {
  buildAdminComment,
  buildAdminMissed,
  buildAdminRating,
  buildValidatedVersion,
  cinematicWorkCsv,
  cinematicWorkList,
  emptyStructure,
  estimateStructuring,
  feedbackItems,
  generateStructuredDrafts,
  loadFeedbackBoard,
  missingWorkCsv,
  missingWorkList,
  normalizeStructure,
  parseStructuredDraft,
  productionMarkdown,
  showingRatings,
  splitExtractRows,
  toCsv,
  type FeedbackRecord,
  type StructuredFeedback,
} from "@/services/cinematicFeedbackBoard";

let seq = 0;
function row(patch: Partial<FeedbackRecord>): FeedbackRecord {
  seq += 1;
  return {
    id: `r${String(seq).padStart(3, "0")}`,
    session_id: "s1",
    turn_index: 1,
    turn_id: null,
    video_id: null,
    source: "live",
    kind: "rating",
    score: null,
    video_position_ms: null,
    reply_excerpt: null,
    user_excerpt: null,
    comment_text: null,
    structured: null,
    created_at: `2026-12-11T06:${String(seq % 60).padStart(2, "0")}:00Z`,
    ...patch,
  };
}

function structure(patch: Partial<StructuredFeedback> = {}): StructuredFeedback {
  return { ...emptyStructure({ kind: "comment", structured: null }), ...patch };
}

const titles = new Map([["v1", "Max sous l'abri"], ["v2", "Emma au chalet"], ["v3", "La voiture"]]);

describe("ratings", () => {
  it("keeps film extracts apart from cinematics, by catalogue or by the row itself", () => {
    const rows = [
      row({ video_id: "v1", score: 5 }),
      row({ video_id: "v2", score: 1, source: "admin" }),
      row({ video_id: "gone", score: 0, structured: { presentation: "overlay", nature: "extract" } as never }),
      row({ kind: "missed", video_id: null }),
    ];
    const split = splitExtractRows(rows, [{ id: "v1", nature: "transformed" }, { id: "v2", nature: "extract" }]);
    expect(split.extracts.map((entry) => entry.video_id)).toEqual(["v2", "gone"]);
    expect(split.cinematics.map((entry) => entry.video_id)).toEqual(["v1", null]);
  });

  it("keeps one score per session and video, the latest wins, live or after the call", () => {
    const rows = [
      row({ video_id: "v1", score: 5, created_at: "2026-12-11T06:00:00Z" }),
      row({ video_id: "v1", score: 2, created_at: "2026-12-11T06:01:00Z" }),
      row({ video_id: "v1", score: 1, source: "admin", created_at: "2026-12-11T07:00:00Z" }),
      row({ session_id: "s2", video_id: "v1", score: 4 }),
    ];
    const ratings = showingRatings(rows);
    expect(ratings.get("s1:v1")?.score).toBe(1);
    expect(ratings.get("s2:v1")?.score).toBe(4);
    expect(ratings.size).toBe(2);
  });

  it("averages per cinematic and counts zeros; a 0 or a low average puts it in « à refaire »", () => {
    const rows = [
      row({ session_id: "a", video_id: "v1", score: 5 }),
      row({ session_id: "b", video_id: "v1", score: 0 }),
      row({ session_id: "c", video_id: "v1", score: 4 }),
      row({ session_id: "a", video_id: "v2", score: 5 }),
      row({ session_id: "b", video_id: "v2", score: 4 }),
      row({ session_id: "a", video_id: "v3", score: 2 }),
    ];
    const list = cinematicWorkList(rows, titles);
    const byId = new Map(list.map((entry) => [entry.videoId, entry]));
    expect(byId.get("v1")).toMatchObject({ ratings: 3, average: 3, zeros: 1, redo: true, title: "Max sous l'abri" });
    expect(byId.get("v2")).toMatchObject({ ratings: 2, average: 4.5, zeros: 0, redo: false });
    expect(byId.get("v3")).toMatchObject({ average: 2, redo: true });
    expect(list.map((entry) => entry.videoId)).toEqual(["v3", "v1", "v2"]);
  });

  it("groups validated change requests and keeps unstructured comments apart", () => {
    const comment = row({ kind: "comment", video_id: "v2", comment_text: "trop tôt dans l'histoire" });
    const other = row({ kind: "comment", video_id: "v2", comment_text: "cadrage serré" });
    const version = row(buildValidatedVersion({
      original: other,
      structure: structure({ type: "redo", fails: "trop serré", changes: { prompt: "", acting: "", framing: "plan large", duration: "", sound: "" } }),
      origin: "manual",
    }) as unknown as Partial<FeedbackRecord>);
    const entry = cinematicWorkList([comment, other, version], titles)[0];
    expect(entry).toMatchObject({ videoId: "v2", comments: 2, redo: true, fails: ["trop serré"], unstructured: ["trop tôt dans l'histoire"] });
    expect(entry.changes.framing).toEqual(["plan large"]);
  });
});

describe("admin rows", () => {
  const target = { sessionId: "s1", turnIndex: 3, turnId: "t3", videoId: "v1", replyExcerpt: "réplique", userExcerpt: "question" };
  it("appends ratings, comments and missed moments as source admin", () => {
    expect(buildAdminRating(target, 4)).toMatchObject({ source: "admin", kind: "rating", score: 4, video_id: "v1" });
    expect(buildAdminRating(target, 7)).toBeNull();
    expect(buildAdminRating({ ...target, videoId: null }, 3)).toBeNull();
    expect(buildAdminComment(target, "  ")).toBeNull();
    expect(buildAdminComment(target, " trop  long ")).toMatchObject({ kind: "comment", comment_text: "trop long", source: "admin" });
    expect(buildAdminMissed(target, "")).toMatchObject({ kind: "missed", video_id: null, comment_text: null, source: "admin" });
  });
});

describe("validated versions", () => {
  it("never modifies the original row and points back at it", () => {
    const original = Object.freeze(row({
      kind: "missed", comment_text: "le thermos dans la voiture", reply_excerpt: "Le thermos", structured: Object.freeze({ kind: "missed_here" }),
    }));
    const snapshot = JSON.stringify(original);
    const version = buildValidatedVersion({ original, structure: structure({ type: "missing" }), text: "le thermos", origin: "llm_draft", model: "m" });
    expect(JSON.stringify(original)).toBe(snapshot);
    expect(version).toMatchObject({
      source: "admin", kind: "missed", video_id: null, comment_text: "le thermos", reply_excerpt: "Le thermos",
      structured: { source_id: original.id, kind: "missed_here", structured_by: "llm_draft", model: "m" },
    });
    expect(version).not.toHaveProperty("id");
  });

  it("a correction of a version still points at the first original", () => {
    const original = row({ kind: "comment", video_id: "v1", comment_text: "x" });
    const first = { ...row({}), ...buildValidatedVersion({ original, structure: structure(), origin: "manual" }) } as FeedbackRecord;
    const second = buildValidatedVersion({ original: first, structure: structure({ type: "good" }), origin: "manual" });
    expect(second.structured?.source_id).toBe(original.id);
  });

  it("refuses an invalid structure rather than writing it", () => {
    const original = row({ kind: "comment", comment_text: "x" });
    expect(() => buildValidatedVersion({ original, structure: { type: "bogus" } as unknown as StructuredFeedback, origin: "manual" })).toThrow();
  });

  it("shows each comment once, with its latest validated version", () => {
    const original = row({ kind: "comment", video_id: "v1", comment_text: "dictée brute" });
    const v1 = { ...row({ created_at: "2026-12-11T08:00:00Z" }), ...buildValidatedVersion({ original, structure: structure({ type: "improve" }), origin: "manual" }) } as FeedbackRecord;
    const v2 = { ...row({ created_at: "2026-12-11T09:00:00Z" }), ...buildValidatedVersion({ original, structure: structure({ type: "redo" }), text: "corrigée", origin: "manual" }) } as FeedbackRecord;
    const items = feedbackItems([original, v1, v2]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ text: "corrigée", structure: { type: "redo" } });
    expect(items[0].original.id).toBe(original.id);
  });
});

describe("LLM drafts", () => {
  it("parses a strict answer and rejects anything else", () => {
    expect(parseStructuredDraft("not json")).toBeNull();
    expect(parseStructuredDraft(JSON.stringify({ type: "nope" }))).toBeNull();
    const parsed = parseStructuredDraft("```json\n" + JSON.stringify({ type: "missing", works: "", fails: "", changes: {}, missing: { scene: "la nuit, la neige" } }) + "\n```");
    expect(parsed?.missing.scene).toBe("la nuit, la neige");
    expect(normalizeStructure(parsed)?.changes.prompt).toBe("");
  });

  it("estimates the cost before any call and refuses empty or oversized requests", () => {
    expect(estimateStructuring([]).allowed).toBe(false);
    const items = feedbackItems([row({ kind: "comment", comment_text: "un commentaire" })]);
    const estimate = estimateStructuring(items);
    expect(estimate).toMatchObject({ items: 1, calls: 1, allowed: true });
    expect(estimate.costUsd).toBeGreaterThan(0);
    expect(estimate.costUsd).toBeLessThan(0.01);
  });

  it("only returns drafts: it never writes, even when the model answers", async () => {
    const llm = vi.fn(async () => JSON.stringify({ type: "redo", works: "", fails: "hors moment", changes: {}, missing: {} }));
    const items = feedbackItems([row({ kind: "comment", video_id: "v1", comment_text: "pas là" })]);
    const drafts = await generateStructuredDrafts(items, titles, llm as never);
    expect(drafts[0]).toMatchObject({ error: null, structure: { type: "redo", fails: "hors moment" } });
    expect(llm).toHaveBeenCalledTimes(1);
    const [messages, options] = llm.mock.calls[0] as unknown as [{ content: string }[], { feature_key: string }];
    expect(options.feature_key).toBe("cinematic_feedback_structuring");
    expect(messages[1].content).toContain("Max sous l'abri");
  });

  it("marks an unusable answer instead of inventing a structure", async () => {
    const items = feedbackItems([row({ kind: "comment", comment_text: "x" })]);
    const drafts = await generateStructuredDrafts(items, titles, (async () => "{}") as never);
    expect(drafts[0]).toMatchObject({ structure: null, error: "réponse illisible" });
  });
});

describe("missing cinematics to produce", () => {
  it("groups missed moments that describe the same scene, keeps others apart", () => {
    const rows = [
      row({ kind: "missed", comment_text: "Rajouter ici la séquence avec le thermos dans la voiture, la porte qui s'ouvre" }),
      row({ kind: "missed", session_id: "s2", comment_text: "Il manquait le thermos trouvé dans la vieille voiture" }),
      row({ kind: "missed", comment_text: "Une ambiance abstraite : la nuit, la neige, l'arrivée au chalet" }),
      row({ kind: "missed", comment_text: "" , source: "admin" }),
    ];
    const groups = missingWorkList(rows);
    expect(groups[0].occurrences).toHaveLength(2);
    expect(groups[0].occurrences.map((occurrence) => occurrence.sessionId).sort()).toEqual(["s1", "s2"]);
    expect(groups).toHaveLength(3);
  });

  it("never merges two turns of one call: the collapsed shelter is not the scene in front of the chalet (lot 1)", () => {
    const groups = missingWorkList([
      row({ kind: "missed", turn_index: 4, comment_text: "Alors là, il manque là clairement la la vidéo avec le personnage sous l'abri effondré, là, ça aurait dû être présenté. Là, ça manque." }),
      row({ kind: "missed", turn_index: 13, comment_text: "Bien là, il manque clairement la vidéo une vidéo de, il manque clairement une vidéo de, de cette de ce moment-là." }),
    ]);
    expect(groups).toHaveLength(2);
  });

  it("joins two calls asking for the same place both characters spoke of", () => {
    const groups = missingWorkList([
      row({ kind: "missed", session_id: "s1", comment_text: "il faut produire des vidéos de ce qui s'est passé dans l'hôtel", reply_excerpt: "À l'hôtel, le parking était vide." }),
      row({ kind: "missed", session_id: "s2", comment_text: "des actions passées à l'hôtel, onirique, en boucle", reply_excerpt: "À l'hôtel, il n'y avait personne." }),
    ]);
    expect(groups).toHaveLength(1);
  });

  it("a person both characters name is not enough to join two scenes", () => {
    const groups = missingWorkList([
      row({ kind: "missed", session_id: "s1", comment_text: "Il faut illustrer avec une vidéo de Peter, que bien, puis présenter", reply_excerpt: "Peter était derrière la porte, puis Anne l'a détaché." }),
      row({ kind: "missed", session_id: "s2", comment_text: "ce serait bien, puis quand Peter raconte trop les choses en vrac", reply_excerpt: "Puis Peter a été tué par Agotha." }),
    ]);
    expect(groups).toHaveLength(2);
  });

  it("a single shared word never merges two scenes", () => {
    const groups = missingWorkList([
      row({ kind: "missed", comment_text: "la neige devant le chalet" }),
      row({ kind: "missed", comment_text: "Peter mort dans la neige" }),
    ]);
    expect(groups).toHaveLength(2);
  });

  it("prefers the validated scene to compare and to name the group", () => {
    const a = row({ kind: "missed", comment_text: "euh là il faudrait quelque chose" });
    const b = row({ kind: "missed", comment_text: "pareil ici" });
    const scene = { scene: "arrivée nocturne au chalet sous la neige", characters: "", place: "chalet", film_moment: "début", emotion: "inquiétude", dialogue_line: "" };
    const va = { ...row({}), ...buildValidatedVersion({ original: a, structure: structure({ type: "missing", missing: scene }), origin: "manual" }) } as FeedbackRecord;
    const vb = { ...row({}), ...buildValidatedVersion({ original: b, structure: structure({ type: "missing", missing: { ...scene, scene: "arrivée au chalet, nuit et neige" } }), origin: "manual" }) } as FeedbackRecord;
    const groups = missingWorkList([a, b, va, vb]);
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("arrivée nocturne au chalet sous la neige");
    expect(groups[0].fields.emotion).toEqual(["inquiétude"]);
  });
});

describe("exports", () => {
  it("escapes CSV cells with ; separators", () => {
    expect(toCsv(["a", "b"], [["x;y", 'il dit "non"'], [null, 3]])).toBe('a;b\n"x;y";"il dit ""non"""\n;3');
  });

  it("writes both lists in CSV and Markdown", () => {
    const rows = [
      row({ session_id: "a", video_id: "v1", score: 0 }),
      row({ session_id: "a", video_id: "v2", score: 5 }),
      row({ kind: "missed", comment_text: "le thermos dans la voiture" }),
    ];
    const cinematics = cinematicWorkList(rows, titles);
    const missing = missingWorkList(rows);
    const csv = cinematicWorkCsv(cinematics);
    expect(csv.split("\n")[0]).toContain("Note moyenne");
    expect(csv).toContain("Max sous l'abri;oui;0,0;1;1");
    expect(missingWorkCsv(missing, new Map([["s1", "Appel du 11"]]))).toContain("Appel du 11");
    const markdown = productionMarkdown({ cinematics, missing, sessionTitles: new Map([["s1", "Appel du 11"]]), generatedAt: new Date("2026-12-11T10:00:00Z"), periodLabel: "30 derniers jours" });
    expect(markdown).toContain("## À refaire");
    expect(markdown).toContain("### Max sous l'abri");
    expect(markdown).toContain("| Emma au chalet | 5,0 | 1 | 0 |");
    expect(markdown).toContain("## À produire");
    expect(markdown).toContain("Appel du 11, tour 1 : « le thermos dans la voiture »");
  });
});

describe("loading", () => {
  it("reads rows, session titles and environments, video titles", async () => {
    const board = await loadFeedbackBoard({
      sinceDays: 30,
      now: new Date("2026-12-11T12:00:00Z"),
      reader: {
        feedback: async (since) => {
          expect(since).toBe("2026-11-11T12:00:00.000Z");
          return { data: [row({ session_id: "s9", video_id: "v1", score: 4 })], error: null };
        },
        sessions: async () => ({ data: [{ id: "s9", environment_id: "sandbox-ulrich", started_at: "2026-12-11T06:52:00Z", name: null, personnage_appele: "max", started_by_user_id: "u1" }], error: null }),
        videos: async () => ({ data: [{ id: "v1", title: "Max sous l'abri", characters: ["max"], nature: "transformed" }, { id: "x1", title: "Max tue un protogyne à l'hôtel", characters: ["max"], nature: "extract" }], error: null }),
        people: async () => ({ data: [{ user_id: "u1", display_name: "Ulrich" }], error: null }),
      },
    });
    expect(board.error).toBeNull();
    expect(board.sessions.get("s9")).toMatchObject({ environment: "sandbox-ulrich", character: "max", startedBy: "u1" });
    expect(board.people?.get("u1")).toBe("Ulrich");
    expect(board.videos?.map((video) => video.id)).toEqual(["v1"]);
    expect(board.titles.get("x1")).toBe("Max tue un protogyne à l'hôtel");
    expect(board.titles.get("v1")).toBe("Max sous l'abri");
  });

  it("accepts query builders that are thenables without .catch (as Supabase's are)", async () => {
    const thenable = <T,>(value: T) => ({ then: (resolve: (v: T) => unknown) => resolve(value) }) as unknown as Promise<T>;
    const board = await loadFeedbackBoard({
      sinceDays: 7,
      reader: {
        feedback: () => thenable({ data: [row({ session_id: "s9", video_id: "v1", score: 4 })], error: null }),
        sessions: () => thenable({ data: [{ id: "s9", environment_id: "sandbox-ulrich" }], error: null }),
        videos: () => { throw new Error("réseau"); },
      },
    });
    expect(board.error).toBeNull();
    expect(board.sessions.get("s9")?.environment).toBe("sandbox-ulrich");
    expect(board.titles.size).toBe(0);
  });

  it("reports a read error and zero rows", async () => {
    const failed = await loadFeedbackBoard({ sinceDays: 7, reader: { feedback: async () => ({ data: null, error: { message: "refusé" } }), sessions: vi.fn(), videos: vi.fn() } });
    expect(failed.error).toBe("refusé");
    const empty = await loadFeedbackBoard({ sinceDays: 7, reader: { feedback: async () => ({ data: [], error: null }), sessions: vi.fn(), videos: async () => ({ data: [], error: null }) } });
    expect(empty.zeroRows).toBe(true);
  });
});

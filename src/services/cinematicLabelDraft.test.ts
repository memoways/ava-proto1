import { describe, expect, it } from "vitest";
import {
  buildLabelDraftMessages,
  characterBlocks,
  draftVocabulary,
  feedbackNotes,
  parseLabelDraft,
  renderLabelDraft,
  PROPOSED_LABELS,
} from "./cinematicLabelDraft";

const published = { themes: ["famille", "secrets", "mort"], emotions: [], stakes: [], on_screen: [] };
const vocabulary = draftVocabulary(published);
const video = {
  id: "v1", notionId: "42462322-e595-8123-ab9c-dbf896190a72", title: "Max | devant le feu", characters: ["max"],
  themes: ["secrets"], context: "", description: "", aiDescription: "Un homme près du feu.",
};

describe("draftVocabulary", () => {
  it("proposes a list only for the fields Notion does not publish", () => {
    expect(vocabulary.proposed).toEqual(["emotions", "stakes", "on_screen"]);
    expect(vocabulary.lists.themes).toEqual(published.themes);
    expect(vocabulary.lists.emotions).toEqual(PROPOSED_LABELS.emotions);
    expect(draftVocabulary({ ...published, emotions: ["joie"] }).lists.emotions).toEqual(["joie"]);
  });

  it("never invents themes", () => {
    expect(draftVocabulary(null).lists.themes).toEqual([]);
  });
});

describe("parseLabelDraft", () => {
  it("keeps listed values, the team themes, and reports the rest apart", () => {
    const answer = '```json\n{"themes":["Famille","exil"],"emotions":["PEUR","nostalgie"],"stakes":[],"on_screen":["max"],"missing":[{"field":"emotions","value":"Nostalgie"},{"field":"stakes","value":"fuir"},{"field":"themes","value":"mort"}]}\n```';
    const draft = parseLabelDraft(answer, vocabulary, video.themes)!;
    expect(draft.labels).toEqual({ themes: ["secrets", "famille"], emotions: ["peur"], stakes: [], on_screen: ["Max"] });
    expect(draft.missing.map((item) => `${item.field}:${item.value.toLowerCase()}`)).toEqual(["themes:exil", "emotions:nostalgie", "stakes:fuir"]);
  });

  it("caps each list and rejects an unreadable answer", () => {
    const draft = parseLabelDraft(JSON.stringify({ stakes: PROPOSED_LABELS.stakes }), vocabulary, [])!;
    expect(draft.labels.stakes).toHaveLength(2);
    expect(parseLabelDraft("désolé", vocabulary, [])).toBeNull();
    expect(parseLabelDraft("{oops}", vocabulary, [])).toBeNull();
  });
});

describe("feedback and character blocks", () => {
  it("attaches ratings, comments and annotated missed moments to the video", () => {
    const base = { score: null, comment_text: null, user_excerpt: "question", reply_excerpt: "réponse" };
    const notes = feedbackNotes([
      { ...base, id: "a", video_id: "v1", kind: "rating", score: 0 },
      { ...base, id: "b", video_id: null, kind: "missed" },
      { ...base, id: "c", video_id: null, kind: "missed" },
    ], { b: { expectedVideoIds: ["v2"] } });
    expect(notes.map((note) => note.videoId)).toEqual(["v1", "v2"]);
    expect(notes[0].note).toContain("note 0/5");
    const user = buildLabelDraftMessages(video, vocabulary, [notes[0].note])[1].content;
    expect(user).toContain("note 0/5");
    expect(user).toContain("Thèmes déjà posés par l'équipe : secrets");
  });

  it("reports a wanted video the Personnage field keeps out of the call", () => {
    const cases = [
      { id: "s:1", character: "max", expected: [], missed: { expectedVideoIds: ["emma", "both"] } },
      { id: "s:2", character: "max", expected: ["emma"], missed: null },
    ];
    expect(characterBlocks(cases, [{ id: "emma", characters: ["emma"] }, { id: "both", characters: ["max", "emma"] }]))
      .toEqual([{ videoId: "emma", characters: ["emma"], caller: "max", turns: ["s:1", "s:2"] }]);
  });
});

describe("renderLabelDraft", () => {
  it("marks added themes, proposed lists and rows without an answer, without breaking the table", () => {
    const markdown = renderLabelDraft({
      date: "2026-12-11T00:00:00Z", code: "abc", model: "m", costUsd: 0.01, vocabulary, blocks: [],
      entries: [
        { video, draft: parseLabelDraft('{"themes":["famille"],"emotions":["peur"]}', vocabulary, video.themes) },
        { video: { ...video, id: "v2", notionId: null, title: "Sans réponse", themes: [] }, draft: null },
      ],
    });
    expect(markdown).toContain("[Max / devant le feu](https://app.notion.com/p/42462322e5958123ab9cdbf896190a72)");
    expect(markdown).toContain("| secrets, + famille | peur | — | — | |");
    expect(markdown).toContain("**(sans réponse)**");
    expect(markdown).toContain("**Émotions** (**proposé**, absent de Notion)");
  });
});

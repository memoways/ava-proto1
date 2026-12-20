import { describe, expect, it } from "vitest";
import { indexQuestionnaireRows, notionPageTitle, withPeopleNames } from "../../supabase/functions/_shared/questionnaireNotionIndex";

const page = (id: string, sessionId: string, extra: Record<string, unknown> = {}) => ({
  id,
  url: `https://www.notion.so/${id}`,
  properties: {
    Nom: { type: "title", title: [{ plain_text: "19.12.2026 · " }, { plain_text: sessionId }] },
    "Session ID": { type: "rich_text", rich_text: [{ plain_text: sessionId }] },
    "Statut questionnaire": { type: "select", select: { name: "Complété" } },
    "🤼 People": { type: "relation", relation: [{ id: "person-1" }] },
  },
  ...extra,
});

describe("questionnaire Notion index", () => {
  it("keeps one row per session, skips archived, trashed and session-less rows", () => {
    const rows = indexQuestionnaireRows([
      page("p1", "s1"),
      page("p2", "s1"),
      page("p3", "s2", { archived: true }),
      page("p4", "s3", { in_trash: true }),
      { id: "p5", properties: { Nom: { type: "title", title: [{ plain_text: "vide" }] } } },
    ]);
    expect(rows).toEqual([{ sessionId: "s1", pageId: "p1", url: "https://www.notion.so/p1", title: "19.12.2026 · s1", status: "Complété", peopleIds: ["person-1"], people: [] }]);
  });

  it("puts the People names on the rows", () => {
    const rows = withPeopleNames(indexQuestionnaireRows([page("p1", "s1")]), new Map([["person-1", "Danli Zhou"]]));
    expect(rows[0].people).toEqual(["Danli Zhou"]);
    expect(notionPageTitle({ properties: { Name: { type: "title", title: [{ plain_text: "Danli" }] } } })).toBe("Danli");
  });
});

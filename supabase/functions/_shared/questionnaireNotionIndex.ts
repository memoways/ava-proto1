/**
 * Pure reading of the Notion base « Questionnaire AVA » for the admin list (Notion → app).
 * Kept free of Deno/network code so Vitest covers it. The function
 * `questionnaire-notion-index` only fetches pages and passes them here.
 *
 * Notion is the reference for which questionnaires are shown: a row deleted in
 * Notion hides the questionnaire in the app (decision of Ulrich, 20 December 2026);
 * nothing is deleted in the database.
 */

export interface NotionIndexEntry {
  sessionId: string;
  pageId: string;
  url: string;
  title: string;
  status: string | null;
  /** Page IDs of the related « 🤼 People » rows, in Notion order. */
  peopleIds: string[];
  /** Their names, filled once the People pages are read. */
  people: string[];
}

type NotionValue = {
  type?: string;
  title?: Array<{ plain_text?: string }>;
  rich_text?: Array<{ plain_text?: string }>;
  select?: { name?: string } | null;
  relation?: Array<{ id?: string }>;
};

export interface NotionPageLike {
  id?: string;
  url?: string;
  archived?: boolean;
  in_trash?: boolean;
  properties?: Record<string, NotionValue>;
}

const plain = (parts: Array<{ plain_text?: string }> | undefined) => (parts ?? []).map((part) => part.plain_text ?? "").join("").trim();

/** The page's title, whatever the title column is called. */
export function notionPageTitle(page: NotionPageLike): string {
  for (const value of Object.values(page.properties ?? {})) {
    if (value?.type === "title" || Array.isArray(value?.title)) return plain(value.title);
  }
  return "";
}

/** One row of the base, or null when it is archived, in the trash or has no session ID. */
export function parseQuestionnaireRow(page: NotionPageLike): NotionIndexEntry | null {
  if (!page.id || page.archived || page.in_trash) return null;
  const props = page.properties ?? {};
  const sessionId = plain(props["Session ID"]?.rich_text);
  if (!sessionId) return null;
  const peopleIds = (props["🤼 People"]?.relation ?? []).map((item) => item.id ?? "").filter(Boolean);
  return {
    sessionId,
    pageId: page.id,
    url: page.url ?? `https://www.notion.so/${page.id.replace(/-/g, "")}`,
    title: notionPageTitle(page),
    status: props["Statut questionnaire"]?.select?.name ?? null,
    peopleIds,
    people: [],
  };
}

/** Rows of every page; when two rows carry the same session, the first one (oldest) wins. */
export function indexQuestionnaireRows(pages: readonly NotionPageLike[]): NotionIndexEntry[] {
  const seen = new Set<string>();
  const rows: NotionIndexEntry[] = [];
  for (const page of pages) {
    const row = parseQuestionnaireRow(page);
    if (!row || seen.has(row.sessionId)) continue;
    seen.add(row.sessionId);
    rows.push(row);
  }
  return rows;
}

/** Puts the People names (page ID → title) on each row; unknown IDs are left out. */
export function withPeopleNames(rows: readonly NotionIndexEntry[], names: ReadonlyMap<string, string>): NotionIndexEntry[] {
  return rows.map((row) => ({
    ...row,
    people: row.peopleIds.map((id) => names.get(id) ?? "").filter(Boolean),
  }));
}

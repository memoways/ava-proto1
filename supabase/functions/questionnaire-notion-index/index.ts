/**
 * Admin only, read only: the rows of the Notion base « Questionnaire AVA » (session ID, title,
 * status, link and the names of the related « 🤼 People »). Admin › Données › Questionnaires reads
 * it at each refresh so a row edited or deleted in Notion shows in the app. Nothing is written,
 * in Notion or in the database. A separate function on purpose: an older `sync-questionnaire`
 * receiving an unknown action would create an empty Notion row.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireAdmin } from "../_shared/adminAuth.ts";
import {
  indexQuestionnaireRows,
  notionPageTitle,
  type NotionPageLike,
  withPeopleNames,
} from "../_shared/questionnaireNotionIndex.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const NOTION_DATABASE_ID = "31d62322e595804795cbca5bf679d053";
const MAX_PAGES = 20;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function notionHeaders() {
  return {
    "Authorization": `Bearer ${Deno.env.get("NOTION_API_KEY") ?? ""}`,
    "Content-Type": "application/json",
    "Notion-Version": "2022-06-28",
  };
}

async function allRows(): Promise<NotionPageLike[]> {
  const pages: NotionPageLike[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const res = await fetch(`https://api.notion.com/v1/databases/${NOTION_DATABASE_ID}/query`, {
      method: "POST",
      headers: notionHeaders(),
      body: JSON.stringify({
        page_size: 100,
        sorts: [{ timestamp: "created_time", direction: "ascending" }],
        ...(cursor ? { start_cursor: cursor } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Notion query failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    pages.push(...(data.results ?? []));
    if (!data.has_more || !data.next_cursor) break;
    cursor = data.next_cursor;
  }
  return pages;
}

/** People page ID → name. A page that cannot be read is left out (the app falls back to the tester label). */
async function peopleNames(ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  await Promise.all([...new Set(ids)].map(async (id) => {
    try {
      const res = await fetch(`https://api.notion.com/v1/pages/${id}`, { headers: notionHeaders() });
      if (!res.ok) return;
      const title = notionPageTitle(await res.json());
      if (title) names.set(id, title);
    } catch (error) {
      console.warn("[questionnaire-notion-index] People page unreadable:", id, String(error));
    }
  }));
  return names;
}

serve(withHttpSurface("questionnaire-notion-index", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const auth = await requireAdmin(req, corsHeaders);
  if (!auth.ok) return auth.response!;
  try {
    const rows = indexQuestionnaireRows(await allRows());
    const names = await peopleNames(rows.flatMap((row) => row.peopleIds));
    return json({ success: true, read_at: new Date().toISOString(), rows: withPeopleNames(rows, names) });
  } catch (error) {
    console.error("[questionnaire-notion-index]", error);
    return json({ success: false, error: String(error) }, 502);
  }
}));

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { enforceGameRequest } from "../_shared/gameRequestGuard.ts";
import {
  buildQuestionnaireProps,
  isProgressiveQuestionnaire,
  type NotionSchemaProperty,
  notionPropertyId,
  questionnaireSessionId,
  resolveNotionProperties,
  type SyncQuestionnairePayload,
} from "../_shared/questionnaireNotionProps.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const NOTION_API_KEY = Deno.env.get("NOTION_API_KEY")!;
const NOTION_DATABASE_ID = "31d62322e595804795cbca5bf679d053";
const NOTION_HEADERS = {
  "Authorization": `Bearer ${NOTION_API_KEY}`,
  "Content-Type": "application/json",
  "Notion-Version": "2022-06-28",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

/** Live schema: every column with its property ID (null if unreadable). */
async function fetchDatabaseSchema(): Promise<NotionSchemaProperty[] | null> {
  const res = await fetch(`https://api.notion.com/v1/databases/${NOTION_DATABASE_ID}`, { headers: NOTION_HEADERS });
  if (!res.ok) {
    console.warn("[Notion] Could not fetch DB schema, sending props by known ID or name:", await res.text());
    return null;
  }
  const data = await res.json();
  return Object.entries(data.properties || {}).map(([name, property]) => ({
    id: String((property as { id?: string }).id ?? name),
    name,
  }));
}

interface ExistingRow {
  id: string;
  status: string | null;
}

/** The row already created for this session, if any (progressive save). */
async function findRowBySessionId(sessionId: string, schema: NotionSchemaProperty[] | null): Promise<ExistingRow | null> {
  const sessionProperty = (schema && notionPropertyId("Session ID", schema)) || "Session ID";
  const statusId = schema ? notionPropertyId("Statut questionnaire", schema) : null;
  const res = await fetch(`https://api.notion.com/v1/databases/${NOTION_DATABASE_ID}/query`, {
    method: "POST",
    headers: NOTION_HEADERS,
    body: JSON.stringify({
      filter: { property: sessionProperty, rich_text: { equals: sessionId } },
      sorts: [{ timestamp: "created_time", direction: "ascending" }],
      page_size: 1,
    }),
  });
  if (!res.ok) throw new Error(`query failed: ${await res.text()}`);
  const data = await res.json();
  const page = data.results?.[0];
  if (!page?.id) return null;
  // Page properties come keyed by name: find the status column by its ID.
  const values = Object.entries(page.properties || {}) as [string, { id?: string; select?: { name?: string } }][];
  const status = values.find(([name, value]) => (statusId ? value.id === statusId : name === "Statut questionnaire"))?.[1];
  return { id: page.id, status: status?.select?.name ?? null };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const payload = await req.json() as SyncQuestionnairePayload;
    const sessionId = questionnaireSessionId(payload);
    const denied = await enforceGameRequest(req, "sync-questionnaire", corsHeaders, sessionId);
    if (denied) return denied;
    const version = payload?.questionnaire?.version;
    const allProps = buildQuestionnaireProps(payload);

    // Values keyed by property ID (a renamed column keeps its values);
    // columns absent from the base are skipped.
    const schema = await fetchDatabaseSchema();
    const { properties: props, skipped, ids: property_ids } = resolveNotionProperties(allProps, schema);
    if (skipped.length) console.warn("[Notion] Skipped missing props:", skipped);

    // conversational-v2: one row per session, created at the opening and
    // updated after each answer. A late « En cours » update never reopens a
    // row already marked « Complété ».
    if (isProgressiveQuestionnaire(payload)) {
      if (!sessionId) return json({ error: "sessionId required" }, 400);
      const row = await findRowBySessionId(sessionId, schema);
      const incomingCompleted = payload.questionnaire?.status === "completed";
      if (row) {
        if (row.status === "Complété" && !incomingCompleted) {
          return json({ success: true, notionPageId: row.id, version, skipped_update: "already_completed" });
        }
        const res = await fetch(`https://api.notion.com/v1/pages/${row.id}`, {
          method: "PATCH",
          headers: NOTION_HEADERS,
          body: JSON.stringify({ properties: props }),
        });
        if (!res.ok) {
          const err = await res.text();
          console.error("[Notion] Failed to update page:", err);
          return json({ error: err, skipped_props: skipped }, 500);
        }
        console.log(`[Notion] Questionnaire updated (version=${version}, status=${payload.questionnaire?.status}):`, row.id);
        return json({ success: true, notionPageId: row.id, version, created: false, skipped_props: skipped, property_ids });
      }
    }

    const res = await fetch("https://api.notion.com/v1/pages", {
      method: "POST",
      headers: NOTION_HEADERS,
      body: JSON.stringify({ parent: { database_id: NOTION_DATABASE_ID }, properties: props }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("[Notion] Failed to create page:", err);
      return json({ error: err, skipped_props: skipped }, 500);
    }

    const data = await res.json();
    console.log(`[Notion] Questionnaire synced (version=${version || "legacy"}):`, data.id);
    return json({ success: true, notionPageId: data.id, version: version || "legacy", created: true, skipped_props: skipped, property_ids });
  } catch (error) {
    console.error("[Notion] Error:", error);
    return json({ error: String(error) }, 500);
  }
});

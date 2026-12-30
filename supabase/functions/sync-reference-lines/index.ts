import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAdmin } from "../_shared/adminAuth.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";
import { CHARACTER_KEYS } from "../_shared/characterKeys.ts";
import { planReferenceSync, REFERENCE_LINES_DATABASE_ID, type NotionReferencePage } from "../_shared/referenceLinesSync.ts";

/**
 * Reference lines, lot 4 — copies the ticked and filled lines of Notion to `character_reference_lines`, for the
 * requested environment only. Notion is only read (the POST below is its query call). Admin only.
 */
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function readBase(key: string): Promise<NotionReferencePage[]> {
  const pages: NotionReferencePage[] = [];
  let cursor: string | undefined;
  do {
    const response = await fetch(`https://api.notion.com/v1/databases/${REFERENCE_LINES_DATABASE_ID}/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Notion-Version": "2022-06-28" },
      body: JSON.stringify({ start_cursor: cursor, page_size: 100 }),
    });
    if (!response.ok) throw new Error(`Lecture Notion refusée (${response.status}) : rien n'a été changé`);
    const data = await response.json();
    pages.push(...(data.results ?? []));
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return pages;
}

serve(withHttpSurface("sync-reference-lines", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const adminAuth = await requireAdmin(req, corsHeaders);
  if (!adminAuth.ok) return adminAuth.response!;

  try {
    const body = await req.json().catch(() => ({})) as { environment_id?: unknown };
    // Never a default: a forgotten environment must not write to production.
    if (typeof body.environment_id !== "string" || !body.environment_id) return json({ error: "environment_id is required" }, 400);
    const environment = body.environment_id;
    const notionKey = Deno.env.get("NOTION_API_KEY");
    if (!notionKey) throw new Error("NOTION_API_KEY is not configured");
    const database = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: known, error: environmentError } = await database.from("environments").select("id").eq("id", environment).maybeSingle();
    if (environmentError) throw new Error(`environments: ${environmentError.message}`);
    if (!known) return json({ error: `Unknown environment_id: ${environment}` }, 400);

    const { rows, held, unticked, empty } = await planReferenceSync(await readBase(notionKey));
    const { data: stored, error: readError } = await database.from("character_reference_lines").select("notion_page_id").eq("environment_id", environment);
    if (readError) throw new Error(`character_reference_lines: ${readError.message}`);

    // Withdrawn lines first: if the next write fails, none of them is still served.
    const kept = new Set(rows.map((row) => row.notion_page_id));
    const withdrawn = ((stored ?? []) as Array<{ notion_page_id: string }>).map((row) => row.notion_page_id).filter((id) => !kept.has(id));
    if (withdrawn.length) {
      const { error } = await database.from("character_reference_lines").delete().eq("environment_id", environment).in("notion_page_id", withdrawn);
      if (error) throw new Error(`delete character_reference_lines: ${error.message}`);
    }
    const synced_at = new Date().toISOString();
    if (rows.length) {
      const { error } = await database.from("character_reference_lines")
        .upsert(rows.map((row) => ({ ...row, environment_id: environment, synced_at })), { onConflict: "environment_id,notion_page_id" });
      if (error) throw new Error(`upsert character_reference_lines: ${error.message}`);
    }
    const count = (key: string) => rows.filter((row) => row.character_key === key).length;
    return json({ environment_id: environment, synced_at, lines: Object.fromEntries(CHARACTER_KEYS.map((key) => [key, count(key)])), removed: withdrawn.length, held, unticked, empty });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
}));

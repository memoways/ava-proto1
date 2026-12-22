// Admin-only: sends the video of one « Retenu » try to Gumlet and creates its
// « Vidéos AVA » page from the plan, status « A vérifier » (not playable).
// Writes only that new page, « ID Gumlet » on the try and « Vidéo AVA » on the plan.
// Safe to call again: a recorded asset or page is reused, never created twice.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireAdmin } from "../_shared/adminAuth.ts";
import {
  buildCinematicPage,
  DEPOSIT_TAG,
  DepositRefusal,
  type NotionRow,
  parseDepositRequest,
  readEssai,
  readPlan,
} from "../_shared/cinematicDeposit.ts";
import {
  GUMLET_WORKSPACE_ID,
  missingRequiredProperties,
  parseGumletVideo,
  VIDEOS_DATABASE_ID,
} from "../_shared/gumletImport.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const NOTION_API_URL = "https://api.notion.com/v1";
const GUMLET_API_URL = "https://api.gumlet.com/v1";
/** Stays under the request time limit; a slower asset is picked up by a second call. */
const POLL_ATTEMPTS = 18;
const POLL_INTERVAL_MS = 5000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

async function notion(path: string, key: string, init: { method?: string; body?: unknown } = {}) {
  const res = await fetch(`${NOTION_API_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28',
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!res.ok) {
    console.error('[deposit-cinematic] notion', res.status, path, (await res.text()).slice(0, 500));
    // 404 also means the integration was not given access to that base.
    throw new DepositRefusal(`notion_${res.status}`, 502);
  }
  return await res.json();
}

async function gumlet(path: string, key: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${GUMLET_API_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    console.error('[deposit-cinematic] gumlet', res.status, (await res.text()).slice(0, 500));
    if (res.status === 401 || res.status === 403) throw new DepositRefusal("gumlet_unauthorized", 502);
    throw new DepositRefusal(`gumlet_${res.status}`, 502);
  }
  return await res.json();
}

serve(withHttpSurface("deposit-cinematic", async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const auth = await requireAdmin(req, corsHeaders);
  if (!auth.ok) return auth.response!;

  let assetId = "";
  try {
    const essaiId = parseDepositRequest(await req.json().catch(() => ({})));
    if (!essaiId) return json({ error: 'invalid_essai_id' }, 400);

    const gumletKey = Deno.env.get('GUMLET_API_KEY');
    const notionKey = Deno.env.get('NOTION_API_KEY');
    if (!gumletKey) return json({ error: 'gumlet_key_missing' }, 503);
    if (!notionKey) return json({ error: 'NOTION_API_KEY is not configured' }, 500);

    const essai = readEssai(await notion(`/pages/${essaiId}`, notionKey) as NotionRow);
    const plan = readPlan(await notion(`/pages/${essai.planId}`, notionKey) as NotionRow);
    if (plan.videoPageUrl) throw new DepositRefusal("plan_already_has_video");

    // Everything that can be refused is checked before anything is uploaded.
    const database = await notion(`/databases/${VIDEOS_DATABASE_ID}`, notionKey);
    const schema = (database.properties ?? {}) as Record<string, { type?: string }>;
    const missing = missingRequiredProperties(schema);
    if (missing.length || schema["ID Gumlet"]?.type !== "rich_text") {
      return json({ error: 'notion_schema_mismatch', missing }, 409);
    }

    assetId = essai.assetId;
    if (!assetId) {
      const created = await gumlet("/video/assets", gumletKey, {
        input: essai.videoUrl,
        workspace_id: GUMLET_WORKSPACE_ID,
        format: "ABR",
        title: plan.title,
        tag: [DEPOSIT_TAG],
      });
      assetId = String(created.asset_id ?? "").toLowerCase();
      if (!/^[a-f0-9]{24}$/.test(assetId)) throw new DepositRefusal("gumlet_unexpected_response", 502);
      // Recorded at once: from here a second call resumes instead of uploading again.
      await notion(`/pages/${essaiId}`, notionKey, {
        method: "PATCH",
        body: { properties: { "ID Gumlet": { rich_text: [{ type: "text", text: { content: assetId } }] } } },
      });
    }

    let details = await gumlet(`/video/assets/${assetId}`, gumletKey);
    for (let attempt = 1; details.status !== "ready" && attempt < POLL_ATTEMPTS; attempt++) {
      if (details.status === "errored") break;
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      details = await gumlet(`/video/assets/${assetId}`, gumletKey);
    }
    if (details.status === "errored") return json({ error: 'gumlet_processing_failed', asset_id: assetId }, 502);
    if (details.status !== "ready") return json({ status: 'processing', asset_id: assetId }, 202);
    const video = parseGumletVideo(details);
    if (!video) throw new DepositRefusal("gumlet_unexpected_response", 502);

    const existing = await notion(`/databases/${VIDEOS_DATABASE_ID}/query`, notionKey, {
      method: "POST",
      body: { page_size: 1, filter: { property: "ID Gumlet", rich_text: { equals: assetId } } },
    });
    let page = existing.results?.[0];
    let skipped: string[] = [];
    if (!page) {
      const built = buildCinematicPage(video, plan, schema);
      skipped = built.skipped;
      page = await notion('/pages', notionKey, { method: "POST", body: built.page });
    }
    await notion(`/pages/${essai.planId}`, notionKey, {
      method: "PATCH",
      body: { properties: { "Vidéo AVA": { url: page.url } } },
    });
    return json({
      status: 'done',
      asset_id: assetId,
      notion_url: page.url,
      reused_page: Boolean(existing.results?.[0]),
      ignored_properties: skipped,
    });
  } catch (error) {
    const asset = assetId ? { asset_id: assetId } : {};
    if (error instanceof DepositRefusal) return json({ error: error.code, ...asset }, error.status);
    console.error('[deposit-cinematic]', error);
    return json({ error: (error as Error).message, ...asset }, 500);
  }
}));

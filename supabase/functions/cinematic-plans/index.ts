// Admin-only: reads « Plans cinématiques » and, on « Envoyer à la production », creates
// a plan from a tester feedback or adds it to one. Writes nothing else: on an existing
// plan only « Retours de conversation » changes.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireAdmin } from "../_shared/adminAuth.ts";
import { PLANS_DATABASE_ID } from "../_shared/cinematicDeposit.ts";
import {
  appendFeedback,
  buildNewPlan,
  type CinematicPlan,
  feedbackLine,
  isPlanPage,
  mentionsMoment,
  parseSendRequest,
  readPlanRow,
} from "../_shared/cinematicPlans.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const NOTION_API_URL = "https://api.notion.com/v1";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

class NotionError extends Error {}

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
    console.error('[cinematic-plans] notion', res.status, path, (await res.text()).slice(0, 500));
    throw new NotionError(`notion_${res.status}`);
  }
  return await res.json();
}

async function listPlans(key: string): Promise<CinematicPlan[]> {
  const plans: CinematicPlan[] = [];
  let cursor: string | undefined;
  do {
    const page = await notion(`/databases/${PLANS_DATABASE_ID}/query`, key, {
      method: "POST",
      body: { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) },
    });
    plans.push(...(page.results ?? []).map(readPlanRow));
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return plans;
}

serve(withHttpSurface("cinematic-plans", async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const auth = await requireAdmin(req, corsHeaders);
  if (!auth.ok) return auth.response!;

  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const key = Deno.env.get('NOTION_API_KEY');
    if (!key) return json({ error: 'NOTION_API_KEY is not configured' }, 500);

    if (body.action_name === "list") return json({ plans: await listPlans(key) });
    if (body.action_name !== "send") return json({ error: 'unknown_action' }, 400);

    const request = parseSendRequest(body);
    if (!request) return json({ error: 'invalid_request' }, 400);

    if (!request.planId) {
      // A second click, or a second admin, must not create the same plan twice.
      const known = (await listPlans(key)).find((plan) => mentionsMoment(plan.feedback, request.ref));
      if (known) return json({ status: 'already', plan: known });
      const created = await notion('/pages', key, { method: "POST", body: buildNewPlan(request) });
      return json({ status: 'created', plan: readPlanRow(created) });
    }

    const row = await notion(`/pages/${request.planId}`, key);
    if (!isPlanPage(row)) return json({ error: 'not_a_plan' }, 422);
    const plan = readPlanRow(row);
    if (mentionsMoment(plan.feedback, request.ref)) return json({ status: 'already', plan });
    const updated = await notion(`/pages/${request.planId}`, key, {
      method: "PATCH",
      body: { properties: appendFeedback(row, feedbackLine(request)) },
    });
    return json({ status: 'completed', plan: readPlanRow(updated) });
  } catch (error) {
    if (error instanceof NotionError) return json({ error: error.message }, 502);
    console.error('[cinematic-plans]', error);
    return json({ error: (error as Error).message }, 500);
  }
}));

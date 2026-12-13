// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS_DATABASE_ID } from "../../supabase/functions/_shared/cinematicDeposit";
import { mentionsMoment, momentRef } from "../../supabase/functions/_shared/cinematicPlans";

const mocks = vi.hoisted(() => ({
  handler: null as null | ((req: Request) => Promise<Response>),
  auth: vi.fn(),
}));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof mocks.handler) => { mocks.handler = handler; } }));
vi.mock("../../supabase/functions/_shared/adminAuth.ts", () => ({ requireAdmin: mocks.auth }));
// Keep Deno-only imports outside the browser TypeScript compilation graph.
const endpointPath = "../../supabase/functions/cinematic-plans/index.ts";
await import(endpointPath);

const PLAN = "43562322e595815abb83e1885fd6935c";

const planRow = (feedback = "6c80fb87 t4 — Ulrich : « en suspension »", database = PLANS_DATABASE_ID) => ({
  id: PLAN,
  url: "https://www.notion.so/plan",
  parent: { database_id: database },
  properties: {
    "Titre": { title: [{ plain_text: "J-1.08" }] },
    "État": { status: { name: "À juger" } },
    "Vidéo AVA": { url: "https://app.notion.com/p/J-1-08-43562322e59581d0be88ca37ed0300bb" },
    "Retours de conversation": { rich_text: [{ type: "text", text: { content: feedback }, plain_text: feedback, href: null }] },
  },
});

interface Write { method: string; path: string; body: { parent?: unknown; properties: Record<string, unknown> } }

function stubNetwork(plan = planRow()) {
  const writes: Write[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).split("/v1")[1];
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (path.endsWith("/query")) return Response.json({ results: [plan], has_more: false });
    if (method !== "GET") writes.push({ method, path, body });
    return Response.json(plan);
  }));
  return writes;
}

const call = async (body: unknown) => {
  const response = await mocks.handler!(new Request("https://ava.invalid", { method: "POST", body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json().catch(() => null) };
};

const send = (patch: Record<string, unknown> = {}) => ({
  action_name: "send",
  plan_id: null,
  action: "Créer",
  ref: "f415da1b t1",
  testers: ["Ulrich"],
  texts: ["Des vidéos d'ambiance\ndans l'hôtel"],
  video_title: "",
  replaces_page_id: "",
  ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ ok: true, userId: "admin" });
  vi.stubGlobal("Deno", { env: { get: () => "test-key" } });
});
afterEach(() => vi.unstubAllGlobals());

describe("cinematic-plans edge function", () => {
  it("refuses non-admin callers before any call", async () => {
    const writes = stubNetwork();
    mocks.auth.mockResolvedValue({ ok: false, response: new Response("Forbidden", { status: 403 }) });
    expect((await call(send())).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  it("lists the plans with their video page", async () => {
    stubNetwork();
    const { body } = await call({ action_name: "list" });
    expect(body.plans[0]).toMatchObject({ title: "J-1.08", state: "À juger", videoPageId: "43562322e59581d0be88ca37ed0300bb" });
  });

  it("creates a plan with only what the feedback says", async () => {
    const writes = stubNetwork();
    expect((await call(send())).body.status).toBe("created");
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ method: "POST", path: "/pages", body: { parent: { database_id: PLANS_DATABASE_ID } } });
    expect(Object.keys(writes[0].body.properties).sort()).toEqual(["Action", "Fiche d'origine", "Retours de conversation", "Titre", "État"]);
    expect(writes[0].body.properties["Retours de conversation"]).toEqual({
      rich_text: [{ type: "text", text: { content: "f415da1b t1 — Ulrich : « Des vidéos d'ambiance dans l'hôtel »" } }],
    });
  });

  it("says which video a « Refaire » replaces", async () => {
    const writes = stubNetwork();
    await call(send({ action: "Refaire", video_title: "Max figé", replaces_page_id: "42462322-e595-816c-8755-f195a0ff4210" }));
    expect(writes[0].body.properties["Remplace"]).toEqual({ url: "https://www.notion.so/42462322e595816c8755f195a0ff4210" });
  });

  it("adds a line to an existing plan and touches nothing else", async () => {
    const writes = stubNetwork();
    expect((await call(send({ plan_id: PLAN }))).body.status).toBe("completed");
    expect(writes[0]).toMatchObject({ method: "PATCH", path: `/pages/${PLAN}` });
    expect(Object.keys(writes[0].body.properties)).toEqual(["Retours de conversation"]);
    const parts = (writes[0].body.properties["Retours de conversation"] as { rich_text: Array<{ text: { content: string } }> }).rich_text;
    expect(parts.map((part) => part.text.content)).toEqual([
      "6c80fb87 t4 — Ulrich : « en suspension »",
      "\nf415da1b t1 — Ulrich : « Des vidéos d'ambiance dans l'hôtel »",
    ]);
  });

  it("writes nothing when the moment is already in a plan", async () => {
    const writes = stubNetwork();
    for (const planId of [null, PLAN]) {
      expect((await call(send({ plan_id: planId, ref: "6c80fb87 t4" }))).body.status).toBe("already");
    }
    expect(writes).toEqual([]);
  });

  it("refuses a page of another base and an incomplete request", async () => {
    const writes = stubNetwork(planRow("", "478685a5b31e45b5bc534bcf905b9124"));
    expect((await call(send({ plan_id: PLAN }))).status).toBe(422);
    expect((await call(send({ ref: "quelque part" }))).status).toBe(400);
    expect((await call(send({ action: "Autre" }))).status).toBe(400);
    expect(writes).toEqual([]);
  });

  it("does not confuse turn 1 with turn 12", () => {
    const ref = momentRef("6c80fb87-ab51-472b-ae77-5dfa664a04db", 1, "x");
    expect(ref).toBe("6c80fb87 t1");
    expect(mentionsMoment("voir 6c80fb87 t12", ref)).toBe(false);
    expect(mentionsMoment("C4 : 6c80fb87 t1, c206c164 t13", ref)).toBe(true);
  });
});

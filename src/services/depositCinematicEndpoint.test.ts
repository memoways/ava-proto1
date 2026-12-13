// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ESSAIS_DATABASE_ID,
  PLANS_DATABASE_ID,
  readPlan,
} from "../../supabase/functions/_shared/cinematicDeposit";
import { GUMLET_WORKSPACE_ID, VIDEOS_DATABASE_ID } from "../../supabase/functions/_shared/gumletImport";

const mocks = vi.hoisted(() => ({
  handler: null as null | ((req: Request) => Promise<Response>),
  auth: vi.fn(),
}));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof mocks.handler) => { mocks.handler = handler; } }));
vi.mock("../../supabase/functions/_shared/adminAuth.ts", () => ({ requireAdmin: mocks.auth }));
// Keep Deno-only imports outside the browser TypeScript compilation graph.
const endpointPath = "../../supabase/functions/deposit-cinematic/index.ts";
await import(endpointPath);

type Body = { properties: Record<string, { rich_text: Array<{ text: { content: string } }>; title: Array<{ text: { content: string } }> }>; parent: unknown };

const ESSAI = "43562322e59581449963f6ccd54835ef";
const PLAN = "43562322e595815abb83e1885fd6935c";
const ASSET = "6acc8341689a80cf2e4a427d";
const PAGE_URL = "https://www.notion.so/new-page";

const text = (value: string) => ({ rich_text: value ? [{ plain_text: value }] : [] });
const options = (...names: string[]) => ({ multi_select: names.map((name) => ({ name })) });

const essaiRow = (properties: Record<string, unknown> = {}, database = ESSAIS_DATABASE_ID) => ({
  parent: { database_id: database },
  properties: {
    "Verdict": { select: { name: "Retenu" } },
    "Plan": { relation: [{ id: PLAN }] },
    "ID Gumlet": text(""),
    "Vidéo": { files: [{ file: { url: "https://files.notion.invalid/video.mp4?signature=x" } }] },
    ...properties,
  },
});

const planRow = (properties: Record<string, unknown> = {}) => ({
  parent: { database_id: PLANS_DATABASE_ID },
  properties: {
    "Titre": { title: [{ plain_text: "J-1.08 — Peter est tué par Agotha, instant suspendu" }] },
    "Vidéo AVA": { url: null },
    "Souvenirs": text("max:J-1.08, emma:J-1.08"),
    "Jour du film": { select: { name: "J-1" } },
    "Lieu": text("devant le chalet"),
    "À l'écran": options("Max", "Emma", "Léo"),
    ...properties,
  },
});

const SCHEMA = {
  "Titre de la vidéo": { type: "title" },
  "URL Gumlet": { type: "url" },
  "État": { type: "status" },
  "ID Gumlet": { type: "rich_text" },
  "Durée (s)": { type: "number" },
  "Timeline": { type: "rich_text" },
  "Lieu": { type: "rich_text" },
  "Jour du film": { type: "select" },
  "À l'écran": { type: "multi_select" },
  "Personnages": { type: "multi_select" },
  "Nature": { type: "select" },
  "Dialogue": { type: "select" },
};

function stubNetwork(opts: { essai?: object; plan?: object; status?: string; existing?: object[] } = {}) {
  const writes: Array<{ url: string; method: string; body: Body }> = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (method !== "GET" && !url.endsWith("/query")) writes.push({ url, method, body });
    if (url.endsWith("/video/assets")) return Response.json({ asset_id: ASSET, status: "pre-queued" });
    if (url.endsWith(`/video/assets/${ASSET}`)) {
      return Response.json({
        asset_id: ASSET,
        status: opts.status ?? "ready",
        input: { title: "upload name", duration: 6.05, width: 1280, height: 720 },
      });
    }
    if (url.endsWith("/query")) return Response.json({ results: opts.existing ?? [] });
    if (url.endsWith(`/databases/${VIDEOS_DATABASE_ID}`)) return Response.json({ properties: SCHEMA });
    if (url.endsWith(`/pages/${ESSAI}`)) return Response.json(method === "GET" ? opts.essai ?? essaiRow() : {});
    if (url.endsWith(`/pages/${PLAN}`)) return Response.json(method === "GET" ? opts.plan ?? planRow() : {});
    if (url.endsWith("/v1/pages")) return Response.json({ url: PAGE_URL });
    return new Response("not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, writes };
}

const call = (body: unknown = { essai_id: ESSAI }) =>
  mocks.handler!(new Request("https://ava.invalid", {
    method: "POST", headers: { Authorization: "Bearer admin" }, body: JSON.stringify(body),
  }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ ok: true, userId: "admin" });
  vi.stubGlobal("Deno", { env: { get: () => "test-key" } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("deposit-cinematic edge function", () => {
  it("refuses non-admin callers before any call", async () => {
    const { fetch } = stubNetwork();
    mocks.auth.mockResolvedValue({ ok: false, response: new Response("Forbidden", { status: 403 }) });
    expect((await call()).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uploads, records the asset, then creates a page that is not playable", async () => {
    const { writes } = stubNetwork();
    const response = await call();
    expect(await response.json()).toMatchObject({ status: "done", asset_id: ASSET, notion_url: PAGE_URL });
    expect(writes.map((w) => `${w.method} ${w.url.split("/v1/")[1]}`)).toEqual([
      "POST video/assets", `PATCH pages/${ESSAI}`, "POST pages", `PATCH pages/${PLAN}`,
    ]);
    expect(writes[0].body).toMatchObject({ workspace_id: GUMLET_WORKSPACE_ID, format: "ABR" });
    expect(Object.keys(writes[1].body.properties)).toEqual(["ID Gumlet"]);
    expect(Object.keys(writes[3].body.properties)).toEqual(["Vidéo AVA"]);
    const page = writes[2].body;
    expect(page.parent).toEqual({ database_id: VIDEOS_DATABASE_ID });
    expect(page.properties["État"]).toEqual({ status: { name: "A vérifier" } });
    expect(page.properties["Titre de la vidéo"].title[0].text.content).toContain("J-1.08");
    expect(page.properties["Timeline"].rich_text[0].text.content).toBe("Max J-1.08\nEmma J-1.08");
    expect(page.properties["Personnages"]).toEqual(options("Max", "Emma"));
    expect(page.properties["À l'écran"]).toEqual(options("Max", "Emma", "Léo"));
    expect(page.properties["Jour du film"]).toEqual({ select: { name: "J-1" } });
    expect(page.properties).not.toHaveProperty("Description");
  });

  it.each([
    ["essai_not_retained", { essai: essaiRow({ "Verdict": { select: { name: "À juger" } } }) }],
    ["essai_needs_one_video", { essai: essaiRow({ "Vidéo": { files: [] } }) }],
    ["essai_id_gumlet_missing", { essai: essaiRow({ "ID Gumlet": undefined }) }],
    ["not_an_essai", { essai: essaiRow({}, VIDEOS_DATABASE_ID) }],
    ["plan_already_has_video", { plan: planRow({ "Vidéo AVA": { url: PAGE_URL } }) }],
    ["plan_memories_unreadable", { plan: planRow({ "Souvenirs": text("la scène du coup de feu") }) }],
  ])("refuses with %s without uploading or writing", async (code, opts) => {
    const { writes } = stubNetwork(opts);
    expect(await (await call()).json()).toEqual({ error: code });
    expect(writes).toEqual([]);
  });

  it("refuses a malformed id", async () => {
    const { fetch } = stubNetwork();
    expect((await call({ essai_id: "../databases/x" })).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("resumes a recorded asset without uploading again and reuses an existing page", async () => {
    const { writes } = stubNetwork({
      essai: essaiRow({ "ID Gumlet": text(ASSET), "Vidéo": { files: [] } }),
      existing: [{ url: PAGE_URL }],
    });
    expect(await (await call()).json()).toMatchObject({ status: "done", reused_page: true });
    expect(writes.map((w) => w.method)).toEqual(["PATCH"]);
  });

  it("returns the asset to resume when Gumlet is still processing", async () => {
    vi.useFakeTimers();
    const { writes } = stubNetwork({ status: "processing" });
    const pending = call();
    await vi.runAllTimersAsync();
    const response = await pending;
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ status: "processing", asset_id: ASSET });
    expect(writes.map((w) => w.url.split("/v1/")[1])).toEqual(["video/assets", `pages/${ESSAI}`]);
  });

  it("maps secondary characters to « autre personne »", () => {
    expect(readPlan(planRow({ "À l'écran": options("Louise", "Agotha", "Léo") })).onScreen)
      .toEqual(["autre personne", "Léo"]);
  });
});

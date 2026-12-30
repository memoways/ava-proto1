// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFERENCE_LINES_NOTION_ID } from "./characterReferenceLines";
import { HELD_LINES, lineFingerprint, planReferenceSync, REFERENCE_LINES_DATABASE_ID } from "../../supabase/functions/_shared/referenceLinesSync";

const mocks = vi.hoisted(() => ({
  handler: null as null | ((req: Request) => Promise<Response>),
  auth: vi.fn(), from: vi.fn(),
}));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof mocks.handler) => { mocks.handler = handler; } }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({ createClient: () => ({ from: mocks.from }) }));
vi.mock("../../supabase/functions/_shared/adminAuth.ts", () => ({ requireAdmin: mocks.auth }));
const endpointPath = "../../supabase/functions/sync-reference-lines/index.ts";
await import(endpointPath);

/** Invented lines only: this repository is public. */
const page = (id: string, change: { ready?: boolean; reply?: string; character?: string | null; question?: string; created?: string } = {}) => ({
  id, created_time: change.created ?? "2026-12-20T10:00:00.000Z",
  properties: {
    "Question du joueur": { title: [{ plain_text: change.question ?? `Question ${id} ?` }] },
    "Personnage": { select: change.character === null ? null : { name: change.character ?? "Max" } },
    "Réplique de Romed": { rich_text: change.reply === "" ? [] : [{ plain_text: change.reply ?? `1. Réponse ${id}.\n` }, { plain_text: change.reply ? "" : "2. Autre." }] },
    "À synchroniser": { checkbox: change.ready ?? true },
  },
});

it("the admin opens the base the function reads", () => expect(REFERENCE_LINES_NOTION_ID).toBe(REFERENCE_LINES_DATABASE_ID));

describe("planReferenceSync", () => {
  it("takes the ticked and filled lines, word for word, in a stable order", async () => {
    const plan = await planReferenceSync([
      page("b-2", { character: "Emma" }), page("a-1"), page("c-3", { ready: false }), page("d-4", { reply: "" }), page("e-5", { created: "2026-12-19T10:00:00.000Z" }),
    ], {});
    expect(plan.rows.map((row) => [row.notion_page_id, row.character_key, row.sort_order])).toEqual([["e5", "max", 0], ["a1", "max", 1], ["b2", "emma", 2]]);
    expect(plan.rows[1].reply).toBe("1. Réponse a-1.\n2. Autre.");
    expect(plan).toMatchObject({ unticked: 1, empty: 1, held: [] });
  });

  it("takes a line of Ava or Léo without stopping the others, accent or not", async () => {
    const plan = await planReferenceSync([page("a-1"), page("b-2", { character: "Ava" }), page("c-3", { character: "Léo" }), page("d-4", { character: "leo" })], {});
    expect(plan.rows.map((row) => row.character_key)).toEqual(["max", "ava", "leo", "leo"]);
  });

  it("holds back a line until its text is corrected, layout aside", async () => {
    const held = { a1: await lineFingerprint("1. Une phrase, incompréhensible.") };
    const kept = await planReferenceSync([page("a-1", { reply: "1.  Une phrase\nincompréhensible" })], held);
    expect(kept).toMatchObject({ rows: [], held: [{ character: "Max", question: "Question a-1 ?" }] });
    expect((await planReferenceSync([page("a-1", { reply: "1. Une phrase claire." })], held)).rows).toHaveLength(1);
    expect(Object.values(HELD_LINES).every((print) => /^[0-9a-f]{64}$/.test(print))).toBe(true);
  });

  it("refuses a base that does not look as expected, instead of emptying the table", async () => {
    await expect(planReferenceSync([])).rejects.toThrow("rien n'a été changé");
    const renamed = page("a-1");
    delete (renamed.properties as Record<string, unknown>)["À synchroniser"];
    await expect(planReferenceSync([renamed])).rejects.toThrow("À synchroniser");
    await expect(planReferenceSync([page("a-1", { character: "Mona" })])).rejects.toThrow("Mona");
  });
});

describe("sync-reference-lines", () => {
  type Row = { environment_id: string; notion_page_id: string };
  let table: Row[];
  let calls: string[];
  let network: ReturnType<typeof vi.fn>;
  const post = (body: unknown) => mocks.handler!(new Request("https://edge.invalid", { method: "POST", body: JSON.stringify(body) }));

  beforeEach(() => {
    table = [{ environment_id: "sandbox-ulrich", notion_page_id: "old" }, { environment_id: "prod", notion_page_id: "old" }];
    calls = [];
    vi.stubGlobal("Deno", { env: { get: () => "x" } });
    network = vi.fn(async () => Response.json({ results: [page("a-1"), page("b-2", { character: "Emma" })], has_more: false }));
    vi.stubGlobal("fetch", network);
    mocks.auth.mockResolvedValue({ ok: true });
    mocks.from.mockImplementation((name: string) => name === "environments"
      ? { select: () => ({ eq: (_: string, id: string) => ({ maybeSingle: async () => ({ data: id.startsWith("sandbox") || id === "prod" ? { id } : null, error: null }) }) }) }
      : {
        select: () => ({ eq: async (_: string, env: string) => ({ data: table.filter((row) => row.environment_id === env), error: null }) }),
        delete: () => ({ eq: (_: string, env: string) => ({ in: async (__: string, ids: string[]) => {
          calls.push("delete"); table = table.filter((row) => row.environment_id !== env || !ids.includes(row.notion_page_id)); return { error: null };
        } }) }),
        upsert: async (rows: Row[]) => { calls.push("upsert"); table.push(...rows); return { error: null }; },
      });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("fills the requested environment only, withdrawn lines first, and only reads Notion", async () => {
    const response = await post({ environment_id: "sandbox-ulrich" });
    expect(await response.json()).toMatchObject({ lines: { max: 1, emma: 1 }, removed: 1, held: [] });
    expect(calls).toEqual(["delete", "upsert"]);
    expect(table.map((row) => `${row.environment_id}:${row.notion_page_id}`)).toEqual(["prod:old", "sandbox-ulrich:a1", "sandbox-ulrich:b2"]);
    expect(network.mock.calls.every(([url]) => String(url).endsWith("/query"))).toBe(true);
  });

  it("changes nothing when Notion refuses, or without a known environment", async () => {
    network.mockResolvedValueOnce(new Response("no", { status: 401 }));
    expect((await post({ environment_id: "sandbox-ulrich" })).status).toBe(500);
    expect((await post({})).status).toBe(400);
    expect((await post({ environment_id: "ailleurs" })).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("is for admins only", async () => {
    mocks.auth.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await post({ environment_id: "prod" })).status).toBe(403);
    expect(network).not.toHaveBeenCalled();
  });
});

describe("character_reference_lines migration", () => {
  const sql = readFileSync("supabase/migrations/20261225120000_character_reference_lines.sql", "utf8");
  it("opens reading to the readers of the sheets, and writing to nobody but the server", () => {
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("REVOKE ALL ON public.character_reference_lines FROM PUBLIC, anon, authenticated;");
    expect([...sql.matchAll(/^GRANT .*$/gm)].map(([line]) => line)).toEqual([
      "GRANT SELECT ON public.character_reference_lines TO anon, authenticated;",
      "GRANT ALL ON public.character_reference_lines TO service_role;",
    ]);
    const policies = [...sql.matchAll(/CREATE POLICY[^;]+;/g)].map(([policy]) => policy);
    expect(policies).toHaveLength(4);
    expect(policies.every((policy) => policy.includes("FOR SELECT"))).toBe(true);
    expect(policies.filter((policy) => policy.includes("TO anon"))).toEqual([expect.stringContaining("USING (environment_id = 'prod')")]);
    expect(sql).toContain("test_access.environment_id = character_reference_lines.environment_id");
  });
});

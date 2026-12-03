// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Write = { table: string; op: "upsert" | "update" | "delete"; payload?: Record<string, unknown> };

const mocks = vi.hoisted(() => ({
  handler: null as null | ((req: Request) => Promise<Response>),
  writes: [] as Array<{ table: string; op: "upsert" | "update" | "delete"; payload?: Record<string, unknown> }>,
  filters: [] as string[],
}));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof mocks.handler) => { mocks.handler = handler; } }));
vi.mock("../../supabase/functions/_shared/adminAuth.ts", () => ({ requireAdmin: async () => ({ ok: true }) }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({
  createClient: () => ({
    rpc: async () => ({ data: 0, error: null }),
    from: (table: string) => {
      const builder: Record<string, unknown> = {
        then: (resolve: (value: unknown) => void) => resolve({ data: { id: "row-1", active_profile: null }, error: null, count: 0 }),
      };
      for (const name of ["select", "eq", "is", "not", "order", "limit", "single", "maybeSingle"]) {
        builder[name] = (...args: unknown[]) => {
          if (name === "not") mocks.filters.push(`${table} ${args.join(" ")}`);
          return builder;
        };
      }
      for (const op of ["upsert", "update", "delete"] as const) {
        builder[op] = (payload?: Record<string, unknown>) => { mocks.writes.push({ table, op, payload }); return builder; };
      }
      return builder;
    },
  }),
}));
// Keep Deno-only imports outside the browser TypeScript compilation graph.
const endpointPath = "../../supabase/functions/sync-notion/index.ts";
await import(endpointPath);

const text = (value: string) => ({ rich_text: value ? [{ plain_text: value }] : [] });
const characterPage = {
  id: "char-page",
  properties: {
    "État": { status: { name: "En cours" } },
    "Nom du caractère": { title: [{ plain_text: "Max Lorenzo" }] },
    "Identité fondamentale": text("Max, 55 ans."),
    "Situation actuelle": text(""),
    // « Qui tu es » emptied, « Timeline » renamed: both must keep their stored text.
    "Qui tu es": text(""),
    "Manière de parler": text(""),
    "Ce que tu sais aujourd'hui": text(""),
  },
};
const videoPage = (id: string, title: string) => ({
  id,
  properties: {
    "Titre de la vidéo": { title: title ? [{ plain_text: title }] : [] },
    "État": { status: { name: "En ligne" } },
  },
});

function stubNetwork() {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("openrouter.ai")) throw new Error("sync-notion must not call a text model");
    if (url.includes("/blocks/")) {
      return Response.json({ results: [{ id: "b1", type: "paragraph", has_children: false, paragraph: { rich_text: [{ plain_text: "Max est rentré de la montagne." }] } }], has_more: false });
    }
    if (url.endsWith("/databases/chars/query")) return Response.json({ results: [characterPage], has_more: false });
    if (url.endsWith("/databases/videos/query")) return Response.json({ results: [videoPage("v1", "Couteau"), videoPage("v2", "")], has_more: false });
    if (url.includes("/databases/videos")) return Response.json({ properties: {} });
    return new Response("not found", { status: 404 });
  }));
}

const sync = async (body: Record<string, unknown>) => {
  const res = await mocks.handler!(new Request("https://ava.invalid", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, data: await res.json() };
};
const upsert = (table: string) => mocks.writes.find((write: Write) => write.table === table && write.op === "upsert")?.payload ?? {};
const isEmpty = (value: unknown) => value === "" || value === null || (Array.isArray(value) && value.length === 0);

describe("sync-notion never erases stored values", () => {
  beforeEach(() => {
    mocks.writes.length = 0; mocks.filters.length = 0;
    vi.stubGlobal("Deno", { env: { get: (key: string) => ({
      NOTION_API_KEY: "n", OPENAI_API_KEY: "a", SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "s",
    })[key] } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("leaves out empty fields and absent properties, and says so", async () => {
    stubNetwork();
    const { status, data } = await sync({ databases: { characters: "chars" }, mode: "fields_only" });
    expect(status).toBe(200);
    const prompt = upsert("character_prompts");
    expect(prompt.identite_fondamentale).toBe("Max, 55 ans.");
    for (const column of ["qui_tu_es", "timeline", "maniere_de_parler", "speech_states", "situation_summary", "ce_que_tu_sais_aujourdhui"]) {
      expect(prompt).not.toHaveProperty(column);
    }
    expect(Object.values(prompt).filter(isEmpty)).toEqual([]);
    expect(Object.values(upsert("characters")).filter(isEmpty)).toEqual([]);
    expect(upsert("characters")).not.toHaveProperty("branch");
    expect(data.mapping_warnings.map((warning: { field: string }) => warning.field)).toContain("situation_summary");
  });

  it("copies « Situation actuelle » word for word and never deletes a character", async () => {
    stubNetwork();
    const written = "Tu es dans le salon.\n\nHier, devant le chalet, Agotha a tué Peter.";
    characterPage.properties["Situation actuelle"] = text(written);
    const { data } = await sync({ databases: { characters: "chars" }, mode: "fields_only" });
    characterPage.properties["Situation actuelle"] = text("");
    expect(data.sync_errors).toEqual([]);
    expect(upsert("character_prompts").situation_summary).toBe(written);
    expect(mocks.writes.filter((write: Write) => write.op === "delete")).toEqual([]);
  });

  it("keeps stored video values and prunes only pages that are no longer online", async () => {
    stubNetwork();
    const { status } = await sync({ databases: { videos: "videos" } });
    expect(status).toBe(200);
    const video = upsert("video_triggers");
    expect(Object.values(video).filter(isEmpty)).toEqual([]);
    for (const column of ["context", "description", "themes", "transcription", "transcription_verified", "priority", "transition_style"]) {
      expect(video).not.toHaveProperty(column);
    }
    expect(mocks.writes.some((write: Write) => write.table === "video_label_vocabulary")).toBe(false);
    // One prune, and the untitled page still online is protected from it.
    expect(mocks.writes.filter((write: Write) => write.op === "delete")).toHaveLength(1);
    expect(mocks.filters.join(" ")).toContain('"v1","v2"');
  });
});

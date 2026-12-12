// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Write = { table: string; op: "upsert" | "update" | "delete"; payload?: Record<string, unknown> };

const mocks = vi.hoisted(() => ({
  handler: null as null | ((req: Request) => Promise<Response>),
  writes: [] as Array<{ table: string; op: "upsert" | "update" | "delete"; payload?: Record<string, unknown> }>,
  filters: [] as string[],
  videoPages: null as null | unknown[],
  missingColumns: [] as string[],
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
        builder[op] = (payload?: Record<string, unknown>) => {
          mocks.writes.push({ table, op, payload });
          const missing = table === "video_triggers" && mocks.missingColumns.find((column) => payload && column in payload);
          if (!missing) return builder;
          return Promise.resolve({ data: null, error: { code: "PGRST204", message: `Could not find the '${missing}' column of '${table}' in the schema cache` } });
        };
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
    if (url.endsWith("/databases/videos/query")) return Response.json({ results: mocks.videoPages ?? [videoPage("v1", "Couteau"), videoPage("v2", "")], has_more: false });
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

describe("sync-notion video memory references", () => {
  beforeEach(() => {
    mocks.writes.length = 0; mocks.filters.length = 0; mocks.videoPages = null; mocks.missingColumns.length = 0;
    vi.stubGlobal("Deno", { env: { get: (key: string) => ({
      NOTION_API_KEY: "n", OPENAI_API_KEY: "a", SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "s",
    })[key] } });
  });
  afterEach(() => { mocks.videoPages = null; mocks.missingColumns.length = 0; vi.unstubAllGlobals(); });

  const withTimeline = (timeline: unknown) => {
    const page = videoPage("v1", "Couteau");
    return { ...page, properties: { ...page.properties, Timeline: timeline } };
  };
  const run = async (pages: unknown[]) => {
    mocks.writes.length = 0; mocks.videoPages = pages;
    stubNetwork();
    return (await sync({ databases: { videos: "videos" } })).data;
  };
  const videoWrites = () => mocks.writes.filter((write: Write) => write.table === "video_triggers" && write.op === "upsert");
  const stable = () => { const { updated_at: _, ...payload } = upsert("video_triggers"); return payload; };

  it("writes the references, joins the text segments and reports unreadable lines", async () => {
    const data = await run([withTimeline({ rich_text: [{ plain_text: "SOUVENIR MAX J-5.19\nSOUVENIR EM" }, { plain_text: "MA J-5.21\nà vérifier" }] })]);
    expect(upsert("video_triggers").memory_refs).toEqual(["max:J-5.19", "emma:J-5.21"]);
    expect(data.video_memory_refs_synced).toBe(true);
    expect(data.video_memory_ref_warnings).toEqual([{ title: "Couteau", reason: "unreadable_line", line: "à vérifier" }]);
    expect(data.per_video[0].memory_refs).toEqual(["max:J-5.19", "emma:J-5.21"]);
    // A report is not a write error: pruning still happens.
    expect(data.video_sync_errors).toEqual([]);
    expect(mocks.writes.filter((write: Write) => write.op === "delete")).toHaveLength(1);
  });

  it("replaces the list on update and gives the same result twice", async () => {
    await run([withTimeline(text("SOUVENIR MAX J-1.11"))]);
    await run([withTimeline(text("SOUVENIR MAX J-2.04"))]);
    const first = stable();
    expect(first.memory_refs).toEqual(["max:J-2.04"]);
    await run([withTimeline(text("SOUVENIR MAX J-2.04"))]);
    expect(stable()).toEqual(first);
  });

  it("writes an empty list when « Timeline » is emptied, without erasing any other field", async () => {
    await run([withTimeline(text(""))]);
    const video = upsert("video_triggers");
    expect(video.memory_refs).toEqual([]);
    expect(Object.entries(video).filter(([, value]) => isEmpty(value)).map(([key]) => key)).toEqual(["memory_refs"]);
  });

  it("leaves the column alone when the property is absent or no longer text, and says so", async () => {
    for (const page of [videoPage("v1", "Couteau"), withTimeline({ select: { name: "J-1" } })]) {
      const data = await run([page]);
      expect(upsert("video_triggers")).not.toHaveProperty("memory_refs");
      expect(data.video_memory_ref_warnings).toEqual([{ title: "Couteau", reason: "property_missing" }]);
    }
  });

  it("syncs the other columns while the migration is not applied", async () => {
    mocks.missingColumns.push("memory_refs", "emotions", "transcription");
    const data = await run([withTimeline(text("SOUVENIR MAX J-1.11"))]);
    const written = videoWrites().at(-1)!.payload!;
    expect(written).not.toHaveProperty("memory_refs");
    expect(written.title).toBe("Couteau");
    expect(written).toHaveProperty("nature");
    expect(data.videos_synced).toBe(1);
    expect(data.video_sync_errors).toEqual([]);
    expect(data.video_memory_refs_synced).toBe(false);
    expect(data.video_memory_ref_warnings).toEqual([{ title: "(toutes)", reason: "column_missing" }]);
  });

  it("drops a page that left « En ligne » from the protected list", async () => {
    await run([withTimeline(text("SOUVENIR MAX J-1.11"))]);
    expect(mocks.writes.filter((write: Write) => write.op === "delete")).toHaveLength(1);
    expect(mocks.filters.join(" ")).toContain('("v1")');
    expect(mocks.filters.join(" ")).not.toContain('"v2"');
  });
});

describe("sync-notion cinematic descriptions (cinematics-souvenirs lot 2)", () => {
  beforeEach(() => {
    mocks.writes.length = 0; mocks.filters.length = 0; mocks.videoPages = null; mocks.missingColumns.length = 0;
    vi.stubGlobal("Deno", { env: { get: (key: string) => ({
      NOTION_API_KEY: "n", OPENAI_API_KEY: "a", SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "s",
    })[key] } });
  });
  afterEach(() => { mocks.videoPages = null; mocks.missingColumns.length = 0; vi.unstubAllGlobals(); });

  const described = (extra: Record<string, unknown>) => {
    const page = videoPage("v1", "Max s'effondre fin du film");
    return { ...page, properties: { ...page.properties, ...extra } };
  };
  const run = async (pages: unknown[]) => {
    mocks.writes.length = 0; mocks.videoPages = pages;
    stubNetwork();
    return (await sync({ databases: { videos: "videos" } })).data;
  };
  const videoWrites = () => mocks.writes.filter((write: Write) => write.table === "video_triggers" && write.op === "upsert");

  it("writes the day, the place and the ambiance box", async () => {
    const data = await run([described({
      "Jour du film": { select: { name: "J-1" } },
      Lieu: { select: { name: "devant le chalet" } },
      Ambiance: { checkbox: true },
    })]);
    const video = upsert("video_triggers");
    expect(video).toMatchObject({ film_day: "J-1", place: "devant le chalet", ambiance: true });
    expect(data.per_video[0]).toMatchObject({ film_day: "J-1", place: "devant le chalet", ambiance: true });
    expect(data.video_descriptions_synced).toBe(true);
    expect(data.video_description_warnings).toEqual([]);
  });

  it("reads a text « Lieu », and writes emptied values since they are edited only in Notion", async () => {
    await run([described({ "Jour du film": { select: null }, Lieu: text("  forêt  "), Ambiance: { checkbox: false } })]);
    expect(upsert("video_triggers")).toMatchObject({ film_day: null, place: "forêt", ambiance: false });
    await run([described({ "Jour du film": { select: null }, Lieu: text(""), Ambiance: { checkbox: false } })]);
    expect(upsert("video_triggers")).toMatchObject({ film_day: null, place: null });
  });

  it("leaves the columns alone while the properties do not exist", async () => {
    await run([videoPage("v1", "Biche arrive")]);
    const video = upsert("video_triggers");
    for (const column of ["film_day", "place", "ambiance"]) expect(video).not.toHaveProperty(column);
  });

  it("reports an unreadable day and writes it as empty", async () => {
    const data = await run([described({ "Jour du film": { select: { name: "la veille" } } })]);
    expect(upsert("video_triggers").film_day).toBeNull();
    expect(data.video_description_warnings).toEqual([{ title: "Max s'effondre fin du film", reason: "unreadable_day", value: "la veille" }]);
  });

  it("syncs the rest while the migration is not applied, and says so", async () => {
    mocks.missingColumns.push("film_day");
    const data = await run([described({ "Jour du film": { select: { name: "J-1" } }, Lieu: text("chalet"), Timeline: text("SOUVENIR MAX J-1.15") })]);
    const written = videoWrites().at(-1)!.payload!;
    for (const column of ["film_day", "place", "ambiance"]) expect(written).not.toHaveProperty(column);
    expect(written.memory_refs).toEqual(["max:J-1.15"]);
    expect(data.videos_synced).toBe(1);
    expect(data.video_sync_errors).toEqual([]);
    expect(data.video_descriptions_synced).toBe(false);
    expect(data.video_description_warnings).toEqual([{ title: "(toutes)", reason: "columns_missing" }]);
  });
});

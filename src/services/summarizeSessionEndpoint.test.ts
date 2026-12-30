// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ handler: null as null | ((req: Request) => Promise<Response>), upsert: vi.fn() }));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof mocks.handler) => { mocks.handler = handler; } }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
      upsert: mocks.upsert,
    }),
  }),
}));
vi.mock("../../supabase/functions/_shared/gameRequestGuard.ts", () => ({ enforceGameRequest: async () => null }));
const endpointPath = "../../supabase/functions/summarize-session/index.ts";
await import(endpointPath);

const post = (character_key: string) => mocks.handler!(new Request("https://edge.invalid", {
  method: "POST",
  body: JSON.stringify({ session_id: "s", character_key, turn_count: 2, conversation: [
    { role: "user", content: "Bonjour" }, { role: character_key, content: "Allô" }, { role: "other", content: "Pas pour moi" },
  ] }),
}));

describe("summarize-session", () => {
  const network = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("Deno", { env: { get: () => "x" } });
    network.mockReset().mockImplementation(async () => Response.json({ choices: [{ message: { content: "- note" } }] }));
    vi.stubGlobal("fetch", network);
    mocks.upsert.mockReset().mockResolvedValue({ error: null });
  });

  it.each([["max", "Max", "MAX"], ["emma", "Emma", "EMMA"], ["ava", "Ava", "AVA"], ["leo", "Léo", "LÉO"]])("names %s and stores under its own key", async (key, name, speaker) => {
    expect((await post(key)).status).toBe(200);
    const [system, user] = JSON.parse(network.mock.calls[0][1].body).messages;
    expect(system.content).toContain(`pour l'agent narratif ${name}.`);
    expect(user.content).toContain(`UTILISATEUR: Bonjour\n${speaker}: Allô\n`);
    expect(user.content).not.toContain("Pas pour moi");
    expect(mocks.upsert.mock.calls[0][0]).toMatchObject({ character_key: key });
  });

  it("refuses an unknown character instead of calling it Max", async () => {
    expect((await post("mona")).status).toBe(400);
    expect(network).not.toHaveBeenCalled();
  });
});

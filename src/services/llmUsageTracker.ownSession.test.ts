import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  inserts: [] as Array<Record<string, unknown>>,
  insertCalls: 0,
  selectCalls: 0,
  updates: [] as Array<{ id: string; values: Record<string, unknown> }>,
  fetch: vi.fn(),
  admin: vi.fn(async () => false),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        mocks.insertCalls += 1;
        mocks.inserts.push(row);
        const done = Promise.resolve({ error: null });
        return Object.assign(done, { select: () => { mocks.selectCalls += 1; return { single: async () => ({ data: null, error: { code: "42501" } }) }; } });
      },
      update: (values: Record<string, unknown>) => ({ eq: async (_: string, id: string) => { mocks.updates.push({ id, values }); return { error: null }; } }),
    }),
  },
}));
vi.mock("./gameAuth", () => ({ authenticatedFunctionFetch: mocks.fetch, isCurrentUserAdmin: mocks.admin }));
vi.mock("./settingsService", async (importOriginal) => ({ ...(await importOriginal<object>()), isReasoningEnabledForModel: () => false }));
vi.mock("./debugLogger", () => ({ debugLogger: { log: vi.fn(), logFetch: vi.fn(), logResponse: vi.fn() } }));

import { DEFERRED_COST_DELAY_MS, logLLMUsage, readUsageCost, resetLlmUsageTrackerForTests, trackLLMCall } from "./llmUsageTracker";
import { callLLMWithUsage } from "./openRouterLLM";

const SESSION = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

/** Audit lot A3a: F1 (a player's cost row is written) and I4 (no deferred cost requests for players). */
describe("coût des appels au modèle (audit, lot A3a)", () => {
  beforeEach(() => {
    mocks.inserts.length = 0; mocks.updates.length = 0; mocks.insertCalls = 0; mocks.selectCalls = 0;
    mocks.fetch.mockReset(); mocks.admin.mockReset(); mocks.admin.mockResolvedValue(false);
    resetLlmUsageTrackerForTests();
  });
  afterEach(() => { vi.useRealTimers(); });

  it("F1 : l'id est fait par l'app, la ligne n'est jamais relue", async () => {
    const id = await logLLMUsage({ session_id: SESSION, feature_key: "prd4_chat", model: "m" });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(mocks.inserts[0]).toMatchObject({ id, session_id: SESSION });
    expect(mocks.selectCalls).toBe(0);
  });

  it("lit le coût dans la réponse d'OpenRouter, et rien d'autre", () => {
    expect(readUsageCost({ cost: 0.0021 })).toBe(0.0021);
    expect(readUsageCost({ cost: 0 })).toBe(0);
    expect(readUsageCost({ prompt_tokens: 10 })).toBeNull();
    expect(readUsageCost({ cost: -1 })).toBeNull();
    expect(readUsageCost({ cost: Number.NaN })).toBeNull();
    expect(readUsageCost(null)).toBeNull();
  });

  it("un joueur : coût de la réponse écrit tout de suite, aucune demande différée", async () => {
    vi.useFakeTimers();
    await trackLLMCall({ session_id: SESSION, feature_key: "prd4_chat", model: "m", generation_id: "gen-1", cost_usd: 0.0031 });
    await vi.advanceTimersByTimeAsync(120000);
    expect(mocks.inserts[0]).toMatchObject({ cost_usd: 0.0031, status: "completed", generation_id: "gen-1" });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.updates).toEqual([]);
  });

  it("un appel en échec garde son statut, coût compris", async () => {
    await trackLLMCall({ session_id: SESSION, feature_key: "prd4_chat", model: "m", generation_id: "gen-2", status: "error", cost_usd: 0.001 });
    expect(mocks.inserts[0]).toMatchObject({ status: "error", cost_usd: 0.001 });
  });

  it("un joueur sans coût dans la réponse : rien n'est demandé plus tard (il ne pourrait pas l'écrire)", async () => {
    vi.useFakeTimers();
    await trackLLMCall({ session_id: SESSION, feature_key: "prd4_chat", model: "m", generation_id: "gen-3" });
    await vi.advanceTimersByTimeAsync(120000);
    expect(mocks.inserts[0]).toMatchObject({ status: "success", cost_usd: 0 });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.updates).toEqual([]);
  });

  it("un admin sans coût dans la réponse : une seule demande, 30 s plus tard, sur la même ligne", async () => {
    vi.useFakeTimers();
    mocks.admin.mockResolvedValue(true);
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ available: true, cost_usd: 0.004, prompt_tokens: 1, completion_tokens: 2, total_tokens: 3 })));
    await trackLLMCall({ session_id: null, feature_key: "llm_as_judge", model: "m", generation_id: "gen-4" });
    await vi.advanceTimersByTimeAsync(DEFERRED_COST_DELAY_MS - 1);
    expect(mocks.fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(120000);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.updates).toEqual([{ id: mocks.inserts[0].id, values: expect.objectContaining({ cost_usd: 0.004, status: "completed" }) }]);
  });

  it("un admin dont le coût reste introuvable : une demande, puis cost_fetch_failed", async () => {
    vi.useFakeTimers();
    mocks.admin.mockResolvedValue(true);
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ available: false, status_code: 404 })));
    await trackLLMCall({ session_id: null, feature_key: "llm_as_judge", model: "m", generation_id: "gen-5" });
    await vi.advanceTimersByTimeAsync(200000);
    expect(mocks.fetch.mock.calls.filter(([, init]) => String((init as RequestInit).body).includes("get_generation_cost"))).toHaveLength(1);
    expect(mocks.updates.at(-1)?.values).toEqual({ status: "cost_fetch_failed" });
  });

  it("un appel en lot transmet le coût de la réponse à sa ligne", async () => {
    mocks.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      id: "gen-6", model: "openai/gpt-5.6-luna", choices: [{ message: { content: "Oui." }, finish_reason: "stop" }],
      usage: { prompt_tokens: 100, completion_tokens: 5, total_tokens: 105, cost: 0.00042 },
    }), { status: 200 }));
    await callLLMWithUsage([{ role: "user", content: "Q" }], { model: "openai/gpt-5.6-luna", session_id: SESSION, feature_key: "prd4_chat" });
    await vi.waitFor(() => expect(mocks.inserts).toHaveLength(1));
    expect(mocks.inserts[0]).toMatchObject({ session_id: SESSION, cost_usd: 0.00042, status: "completed" });
  });
});

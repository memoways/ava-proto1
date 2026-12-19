// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { incidentText, type IncidentMessage } from "../../supabase/functions/_shared/incidentAlerts";

const mocks = vi.hoisted(() => ({
  handler: null as null | ((req: Request) => Promise<Response>),
  auth: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof mocks.handler) => { mocks.handler = handler; } }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({ createClient: () => ({ rpc: mocks.rpc }) }));
vi.mock("../../supabase/functions/_shared/adminAuth.ts", () => ({ requireAdmin: mocks.auth }));
const endpointPath = "../../supabase/functions/incident-alerts/index.ts";
await import(endpointPath);

const BOT = "bot-secret-for-tests";
const message = (change: Partial<IncidentMessage> = {}): IncidentMessage => ({
  id: 7, phase: "open", kind: "service", subject: "llm", environment: "Production", calls: 2,
  firstSeenAt: "2027-01-22T13:32:00Z", lastSeenAt: "2027-01-22T13:40:00Z", mutedReplies: 3, ...change,
});
const post = (body: unknown, headers: Record<string, string> = {}) =>
  mocks.handler!(new Request("https://edge.invalid", { method: "POST", headers, body: JSON.stringify(body) }));

describe("incident-alerts", () => {
  let env: Record<string, string>;
  let network: ReturnType<typeof vi.fn>;
  let logged: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    env = { SUPABASE_URL: "u", SUPABASE_SERVICE_ROLE_KEY: "k", TELEGRAM_BOT_TOKEN: BOT, TELEGRAM_ALERT_CHAT_ID: "42" };
    vi.stubGlobal("Deno", { env: { get: (name: string) => env[name] } });
    network = vi.fn(async () => Response.json({ ok: true }));
    vi.stubGlobal("fetch", network);
    logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.auth.mockResolvedValue({ ok: true });
    mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "claim_incident_alerts" ? [message()] : null, error: null }));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); mocks.rpc.mockReset(); mocks.auth.mockReset(); });

  it("sends what is due, then marks it", async () => {
    const response = await post({ action: "run" }, { "x-incident-token": "t" });
    expect(await response.json()).toEqual({ sent: 1 });
    expect(JSON.parse(network.mock.calls[0][1].body)).toEqual({ chat_id: "42", text: incidentText(message()) });
    expect(mocks.rpc).toHaveBeenLastCalledWith("mark_incident_alert_sent", { p_token: "t", p_id: 7, p_phase: "open" });
  });

  it("leaves the message due when Telegram is down, and never shows the bot code", async () => {
    vi.useFakeTimers();
    network.mockRejectedValue(new Error(`connect https://api.telegram.org/bot${BOT}/sendMessage`));
    const pending = post({ action: "run" }, { "x-incident-token": "t" });
    await vi.advanceTimersByTimeAsync(13_000);
    expect(await (await pending).json()).toEqual({ sent: 0 });
    expect(network).toHaveBeenCalledTimes(3);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(BOT);
  });

  it("sends once when Telegram comes back on the second try", async () => {
    vi.useFakeTimers();
    network.mockRejectedValueOnce(new Error("down"));
    const pending = post({ action: "run" }, { "x-incident-token": "t" });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await (await pending).json()).toEqual({ sent: 1 });
    expect(network).toHaveBeenCalledTimes(2);
  });

  it("refuses a missing or wrong token, and an unknown action", async () => {
    expect((await post({ action: "run" })).status).toBe(401);
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    expect((await post({ action: "run" }, { "x-incident-token": "wrong" })).status).toBe(401);
    expect((await post({})).status).toBe(400);
    expect(network).not.toHaveBeenCalled();
  });

  it("keeps the test message for admins, and says what is missing", async () => {
    mocks.auth.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await post({ action: "test" })).status).toBe(403);
    expect(await (await post({ action: "test" })).json()).toEqual({ ok: true });
    network.mockResolvedValueOnce(new Response("{}", { status: 400 }));
    expect(await (await post({ action: "test" })).json()).toEqual({ ok: false, reason: "chat_not_found" });
    delete env.TELEGRAM_BOT_TOKEN;
    expect(await (await post({ action: "test" })).json()).toEqual({ ok: false, reason: "not_configured" });
  });

  it("writes short French messages in Zurich time", () => {
    expect(incidentText(message())).toBe("🔴 Production, 14 h 32 : le modèle ne répond plus.\n2 appels touchés.");
    expect(incidentText(message({ kind: "muted", subject: "calls", calls: 1 })))
      .toBe("🔴 Production, 14 h 32 : un appel est muet, 3 réponses ratées de suite.");
    expect(incidentText(message({ kind: "video", subject: "calls" })))
      .toBe("🔴 Production, 14 h 32 : la vidéo coupe. Les appels continuent en voix.\n2 appels touchés.");
    expect(incidentText(message({ phase: "close", calls: 1 })))
      .toBe("✅ Production : le modèle répond de nouveau.\nPanne de 14 h 32 à 14 h 40, 1 appel touché.");
  });
});

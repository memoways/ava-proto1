// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { incidentPrompt, incidentTelegram, incidentText, type IncidentMessage } from "../../supabase/functions/_shared/incidentAlerts";
import { cleanError, diagnose, type IncidentDetail } from "../../supabase/functions/_shared/incidentDiagnosis";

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
const detail = (change: Partial<IncidentDetail> = {}): IncidentDetail => ({
  count: 3, source: "prd4_chat", model: "openai/gpt-5.6-luna", code: null, message: "HTTP 503: down", ...change,
});
const withDetail = (change: Partial<IncidentDetail>, rest: Partial<IncidentMessage> = {}, activeCalls = 2) => message({
  environmentId: "prod", ...rest,
  context: { errors: 3, sessions: ["10000000-0000-4000-8000-000000000001"], details: [detail(change)], activeCalls,
    lastOkAt: "2027-01-22T13:30:00Z", otherOpen: [] },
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
    expect(JSON.parse(network.mock.calls[0][1].body)).toEqual({
      chat_id: "42", text: incidentTelegram(message()).html, parse_mode: "HTML", link_preview_options: { is_disabled: true },
    });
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

  it("sends the alert as plain text when Telegram refuses the layout", async () => {
    network.mockResolvedValueOnce(new Response("{}", { status: 400 }));
    expect(await (await post({ action: "run" }, { "x-incident-token": "t" })).json()).toEqual({ sent: 1 });
    const body = JSON.parse(network.mock.calls[1][1].body);
    expect(body.text).toBe(incidentTelegram(message()).text);
    expect(body).not.toHaveProperty("parse_mode");
  });
});

describe("text of the alerts", () => {
  it("tells the gravity, what the player lives, what to do, the probable cause and the facts", () => {
    const text = incidentText(withDetail({ message: "HTTP 404: model is no longer available" }));
    expect(text).toContain("🔴 GRAVITÉ 5 SUR 5 : plus aucun appel ne marche\nProduction, 14 h 32 : le modèle ne répond plus.");
    for (const title of ["CE QUE VIT LE JOUEUR", "À FAIRE MAINTENANT\n1. ", "CAUSE PROBABLE", "CE QU'ON SAIT"]) expect(text).toContain(title);
    expect(text).toContain("/admin/technique/configuration-llm");
    expect(text).toContain("3 × réponse du personnage, openai/gpt-5.6-luna : HTTP 404: model is no longer available");
    expect(text).toContain("2 appels touchés sur 2 en cours, 3 erreurs.\nDernière fois que ça marchait : 14 h 30.");
  });

  it("hands Claude a prompt that stands alone", () => {
    const prompt = incidentPrompt(withDetail({}));
    for (const part of ["ava-proto1", "n° 7", "(prod)", "2027-01-22T13:32:00Z", "10000000-0000-4000-8000-000000000001",
      "HTTP 503: down", "HYPOTHÈSE", "proxy-llm/index.ts", "rien en production sans mon accord"]) expect(prompt).toContain(part);
  });

  it("grades from the calls reached and from what still works", () => {
    const grade = (...args: Parameters<typeof withDetail>) => diagnose(withDetail(...args)).severity;
    expect(grade({})).toBe(5);
    expect(grade({}, {}, 6)).toBe(4);
    expect(grade({ source: "prd4_gm_post_turn" }, { subject: "llm_side" })).toBe(2);
    expect(grade({ source: "prd4_gm_post_turn", message: "HTTP 429: slow down" }, { subject: "rate_limit" })).toBe(2);
    expect(grade({ message: 'HTTP 429: {"error":"Rate limit exceeded"}' }, { subject: "rate_limit", calls: 1 })).toBe(3);
    expect(grade({ source: "tavus" }, { kind: "video", subject: "calls" })).toBe(2);
    expect(grade({ source: "output" }, { kind: "muted", subject: "calls", calls: 1 })).toBe(3);
  });

  it.each([
    ['HTTP 429: {"error":"Rate limit exceeded"}', "notre propre limite"],
    ['HTTP 429: {"error":"OpenRouter error: 429","details":"Rate limit exceeded"}', "nous freine"],
    ["HTTP 402: payment required", "crédit"],
    ["HTTP 401: bad key", "refuse notre clé"],
    ["LLM request openai/gpt-5.6-luna timed out after 12000ms", "trop de temps"],
    ["HTTP 502: bad gateway", "La panne est probablement chez OpenRouter"],
    ["Failed to fetch", "réseau du lieu"],
    ["something new", "aucun cas connu"],
  ])("reads %s", (error, expected) => {
    expect(diagnose(withDetail({ message: error })).cause).toContain(expected);
  });

  it("keeps the provider's sentence, never a key, an email nor an account", () => {
    const raw = 'HTTP 404: {"error":"OpenRouter error: 404","details":"{\\"error\\":{\\"message\\":\\"gone on OpenRouter\\",\\"code\\":404},\\"user_id\\":\\"user_abc\\"}"}';
    expect(cleanError(raw)).toBe("HTTP 404 : gone on OpenRouter");
    const masked = cleanError(`denied sk-or-v1-abcdef123456 for someone@example.com ${"a1".repeat(20)} "user_id":"user_abc"`);
    expect(masked).not.toMatch(/abcdef|someone|a1a1|user_abc/);
    expect(cleanError("x ".repeat(400)).length).toBeLessThanOrEqual(220);
  });

  it("closes with the length of the outage, its cause and a calm gravity", () => {
    const text = incidentText(withDetail({}, { phase: "close", calls: 1 }));
    expect(text).toContain("✅ Production : le modèle répond de nouveau.\nGravité maintenant : 1 sur 5");
    expect(text).toContain("Panne de 14 h 32 à 14 h 40 (8 min), 1 appel touché.");
  });

  it("always fits in one Telegram message, with a whole copy block, in the worst case", () => {
    const long = "<b>&\"x ".repeat(80);
    for (const kind of ["service", "muted", "video"] as const) for (const subject of ["llm", "llm_side", "rate_limit", "tts", "stt"]) for (const phase of ["open", "close"] as const) {
      const worst = withDetail({}, { kind, subject, phase, environmentId: "sandbox-ulrich" });
      worst.context!.details = [1, 2, 3].map((count) => detail({ count, message: `HTTP 429: ${count} ${long}`, model: "maker/some-long-model-name-for-tests" }));
      worst.context!.sessions = Array(3).fill("10000000-0000-4000-8000-000000000001");
      worst.context!.otherOpen = ["llm", "tts", "stt"];
      const { text, html } = incidentTelegram(worst);
      expect(text.length).toBeLessThanOrEqual(4096);
      expect(text).toContain("aucun nom ni parole de joueur."); // the end of the prompt is there
      expect(html).not.toContain("<b>");
      expect(html.endsWith("</pre>")).toBe(true);
    }
  });

  it("still speaks when the database does not send the context yet", () => {
    expect(incidentText(message())).toContain("GRAVITÉ 5 SUR 5");
    expect(incidentPrompt(message())).toContain("id inconnu");
  });
});

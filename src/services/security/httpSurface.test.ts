// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { keepErrorDetail, providerCodes, withHttpSurface } from "../../../supabase/functions/_shared/httpSurface";
import { isAllowedOrigin } from "../../../supabase/functions/_shared/publicOrigins";

const URL_ = "https://fn.example/proxy";
const PUBLIC = "https://www.experience.ou-est-ava.com";
const PREVIEW = "https://id-preview--1265958d-b74e-40f2-917d-182fe05163fc.lovable.app";

const star = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
const answer = (body: unknown, status = 200) => () => new Response(JSON.stringify(body), { status, headers: star });
const request = (origin?: string, init: RequestInit = {}) =>
  new Request(URL_, { method: "POST", body: "{}", ...init, headers: { ...(origin ? { Origin: origin } : {}), ...(init.headers ?? {}) } });

describe("HTTP surface of the Edge Functions (audit lot A3c, I10/I11)", () => {
  it("allows the public, preview and local origins only", () => {
    for (const origin of [PUBLIC, PREVIEW, "https://ava-proto1.lovable.app", "https://proto1.parle-a-ava.com",
      "https://1265958d-b74e-40f2-917d-182fe05163fc.lovableproject.com", "http://localhost:8080", "http://127.0.0.1:4173"]) {
      expect(isAllowedOrigin(origin), origin).toBe(true);
    }
    for (const origin of ["", "null", "https://example.com", "https://other.lovable.app",
      "https://id-preview--00000000-0000-0000-0000-000000000000.lovable.app",
      "https://www.experience.ou-est-ava.com.example.com", "http://localhost.example.com"]) {
      expect(isAllowedOrigin(origin), origin).toBe(false);
    }
  });

  it("replaces the wildcard and adds the security headers", async () => {
    const handler = withHttpSurface("t", answer({ ok: true }));
    const known = await handler(request(PUBLIC));
    expect(known.headers.get("Access-Control-Allow-Origin")).toBe(PUBLIC);
    expect(known.headers.get("Vary")).toContain("Origin");
    expect(known.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(known.headers.get("Cache-Control")).toBe("no-store");
    const unknown = await handler(request("https://example.com"));
    expect(unknown.headers.has("Access-Control-Allow-Origin")).toBe(false);
  });

  it("gives CORS headers to an answer that had none (the proxy-llm 504)", async () => {
    const handler = withHttpSurface("t", () => new Response("{}", { status: 504 }));
    const response = await handler(request(PUBLIC));
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(PUBLIC);
    expect(response.headers.get("Access-Control-Allow-Headers")).toContain("authorization");
  });

  it("keeps provider and internal text in the log, not in the answer", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const provider = await withHttpSurface("t", answer(
      { error: "ElevenLabs error: 401", details: JSON.stringify({ detail: { status: "quota_exceeded", message: "account 42 is empty" } }) }, 401,
    ), { genericErrors: true })(request(PUBLIC));
    const providerBody = await provider.json();
    expect(providerBody.error).toBe("ElevenLabs error: 401");
    expect(providerBody.details).toEqual({ detail: { status: "quota_exceeded" } });
    expect(JSON.stringify(providerBody)).not.toContain("account 42");

    const internal = await withHttpSurface("t", answer({ error: "pgvector(voyage) error: relation secret_table" }, 500), { genericErrors: true })(request(PUBLIC));
    const internalBody = await internal.json();
    expect(internalBody.error).toBe("internal_error");
    expect(internalBody.request_id).toMatch(/^[0-9a-f]{8}$/);
    expect(log.mock.calls.flat().join(" ")).toContain("secret_table");

    const thrown = await withHttpSurface("t", () => { throw new Error("secret_value"); }, { genericErrors: true })(request(PUBLIC));
    expect(thrown.status).toBe(500);
    expect(await thrown.text()).not.toContain("secret_value");
    log.mockRestore();
  });

  it("keeps machine codes, validation messages and admin details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const code = await withHttpSurface("t", answer({ error: "llm_429" }, 502), { genericErrors: true })(request(PUBLIC));
    expect((await code.json()).error).toBe("llm_429");
    const validation = await withHttpSurface("t", answer({ error: "Query is required" }, 400), { genericErrors: true })(request(PUBLIC));
    expect(await validation.json()).toEqual({ error: "Query is required" });
    const admin = await withHttpSurface("t", () => keepErrorDetail(answer({ error: "Tavus said no" }, 502)()), { genericErrors: true })(request(PUBLIC));
    expect((await admin.json()).error).toBe("Tavus said no");
    expect(admin.headers.has("x-ava-admin-detail")).toBe(false);
    log.mockRestore();
  });

  it("returns no code from a provider body that is not structured", () => {
    expect(providerCodes("<html>Bad gateway</html>")).toBeNull();
    expect(providerCodes({ detail: { code: "two words" } })).toBeNull();
  });

  it("refuses a body over the limit, declared or streamed", async () => {
    const seen: string[] = [];
    const handler = withHttpSurface("t", async (req) => {
      seen.push(await req.text());
      return new Response("{}");
    }, { maxBodyBytes: 10 });
    expect((await handler(request(PUBLIC, { body: "x".repeat(11), headers: { "Content-Length": "11" } }))).status).toBe(413);
    expect((await handler(request(PUBLIC, { body: "x".repeat(11) }))).status).toBe(413);
    expect((await handler(request(PUBLIC, { body: "court" }))).status).toBe(200);
    expect(seen).toEqual(["court"]);
  });
});

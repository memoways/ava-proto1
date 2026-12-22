// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/** Audit lot A3c (I6): caps per address, for everyone and on new identities. */
const sqlFile = (name: string) => readFile(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const alerts = await Promise.all([
  "20261219120000_incident_alerts",
  "20261219170000_incident_alerts_on_event",
  "20261219180000_incident_alert_context",
  "20261219190000_incident_context_close_calls",
  "20261222200000_edge_rate_caps",
].map(sqlFile));

type Cap = { allowed: boolean; scope?: string; retry_after: number; uncapped?: boolean };
const A = `ip:${"a".repeat(32)}`;
const B = `ip:${"b".repeat(32)}`;
const user = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("caps per address and global (audit lot A3c)", () => {
  let db: PGlite;

  const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<{ v: T }>(sql, params)).rows[0].v;
  async function consume(bucket: string, key: string, userId: string | null = null): Promise<Cap> {
    await db.exec("set role service_role");
    try {
      return await one<Cap>("select public.consume_edge_rate_limit($1, $2, $3) as v", [bucket, key, userId]);
    } finally {
      await db.exec("reset role");
    }
  }
  const caps = (values: string) => db.exec(`update private.edge_rate_caps set ${values} where bucket = 'proxy-llm'`);
  const posts = () => one<number>("select count(*)::int as v from net.calls");

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private; create schema net;
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      grant usage on schema auth, private to authenticated, service_role;
      create function private.is_admin_member(candidate uuid) returns boolean language sql stable as $$ select false $$;
      create table net.calls (url text, body jsonb, headers jsonb);
      create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint
        language sql as $$ insert into net.calls values (url, body, headers) returning 1::bigint $$;
      create table public.environments (id text primary key, label text);
      insert into public.environments values ('prod', 'Production');
      create table public.admin_settings (key text, environment_id text, value jsonb, primary key (key, environment_id));
      create table public.sessions (id uuid primary key, environment_id text not null, started_at timestamptz,
        streaming_avatar_first_frame_ms integer, streaming_avatar_fallback_reason text);
      create table public.llm_usage (session_id uuid, feature_key text, status text, error_message text, created_at timestamptz, model text);
      create table public.audio_latencies (session_id uuid, environment_id text, direction text, created_at timestamptz, metadata_json jsonb);
      create table public.voice_error_events (session_id uuid, environment_id text, component text, error_message text, created_at timestamptz, provider text);
      create table public.voice_turn_events (id uuid default gen_random_uuid(), session_id uuid, environment_id text, event_name text,
        severity text, metadata_json jsonb, created_at timestamptz);
    `);
    for (const [index, sql] of alerts.entries()) {
      // PGlite has no pg_net: `net.http_post` is replaced above.
      await db.exec(sql.replace("CREATE EXTENSION IF NOT EXISTS pg_net;", ""));
      if (index === alerts.length - 1) await db.exec(sql); // replayable
    }
  }, 30_000);
  afterAll(async () => { await db?.close(); });
  beforeEach(async () => {
    await db.exec(`reset role;
      delete from private.edge_rate_counters; delete from private.edge_address_identities;
      delete from private.incident_alerts; delete from net.calls; delete from public.admin_settings;
      insert into public.admin_settings values ('incident_alerts', 'prod', '{"enabled": true}');`);
    await caps("address_window = 3, global_window = 5, address_day = 100, global_day = 1000");
    await db.exec("update private.edge_rate_caps set address_day = 2, global_day = 2, address_window = 2, global_window = 2 where bucket = '__identities'");
  });

  it("is reserved to the server", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(db.query("select public.consume_edge_rate_limit('proxy-llm', $1)", [A])).rejects.toThrow(/permission denied/);
      await db.exec("reset role");
    }
    await expect(consume("proxy-llm", "global")).rejects.toThrow(/invalid client key/);
  });

  it("caps one address without touching the others, then everyone", async () => {
    for (let n = 0; n < 3; n++) expect((await consume("proxy-llm", A)).allowed).toBe(true);
    const refused = await consume("proxy-llm", A);
    expect(refused).toMatchObject({ allowed: false, scope: "address" });
    expect(refused.retry_after).toBeGreaterThan(0);
    for (let n = 0; n < 5; n++) await consume("proxy-llm", A);
    // The refused requests of A did not consume the global cap: 5 - 3 are left.
    expect((await consume("proxy-llm", B)).allowed).toBe(true);
    expect((await consume("proxy-llm", B)).allowed).toBe(true);
    expect(await consume("proxy-llm", B)).toMatchObject({ allowed: false, scope: "global" });
  });

  it("opens again after the window, and keeps the day cap", async () => {
    await caps("address_window = 2, global_window = 50, address_day = 3, global_day = 1000");
    const nextWindow = () => db.exec("update private.edge_rate_counters set window_started_at = window_started_at - interval '61 seconds' where period = 'window'");
    await consume("proxy-llm", A);
    await consume("proxy-llm", A);
    // Refused by the window: not counted in the day.
    expect((await consume("proxy-llm", A)).allowed).toBe(false);
    await nextWindow();
    expect((await consume("proxy-llm", A)).allowed).toBe(true);
    const refused = await consume("proxy-llm", A);
    expect(refused).toMatchObject({ allowed: false, scope: "address" });
    expect(refused.retry_after).toBeGreaterThan(3600);
  });

  it("limits new anonymous identities per address, never a known one", async () => {
    expect((await consume("proxy-llm", A, user(1))).allowed).toBe(true);
    expect((await consume("proxy-llm", A, user(2))).allowed).toBe(true);
    expect(await consume("proxy-llm", A, user(3))).toMatchObject({ allowed: false, scope: "identity" });
    expect((await consume("proxy-llm", A, user(3))).allowed).toBe(false);
    expect((await consume("proxy-llm", A, user(1))).allowed).toBe(true);
    expect((await consume("proxy-llm", B, user(3))).allowed).toBe(true);
  });

  it("leaves an unknown bucket alone", async () => {
    expect(await consume("unknown", A)).toMatchObject({ allowed: true, uncapped: true });
  });

  it("sends one volume alert, which a working reply does not close", async () => {
    await caps("address_window = 6, global_window = 6, address_day = 1000, global_day = 1000");
    await consume("proxy-llm", A);
    await consume("proxy-llm", A);
    expect(await posts()).toBe(0);
    for (let n = 0; n < 10; n++) await consume("proxy-llm", A);
    expect(await posts()).toBe(1);
    expect(await one("select subject as v from private.incident_alerts")).toBe("volume");
    expect(await one("select private.incident_recovered('prod', 'service', 'volume', now() - interval '1 hour') as v")).toBe(false);
    const messages = await one<Array<{ subject: string }>>(
      "select public.claim_incident_alerts((select token from private.incident_alert_runner)) as v");
    expect(messages).toMatchObject([{ subject: "volume" }]);
  });

  it("raises no alert when the alerts are off", async () => {
    await db.exec("delete from public.admin_settings");
    await caps("address_window = 1");
    await consume("proxy-llm", A);
    expect((await consume("proxy-llm", A)).allowed).toBe(false);
    expect(await posts()).toBe(0);
  });
});

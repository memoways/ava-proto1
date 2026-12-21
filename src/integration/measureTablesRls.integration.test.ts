// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/**
 * Audit lot A3a (F1 + G3): the four measure tables, as read online on 21 Dec 2026, then the migration.
 * A player writes rows of their own session only, reads and changes nothing; admins keep full access.
 */
const ADMIN = "11111111-1111-4111-8111-111111111111";
const PLAYER = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const OWN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FOREIGN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const EXPIRED = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ROW = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const migration = await readFile(new URL("../../supabase/migrations/20261222090000_measure_tables_owner_only.sql", import.meta.url), "utf8");

const TABLES = ["llm_usage", "openrouter_cost_error_logs", "audio_latencies", "turn_latencies"] as const;

describe("measure tables: own session only (audit lot A3a)", () => {
  let db: PGlite;
  async function login(user: string | null, role = "authenticated") {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
    await db.exec(`set role ${role}`);
  }
  const usage = (session: string | null, extra = "", values: unknown[] = []) =>
    db.query(`insert into public.llm_usage (session_id, feature_key, model, cost_usd${extra ? `, ${extra}` : ""})
      values ($1, 'prd4_chat', 'openai/gpt-5.6-luna', 0.002${values.map((_, i) => `, $${i + 2}`).join("")})`, [session, ...values]);
  const costError = (session: string | null) =>
    db.query("insert into public.openrouter_cost_error_logs (session_id, generation_id, error_type) values ($1, 'gen', 'timeout')", [session]);
  const audio = (session: string | null, environment = "sandbox-ulrich", context = "user_test") =>
    db.query("insert into public.audio_latencies (session_id, direction, environment_id, context_type) values ($1, 'out', $2, $3)", [session, environment, context]);
  const turn = (session: string | null, environment = "sandbox-ulrich", context = "user_test") =>
    db.query("insert into public.turn_latencies (session_id, character, environment_id, context_type) values ($1, 'max', $2, $3)", [session, environment, context]);

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth, private to anon, authenticated, service_role;
      grant execute on function auth.uid() to anon, authenticated, service_role;
      create type public.app_role as enum ('admin', 'user');
      create table public.admin_users (user_id uuid primary key);
      insert into public.admin_users values ('${ADMIN}');
      create function private.is_admin_member(candidate uuid) returns boolean
        language sql stable security definer set search_path = pg_catalog, public, private
        as $$ select candidate is not null and exists (select 1 from public.admin_users where user_id = candidate) $$;
      create function private.has_role(candidate uuid, wanted public.app_role) returns boolean
        language sql stable security definer set search_path = pg_catalog, public, private
        as $$ select wanted = 'admin' and private.is_admin_member(candidate) $$;
      grant execute on function private.is_admin_member(uuid), private.has_role(uuid, public.app_role) to anon, authenticated;
      create table public.sessions (id uuid primary key, user_id uuid, started_at timestamptz,
        environment_id text not null, context_type text not null);
      insert into public.sessions values
        ('${OWN}', '${PLAYER}', now(), 'sandbox-ulrich', 'user_test'),
        ('${FOREIGN}', '${OTHER}', now(), 'sandbox-ulrich', 'user_test'),
        ('${EXPIRED}', '${PLAYER}', now() - interval '5 hours', 'sandbox-ulrich', 'user_test');
      alter table public.sessions enable row level security;
      grant select on public.sessions to authenticated;
      create policy own_sessions on public.sessions for select to authenticated using
        (user_id = (select auth.uid()) or (select private.is_admin_member((select auth.uid()))));

      create table public.llm_usage (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
        session_id uuid, feature_key text default 'chat', request_type text default 'chat_completion', model text,
        prompt_tokens integer default 0, completion_tokens integer default 0, total_tokens integer default 0,
        generation_id text, cost_usd numeric default 0, status text default 'pending', metadata_json jsonb default '{}'::jsonb,
        error_message text, latency_ms integer, cached_tokens integer);
      create table public.openrouter_cost_error_logs (id uuid primary key default gen_random_uuid(), session_id uuid,
        generation_id text, error_type text, status_code integer, error_message text, source text default 'cost_fetch',
        metadata_json jsonb default '{}'::jsonb, occurred_at timestamptz default now(), created_at timestamptz default now());
      create table public.audio_latencies (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
        session_id uuid, turn_index integer, direction text, metadata_json jsonb default '{}'::jsonb,
        environment_id text not null default 'prod', context_type text not null default 'public');
      create table public.turn_latencies (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
        session_id uuid, turn_index integer, character text, voice_modality text, max_model text, gm_model text,
        validator_model text, metadata_json jsonb default '{}'::jsonb,
        environment_id text not null default 'prod', context_type text not null default 'public');
    `);
    // Rights and policies as read online on 21 Dec 2026 (pg_policies, role_table_grants).
    for (const table of TABLES) {
      await db.exec(`alter table public.${table} enable row level security;
        grant all on public.${table} to anon, authenticated;
        create policy "Named members full access" on public.${table} for all to authenticated
          using ((select private.is_admin_member((select auth.uid())))) with check ((select private.is_admin_member((select auth.uid()))));`);
    }
    await db.exec(`
      create policy "Anon insert llm_usage" on public.llm_usage for insert to anon, authenticated with check (true);
      create policy "Anon update recent llm_usage" on public.llm_usage for update to anon, authenticated
        using (created_at > now() - interval '2 hours') with check (created_at > now() - interval '2 hours');
      create policy "Admin read llm_usage" on public.llm_usage for select to authenticated using (private.has_role(auth.uid(), 'admin'));
      create policy "Anon insert cost_error_logs" on public.openrouter_cost_error_logs for insert to anon, authenticated with check (true);
      create policy "Anon update recent cost_error_logs" on public.openrouter_cost_error_logs for update to anon, authenticated
        using (created_at > now() - interval '2 hours') with check (created_at > now() - interval '2 hours');
      create policy "Anon insert audio_latencies" on public.audio_latencies for insert to anon, authenticated with check (true);
      create policy "Anon insert turn_latencies" on public.turn_latencies for insert to anon, authenticated with check (true);
    `);
    // A cost row of another player, written before the migration: it must stay out of reach.
    await db.query(`insert into public.llm_usage (id, session_id, model, cost_usd, metadata_json)
      values ($1, $2, 'm', 0.01, $3::jsonb)`, [ROW, FOREIGN, JSON.stringify({ big: "x".repeat(20000) })]);
    await db.exec(migration);
  }, 30_000);
  afterAll(async () => { await db?.close(); });

  it("F1: a player writes the cost row of their own session with an id made by the app, without reading it back", async () => {
    await login(PLAYER);
    const id = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    await expect(usage(OWN, "id", [id])).resolves.toMatchObject({ affectedRows: 1 });
    expect((await db.query("select id from public.llm_usage")).rows).toEqual([]);
    await login(ADMIN);
    expect((await db.query("select cost_usd::text as cost from public.llm_usage where id = $1", [id])).rows).toEqual([{ cost: "0.002" }]);
  });

  it("a player writes their own session's measures in every table", async () => {
    await login(PLAYER);
    await expect(costError(OWN)).resolves.toMatchObject({ affectedRows: 1 });
    await expect(audio(OWN)).resolves.toMatchObject({ affectedRows: 1 });
    await expect(turn(OWN)).resolves.toMatchObject({ affectedRows: 1 });
  });

  it.each([["another player's session", FOREIGN], ["a session older than 4 hours", EXPIRED], ["no session", null]])(
    "refuses a row for %s", async (_label, session) => {
      await login(PLAYER);
      await expect(usage(session)).rejects.toThrow(/row-level security/i);
      await expect(costError(session)).rejects.toThrow(/row-level security/i);
      await expect(audio(session)).rejects.toThrow(/row-level security/i);
      await expect(turn(session)).rejects.toThrow(/row-level security/i);
    });

  it("refuses latencies attributed to another environment or context than the session's", async () => {
    await login(PLAYER);
    await expect(audio(OWN, "prod", "user_test")).rejects.toThrow(/row-level security/i);
    await expect(turn(OWN, "sandbox-ulrich", "public")).rejects.toThrow(/row-level security/i);
  });

  it("G3: a player can neither read, change, delete nor truncate another player's row", async () => {
    await login(PLAYER);
    expect((await db.query("select id from public.llm_usage where id = $1", [ROW])).rows).toEqual([]);
    expect((await db.query("update public.llm_usage set cost_usd = 0 where id = $1", [ROW])).affectedRows).toBe(0);
    expect((await db.query("delete from public.llm_usage where id = $1", [ROW])).affectedRows).toBe(0);
    expect((await db.query("update public.openrouter_cost_error_logs set error_type = 'x'")).affectedRows).toBe(0);
    for (const table of TABLES) await expect(db.query(`truncate public.${table}`)).rejects.toThrow(/permission denied/i);
    await login(ADMIN);
    expect((await db.query("select cost_usd::text as cost from public.llm_usage where id = $1", [ROW])).rows).toEqual([{ cost: "0.01" }]);
  });

  it("closes the four tables to the anon role", async () => {
    await login(null, "anon");
    for (const table of TABLES) {
      await expect(db.query(`select id from public.${table}`)).rejects.toThrow(/permission denied/i);
    }
    await expect(usage(OWN)).rejects.toThrow(/permission denied/i);
  });

  it("bounds the free fields of new rows and keeps the old ones", async () => {
    await login(PLAYER);
    await expect(usage(OWN, "metadata_json", [JSON.stringify({ big: "y".repeat(40000) })])).rejects.toThrow(/llm_usage_bounded_fields/);
    await expect(usage(OWN, "error_message", ["e".repeat(2001)])).rejects.toThrow(/llm_usage_bounded_fields/);
    await expect(db.query(`insert into public.llm_usage (session_id, model, cost_usd) values ($1, 'm', 1000)`, [OWN]))
      .rejects.toThrow(/llm_usage_bounded_fields/);
    await login(ADMIN);
    expect((await db.query("select id from public.llm_usage where id = $1", [ROW])).rows).toHaveLength(1);
  });

  it("admins keep writing session-less rows (benches, judge) and the late cost", async () => {
    await login(ADMIN);
    await expect(usage(null)).resolves.toMatchObject({ affectedRows: 1 });
    expect((await db.query("update public.llm_usage set cost_usd = 0.02, status = 'completed' where id = $1", [ROW])).affectedRows).toBe(1);
    await expect(costError(null)).resolves.toMatchObject({ affectedRows: 1 });
  });

  it("can be applied twice", async () => {
    await db.exec("reset role");
    await expect(db.exec(migration)).resolves.toBeDefined();
  });
});

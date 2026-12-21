// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/**
 * Audit lot A3b (G2 + S3): attempt limit of the public password, and the
 * SECURITY DEFINER functions no longer executable by anon. Function stubs carry
 * the signatures and grants read online on 22 Dec 2026.
 */
const migration = await readFile(
  new URL("../../supabase/migrations/20261222120000_public_access_attempts_and_anon_execute.sql", import.meta.url),
  "utf8",
);

type Attempt = { allowed: boolean; retry_after: number };

describe("public access attempts and anon EXECUTE (audit lot A3b)", () => {
  let db: PGlite;

  async function as(role: string) {
    await db.exec("reset role");
    await db.exec(`set role ${role}`);
  }
  async function attempt(key: string, success: boolean | null): Promise<Attempt> {
    await as("service_role");
    const { rows } = await db.query<{ r: Attempt }>("select public.public_access_attempt($1, $2) as r", [key, success]);
    await db.exec("reset role");
    return rows[0].r;
  }
  async function age(key: string, minutes: number) {
    await db.query(
      `update private.public_access_attempts set last_failure_at = last_failure_at - make_interval(mins => $2),
         locked_until = locked_until - make_interval(mins => $2), updated_at = updated_at - make_interval(mins => $2)
       where client_key = $1`,
      [key, minutes],
    );
  }

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role; create role sandbox_exec;
      create schema private;
      grant usage on schema private to authenticated, service_role;
      create type public.app_role as enum ('admin', 'user');
      create function private.has_role(_user_id uuid, _role public.app_role) returns boolean language sql security definer as $$ select false $$;
      grant execute on function private.has_role(uuid, public.app_role) to anon, authenticated, service_role, sandbox_exec;
      create function private.seed_new_sandbox_environment() returns trigger language plpgsql security definer as $$ begin return new; end $$;
      create function public.pin_current_orchestration_version(p_session_id uuid) returns uuid language sql security definer as $$ select p_session_id $$;
      create function public.publish_experience_orchestration_version(p_version_id uuid) returns uuid language sql security definer as $$ select p_version_id $$;
      create function public.get_pinned_orchestration_runtime(p_session_id uuid) returns uuid language sql security definer as $$ select p_session_id $$;
      create function public.get_character_runtime_readiness(p_character_key text) returns text language sql security definer as $$ select p_character_key $$;
      create function public.get_character_runtime_readiness_for_environment(p_character_key text, p_environment_id text) returns text language sql security definer as $$ select p_character_key $$;
      grant execute on function public.pin_current_orchestration_version(uuid), public.publish_experience_orchestration_version(uuid),
        public.get_pinned_orchestration_runtime(uuid), public.get_character_runtime_readiness(text),
        public.get_character_runtime_readiness_for_environment(text, text) to anon, authenticated, service_role;
      create table public.environments (id text primary key);
      create trigger seed_new_sandbox_environment after insert on public.environments
        for each row execute function private.seed_new_sandbox_environment();
      grant insert on public.environments to authenticated;
    `);
    await db.exec(migration);
  });
  afterAll(async () => { await db.close(); });
  beforeEach(async () => { await db.exec("reset role; delete from private.public_access_attempts"); });

  it("allows 5 failures per client, then locks with a growing delay", async () => {
    for (let i = 0; i < 4; i += 1) expect(await attempt("ip:a", false)).toMatchObject({ allowed: true, retry_after: 0, hot: false });
    expect((await attempt("ip:a", false)).allowed).toBe(true); // 5th failure is recorded and starts the lock
    const first = await attempt("ip:a", null);
    expect(first.allowed).toBe(false);
    expect(first.retry_after).toBeGreaterThan(25);
    expect(first.retry_after).toBeLessThanOrEqual(30);
    // Even the right password is refused while locked, and nothing is recorded.
    expect((await attempt("ip:a", true)).allowed).toBe(false);
    await age("ip:a", 1);
    expect((await attempt("ip:a", false)).allowed).toBe(true); // 6th failure
    const second = await attempt("ip:a", null);
    expect(second.retry_after).toBeGreaterThan(55);
    expect(second.retry_after).toBeLessThanOrEqual(60);
    // Another client is not affected.
    expect(await attempt("ip:b", null)).toEqual({ allowed: true, retry_after: 0 });
  });

  it("caps the lock at 15 minutes", async () => {
    await db.exec(`insert into private.public_access_attempts (client_key, failures, last_failure_at)
      values ('ip:c', 40, now())`);
    await attempt("ip:c", false);
    const locked = await attempt("ip:c", null);
    expect(locked.retry_after).toBeGreaterThan(14 * 60);
    expect(locked.retry_after).toBeLessThanOrEqual(15 * 60);
  });

  it("keeps escalating for an hour, then forgets; a success clears the client", async () => {
    for (let i = 0; i < 4; i += 1) await attempt("ip:d", false);
    await age("ip:d", 50);
    await attempt("ip:d", false); // 5th failure within the hour: locked
    expect((await attempt("ip:d", null)).allowed).toBe(false);
    await age("ip:d", 61);
    await attempt("ip:d", false);
    expect((await db.query<{ failures: number }>("select failures from private.public_access_attempts where client_key = 'ip:d'")).rows[0].failures).toBe(1);
    expect(await attempt("ip:d", true)).toEqual({ allowed: true, retry_after: 0 });
    expect((await db.query("select 1 from private.public_access_attempts where client_key = 'ip:d'")).rows).toHaveLength(0);
  });

  it("writes nothing on the check path", async () => {
    expect(await attempt("ip:fresh", null)).toEqual({ allowed: true, retry_after: 0 });
    expect(await attempt("ip:fresh", true)).toEqual({ allowed: true, retry_after: 0 });
    expect((await db.query("select 1 from private.public_access_attempts")).rows).toHaveLength(0);
  });

  it("once hot (100 failures), locks a client from its first failure but lets new clients in", async () => {
    for (let i = 0; i < 100; i += 1) await attempt(`ip:spray-${i}`, false);
    expect((await attempt("ip:spray-0", null)).allowed).toBe(true); // its single failure came before the threshold dropped
    // A new client who types the right password still gets in.
    expect(await attempt("ip:player", null)).toEqual({ allowed: true, retry_after: 0 });
    expect(await attempt("ip:player", true)).toEqual({ allowed: true, retry_after: 0 });
    // A new client who fails is locked at once.
    expect((await attempt("ip:new", false)).allowed).toBe(true);
    const locked = await attempt("ip:new", null);
    expect(locked.allowed).toBe(false);
    expect(locked.retry_after).toBeGreaterThan(25);
  });

  it("makes everyone wait 1 minute at each block of 500 failures", async () => {
    await db.exec(`insert into private.public_access_attempts (client_key, failures, last_failure_at)
      values ('global', 499, now())`);
    await attempt("ip:x", false);
    const all = await attempt("ip:player", null);
    expect(all.allowed).toBe(false);
    expect(all.retry_after).toBeGreaterThan(55);
    expect(all.retry_after).toBeLessThanOrEqual(60);
    // The wait ends after a minute, even while failures keep coming.
    await age("global", 2);
    expect((await attempt("ip:player", null)).allowed).toBe(true);
    await attempt("ip:y", false); // 501st failure: no new global wait
    expect((await attempt("ip:player", null)).allowed).toBe(true);
  });

  it("rejects the reserved and invalid client keys", async () => {
    await expect(attempt("global", false)).rejects.toThrow(/invalid client key/);
    await expect(attempt("", false)).rejects.toThrow(/invalid client key/);
    await expect(attempt("x".repeat(81), false)).rejects.toThrow(/invalid client key/);
  });

  it("keeps the attempt RPC and its table out of reach of players", async () => {
    for (const role of ["anon", "authenticated"]) {
      await as(role);
      await expect(db.query("select public.public_access_attempt('ip:z', false)")).rejects.toThrow(/permission denied/);
      await expect(db.query("select * from private.public_access_attempts")).rejects.toThrow(/permission denied/);
    }
  });

  it("withdraws EXECUTE from anon on the SECURITY DEFINER functions, keeps it for players", async () => {
    const calls = [
      "select public.pin_current_orchestration_version(gen_random_uuid())",
      "select public.publish_experience_orchestration_version(gen_random_uuid())",
      "select public.get_pinned_orchestration_runtime(gen_random_uuid())",
      "select public.get_character_runtime_readiness('max')",
      "select public.get_character_runtime_readiness_for_environment('max', 'prod')",
    ];
    for (const call of calls) {
      await as("anon");
      await expect(db.query(call)).rejects.toThrow(/permission denied/);
      await as("authenticated");
      await expect(db.query(call)).resolves.toBeTruthy();
    }
    await db.exec("reset role");
    const { rows } = await db.query<{ anon: boolean; authenticated: boolean; seed: boolean }>(`select
      has_function_privilege('anon', 'private.has_role(uuid, public.app_role)', 'EXECUTE') as anon,
      has_function_privilege('authenticated', 'private.has_role(uuid, public.app_role)', 'EXECUTE') as authenticated,
      has_function_privilege('anon', 'private.seed_new_sandbox_environment()', 'EXECUTE') as seed`);
    expect(rows[0]).toEqual({ anon: false, authenticated: true, seed: false });
    // The trigger still fires for an authorised insert.
    await as("authenticated");
    await expect(db.query("insert into public.environments values ('sandbox-test')")).resolves.toBeTruthy();
  });
});

// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const ADMIN = "11111111-1111-4111-8111-111111111111";
const PLAYER = "22222222-2222-4222-8222-222222222222";
const TESTER = "33333333-3333-4333-8333-333333333333";
const migration = await readFile(new URL("../../supabase/migrations/20261208120000_translations.sql", import.meta.url), "utf8");

describe("translations table RLS (multilingual lot M3a)", () => {
  let db: PGlite;

  async function login(user: string | null, role: "anon" | "authenticated", anonymous = false) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: user, is_anonymous: anonymous })]);
    await db.exec(`set role ${role}`);
  }

  async function visibleFields(): Promise<string[]> {
    const result = await db.query<{ environment_id: string; field: string }>(
      "select environment_id, field from public.translations order by environment_id, field",
    );
    return result.rows.map((row) => `${row.environment_id}:${row.field}`);
  }

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
      grant usage on schema auth, private to anon, authenticated, service_role;
      grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
      create table public.admin_users (user_id uuid primary key);
      insert into public.admin_users values ('${ADMIN}');
      create function private.is_admin_member(candidate uuid) returns boolean
        language sql stable security definer set search_path = pg_catalog, public, private
        as $$ select candidate is not null and exists (select 1 from public.admin_users where user_id = candidate) $$;
      grant execute on function private.is_admin_member(uuid) to anon, authenticated, service_role;
      create table public.test_grants (user_id uuid primary key, environment_id text not null);
      insert into public.test_grants values ('${TESTER}', 'sandbox-benoit');
      create function private.current_external_test_access()
        returns table (invitation_id uuid, environment_id text, created_by_user_id uuid, tester_label text,
          creator_display_name text, access_expires_at timestamptz)
        language sql stable security definer set search_path = pg_catalog, public, private
        as $$ select gen_random_uuid(), g.environment_id, null::uuid, 'testeur', 'Ulrich', now() + interval '1 day'
              from public.test_grants g where g.user_id = auth.uid() $$;
      grant execute on function private.current_external_test_access() to anon, authenticated, service_role;
      create table public.environments (id text primary key);
      insert into public.environments values ('prod'), ('sandbox-ulrich'), ('sandbox-benoit');
    `);
    await db.exec(migration);
    await db.exec(`
      insert into public.translations (environment_id, locale, scope, field, value, source_text, source_hash, status) values
        ('prod', 'en', 'ui', 'welcome.title', 'Where is Ava?', 'Où est Ava ?', 'h1', 'validated'),
        ('prod', 'en', 'ui', 'welcome.tagline', 'After the film…', 'Après le film…', 'h2', 'reviewed'),
        ('prod', 'en', 'ui', 'welcome.intro', 'This experience…', 'Cette expérience…', 'h3', 'draft'),
        ('sandbox-benoit', 'en', 'ui', 'welcome.start', 'Start', 'Commencer', 'h4', 'reviewed'),
        ('sandbox-benoit', 'en', 'ui', 'welcome.resume', 'Resume', 'Reprendre', 'h5', 'draft'),
        ('sandbox-ulrich', 'en', 'ui', 'film.seen', 'I saw it', 'J''ai vu le film', 'h6', 'validated');
    `);
  }, 30_000);

  afterAll(async () => {
    await db?.close();
  });

  it("lets players, signed in or not, read only validated production translations", async () => {
    await login(null, "anon");
    expect(await visibleFields()).toEqual(["prod:welcome.title"]);
    await login(PLAYER, "authenticated", true);
    expect(await visibleFields()).toEqual(["prod:welcome.title"]);
  });

  it("lets an invited tester also read reviewed and validated texts of their own sandbox only", async () => {
    await login(TESTER, "authenticated", true);
    expect(await visibleFields()).toEqual(["prod:welcome.title", "sandbox-benoit:welcome.start"]);
  });

  it("lets team members read every row and refuses writes to anyone else", async () => {
    await login(ADMIN, "authenticated");
    expect(await visibleFields()).toHaveLength(6);
    await db.query("update public.translations set status = 'validated' where field = 'welcome.intro'");

    await login(PLAYER, "authenticated", true);
    await expect(db.query(`insert into public.translations (environment_id, locale, scope, field, value, source_text, source_hash)
      values ('prod', 'de', 'ui', 'welcome.title', 'x', 'y', 'z')`)).rejects.toThrow(/row-level security/);
    const update = await db.query("update public.translations set value = 'hacked' where field = 'welcome.title'");
    expect(update.affectedRows ?? 0).toBe(0);
  });

  it("refuses French rows, unknown statuses and duplicates of one text", async () => {
    await login(ADMIN, "authenticated");
    await expect(db.query(`insert into public.translations (environment_id, locale, scope, field, value, source_text, source_hash)
      values ('prod', 'fr', 'ui', 'welcome.title', 'x', 'y', 'z')`)).rejects.toThrow(/check/i);
    await expect(db.query(`insert into public.translations (environment_id, locale, scope, field, value, source_text, source_hash, status)
      values ('prod', 'de', 'ui', 'welcome.title', 'x', 'y', 'z', 'perime')`)).rejects.toThrow(/check/i);
    await expect(db.query(`insert into public.translations (environment_id, locale, scope, field, value, source_text, source_hash)
      values ('prod', 'en', 'ui', 'welcome.title', 'x', 'y', 'z')`)).rejects.toThrow(/unique|duplicate/i);
  });

  it("moves updated_at forward on each change", async () => {
    await login(ADMIN, "authenticated");
    await db.exec("reset role");
    await db.exec("update public.translations set updated_at = now() - interval '1 day' where field = 'welcome.title'");
    await login(ADMIN, "authenticated");
    await db.query("update public.translations set stale = true where field = 'welcome.title'");
    const result = await db.query<{ fresh: boolean }>(
      "select updated_at > now() - interval '1 minute' as fresh from public.translations where field = 'welcome.title'",
    );
    expect(result.rows[0].fresh).toBe(true);
  });
});

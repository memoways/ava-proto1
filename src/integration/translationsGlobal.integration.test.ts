// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const ADMIN = "11111111-1111-4111-8111-111111111111";
const PLAYER = "22222222-2222-4222-8222-222222222222";
const TESTER = "33333333-3333-4333-8333-333333333333";
const sql = (name: string) => readFile(new URL(`../../supabase/migrations/${name}`, import.meta.url), "utf8");
const original = await sql("20261208120000_translations.sql");
const migration = await sql("20261208170000_translations_global.sql");
const validation = await sql("20261208170100_translations_global_validate_en.sql");
const anonRead = await sql("20261208180000_translations_global_anon_read.sql");

async function database(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema private;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant usage on schema private to authenticated, service_role;
    grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
    create table public.admin_users (user_id uuid primary key);
    insert into public.admin_users values ('${ADMIN}');
    create function private.is_admin_member(candidate uuid) returns boolean
      language sql stable security definer set search_path = pg_catalog, public, private
      as $$ select candidate is not null and exists (select 1 from public.admin_users where user_id = candidate) $$;
    revoke all on function private.is_admin_member(uuid) from public;
    grant execute on function private.is_admin_member(uuid) to authenticated, service_role;
    create table public.test_grants (user_id uuid primary key, environment_id text not null);
    insert into public.test_grants values ('${TESTER}', 'sandbox-romed');
    create function private.current_external_test_access()
      returns table (invitation_id uuid, environment_id text, created_by_user_id uuid, tester_label text,
        creator_display_name text, access_expires_at timestamptz)
      language sql stable security definer set search_path = pg_catalog, public, private
      as $$ select gen_random_uuid(), g.environment_id, null::uuid, 'testeur', 'Ulrich', now() + interval '1 day'
            from public.test_grants g where g.user_id = auth.uid() $$;
    revoke all on function private.current_external_test_access() from public;
    grant execute on function private.current_external_test_access() to authenticated, service_role;
    create table public.environments (id text primary key);
    insert into public.environments values ('prod'), ('sandbox-ulrich'), ('sandbox-benoit');
  `);
  await db.exec(original);
  await db.exec(`
    insert into public.translations (environment_id, locale, scope, field, value, source_text, source_hash, status, origin, created_at, updated_at) values
      ('sandbox-benoit', 'en', 'ui', 'welcome.title', 'Where is Ava?', 'Où est Ava ?', 'h1', 'draft', 'llm', '2026-12-08T13:28:12Z', '2026-12-08T13:28:12Z'),
      ('sandbox-benoit', 'en', 'ui', 'welcome.start', 'Start', 'Commencer', 'h2', 'reviewed', 'human', now(), now()),
      ('sandbox-benoit', 'de', 'ui', 'welcome.start', 'Starten', 'Commencer', 'h2', 'draft', 'llm', now(), now());
  `);
  return db;
}

async function login(db: PGlite, user: string | null, role: "anon" | "authenticated", anonymous = false) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: user, is_anonymous: anonymous })]);
  await db.exec(`set role ${role}`);
}

async function rows(db: PGlite, table = "translations_global"): Promise<string[]> {
  const result = await db.query<{ line: string }>(
    `select concat_ws('|', locale, field, value, status, origin, source_text, source_hash) as line from public.${table} order by locale, field`,
  );
  return result.rows.map((row) => row.line);
}

describe("global translations (multilingual lot M3c)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await database();
    await db.exec(migration);
    await db.exec(anonRead);
  }, 30_000);

  afterAll(async () => {
    await db?.close();
  });

  it("copies every text with its value, status, origin, source and dates, and leaves the old table alone", async () => {
    expect(await rows(db)).toEqual(await rows(db, "translations"));
    expect(await rows(db)).toHaveLength(3);
    const dates = await db.query<{ same: boolean }>(
      "select bool_and(g.created_at = t.created_at and g.updated_at = t.updated_at) as same from public.translations_global g join public.translations t using (id)",
    );
    expect(dates.rows[0].same).toBe(true);
  });

  it("never rewrites a copied text when run again", async () => {
    await db.exec("update public.translations_global set value = 'Edited since' where locale = 'de'");
    await db.exec(migration);
    // The first script recreates its policies: the later fix has to follow it again.
    await db.exec(anonRead);
    expect(await rows(db)).toContain("de|welcome.start|Edited since|draft|llm|Commencer|h2");
    expect(await rows(db)).toHaveLength(3);
  });

  it("lets players read validated texts, testers reviewed ones too, whatever their environment", async () => {
    await db.exec("update public.translations_global set status = 'validated' where locale = 'en' and field = 'welcome.title'");
    const visible = async () => (await db.query<{ k: string }>("select locale || ':' || field as k from public.translations_global order by 1")).rows.map((row) => row.k);
    await login(db, null, "anon");
    expect(await visible()).toEqual(["en:welcome.title"]);
    await login(db, PLAYER, "authenticated", true);
    expect(await visible()).toEqual(["en:welcome.title"]);
    await login(db, TESTER, "authenticated", true);
    expect(await visible()).toEqual(["en:welcome.start", "en:welcome.title"]);
    await db.exec("reset role");
  });

  it("lets team members read and write everything, and nobody else write", async () => {
    await login(db, ADMIN, "authenticated");
    const all = await db.query("select * from public.translations_global");
    expect(all.rows).toHaveLength(3);
    const own = await db.query("update public.translations_global set status = 'reviewed' where locale = 'de'");
    expect(own.affectedRows).toBe(1);
    await login(db, PLAYER, "authenticated", true);
    const hacked = await db.query("update public.translations_global set value = 'hacked'");
    expect(hacked.affectedRows ?? 0).toBe(0);
    await expect(db.query(`insert into public.translations_global (locale, scope, field, value, source_text, source_hash)
      values ('es', 'ui', 'welcome.title', 'x', 'y', 'z')`)).rejects.toThrow(/row-level security/);
    await db.exec("reset role");
  });

  it("stops without creating anything when two environments hold the same text", async () => {
    const other = await database();
    await other.exec(`insert into public.translations (environment_id, locale, scope, field, value, source_text, source_hash)
      values ('prod', 'en', 'ui', 'welcome.start', 'Begin', 'Commencer', 'h2')`);
    await expect(other.exec(migration)).rejects.toThrow(/en\/ui\/\/welcome\.start \(prod \+ sandbox-benoit\)/);
    const table = await other.query<{ missing: boolean }>("select to_regclass('public.translations_global') is null as missing");
    expect(table.rows[0].missing).toBe(true);
    await other.close();
  }, 30_000);

  it("validates only the English texts left as they were copied", async () => {
    const other = await database();
    await other.exec(migration);
    await other.exec("update public.translations_global set value = 'Begin' where locale = 'en' and field = 'welcome.start'");
    await other.exec(validation);
    expect(await rows(other)).toEqual([
      "de|welcome.start|Starten|draft|llm|Commencer|h2",
      "en|welcome.start|Begin|reviewed|human|Commencer|h2",
      "en|welcome.title|Where is Ava?|validated|llm|Où est Ava ?|h1",
    ]);
    const stamped = await other.query<{ ok: boolean }>(
      "select reviewed_at is not null and validated_at is not null and validated_by is null as ok from public.translations_global where status = 'validated'",
    );
    expect(stamped.rows[0].ok).toBe(true);
    await other.close();
  }, 30_000);
});

// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

// Replays the 4 Dec 2026 test (Quentin, sandbox-benoit): one browser redeemed a
// first link, then every new link's correct password was refused.
const CREATOR = "11111111-1111-4111-8111-111111111111";
const BROWSER = "22222222-2222-4222-8222-222222222222";
const OTHER_BROWSER = "33333333-3333-4333-8333-333333333333";
const FIRST = "44444444-4444-4444-8444-444444444444";
const SECOND = "55555555-5555-4555-8555-555555555555";
const SHARED = "66666666-6666-4666-8666-666666666666";

const hash = (letter: string) => letter.repeat(64);

async function migration(path: string): Promise<string> {
  return readFile(new URL(path, import.meta.url), "utf8");
}

describe("external test invitations: a browser moves to a new invitation", () => {
  let db: PGlite;

  // Schema as read in Lovable Cloud on 7 Dec 2026 (constraints and grant primary key).
  beforeEach(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      create table auth.users (id uuid primary key, is_anonymous boolean not null default false);
      create table public.admin_users (user_id uuid primary key, display_name text not null);
      create table public.external_test_invitations (
        id uuid primary key,
        environment_id text not null,
        created_by_user_id uuid not null references public.admin_users(user_id),
        tester_label text not null,
        code_hash text not null unique,
        created_at timestamptz not null default now(),
        valid_from timestamptz not null default now(),
        expires_at timestamptz not null default now() + interval '7 days',
        redeemed_at timestamptz,
        redeemed_by_user_id uuid references auth.users(id),
        revoked_at timestamptz
      );
      create table public.external_test_access_grants (
        anonymous_user_id uuid primary key references auth.users(id),
        invitation_id uuid not null references public.external_test_invitations(id),
        created_at timestamptz not null default now(),
        expires_at timestamptz not null
      );
      insert into public.admin_users values ('${CREATOR}', 'Benoît');
      insert into auth.users values ('${BROWSER}', true), ('${OTHER_BROWSER}', true);
    `);
    // Live function before the fix (0001 is the version read in the database).
    await db.exec(await migration("../../drizzle/migrations/0001_external_test_invitations_multi_use.sql"));
    await db.exec(`
      insert into public.external_test_invitations (id, environment_id, created_by_user_id, tester_label, code_hash, multi_use)
      values
        ('${FIRST}', 'sandbox-benoit', '${CREATOR}', 'Quentin Blum', '${hash("a")}', false),
        ('${SECOND}', 'sandbox-benoit', '${CREATOR}', 'Quentin Blum 2', '${hash("b")}', false),
        ('${SHARED}', 'sandbox-benoit', '${CREATOR}', 'Quentin Blum - 7', '${hash("c")}', true);
    `);
  }, 30_000);

  afterEach(async () => db.close());

  const redeem = async (invitation: string, code: string, browser = BROWSER) =>
    (await db.query<{ invitation_id: string }>(
      `select invitation_id from public.redeem_external_test_invitation('${invitation}', '${code}', '${browser}')`,
    )).rows;
  const grantOf = async (browser: string) =>
    (await db.query<{ invitation_id: string }>(
      `select invitation_id from public.external_test_access_grants where anonymous_user_id = '${browser}'`,
    )).rows[0]?.invitation_id;
  const applyFix = async () => {
    const sql = await migration("../../supabase/migrations/20261207120000_external_test_invitation_switch_and_code_copy.sql");
    await db.exec(sql);
    await db.exec(sql);
  };

  it("reproduces the refusal with the function live on 4 Dec", async () => {
    expect(await redeem(FIRST, hash("a"))).toHaveLength(1);
    await db.exec(`update public.external_test_invitations set revoked_at = now() where id = '${FIRST}'`);
    expect(await redeem(SECOND, hash("b"))).toHaveLength(0);
    expect(await redeem(SHARED, hash("c"))).toHaveLength(0);
  });

  it("accepts a new invitation's correct password and moves the browser's grant", async () => {
    await applyFix();
    expect(await redeem(FIRST, hash("a"))).toHaveLength(1);
    await db.exec(`update public.external_test_invitations set revoked_at = now() where id = '${FIRST}'`);

    expect(await redeem(SECOND, hash("b"))).toEqual([{ invitation_id: SECOND }]);
    expect(await grantOf(BROWSER)).toBe(SECOND);
    // Even while the previous link is still active, the new password wins.
    expect(await redeem(SHARED, hash("c"))).toEqual([{ invitation_id: SHARED }]);
    expect(await grantOf(BROWSER)).toBe(SHARED);
  });

  it("keeps every other refusal", async () => {
    await applyFix();
    expect(await redeem(SECOND, hash("a"))).toHaveLength(0); // wrong code
    expect(await redeem(SECOND, hash("b"))).toHaveLength(1);
    expect(await redeem(SECOND, hash("b"), OTHER_BROWSER)).toHaveLength(0); // single-use stays bound
    await db.exec(`update public.external_test_invitations set revoked_at = now() where id = '${FIRST}'`);
    expect(await redeem(FIRST, hash("a"), OTHER_BROWSER)).toHaveLength(0); // revoked
    await db.exec(`update public.external_test_invitations set expires_at = now() - interval '1 second' where id = '${SHARED}'`);
    expect(await redeem(SHARED, hash("c"), OTHER_BROWSER)).toHaveLength(0); // expired
    expect(await grantOf(OTHER_BROWSER)).toBeUndefined();
  });

  it("adds the column that keeps a copy of the code", async () => {
    await applyFix();
    const column = await db.query(
      `select 1 from information_schema.columns where table_name = 'external_test_invitations' and column_name = 'code_ciphertext'`,
    );
    expect(column.rows).toHaveLength(1);
  });
});

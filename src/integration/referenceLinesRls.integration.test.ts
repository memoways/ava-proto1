// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const MEMBER = "11111111-1111-4111-8111-111111111111";
const ADMIN = "22222222-2222-4222-8222-222222222222";
const PARTICIPANT = "33333333-3333-4333-8333-333333333333";
const migration = (name: string) => readFile(new URL(`../../supabase/migrations/${name}`, import.meta.url), "utf8");
const [table, correction] = await Promise.all([migration("20261225120000_character_reference_lines.sql"), migration("20261225220000_reference_lines_correction.sql")]);

describe("character_reference_lines RLS", () => {
  let db: PGlite;
  async function login(user: string | null, role = "authenticated") {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(user ? { sub: user, is_anonymous: user === PARTICIPANT } : {})]);
    await db.exec(`set role ${role}`);
  }
  const correct = (reply = "Corrigée.") => db.query("update public.character_reference_lines set reply = $1 where environment_id = 'prod' returning notion_page_id", [reply]);

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private;
      create type public.app_role as enum ('admin', 'user');
      create function auth.jwt() returns jsonb language sql stable as $$ select current_setting('request.jwt.claims', true)::jsonb $$;
      create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
      grant usage on schema auth, private to anon, authenticated, service_role;
      create function private.is_admin_member(candidate uuid) returns boolean language sql stable as $$ select coalesce(candidate = '${MEMBER}', false) $$;
      create function private.has_role(candidate uuid, wanted public.app_role) returns boolean language sql stable as $$ select coalesce(candidate = '${ADMIN}', false) $$;
      create function private.current_external_test_access() returns table (environment_id text) language sql stable as $$ select null::text where false $$;
      create table public.environments (id text primary key);
      insert into public.environments values ('prod'), ('sandbox-ulrich');
      alter default privileges in schema public grant all on tables to anon, authenticated;
    `);
    await db.exec(table);
    await db.exec(correction);
    // Applied twice: a replayed migration must not fail.
    await db.exec(correction);
    await db.exec(`insert into public.character_reference_lines (environment_id, notion_page_id, character_key, question, reply)
      values ('prod', 'a1', 'max', 'Question inventée ?', 'Réponse inventée.')`);
  }, 30_000);
  afterAll(async () => { await db?.close(); });

  it.each([["a member", MEMBER], ["an admin", ADMIN]])("lets %s correct the text of a line", async (_who, user) => {
    await login(user);
    expect((await correct(`Corrigée par ${user}.`)).rows).toEqual([{ notion_page_id: "a1" }]);
    await expect(correct(" ")).rejects.toThrow(/check constraint/i);
  });

  it("lets nobody change anything else from a browser", async () => {
    await login(ADMIN);
    await expect(db.query("update public.character_reference_lines set question = 'Autre ?'")).rejects.toThrow(/permission denied/i);
    await expect(db.query("delete from public.character_reference_lines")).rejects.toThrow(/permission denied/i);
    await expect(db.query("insert into public.character_reference_lines (environment_id, notion_page_id, character_key, question, reply) values ('prod', 'x', 'max', 'Q', 'R')")).rejects.toThrow(/permission denied/i);
  });

  it("keeps the players as readers", async () => {
    await login(PARTICIPANT);
    expect((await db.query("select notion_page_id from public.character_reference_lines")).rows).toHaveLength(1);
    expect((await correct()).rows).toEqual([]);
    await login(null, "anon");
    await expect(correct()).rejects.toThrow(/permission denied/i);
  });
});

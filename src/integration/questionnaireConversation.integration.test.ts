// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/** C10: the answers of a session opened only for the questionnaire go to the tester's last real conversation. */
const TESTER = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const INVITATION = "44444444-4444-4444-8444-444444444444";
const id = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, "0")}`;
const CURRENT = id(0);
const migration = await readFile(new URL("../../supabase/migrations/20261223010000_questionnaire_conversation.sql", import.meta.url), "utf8");

describe("questionnaire_conversation", () => {
  let db: PGlite;
  async function login(user: string | null, role = "authenticated") {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
    await db.exec(`set role ${role}`);
  }
  async function session(key: string, hoursAgo: number, sentences: number, extra: Record<string, unknown> = {}) {
    const log = Array.from({ length: sentences }, () => [{ role: "user", content: "Bonjour" }, { role: "emma", content: "Oui." }]).flat();
    const row = { user_id: TESTER, test_invitation_id: INVITATION, environment_id: "sandbox-benoit", questionnaire_responses: null, ...extra };
    await db.query(`insert into public.sessions (id, started_at, conversation_log, user_id, test_invitation_id, environment_id, questionnaire_responses)
      values ($1, now() - make_interval(hours => $2), $3, $4, $5, $6, $7)`,
    [key, hoursAgo, JSON.stringify([...log, { role: "user", content: " " }]), row.user_id, row.test_invitation_id, row.environment_id,
      row.questionnaire_responses && JSON.stringify(row.questionnaire_responses)]);
  }
  const resolve = async (key = CURRENT) =>
    (await db.query<{ target: string | null }>("select public.questionnaire_conversation($1) as target", [key])).rows[0].target;
  const answers = (target: string, from = CURRENT) => ({ version: "conversational-v2", session_context: { session_id: target, filled_from_session_id: from } });
  const save = async (target: string | null, data: unknown, key = CURRENT) =>
    (await db.query<{ saved: boolean }>("select public.save_questionnaire_for_conversation($1, $2, $3) as saved", [key, target, JSON.stringify(data)])).rows[0].saved;
  async function stored(key: string) {
    await db.exec("reset role");
    return (await db.query<{ q: unknown }>("select questionnaire_responses as q from public.sessions where id = $1", [key])).rows[0].q;
  }

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth, private to anon, authenticated, service_role;
      create table public.sessions (id uuid primary key, user_id uuid, started_at timestamptz, conversation_log jsonb,
        test_invitation_id uuid, environment_id text not null, questionnaire_responses jsonb);
      alter table public.sessions enable row level security;
      grant select, update on public.sessions to authenticated;
      create policy own_read on public.sessions for select to authenticated using (user_id = (select auth.uid()));
      create policy own_update on public.sessions for update to authenticated
        using (user_id = (select auth.uid()) and started_at > now() - interval '4 hours');
    `);
    await db.exec(migration);
    await db.exec(migration); // Can be replayed.
  }, 60_000);
  afterAll(async () => { await db.close(); });
  beforeEach(async () => { await db.exec("reset role; truncate public.sessions"); });

  it("replays the case of 19 December: next-day empty session, answers on the call of the day before", async () => {
    await session(id(1), 18, 18);
    await session(CURRENT, 0, 0);
    await login(TESTER);
    expect(await resolve()).toBe(id(1));
    // The direct update is still impossible for the page: more than four hours old.
    expect((await db.query("update public.sessions set questionnaire_responses = '{}' where id = $1", [id(1)])).affectedRows).toBe(0);
    expect(await save(id(1), answers(id(1)))).toBe(true);
    expect(await stored(id(1))).toEqual(answers(id(1)));
    expect(await stored(CURRENT)).toBeNull();
    // Once answered, never overwritten.
    await login(TESTER);
    expect(await resolve()).toBeNull();
    expect(await save(id(1), answers(id(1)))).toBe(false);
  });
  it("takes the latest real conversation and skips the empty ones", async () => {
    await session(id(1), 48, 9); await session(id(2), 20, 2); await session(id(3), 10, 1); await session(CURRENT, 0, 1);
    await login(TESTER);
    expect(await resolve()).toBe(id(2));
  });
  it("never goes further back when the latest conversation is already answered", async () => {
    await session(id(1), 48, 9); await session(id(2), 20, 5, { questionnaire_responses: { version: "prd4" } }); await session(CURRENT, 0, 0);
    await login(TESTER);
    expect(await resolve()).toBeNull();
    expect(await save(id(1), answers(id(1)))).toBe(false);
    expect(await stored(id(1))).toBeNull();
  });
  it.each<[string, () => Promise<void>]>([
    ["the current session is a real conversation", async () => { await session(id(1), 20, 5); await session(CURRENT, 0, 2); }],
    ["the current session is already answered", async () => { await session(id(1), 20, 5); await session(CURRENT, 0, 0, { questionnaire_responses: {} }); }],
    ["no invitation (team, public)", async () => { await session(id(1), 20, 5, { test_invitation_id: null }); await session(CURRENT, 0, 0, { test_invitation_id: null }); }],
    ["another person", async () => { await session(id(1), 20, 5, { user_id: OTHER }); await session(CURRENT, 0, 0); }],
    ["another invitation", async () => { await session(id(1), 20, 5, { test_invitation_id: OTHER }); await session(CURRENT, 0, 0); }],
    ["another environment", async () => { await session(id(1), 20, 5, { environment_id: "prod" }); await session(CURRENT, 0, 0); }],
    ["more than seven days", async () => { await session(id(1), 24 * 7 + 1, 5); await session(CURRENT, 0, 0); }],
    ["a later conversation", async () => { await session(CURRENT, 2, 0); await session(id(1), 1, 5); }],
    ["the current session is older than four hours", async () => { await session(id(1), 20, 5); await session(CURRENT, 5, 0); }],
  ])("stays on the current session: %s", async (_label, arrange) => {
    await arrange();
    await login(TESTER);
    expect(await resolve()).toBeNull();
    expect(await save(id(1), answers(id(1)))).toBe(false);
    expect(await stored(id(1))).toBeNull();
  });
  it("tolerates an unreadable log", async () => {
    await session(id(1), 20, 5); await session(id(2), 10, 0); await session(CURRENT, 0, 0);
    await db.query("update public.sessions set conversation_log = '\"x\"' where id = $1", [id(2)]);
    await db.query("update public.sessions set conversation_log = null where id = $1", [CURRENT]);
    await login(TESTER);
    expect(await resolve()).toBe(id(1));
  });
  it("refuses someone else's session, unlinked or oversized answers, and an anonymous caller", async () => {
    await session(id(1), 20, 5); await session(CURRENT, 0, 0);
    await login(OTHER);
    expect(await resolve()).toBeNull();
    expect(await save(id(1), answers(id(1)))).toBe(false);
    await login(TESTER);
    await expect(save(id(1), answers(id(2)))).rejects.toThrow("invalid questionnaire");
    await expect(save(id(1), answers(id(1), id(3)))).rejects.toThrow("invalid questionnaire");
    await expect(save(id(1), { ...answers(id(1)), text: "x".repeat(300_000) })).rejects.toThrow("invalid questionnaire");
    await login(null, "anon");
    await expect(resolve()).rejects.toThrow(/permission denied/);
    await expect(save(id(1), answers(id(1)))).rejects.toThrow(/permission denied/);
    await login(TESTER);
    await expect(db.query("select private.player_sentences('[]')")).rejects.toThrow(/permission denied/);
  });
});

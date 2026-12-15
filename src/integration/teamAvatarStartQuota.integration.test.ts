// @vitest-environment node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const read = (name: string) => readFile(new URL(`../../supabase/migrations/${name}`, import.meta.url), "utf8");
const seats = await read("20261214120000_conversation_seats.sql");
const quota = await read("20261215230000_team_avatar_start_quota.sql");

const TEAM = "11111111-1111-4111-8111-111111111111";
const PLAYER = "22222222-2222-4222-8222-222222222222";
const TEAM_SESSION = "10000000-0000-4000-8000-000000000001";
const PLAYER_SESSION = "10000000-0000-4000-8000-000000000002";
const STATION_CODE = "station-code-aaaaaaaaaaaaaaaa";

describe("video start quota: 30 for the team, 3 for a player", () => {
  let db: PGlite;
  async function consume(user: string, session: string, bucket = "streaming-avatar-start") {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
    await db.exec("set role authenticated");
    const { rows } = await db.query<{ d: { allowed: boolean; limit: number; reason?: string } }>(
      "select public.consume_game_rate_limit($1, $2) as d", [bucket, session]);
    return rows[0].d;
  }
  async function allowedOf(count: number, user: string, session: string, bucket?: string) {
    let allowed = 0;
    for (let n = 0; n < count; n++) if ((await consume(user, session, bucket)).allowed) allowed++;
    return allowed;
  }

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth, private to authenticated, service_role;
      grant execute on function auth.uid() to authenticated, service_role;
      create table public.admin_users (user_id uuid primary key);
      insert into public.admin_users values ('${TEAM}');
      create function private.is_admin_member(candidate uuid) returns boolean
        language sql stable security definer set search_path = pg_catalog, public, private
        as $$ select candidate is not null and exists (select 1 from public.admin_users where user_id = candidate) $$;
      create table public.admin_settings (key text, environment_id text, value jsonb, primary key (key, environment_id));
      create table public.sessions (id uuid primary key, user_id uuid, started_at timestamptz, environment_id text not null);
      create table private.game_rate_limits (user_id uuid, bucket text, window_started_at timestamptz,
        request_count integer, primary key (user_id, bucket));
      insert into public.sessions values
        ('${TEAM_SESSION}', '${TEAM}', now(), 'sandbox-ulrich'), ('${PLAYER_SESSION}', '${PLAYER}', now(), 'prod');
    `);
    await db.exec(seats);
    await db.exec(quota);
  }, 30_000);
  afterAll(async () => { await db?.close(); });
  beforeEach(async () => {
    await db.exec("reset role; delete from private.game_rate_limits; delete from public.admin_settings; delete from private.conversation_seats;");
  });

  it("refuses a player's 4th start and a team member's 31st", async () => {
    expect(await allowedOf(5, PLAYER, PLAYER_SESSION)).toBe(3);
    expect(await allowedOf(32, TEAM, TEAM_SESSION)).toBe(30);
  });

  it("never refuses to close the rooms it let open, and leaves the other buckets alone", async () => {
    expect(await allowedOf(31, TEAM, TEAM_SESSION, "streaming-avatar-end")).toBe(31);
    expect((await consume(TEAM, TEAM_SESSION, "summarize-session")).limit).toBe(5);
  });

  it("limits on: the team still needs a video seat, and a station keeps its own limit", async () => {
    const value = { enabled: true, videoMax: 2, voiceMax: 10, leaseSeconds: 90, stationStartsPer10Min: 12,
      stations: [{ id: "s1", label: "S1", codeHash: createHash("sha256").update(STATION_CODE, "utf8").digest("hex") }] };
    await db.query("insert into public.admin_settings values ('concurrency_limits', 'prod', $1), ('concurrency_limits', 'sandbox-ulrich', $1)", [JSON.stringify(value)]);
    expect(await consume(TEAM, TEAM_SESSION)).toMatchObject({ allowed: false, reason: "no_video_seat" });
    await db.query("select public.acquire_conversation_seat($1, true, $2)", [TEAM_SESSION, STATION_CODE]);
    expect((await consume(TEAM, TEAM_SESSION)).limit).toBe(12);
  });
});

// @vitest-environment node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const ADMIN = "11111111-1111-4111-8111-111111111111";
const STATION_CODE_A = "station-code-aaaaaaaaaaaaaaaa";
const STATION_CODE_B = "station-code-bbbbbbbbbbbbbbbb";
const sha = (code: string) => createHash("sha256").update(code, "utf8").digest("hex");
const migration = await readFile(new URL("../../supabase/migrations/20261214120000_conversation_seats.sql", import.meta.url), "utf8");

const lineStatusMigration = await readFile(new URL("../../supabase/migrations/20261215100000_conversation_line_status.sql", import.meta.url), "utf8");

const festivalMigration = await readFile(new URL("../../supabase/migrations/20261215160000_festival_budget.sql", import.meta.url), "utf8");

/** Player n owns session n (uuids built from the index). */
const player = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const session = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

interface Decision {
  enforced: boolean;
  granted: "video" | "voice" | null;
  reason: string;
  stationId?: string | null;
  retryAfter?: number;
  occupancy?: { video: number; voice: number; videoMax: number; voiceMax: number };
}

describe("conversation seats (Soleure lot 1)", () => {
  let db: PGlite;

  async function login(user: string | null) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
    await db.exec("set role authenticated");
  }
  async function asRoot<T>(fn: () => Promise<T>): Promise<T> {
    await db.exec("reset role");
    return fn();
  }
  async function acquire(n: number, wantsVideo: boolean, station: string | null = null): Promise<Decision> {
    await login(player(n));
    const { rows } = await db.query<{ d: Decision }>(
      "select public.acquire_conversation_seat($1, $2, $3) as d", [session(n), wantsVideo, station]);
    return rows[0].d;
  }
  async function setLimits(value: Record<string, unknown> | null, environment = "prod") {
    await asRoot(async () => {
      await db.query("delete from public.admin_settings where key = 'concurrency_limits' and environment_id = $1", [environment]);
      if (value) {
        await db.query("insert into public.admin_settings (key, environment_id, value) values ('concurrency_limits', $1, $2)",
          [environment, JSON.stringify(value)]);
      }
    });
  }
  const festival = {
    enabled: true, videoMax: 2, voiceMax: 10, leaseSeconds: 90, stationStartsPer10Min: 30,
    stations: [
      { id: "s1", label: "Station 1", codeHash: sha(STATION_CODE_A) },
      { id: "s2", label: "Station 2", codeHash: sha(STATION_CODE_B) },
    ],
  };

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
      insert into public.admin_users values ('${ADMIN}');
      create function private.is_admin_member(candidate uuid) returns boolean
        language sql stable security definer set search_path = pg_catalog, public, private
        as $$ select candidate is not null and exists (select 1 from public.admin_users where user_id = candidate) $$;
      grant execute on function private.is_admin_member(uuid) to authenticated, service_role;
      create table public.admin_settings (key text, environment_id text, value jsonb, primary key (key, environment_id));
      create table public.sessions (id uuid primary key, user_id uuid, started_at timestamptz, environment_id text not null,
        ended_at timestamptz, duration_seconds integer, first_max_response_at timestamptz, streaming_avatar_first_frame_ms integer);
      create table public.audio_latencies (environment_id text, direction text, created_at timestamptz default now(), tts_text_len integer, metadata_json jsonb);
      create table public.llm_usage (session_id uuid, created_at timestamptz default now(), cost_usd numeric, status text);
      create table private.game_rate_limits (user_id uuid, bucket text, window_started_at timestamptz,
        request_count integer, primary key (user_id, bucket));
    `);
    for (let n = 1; n <= 20; n++) {
      await db.query("insert into public.sessions (id, user_id, started_at, environment_id) values ($1, $2, now(), 'prod')", [session(n), player(n)]);
    }
    await db.query("insert into public.sessions (id, user_id, started_at, environment_id) values ($1, $2, now(), 'sandbox-ulrich')", [session(99), player(99)]);
    await db.exec(migration);
    await db.exec(lineStatusMigration);
    await db.exec(festivalMigration);
  }, 30_000);
  afterAll(async () => { await db?.close(); });
  beforeEach(async () => {
    await asRoot(async () => {
      await db.exec("delete from private.conversation_seats; delete from private.conversation_admissions; delete from private.game_rate_limits;");
    });
    await setLimits(null);
    await setLimits(null, "sandbox-ulrich");
  });

  it("changes nothing while the limits are off (default)", async () => {
    expect(await acquire(1, true)).toMatchObject({ enforced: false, granted: "video", reason: "limits_off" });
    expect(await acquire(2, false)).toMatchObject({ enforced: false, granted: "voice" });
    const { rows } = await asRoot(() => db.query("select count(*)::int as n from private.conversation_seats"));
    expect(rows).toEqual([{ n: 0 }]);
  });

  it("gives video only to declared stations: any other tablet gets voice", async () => {
    await setLimits(festival);
    expect(await acquire(1, true)).toMatchObject({ enforced: true, granted: "voice", reason: "not_station" });
    expect(await acquire(2, true, "not-a-declared-station-code")).toMatchObject({ granted: "voice", reason: "not_station" });
    expect(await acquire(3, true, STATION_CODE_A)).toMatchObject({ granted: "video", reason: "station", stationId: "s1" });
  });

  it("a station keeps its video place for a voice-only character", async () => {
    await setLimits(festival);
    expect(await acquire(1, false, STATION_CODE_B)).toMatchObject({ granted: "video", stationId: "s2" });
  });

  it("3rd video falls back to voice, 11th voice is refused and counted", async () => {
    await setLimits({ ...festival, stations: [...festival.stations, { id: "s3", label: "Coulisses", codeHash: sha("station-code-cccccccccccccccc") }] });
    expect((await acquire(1, true, STATION_CODE_A)).granted).toBe("video");
    expect((await acquire(2, true, STATION_CODE_B)).granted).toBe("video");
    expect(await acquire(3, true, "station-code-cccccccccccccccc")).toMatchObject({ granted: "voice", reason: "video_full" });
    for (let n = 4; n <= 12; n++) expect((await acquire(n, false)).granted).toBe("voice");
    const refused = await acquire(13, false);
    expect(refused).toMatchObject({ granted: null, reason: "voice_full", occupancy: { video: 2, voice: 10 } });
    await login(ADMIN);
    const { rows } = await db.query<{ o: { today: Record<string, number>; seats: unknown[] } }>(
      "select public.admin_conversation_occupancy('prod') as o");
    expect(rows[0].o.today.voice_full).toBe(1);
    expect(rows[0].o.seats).toHaveLength(12);
  });

  it("frees an expired seat (closed tab) and a released one (hang-up)", async () => {
    await setLimits({ ...festival, voiceMax: 1 });
    expect((await acquire(1, false)).granted).toBe("voice");
    expect((await acquire(2, false)).granted).toBeNull();
    // The heartbeat keeps the seat; 2 minutes of silence lets it go.
    await login(player(1));
    expect((await db.query<{ h: { active: boolean } }>("select public.heartbeat_conversation_seat($1) as h", [session(1)])).rows[0].h.active).toBe(true);
    await asRoot(() => db.query("update private.conversation_seats set heartbeat_at = now() - interval '2 minutes'"));
    expect((await acquire(3, false)).granted).toBe("voice");
    await login(player(1));
    expect((await db.query<{ h: { active: boolean } }>("select public.heartbeat_conversation_seat($1) as h", [session(1)])).rows[0].h.active).toBe(false);
    // Hang-up releases at once.
    await login(player(3));
    await db.query("select public.release_conversation_seat($1, 'hangup')", [session(3)]);
    expect((await acquire(4, false)).granted).toBe("voice");
  });

  it("a station's new call replaces its old seat; the same session gets the same answer", async () => {
    await setLimits({ ...festival, videoMax: 1 });
    expect((await acquire(1, true, STATION_CODE_A)).granted).toBe("video");
    expect(await acquire(1, true, STATION_CODE_A)).toMatchObject({ granted: "video", reason: "already_seated" });
    expect(await acquire(2, true, STATION_CODE_A)).toMatchObject({ granted: "video", reason: "station" });
  });

  it("refuses a session the caller does not own", async () => {
    await setLimits(festival);
    await login(player(2));
    await expect(db.query("select public.acquire_conversation_seat($1, true, null)", [session(1)])).rejects.toThrow(/ownership/);
    await expect(db.query("select public.admin_conversation_occupancy('prod')")).rejects.toThrow(/admin role/);
  });

  it("a sandbox follows production until it has its own setting", async () => {
    await setLimits({ ...festival, voiceMax: 0 });
    expect((await acquire(99, false)).granted).toBeNull();
    await setLimits({ enabled: false }, "sandbox-ulrich");
    expect(await acquire(99, false)).toMatchObject({ enforced: false });
  });

  it("video start: needs a video seat when on, stations get their own quota", async () => {
    const start = async (n: number) => {
      await login(player(n));
      return (await db.query<{ r: { allowed: boolean; limit: number; reason?: string } }>(
        "select public.consume_game_rate_limit('streaming-avatar-start', $1) as r", [session(n)])).rows[0].r;
    };
    // Off: the historic 3 starts per 10 minutes.
    for (let i = 0; i < 3; i++) expect((await start(1)).allowed).toBe(true);
    expect((await start(1)).allowed).toBe(false);
    await setLimits(festival);
    expect(await start(2)).toMatchObject({ allowed: false, reason: "no_video_seat" });
    await acquire(3, false);
    expect(await start(3)).toMatchObject({ allowed: false, reason: "no_video_seat" });
    await acquire(4, true, STATION_CODE_A);
    for (let i = 0; i < 10; i++) expect(await start(4)).toMatchObject({ allowed: true, limit: 30 });
  });

  async function lineStatus(n: number, station: string | null = null) {
    await login(player(n));
    return (await db.query<{ s: { free: boolean; retryAfter: number } }>(
      "select public.conversation_line_status($1, $2) as s", [session(n), station])).rows[0].s;
  }

  it("estimates the wait from the oldest voice call and the duration of the experience", async () => {
    await setLimits({ ...festival, voiceMax: 2 });
    await asRoot(() => db.query(`insert into public.admin_settings values ('ava_gameplay_settings', 'prod', '{"TIMEOUT_SECONDS": 600}')`));
    await acquire(1, false);
    await acquire(2, false);
    await asRoot(() => db.query("update private.conversation_seats set acquired_at = now() - interval '400 seconds' where session_id = $1", [session(1)]));
    const refused = await acquire(3, false);
    expect(refused.granted).toBeNull();
    expect(refused.retryAfter).toBeGreaterThan(190);
    expect(refused.retryAfter).toBeLessThanOrEqual(200);
    const busy = await lineStatus(3);
    expect(busy.free).toBe(false);
    expect(busy.retryAfter).toBeLessThanOrEqual(200);
    // A station still has a video place.
    expect((await lineStatus(3, STATION_CODE_A)).free).toBe(true);
    await login(player(2));
    await db.query("select public.release_conversation_seat($1, 'hangup')", [session(2)]);
    expect(await lineStatus(3)).toEqual({ free: true, retryAfter: 0 });
    // Looking reserves nothing, and only the owner of the session can look.
    expect((await acquire(4, false)).granted).toBe("voice");
    await login(player(5));
    await expect(db.query("select public.conversation_line_status($1, null)", [session(3)])).rejects.toThrow(/ownership/);
    await asRoot(() => db.query("delete from public.admin_settings where key = 'ava_gameplay_settings'"));
  });

  it("a second call of the same session takes a seat again, or is refused", async () => {
    await setLimits({ ...festival, voiceMax: 1 });
    await acquire(1, false);
    await db.query("select public.release_conversation_seat($1, 'hangup')", [session(1)]);
    expect(await acquire(1, false)).toMatchObject({ granted: "voice", occupancy: { voice: 1 } });
    expect((await acquire(2, false)).granted).toBeNull();
    await login(player(1));
    await db.query("select public.release_conversation_seat($1, 'hangup')", [session(1)]);
    expect((await acquire(2, false)).granted).toBe("voice");
    expect((await acquire(1, false)).granted).toBeNull();
  });
});

// @vitest-environment node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { festivalDefaults, type FestivalReport } from "@/services/festivalBudget";
import { serviceById } from "@/services/servicePlans";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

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

describe("festival budget (Soleure lot 2)", () => {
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
  async function setBudget(value: Record<string, unknown> | null, environment = "prod") {
    await asRoot(async () => {
      await db.exec("delete from public.admin_settings where key = 'festival_budget'");
      if (value) await db.query("insert into public.admin_settings (key, environment_id, value) values ('festival_budget', $1, $2)", [environment, JSON.stringify(value)]);
    });
  }
  async function report(n: number, kind: string, seconds: number, segment = n) {
    await login(player(n));
    await db.query("select public.report_conversation_usage($1, $2, $3, 'p', 'm', $4)",
      [session(n), `20000000-0000-4000-8000-${String(segment).padStart(12, "0")}`, kind, seconds]);
  }
  /** Session n started this many minutes ago (the server bounds a report to the elapsed time). */
  const age = (n: number, minutes: number) => asRoot(() =>
    db.query("update public.sessions set started_at = now() - make_interval(mins => $2) where id = $1", [session(n), minutes]));
  async function view(): Promise<FestivalReport> {
    await login(ADMIN);
    return (await db.query<{ r: FestivalReport }>("select public.admin_festival_report('prod') as r")).rows[0].r;
  }
  const festival = {
    enabled: true, videoMax: 2, voiceMax: 10, leaseSeconds: 90, stationStartsPer10Min: 30,
    stations: [
      { id: "s1", label: "Station 1", codeHash: sha(STATION_CODE_A) },
      { id: "s2", label: "Station 2", codeHash: sha(STATION_CODE_B) },
    ],
  };

  beforeAll(async () => {
    // The database reads this clock. It runs from noon: minutes count on the day they started, so just
    // after midnight in Zurich « today's » minutes of these tests fell on the day before.
    const clock = Date.now.bind(Date);
    const toNoon = new Date(clock()).setUTCHours(11, 0, 0, 0) - clock();
    vi.spyOn(Date, "now").mockImplementation(() => clock() + toNoon);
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
    await db.exec(festivalMigration); // replayable
  }, 30_000);
  afterAll(async () => { await db?.close(); vi.restoreAllMocks(); });
  beforeEach(async () => {
    await asRoot(async () => {
      await db.exec("delete from private.conversation_seats; delete from private.conversation_admissions; delete from private.conversation_usage; delete from public.audio_latencies; delete from public.llm_usage; update public.sessions set started_at = now(), duration_seconds = null, ended_at = null, first_max_response_at = null, streaming_avatar_first_frame_ms = null;");
    });
    await setLimits(null);
    await setBudget(null);
  });

  it("without settings: video stays open, defaults match the admin screen", async () => {
    expect(await acquire(1, true)).toMatchObject({ enforced: false, granted: "video", reason: "limits_off" });
    const result = await view();
    expect(result.settings).toEqual(festivalDefaults);
    expect(result.days).toHaveLength(7);
    expect(result.videoBlock).toBeNull();
  });

  it("« voix partout » closes video, limits on or off, and counts it", async () => {
    await setBudget({ voiceEverywhere: true });
    expect(await acquire(1, true)).toMatchObject({ enforced: true, granted: "voice", reason: "voice_everywhere", seated: false });
    expect(await acquire(2, false)).toMatchObject({ enforced: false, granted: "voice" });
    await setLimits(festival);
    expect(await acquire(3, true, STATION_CODE_A)).toMatchObject({ granted: "voice", reason: "voice_everywhere" });
    expect((await view()).totals).toMatchObject({ movedToVoice: 2, refusals: 0 });
  });

  it("never cuts a video conversation already started", async () => {
    await setLimits(festival);
    expect((await acquire(1, true, STATION_CODE_A)).granted).toBe("video");
    await setBudget({ voiceEverywhere: true });
    expect(await acquire(1, true, STATION_CODE_A)).toMatchObject({ granted: "video", reason: "already_seated" });
  });

  it("a station kept from video uses its video place in voice; others are still refused", async () => {
    await setLimits({ ...festival, voiceMax: 1 });
    await setBudget({ voiceEverywhere: true });
    expect((await acquire(1, false)).granted).toBe("voice");
    expect(await acquire(2, false)).toMatchObject({ granted: null, reason: "voice_full" });
    expect((await acquire(3, true, STATION_CODE_A)).granted).toBe("voice");
    expect((await acquire(4, true, STATION_CODE_B)).granted).toBe("voice");
  });

  it("the daily cap closes video once today's minutes are spent", async () => {
    await setLimits(festival);
    await setBudget({ videoMinutesPerDay: 10 });
    await age(1, 30);
    await report(1, "video", 9 * 60);
    expect((await acquire(2, true, STATION_CODE_A)).granted).toBe("video");
    await report(1, "video", 10 * 60);
    expect(await acquire(3, true, STATION_CODE_B)).toMatchObject({ granted: "voice", reason: "video_daily_cap" });
    // Yesterday's minutes do not count.
    await asRoot(() => db.exec("update private.conversation_usage set started_at = now() - interval '25 hours'"));
    expect((await acquire(4, true, STATION_CODE_B)).granted).toBe("video");
  });

  it("the envelope closes video at 100 % during the period, unless switched off", async () => {
    const { rows: [{ today, later }] } = await asRoot(() => db.query<{ today: string; later: string }>(
      "select (now() at time zone 'Europe/Zurich')::date::text as today, ((now() at time zone 'Europe/Zurich')::date + 1)::text as later"));
    const budget = { startsOn: today, envelopeUsd: 100, fixedUsd: 99 };
    await setLimits(festival);
    await setBudget(budget);
    expect((await acquire(1, true, STATION_CODE_A)).granted).toBe("video");
    await asRoot(() => db.query("insert into public.llm_usage values ($1, now(), 1.25, 'success')", [session(1)]));
    expect((await view()).cost).toMatchObject({ fixedUsd: 99, llmUsd: 1.25, totalUsd: 100.25 });
    expect(await acquire(2, true, STATION_CODE_B)).toMatchObject({ granted: "voice", reason: "budget_reached" });
    await setBudget({ ...budget, stopVideoAtBudget: false });
    expect((await acquire(3, true, STATION_CODE_B)).granted).toBe("video");
    await setBudget({ ...budget, startsOn: later });
    expect((await acquire(4, true, STATION_CODE_A)).granted).toBe("video");
  });

  it("an environment never inherits the budget of production", async () => {
    await setBudget({ voiceEverywhere: true });
    expect(await acquire(99, true)).toMatchObject({ enforced: false, granted: "video" });
  });

  it("a broken or absurd setting never blocks a call", async () => {
    await setBudget({ startsOn: "2027-02-31", envelopeUsd: "oops", videoMinutesPerDay: -4, voiceEverywhere: "yes" });
    expect((await view()).settings).toMatchObject({ startsOn: null, envelopeUsd: null, videoMinutesPerDay: 0, voiceEverywhere: false });
    await setBudget({ videoMinutesPerDay: 10 });
    await asRoot(() => db.exec("alter table private.conversation_usage rename to usage_away"));
    try {
      expect((await acquire(1, true)).granted).toBe("video");
    } finally {
      await asRoot(() => db.exec("alter table private.usage_away rename to conversation_usage"));
    }
  });

  it("bounds a report to the session: owner only, never longer than the session, never shorter than before", async () => {
    await age(1, 10);
    await report(1, "transcription", 14_000);
    await report(1, "transcription", 60);
    await report(1, "transcription", 5_000, 2);
    const { rows } = await asRoot(() => db.query<{ s: number }>("select sum(seconds)::float as s from private.conversation_usage"));
    expect(rows[0].s).toBeGreaterThanOrEqual(720);
    expect(rows[0].s).toBeLessThan(725);
    await login(player(2));
    await expect(db.query("select public.report_conversation_usage($1, gen_random_uuid(), 'video', 'p', 'm', 5)", [session(1)])).rejects.toThrow(/ownership/);
    await expect(db.query("select public.report_conversation_usage($1, gen_random_uuid(), 'video', 'p', 'm', 'NaN')", [session(2)])).rejects.toThrow(/invalid/);
    await expect(db.query("select public.admin_festival_report('prod')")).rejects.toThrow(/admin/);
  });

  it("adds up conversations, minutes, credits and cost beyond what is included", async () => {
    await setLimits({ ...festival, voiceMax: 1 });
    await setBudget({ videoIncludedMinutes: 10, videoUsdPerMinute: 0.5, voiceIncludedCredits: 100, voiceUsdPer1000Credits: 100, transcriptionUsdPerMinute: 0.01 });
    for (const n of [1, 2, 3]) await age(n, 30);
    await report(1, "video", 12 * 60);
    await report(1, "transcription", 20 * 60, 11);
    await asRoot(async () => {
      await db.query("update public.sessions set first_max_response_at = now() where id = any($1)", [[session(1), session(2), session(3)]]);
      // Not measured: its duration counts.
      await db.query("update public.sessions set streaming_avatar_first_frame_ms = 900, duration_seconds = 240 where id = $1", [session(2)]);
      const said = (provider: string, model: string, length: number, error = "ok") => db.query(
        "insert into public.audio_latencies (environment_id, direction, tts_text_len, metadata_json) values ('prod', 'out', $1, $2)",
        [length, JSON.stringify({ provider, model, error_type: error })]);
      await said("elevenlabs", "eleven_flash_v2_5", 1000);
      await said("elevenlabs", "eleven_v4", 1000, "quota");
      await said("gradium", "x", 70);
      await db.query("insert into public.llm_usage values ($1, now(), 2, 'success'), ($1, now(), null, 'cost_fetch_failed'), (null, now(), 50, 'success')", [session(3)]);
    });
    await acquire(4, false);
    await acquire(5, false);
    const result = await view();
    expect(result.totals).toMatchObject({ videoConversations: 2, voiceConversations: 1, refusals: 1, videoMinutes: 16, videoEstimated: 1,
      voiceCredits: 220, otherVoiceCharacters: 70, llmUsd: 2, llmUnpriced: 1, transcriptionMinutes: 20 });
    expect(result.cost).toMatchObject({ videoUsd: 3, voiceUsd: 12, llmUsd: 2, transcriptionUsd: 0.2, totalUsd: 17.2 });
  });

  it("uses the same ElevenLabs credits per character as the consumption screens", async () => {
    const families = serviceById("elevenlabs")!.modelFamilies!;
    for (const family of families) for (const model of family.models) {
      await asRoot(async () => {
        await db.exec("delete from public.audio_latencies");
        await db.query("insert into public.audio_latencies (environment_id, direction, tts_text_len, metadata_json) values ('prod', 'out', 1000, $1)",
          [JSON.stringify({ provider: "elevenlabs", model })]);
      });
      expect((await view()).totals.voiceCredits, model).toBeCloseTo(family.creditsPerChar * 1000);
    }
  });
});

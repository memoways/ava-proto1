// @vitest-environment node
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { INCIDENT_BOUNDS, incidentDefaults, type IncidentNumberKey, type IncidentReport } from "@/services/incidentAlerts";
import type { IncidentMessage } from "../../supabase/functions/_shared/incidentAlerts";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const ADMIN = "11111111-1111-4111-8111-111111111111";
const sqlFile = (name: string) => readFile(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const detection = await sqlFile("20261219120000_incident_alerts");
// PGlite has no pg_net: `net.http_post` is replaced below.
const onEvent = (await sqlFile("20261219170000_incident_alerts_on_event")).replace("CREATE EXTENSION IF NOT EXISTS pg_net;", "");
const withContext = await sqlFile("20261219180000_incident_alert_context");
const closeCalls = await sqlFile("20261219190000_incident_context_close_calls");
const session = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("festival outage alerts (lot 1)", () => {
  let db: PGlite;

  const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<{ v: T }>(sql, params)).rows[0].v;
  const settings = async (value: Record<string, unknown> | null, environment = "prod") => {
    await db.query("delete from public.admin_settings where key = 'incident_alerts' and environment_id = $1", [environment]);
    if (value) await db.query("insert into public.admin_settings values ('incident_alerts', $1, $2)", [environment, JSON.stringify(value)]);
  };
  const posts = () => one<number>("select count(*)::int as v from net.calls");
  const token = () => one<string>("select token as v from private.incident_alert_runner");
  const claim = async () => one<IncidentMessage[]>("select public.claim_incident_alerts($1) as v", [await token()]);
  const sent = async (message: IncidentMessage) =>
    db.query("select public.mark_incident_alert_sent($1, $2, $3)", [await token(), message.id, message.phase]);
  /** Claims what is due and marks it sent, like the Edge Function. */
  const deliver = async () => {
    const messages = await claim();
    for (const message of messages) await sent(message);
    return messages;
  };
  const at = (secondsAgo: number) => `now() - interval '${secondsAgo} seconds'`;
  const llm = (n: number, secondsAgo: number, message: string | null, feature = "prd4_chat") => db.query(
    `insert into public.llm_usage (session_id, feature_key, status, error_message, created_at) values ($1, $2, $3, $4, ${at(secondsAgo)})`,
    [n ? session(n) : null, feature, message === null ? "success" : "error", message]);
  const voice = (n: number, secondsAgo: number, errorType: string, message = "", direction = "out") => db.query(
    `insert into public.audio_latencies values ($1, 'prod', $2, ${at(secondsAgo)}, $3)`,
    [session(n), direction, JSON.stringify({ error_type: errorType, error_message: message })]);
  const problem = (n: number, secondsAgo: number, component: string, message: string) => db.query(
    `insert into public.voice_error_events values ($1, 'prod', $2, $3, ${at(secondsAgo)})`, [session(n), component, message]);
  const reply = (n: number, secondsAgo: number, status: string, extra: Record<string, unknown> = {}) => db.query(
    `insert into public.voice_turn_events (session_id, environment_id, event_name, severity, metadata_json, created_at)
     values ($1, 'prod', 'voice_turn_finished', $2, $3, ${at(secondsAgo)})`,
    [session(n), status === "failed" ? "failed" : "ok", JSON.stringify({ status, ...extra })]);
  /** Time passes: every stored instant moves back. */
  const later = (minutes: number) => db.exec(`
    update public.llm_usage set created_at = created_at - interval '${minutes} minutes';
    update public.audio_latencies set created_at = created_at - interval '${minutes} minutes';
    update public.voice_error_events set created_at = created_at - interval '${minutes} minutes';
    update public.voice_turn_events set created_at = created_at - interval '${minutes} minutes';
    update private.incident_alerts set first_seen_at = first_seen_at - interval '${minutes} minutes',
      last_seen_at = last_seen_at - interval '${minutes} minutes', opened_at = opened_at - interval '${minutes} minutes',
      closed_at = closed_at - interval '${minutes} minutes', claimed_at = claimed_at - interval '${minutes} minutes';`);

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private; create schema net;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth, private to authenticated, service_role;
      create function private.is_admin_member(candidate uuid) returns boolean language sql stable as $$ select candidate = '${ADMIN}'::uuid $$;
      create table net.calls (url text, body jsonb, headers jsonb);
      create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint
        language sql as $$ insert into net.calls values (url, body, headers) returning 1::bigint $$;
      create table public.environments (id text primary key, label text);
      insert into public.environments values ('prod', 'Production'), ('sandbox-benoit', 'Benoît');
      create table public.admin_settings (key text, environment_id text, value jsonb, primary key (key, environment_id));
      create table public.sessions (id uuid primary key, environment_id text not null, started_at timestamptz,
        streaming_avatar_first_frame_ms integer, streaming_avatar_fallback_reason text);
      create table public.llm_usage (session_id uuid, feature_key text, status text, error_message text, created_at timestamptz, model text);
      create table public.audio_latencies (session_id uuid, environment_id text, direction text, created_at timestamptz, metadata_json jsonb);
      create table public.voice_error_events (session_id uuid, environment_id text, component text, error_message text, created_at timestamptz, provider text);
      create table public.voice_turn_events (id uuid default gen_random_uuid(), session_id uuid, environment_id text, event_name text,
        severity text, metadata_json jsonb, created_at timestamptz);
    `);
    await db.exec(detection);
    await db.exec(onEvent);
    await db.exec(onEvent); // replayable
    await db.exec(withContext);
    await db.exec(withContext);
    await db.exec(closeCalls);
  }, 30_000);
  afterAll(async () => { await db?.close(); });
  beforeEach(async () => {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);
      delete from net.calls; delete from private.incident_alerts; delete from public.admin_settings; delete from public.llm_usage;
      delete from public.audio_latencies; delete from public.voice_error_events; delete from public.voice_turn_events; delete from public.sessions;
      update private.incident_alert_runner set last_tick_at = null, last_error = null;`);
    for (let n = 1; n <= 5; n++) {
      await db.query("insert into public.sessions values ($1, $2, now() - interval '2 hours')", [session(n), n === 5 ? "sandbox-benoit" : "prod"]);
    }
    await settings({ enabled: true });
  });

  it("is off without a setting, with the defaults and bounds of the admin screen", async () => {
    expect(await one("select private.incident_settings('sandbox-julien') as v")).toEqual(incidentDefaults);
    for (const [key, [min, max]] of Object.entries(INCIDENT_BOUNDS) as Array<[IncidentNumberKey, readonly [number, number]]>) {
      await settings({ [key]: -5 });
      expect((await one<Record<string, number>>("select private.incident_settings('prod') as v"))[key]).toBe(min);
      await settings({ [key]: 9999 });
      expect((await one<Record<string, number>>("select private.incident_settings('prod') as v"))[key]).toBe(max);
    }
    await settings({ enabled: false });
    for (const s of [30, 20, 10]) await llm(1, s, "HTTP 502: down");
    expect(await posts()).toBe(0);
    expect(await one("select count(*)::int as v from private.incident_alerts")).toBe(0);
  });

  it("sends one message for an outage, then one when a reply succeeds and five minutes are quiet", async () => {
    await llm(1, 90, "HTTP 404: no longer available");
    await llm(2, 60, "LLM error: 502");
    expect(await posts()).toBe(0); // two errors: nothing
    await llm(2, 20, "LLM request openai/gpt-5.6-luna timed out after 12000ms");
    expect(await posts()).toBe(1);
    const [opened] = await deliver();
    expect(opened).toMatchObject({ phase: "open", kind: "service", subject: "llm", environment: "Production", calls: 2 });

    await llm(1, 5, "HTTP 502: down");
    expect(await deliver()).toEqual([]); // still the same outage

    await later(6);
    expect(await deliver()).toEqual([]); // quiet, but no call succeeded
    const before = await posts();
    await llm(3, 1, null);
    expect(await posts()).toBe(before + 1);
    expect(await deliver()).toMatchObject([{ phase: "close", subject: "llm" }]);
    await llm(3, 1, null);
    expect(await posts()).toBe(before + 1);
    expect(await deliver()).toEqual([]);
  });

  it("ignores cancellations, refused content, benches and the other environments", async () => {
    for (const s of [40, 30, 20, 10]) {
      await llm(1, s, "Conversation turn aborted");
      await llm(1, s, "LLM stream cancelled");
      await llm(1, s, "Stream failed");
      await llm(1, s, "HTTP 403: Gemini blocked the request");
      await llm(0, s, "HTTP 429: Rate limit exceeded", "eval_cinematic_selection");
      await llm(1, s, "HTTP 502: down", "llm_as_judge");
      await llm(5, s, "HTTP 502: down");
      await voice(1, s, "unknown", "TTS retry cancelled");
      await voice(1, s, "network", "signal is aborted without reason");
      await problem(1, s, "stt", "Microphone AudioWorklet failed");
      await problem(1, s, "stt", "Permission denied");
      await problem(1, s, "stt", "Requested device not found");
      await problem(1, s, "stt", "The request is not allowed by the user agent or the platform in the current context");
      await problem(1, s, "llm", "summarize failed");
    }
    expect(await one("select count(*)::int as v from private.incident_alerts")).toBe(0);
  });

  it("names the limit, the voice and the transcription apart", async () => {
    for (const s of [30, 20, 10]) {
      await llm(1, s, "HTTP 429: {\"error\":\"Rate limit exceeded\"}");
      await voice(1, s, "quota", "quota exceeded");
      await problem(2, s, "stt", "Deepgram indisponible : la clé doit avoir la permission Member.");
    }
    expect((await claim()).map((message) => message.subject).sort()).toEqual(["rate_limit", "stt", "tts"]);
  });

  it("finds a mute character: three failed replies in a row, not three spread out, nor a refused microphone", async () => {
    for (const [s, status] of [[90, "failed"], [80, "failed"], [70, "completed"], [60, "failed"], [50, "failed"]] as const) await reply(1, s, status);
    for (const s of [40, 30, 20]) await reply(2, s, "failed", { capture_error: { kind: "denied" } });
    expect(await claim()).toEqual([]);
    await reply(1, 40, "failed");
    await reply(1, 30, "completed"); // recovered at once: still reported
    expect(await deliver()).toMatchObject([{ kind: "muted", calls: 1, mutedReplies: 3 }]);
    await later(6);
    await reply(3, 1, "completed");
    expect(await deliver()).toMatchObject([{ phase: "close", kind: "muted" }]);
  });

  it("gives the message the facts of the outage: grouped errors, calls, sessions, last success", async () => {
    await llm(3, 600, null);
    await reply(3, 100, "completed");
    for (const s of [40, 30, 20]) await llm(1, s, "HTTP 404: model gone");
    await llm(1, 10, "HTTP 503: down", "prd4_gm_post_turn");
    await db.exec("update public.llm_usage set model = 'maker/model'");
    const [message] = await claim();
    expect(message).toMatchObject({ subject: "llm", environmentId: "prod", calls: 1 });
    expect(message.context).toMatchObject({
      errors: 3, sessions: [session(1)], activeCalls: 2, otherOpen: [],
      details: [{ count: 3, source: "prd4_chat", model: "maker/model", code: null, message: "HTTP 404: model gone" }],
    });
    expect(Date.now() - Date.parse(message.context!.lastOkAt!)).toBeGreaterThan(590_000);
  });

  it("does not count the calls started after the outage in its end message", async () => {
    for (const s of [30, 20, 10]) await llm(1, s, "HTTP 503: down");
    expect((await deliver())[0].context!.activeCalls).toBe(1);
    await later(6);
    for (const n of [2, 3]) await reply(n, 2, "completed");
    await llm(2, 1, null);
    expect(await deliver()).toMatchObject([{ phase: "close", calls: 1, context: { activeCalls: 1 } }]);
  });

  it("keeps the memory apart from the speech, for the alert and for its end", async () => {
    for (const s of [30, 20, 10]) await llm(1, s, "HTTP 502: down", "prd4_gm_post_turn");
    expect(await deliver()).toMatchObject([{ phase: "open", subject: "llm_side" }]);
    await later(6);
    await llm(1, 1, null); // the speech works: says nothing of the memory
    expect(await deliver()).toEqual([]);
    await llm(1, 1, null, "prd4_gm_post_turn");
    expect(await deliver()).toMatchObject([{ phase: "close", subject: "llm_side" }]);
  });

  it("says where a mute call stops, and which service lost the voice, the ears or the image", async () => {
    const milestones = { transcript_final: 200, first_token: null, tts_text_sent: null };
    for (const s of [40, 30, 20]) await reply(1, s, "failed", { milestones, output_stream: { output: "tavus" } });
    for (const s of [30, 20, 10]) {
      await voice(2, s, "server", "upstream 503");
      await problem(2, s, "stt", "socket closed");
    }
    await problem(1, 10, "video", "daily_error");
    await problem(2, 10, "video", "daily_error");
    await db.exec("update public.voice_error_events set provider = 'svc'");
    const facts = Object.fromEntries((await claim()).map((message) => [message.kind === "service" ? message.subject : message.kind, message.context!]));
    expect(facts.muted.details).toMatchObject([{ source: "llm", model: "tavus" }]);
    expect(facts.tts.details).toMatchObject([{ count: 3, message: "upstream 503" }]);
    expect(facts.stt.details).toMatchObject([{ count: 3, source: "svc", message: "socket closed" }]);
    expect(facts.video.details).toMatchObject([{ count: 2, source: "svc", message: "daily_error" }]);
    expect(facts.video.otherOpen.sort()).toEqual(["stt", "tts"]);
  });

  it("counts calls that lose their video, not two losses of one call, nor our own start limit", async () => {
    await problem(1, 60, "video", "audio_track_ended");
    await problem(1, 50, "video", "daily_error");
    await problem(2, 40, "video", "Rate limit exceeded");
    await problem(3, 40, "video", "previous_room_open");
    await problem(4, 40, "video", "Tavus speech interrupted");
    expect(await claim()).toEqual([]);
    await problem(2, 10, "video", "connection_closed");
    expect(await deliver()).toMatchObject([{ kind: "video", calls: 2 }]);
    // Closed by a real image, the older losses still in the ten minute window do not open it again.
    await later(6);
    await db.query("update public.sessions set started_at = now(), streaming_avatar_first_frame_ms = 900 where id = $1", [session(4)]);
    await reply(4, 1, "completed");
    expect(await deliver()).toMatchObject([{ phase: "close", kind: "video" }]);
    expect(await deliver()).toEqual([]);
  });

  it("alerts again for a new outage after an hour without any call", async () => {
    const outage = async () => { for (const s of [30, 20, 10]) await llm(1, s, "HTTP 503: down"); };
    await outage();
    expect(await deliver()).toHaveLength(1);
    await later(61);
    await outage();
    expect(await one("select outcome as v from private.incident_alerts order by id limit 1")).toBe("expired");
    expect(await deliver()).toMatchObject([{ phase: "open" }]);
  });

  it("separates two outages when a call worked in between, even if nobody played at the end of the first", async () => {
    const outage = async () => { for (const s of [30, 20, 10]) await llm(1, s, "HTTP 503: down"); };
    await outage();
    expect(await deliver()).toHaveLength(1);
    await later(2);
    await llm(2, 1, null); // works again, but too early to say so
    expect(await deliver()).toEqual([]);
    await later(20);
    await outage();
    expect((await deliver()).map((message) => message.phase)).toEqual(["close", "open"]);
  });

  it("stays asleep on ordinary lines", async () => {
    for (let n = 0; n < 5; n++) { await llm(1, 1, null); await voice(1, 1, "ok"); await reply(1, 1, "completed"); }
    expect(await one("select last_tick_at as v from private.incident_alert_runner")).toBeNull();
  });

  it("retries when Telegram is down, never hands the same message twice at once, gives up after 30 minutes", async () => {
    for (const s of [30, 20, 10]) await llm(1, s, "HTTP 503: down");
    expect(await claim()).toHaveLength(1);
    expect(await claim()).toHaveLength(0);
    await later(1);
    const before = await posts();
    await llm(2, 1, null); // any line of a call offers the message again
    expect(await posts()).toBe(before + 1);
    expect(await claim()).toHaveLength(1);
    await later(31);
    expect(await claim()).toHaveLength(0);
  });

  it("closes silently when alerts are switched off", async () => {
    for (const s of [30, 20, 10]) await llm(1, s, "HTTP 503: down");
    await settings({ enabled: false });
    await llm(1, 1, "HTTP 503: down");
    expect(await one("select outcome as v from private.incident_alerts")).toBe("disabled");
    expect(await claim()).toEqual([]);
  });

  it("records a failed call to the function without raising", async () => {
    await db.exec("alter table net.calls rename to gone");
    for (const s of [30, 20, 10]) await llm(1, s, "HTTP 503: down");
    await db.exec("alter table net.gone rename to calls");
    expect(await one("select count(*)::int as v from public.llm_usage")).toBe(3); // the journal is written all the same
    expect(await one("select last_error as v from private.incident_alert_runner")).toContain("prod");
    expect(await one("select last_tick_at is not null as v from private.incident_alert_runner")).toBe(true);
  });

  it("keeps messages from players and the state for admins", async () => {
    expect(await one("select public.claim_incident_alerts('wrong') as v")).toBeNull();
    await db.exec("set role authenticated");
    await expect(db.query("select public.claim_incident_alerts('x')")).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from private.incident_alert_runner")).rejects.toThrow(/permission denied/);
    await expect(db.query("select public.admin_incident_alerts('prod')")).rejects.toThrow(/admin role required/);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN]);
    const report = await one<IncidentReport>("select public.admin_incident_alerts('prod') as v");
    expect(report).toEqual({ settings: { ...incidentDefaults, enabled: true }, watching: true, lastError: null, incidents: [] });
  });
});

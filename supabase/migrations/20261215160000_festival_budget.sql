-- Soleure, lot 2: festival budget and measurement.
-- Plan: docs/plan_soleure_budget_mesure.md.
--
-- 1. `private.conversation_usage`: streamed minutes (live avatar, transcription), reported by the
--    browser and bounded by the server to the time elapsed in the session.
-- 2. `private.festival_*`: one cost formula, for the admin view and for the video guard.
-- 3. `acquire_conversation_seat`: voice instead of video when "voice everywhere" is on, when the
--    day's video minutes are spent, or at 100 % of the envelope. Nothing changes without a setting.
--
-- Settings live in admin_settings under `festival_budget` (no `ava_` prefix: admins only), per
-- environment, without falling back to the production row.

CREATE TABLE IF NOT EXISTS private.conversation_usage (
  segment_id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  environment_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('video', 'transcription')),
  provider text NOT NULL,
  model text,
  seconds numeric NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversation_usage_env_time_idx
  ON private.conversation_usage (environment_id, started_at);
CREATE INDEX IF NOT EXISTS conversation_usage_session_idx
  ON private.conversation_usage (session_id, kind);
REVOKE ALL ON private.conversation_usage FROM PUBLIC, anon, authenticated;

-- Cumulative seconds of one stream of a session the caller owns. Repeating a report is harmless.
CREATE OR REPLACE FUNCTION public.report_conversation_usage(
  p_session_id uuid, p_segment_id uuid, p_kind text, p_provider text, p_model text, p_seconds numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_env text;
  v_started timestamptz;
  v_others numeric;
  v_segments integer;
  v_seconds numeric;
BEGIN
  SELECT environment_id, started_at INTO v_env, v_started FROM public.sessions
  WHERE id = p_session_id AND user_id = auth.uid() AND started_at > now() - interval '4 hours';
  IF v_env IS NULL THEN
    RAISE EXCEPTION 'session ownership mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_kind NOT IN ('video', 'transcription') OR p_segment_id IS NULL OR NOT (p_seconds >= 0 AND p_seconds <= 14400) THEN
    RAISE EXCEPTION 'invalid usage report' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('conversation_usage:' || p_session_id::text));
  SELECT COALESCE(sum(seconds), 0), count(*) INTO v_others, v_segments FROM private.conversation_usage
  WHERE session_id = p_session_id AND kind = p_kind AND segment_id <> p_segment_id;
  IF v_segments >= 500 THEN RETURN; END IF;
  -- One stream of a kind at a time: a session never counts more than its own duration
  -- (2 minutes of grace for the role dictated just before the session exists).
  v_seconds := LEAST(p_seconds, GREATEST(0, EXTRACT(EPOCH FROM now() - v_started)::numeric + 120 - v_others));
  INSERT INTO private.conversation_usage AS u
    (segment_id, session_id, environment_id, kind, provider, model, seconds, started_at)
  VALUES (p_segment_id, p_session_id, v_env, p_kind, left(COALESCE(p_provider, 'unknown'), 40), left(p_model, 80),
    v_seconds, now() - make_interval(secs => v_seconds::double precision))
  ON CONFLICT (segment_id) DO UPDATE SET seconds = GREATEST(u.seconds, EXCLUDED.seconds), updated_at = now()
    WHERE u.session_id = EXCLUDED.session_id AND u.kind = EXCLUDED.kind;
END;
$function$;

-- A number of a JSON setting within bounds, else the default.
CREATE OR REPLACE FUNCTION private.setting_number(p_value jsonb, p_key text, p_max numeric, p_default numeric)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $function$
  SELECT CASE WHEN jsonb_typeof(p_value->p_key) = 'number'
    THEN LEAST(p_max, GREATEST(0, (p_value->>p_key)::numeric)) ELSE p_default END;
$function$;

CREATE OR REPLACE FUNCTION private.setting_day(p_value jsonb, p_key text)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  IF COALESCE(p_value->>p_key, '') !~ '^\d{4}-\d{2}-\d{2}$' THEN RETURN NULL; END IF;
  RETURN make_date(substr(p_value->>p_key, 1, 4)::integer, substr(p_value->>p_key, 6, 2)::integer, substr(p_value->>p_key, 9, 2)::integer);
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$function$;

-- Normalised budget of an environment. Same defaults as src/services/festivalBudget.ts.
CREATE OR REPLACE FUNCTION private.festival_settings(p_environment_id text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  WITH raw AS (
    SELECT COALESCE((SELECT value FROM public.admin_settings
      WHERE key = 'festival_budget' AND environment_id = p_environment_id AND jsonb_typeof(value) = 'object'), '{}'::jsonb) AS v
  )
  SELECT jsonb_build_object(
    'startsOn', private.setting_day(v, 'startsOn'),
    'endsOn', private.setting_day(v, 'endsOn'),
    'envelopeUsd', private.setting_number(v, 'envelopeUsd', 1000000, NULL),
    'fixedUsd', private.setting_number(v, 'fixedUsd', 1000000, 0),
    'videoIncludedMinutes', private.setting_number(v, 'videoIncludedMinutes', 1000000, 0),
    'videoUsdPerMinute', private.setting_number(v, 'videoUsdPerMinute', 100, 0.35),
    'voiceIncludedCredits', private.setting_number(v, 'voiceIncludedCredits', 1000000000, 0),
    'voiceUsdPer1000Credits', private.setting_number(v, 'voiceUsdPer1000Credits', 100, 0.18),
    'transcriptionUsdPerMinute', private.setting_number(v, 'transcriptionUsdPerMinute', 100, 0.0105),
    'videoMinutesPerDay', private.setting_number(v, 'videoMinutesPerDay', 100000, NULL),
    'stopVideoAtBudget', COALESCE(v->'stopVideoAtBudget' <> 'false'::jsonb, true),
    'voiceEverywhere', COALESCE(v->'voiceEverywhere' = 'true'::jsonb, false)
  ) FROM raw;
$function$;

-- Live video per stream between two instants. A session without measurement (before this
-- migration, or lost reports) counts for its duration once its first image was shown.
CREATE OR REPLACE FUNCTION private.festival_video(p_environment_id text, p_from timestamptz, p_to timestamptz)
RETURNS TABLE (session_id uuid, at timestamptz, seconds numeric, measured boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  SELECT u.session_id, u.started_at, u.seconds, true
  FROM private.conversation_usage u
  WHERE u.environment_id = p_environment_id AND u.kind = 'video'
    AND u.started_at >= p_from AND u.started_at < p_to
  UNION ALL
  SELECT s.id, s.started_at, LEAST(3600, GREATEST(0, COALESCE(NULLIF(s.duration_seconds, 0)::numeric,
    EXTRACT(EPOCH FROM s.ended_at - s.started_at)::numeric, 0))), false
  FROM public.sessions s
  WHERE s.environment_id = p_environment_id AND s.started_at >= p_from AND s.started_at < p_to
    AND s.streaming_avatar_first_frame_ms IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM private.conversation_usage u WHERE u.session_id = s.id AND u.kind = 'video');
$function$;

CREATE OR REPLACE FUNCTION private.festival_day_start(p_day date)
RETURNS timestamptz
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $function$ SELECT p_day::timestamp AT TIME ZONE 'Europe/Zurich'; $function$;

-- One row per day (Zurich time), days without activity included.
CREATE OR REPLACE FUNCTION private.festival_days(p_environment_id text, p_from date, p_to date)
RETURNS TABLE (day date, video_conversations bigint, voice_conversations bigint, refusals bigint, moved_to_voice bigint,
  video_minutes numeric, video_estimated bigint, voice_credits numeric, other_voice_characters numeric,
  llm_usd numeric, llm_unpriced bigint, transcription_minutes numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  WITH bounds AS (
    SELECT private.festival_day_start(p_from) AS a, private.festival_day_start(p_to + 1) AS b
  ), days AS (
    SELECT p_from + n AS d FROM generate_series(0, p_to - p_from) AS n
  ), video AS (
    SELECT v.*, (v.at AT TIME ZONE 'Europe/Zurich')::date AS d FROM bounds, private.festival_video(p_environment_id, a, b) v
  ), talks AS (
    -- Answered calls only: a refused or abandoned call has no first reply.
    SELECT (s.started_at AT TIME ZONE 'Europe/Zurich')::date AS d,
      count(*) FILTER (WHERE v.seen) AS video, count(*) FILTER (WHERE v.seen IS NULL) AS voice
    FROM bounds, public.sessions s
    LEFT JOIN (SELECT DISTINCT session_id, true AS seen FROM video) v ON v.session_id = s.id
    WHERE s.environment_id = p_environment_id AND s.started_at >= a AND s.started_at < b
      AND (s.first_max_response_at IS NOT NULL OR v.seen)
    GROUP BY 1
  ), doors AS (
    SELECT (created_at AT TIME ZONE 'Europe/Zurich')::date AS d,
      count(*) FILTER (WHERE reason = 'voice_full') AS refused,
      count(*) FILTER (WHERE reason IN ('video_full', 'voice_everywhere', 'video_daily_cap', 'budget_reached')) AS moved
    FROM bounds, private.conversation_admissions
    WHERE environment_id = p_environment_id AND created_at >= a AND created_at < b GROUP BY 1
  ), voice AS (
    -- ElevenLabs credits per character: same rates as ELEVENLABS_FAMILIES (src/services/servicePlans.ts).
    SELECT (created_at AT TIME ZONE 'Europe/Zurich')::date AS d,
      sum(CASE WHEN metadata_json->>'provider' = 'elevenlabs' THEN tts_text_len * CASE
        WHEN metadata_json->>'model' IN ('eleven_v4_turbo', 'eleven_v3_conversational', 'eleven_flash_v2_5',
          'eleven_flash_v2', 'eleven_turbo_v2_5', 'eleven_turbo_v2') THEN 0.22 ELSE 0.44 END END) AS credits,
      sum(tts_text_len) FILTER (WHERE metadata_json->>'provider' <> 'elevenlabs') AS others
    FROM bounds, public.audio_latencies
    WHERE environment_id = p_environment_id AND direction = 'out' AND created_at >= a AND created_at < b
      AND tts_text_len > 0 AND COALESCE(metadata_json->>'error_type', 'ok') = 'ok' GROUP BY 1
  ), llm AS (
    SELECT (l.created_at AT TIME ZONE 'Europe/Zurich')::date AS d, sum(l.cost_usd) AS usd,
      count(*) FILTER (WHERE l.cost_usd IS NULL AND l.status <> 'error') AS unpriced
    FROM bounds, public.llm_usage l JOIN public.sessions s ON s.id = l.session_id
    WHERE s.environment_id = p_environment_id AND l.created_at >= a AND l.created_at < b GROUP BY 1
  ), heard AS (
    SELECT (started_at AT TIME ZONE 'Europe/Zurich')::date AS d, sum(seconds) / 60 AS minutes
    FROM bounds, private.conversation_usage
    WHERE environment_id = p_environment_id AND kind = 'transcription' AND started_at >= a AND started_at < b GROUP BY 1
  ), shown AS (
    SELECT d, sum(seconds) / 60 AS minutes, count(*) FILTER (WHERE NOT measured) AS estimated FROM video GROUP BY 1
  )
  SELECT days.d, COALESCE(talks.video, 0), COALESCE(talks.voice, 0), COALESCE(doors.refused, 0), COALESCE(doors.moved, 0),
    COALESCE(shown.minutes, 0), COALESCE(shown.estimated, 0), COALESCE(voice.credits, 0), COALESCE(voice.others, 0),
    COALESCE(llm.usd, 0), COALESCE(llm.unpriced, 0), COALESCE(heard.minutes, 0)
  FROM days LEFT JOIN talks USING (d) LEFT JOIN doors USING (d) LEFT JOIN voice USING (d)
    LEFT JOIN llm USING (d) LEFT JOIN heard USING (d) LEFT JOIN shown USING (d)
  ORDER BY days.d;
$function$;

-- Estimated cost of the totals of a period, in dollars.
CREATE OR REPLACE FUNCTION private.festival_cost(p_settings jsonb, p_video_minutes numeric, p_voice_credits numeric,
  p_llm_usd numeric, p_transcription_minutes numeric)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $function$
  WITH parts AS (
    SELECT (p_settings->>'fixedUsd')::numeric AS fixed,
      GREATEST(0, p_video_minutes - (p_settings->>'videoIncludedMinutes')::numeric) * (p_settings->>'videoUsdPerMinute')::numeric AS video,
      GREATEST(0, p_voice_credits - (p_settings->>'voiceIncludedCredits')::numeric) / 1000 * (p_settings->>'voiceUsdPer1000Credits')::numeric AS voice,
      p_llm_usd AS llm,
      p_transcription_minutes * (p_settings->>'transcriptionUsdPerMinute')::numeric AS transcription
  )
  SELECT jsonb_build_object('fixedUsd', fixed, 'videoUsd', video, 'voiceUsd', voice, 'llmUsd', llm,
    'transcriptionUsd', transcription, 'totalUsd', fixed + video + voice + llm + transcription) FROM parts;
$function$;

-- Why video is closed now, or NULL: 'voice_everywhere', 'video_daily_cap', 'budget_reached'.
CREATE OR REPLACE FUNCTION private.festival_video_block(p_environment_id text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_settings jsonb := private.festival_settings(p_environment_id);
  v_today date := (now() AT TIME ZONE 'Europe/Zurich')::date;
  v_from date := (v_settings->>'startsOn')::date;
  v_to date := (v_settings->>'endsOn')::date;
  v_envelope numeric := (v_settings->>'envelopeUsd')::numeric;
  v_cap numeric := (v_settings->>'videoMinutesPerDay')::numeric;
  v_minutes numeric;
  v_total numeric;
BEGIN
  IF (v_settings->>'voiceEverywhere')::boolean THEN RETURN 'voice_everywhere'; END IF;
  IF v_cap IS NOT NULL THEN
    SELECT COALESCE(sum(seconds), 0) / 60 INTO v_minutes
    FROM private.festival_video(p_environment_id, private.festival_day_start(v_today), private.festival_day_start(v_today + 1));
    IF v_minutes >= v_cap THEN RETURN 'video_daily_cap'; END IF;
  END IF;
  IF (v_settings->>'stopVideoAtBudget')::boolean AND v_envelope > 0 AND v_from IS NOT NULL
    AND v_today >= v_from AND v_today <= COALESCE(v_to, v_today) THEN
    SELECT (private.festival_cost(v_settings, sum(video_minutes), sum(voice_credits), sum(llm_usd),
      sum(transcription_minutes))->>'totalUsd')::numeric INTO v_total
    FROM private.festival_days(p_environment_id, GREATEST(v_from, v_today - 91), v_today);
    IF v_total >= v_envelope THEN RETURN 'budget_reached'; END IF;
  END IF;
  RETURN NULL;
END;
$function$;

-- A broken budget never blocks a call: video stays open, with a server warning.
CREATE OR REPLACE FUNCTION private.festival_video_block_safe(p_environment_id text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
BEGIN
  RETURN private.festival_video_block(p_environment_id);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'festival budget check failed: %', SQLERRM;
  RETURN NULL;
END;
$function$;

-- Admin view: settings, days, totals and cost of the period (default: the last 7 days).
CREATE OR REPLACE FUNCTION public.admin_festival_report(p_environment_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_settings jsonb;
  v_today date := (now() AT TIME ZONE 'Europe/Zurich')::date;
  v_from date;
  v_to date;
  v_days jsonb;
  v_totals jsonb;
  v_cost jsonb;
BEGIN
  IF NOT private.is_admin_member(auth.uid()) THEN
    RAISE EXCEPTION 'admin role required' USING ERRCODE = '42501';
  END IF;
  v_settings := private.festival_settings(p_environment_id);
  v_from := COALESCE((v_settings->>'startsOn')::date, v_today - 6);
  v_to := COALESCE((v_settings->>'endsOn')::date, GREATEST(v_today, v_from));
  v_to := LEAST(GREATEST(v_to, v_from), v_from + 91);
  SELECT jsonb_agg(jsonb_build_object('day', day, 'videoConversations', video_conversations,
      'voiceConversations', voice_conversations, 'refusals', refusals, 'movedToVoice', moved_to_voice,
      'videoMinutes', video_minutes, 'voiceCredits', voice_credits, 'llmUsd', llm_usd,
      'transcriptionMinutes', transcription_minutes) ORDER BY day),
    jsonb_build_object('videoConversations', sum(video_conversations), 'voiceConversations', sum(voice_conversations),
      'refusals', sum(refusals), 'movedToVoice', sum(moved_to_voice), 'videoMinutes', sum(video_minutes),
      'videoEstimated', sum(video_estimated), 'voiceCredits', sum(voice_credits),
      'otherVoiceCharacters', sum(other_voice_characters), 'llmUsd', sum(llm_usd), 'llmUnpriced', sum(llm_unpriced),
      'transcriptionMinutes', sum(transcription_minutes)),
    private.festival_cost(v_settings, sum(video_minutes), sum(voice_credits), sum(llm_usd), sum(transcription_minutes))
  INTO v_days, v_totals, v_cost
  FROM private.festival_days(p_environment_id, v_from, v_to);
  RETURN jsonb_build_object(
    'settings', v_settings, 'today', v_today, 'from', v_from, 'to', v_to,
    'days', v_days, 'totals', v_totals, 'cost', v_cost,
    'videoMinutesToday', (SELECT COALESCE(sum(seconds), 0) / 60 FROM private.festival_video(p_environment_id,
      private.festival_day_start(v_today), private.festival_day_start(v_today + 1))),
    'videoBlock', private.festival_video_block(p_environment_id));
END;
$function$;

-- Definition of 20261215100000, with the festival guard (`v_block`) added.
CREATE OR REPLACE FUNCTION public.acquire_conversation_seat(
  p_session_id uuid,
  p_wants_video boolean,
  p_station_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_env text;
  v_limits jsonb;
  v_station text;
  v_code_hash text;
  v_existing private.conversation_seats%ROWTYPE;
  v_video integer;
  v_voice integer;
  v_granted text;
  v_reason text;
  v_block text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authenticated game identity required' USING ERRCODE = '42501';
  END IF;
  SELECT environment_id INTO v_env FROM public.sessions
  WHERE id = p_session_id AND user_id = v_user_id AND started_at > now() - interval '4 hours';
  IF v_env IS NULL THEN
    RAISE EXCEPTION 'session ownership mismatch' USING ERRCODE = '42501';
  END IF;

  v_limits := private.conversation_limits(v_env);
  IF NOT (v_limits->>'enabled')::boolean THEN
    IF p_wants_video THEN
      v_block := private.festival_video_block_safe(v_env);
      IF v_block IS NOT NULL THEN
        INSERT INTO private.conversation_admissions
          (environment_id, session_id, station_id, wanted_video, granted, reason, video_in_use, voice_in_use)
        VALUES (v_env, p_session_id, NULL, true, 'voice', v_block, 0, 0);
        RETURN jsonb_build_object('enforced', true, 'granted', 'voice', 'reason', v_block, 'seated', false);
      END IF;
    END IF;
    RETURN jsonb_build_object('enforced', false,
      'granted', CASE WHEN p_wants_video THEN 'video' ELSE 'voice' END, 'reason', 'limits_off');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('conversation_seats:' || v_env));
  PERFORM private.expire_conversation_seats(v_env, (v_limits->>'leaseSeconds')::integer);

  SELECT * INTO v_existing FROM private.conversation_seats
  WHERE session_id = p_session_id AND released_at IS NULL;

  IF p_station_code IS NOT NULL AND length(p_station_code) BETWEEN 16 AND 200 THEN
    v_code_hash := encode(sha256(convert_to(p_station_code, 'UTF8')), 'hex');
    SELECT station->>'id' INTO v_station
    FROM jsonb_array_elements(v_limits->'stations') AS station
    WHERE station->>'codeHash' = v_code_hash AND COALESCE(station->>'id', '') <> ''
    LIMIT 1;
  END IF;

  IF v_existing.id IS NOT NULL THEN
    -- Same session asking again (reload of the call setup): same answer.
    v_granted := v_existing.kind;
    v_reason := 'already_seated';
  ELSE
    -- A station runs one conversation at a time: its new call replaces the old seat.
    IF v_station IS NOT NULL THEN
      UPDATE private.conversation_seats SET released_at = now(), release_reason = 'replaced'
      WHERE environment_id = v_env AND station_id = v_station AND released_at IS NULL;
    END IF;
    SELECT count(*) FILTER (WHERE kind = 'video'), count(*) FILTER (WHERE kind = 'voice')
      INTO v_video, v_voice
    FROM private.conversation_seats WHERE environment_id = v_env AND released_at IS NULL;

    IF v_station IS NOT NULL THEN
      v_block := private.festival_video_block_safe(v_env);
    END IF;
    IF v_station IS NOT NULL AND v_block IS NULL AND v_video < (v_limits->>'videoMax')::integer THEN
      v_granted := 'video'; v_reason := 'station';
    ELSIF v_voice < (v_limits->>'voiceMax')::integer
      -- A station kept from video by the budget uses its unused video place in voice.
      OR (v_block IS NOT NULL AND v_video + v_voice < (v_limits->>'videoMax')::integer + (v_limits->>'voiceMax')::integer) THEN
      v_granted := 'voice';
      v_reason := CASE
        WHEN v_block IS NOT NULL THEN v_block
        WHEN v_station IS NOT NULL THEN 'video_full'
        WHEN p_wants_video THEN 'not_station'
        ELSE 'voice' END;
    ELSE
      v_granted := NULL; v_reason := 'voice_full';
    END IF;

    IF v_granted IS NOT NULL THEN
      INSERT INTO private.conversation_seats (environment_id, session_id, user_id, kind, station_id)
      VALUES (v_env, p_session_id, v_user_id, v_granted, CASE WHEN v_granted = 'video' THEN v_station END)
      ON CONFLICT (session_id) DO UPDATE SET
        kind = EXCLUDED.kind, station_id = EXCLUDED.station_id, acquired_at = now(), heartbeat_at = now(),
        released_at = NULL, release_reason = NULL;
    END IF;
  END IF;

  SELECT count(*) FILTER (WHERE kind = 'video'), count(*) FILTER (WHERE kind = 'voice')
    INTO v_video, v_voice
  FROM private.conversation_seats WHERE environment_id = v_env AND released_at IS NULL;

  IF v_reason <> 'already_seated' THEN
    INSERT INTO private.conversation_admissions
      (environment_id, session_id, station_id, wanted_video, granted, reason, video_in_use, voice_in_use)
    VALUES (v_env, p_session_id, v_station, p_wants_video, v_granted, v_reason, v_video, v_voice);
  END IF;

  RETURN jsonb_build_object(
    'enforced', true,
    'granted', v_granted,
    'reason', v_reason,
    'stationId', v_station,
    'leaseSeconds', (v_limits->>'leaseSeconds')::integer,
    'retryAfter', CASE WHEN v_granted IS NULL THEN private.next_voice_seat_seconds(v_env) ELSE 0 END,
    'occupancy', jsonb_build_object('video', v_video, 'voice', v_voice,
      'videoMax', (v_limits->>'videoMax')::integer, 'voiceMax', (v_limits->>'voiceMax')::integer)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.report_conversation_usage(uuid, uuid, text, text, text, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_festival_report(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.acquire_conversation_seat(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.setting_number(jsonb, text, numeric, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.setting_day(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.festival_settings(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.festival_video(text, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.festival_day_start(date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.festival_days(text, date, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.festival_cost(jsonb, numeric, numeric, numeric, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.festival_video_block(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.festival_video_block_safe(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_conversation_usage(uuid, uuid, text, text, text, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_festival_report(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_conversation_seat(uuid, boolean, text) TO authenticated;

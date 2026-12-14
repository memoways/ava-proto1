-- Soleure, lot 1: simultaneous conversation seats and video stations.
-- Plan: docs/plan_soleure_places_stations.md.
--
-- Limits live in admin_settings under the key `concurrency_limits` (no `ava_` prefix:
-- only admins can read it, so the station code hashes never reach a player). The
-- environment's own row wins, else the production row, else limits are off.
-- Off (the default) changes nothing: no seat is taken, no start is refused.

CREATE TABLE IF NOT EXISTS private.conversation_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  environment_id text NOT NULL,
  session_id uuid NOT NULL UNIQUE REFERENCES public.sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('video', 'voice')),
  station_id text,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  heartbeat_at timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  release_reason text
);
CREATE INDEX IF NOT EXISTS conversation_seats_active_idx
  ON private.conversation_seats (environment_id, kind) WHERE released_at IS NULL;

CREATE TABLE IF NOT EXISTS private.conversation_admissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  environment_id text NOT NULL,
  session_id uuid,
  station_id text,
  wanted_video boolean NOT NULL,
  granted text CHECK (granted IN ('video', 'voice')),
  reason text NOT NULL,
  video_in_use integer NOT NULL,
  voice_in_use integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversation_admissions_env_time_idx
  ON private.conversation_admissions (environment_id, created_at DESC);

REVOKE ALL ON private.conversation_seats, private.conversation_admissions FROM PUBLIC, anon, authenticated;

-- Normalised limits of an environment; `enabled` false when nothing is saved.
CREATE OR REPLACE FUNCTION private.conversation_limits(p_environment_id text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  WITH raw AS (
    SELECT value FROM public.admin_settings
    WHERE key = 'concurrency_limits' AND environment_id IN (p_environment_id, 'prod')
    ORDER BY (environment_id = p_environment_id) DESC
    LIMIT 1
  )
  SELECT jsonb_build_object(
    'enabled', COALESCE((SELECT (value->>'enabled')::boolean FROM raw), false),
    'videoMax', GREATEST(0, LEAST(50, COALESCE((SELECT (value->>'videoMax')::integer FROM raw), 2))),
    'voiceMax', GREATEST(0, LEAST(200, COALESCE((SELECT (value->>'voiceMax')::integer FROM raw), 10))),
    'leaseSeconds', GREATEST(30, LEAST(600, COALESCE((SELECT (value->>'leaseSeconds')::integer FROM raw), 90))),
    'stationStartsPer10Min', GREATEST(3, LEAST(120, COALESCE((SELECT (value->>'stationStartsPer10Min')::integer FROM raw), 30))),
    'stations', COALESCE((SELECT value->'stations' FROM raw WHERE jsonb_typeof(value->'stations') = 'array'), '[]'::jsonb)
  );
$function$;

-- Frees the seats whose browser stopped confirming them (closed tab, lost network).
CREATE OR REPLACE FUNCTION private.expire_conversation_seats(p_environment_id text, p_lease_seconds integer)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  UPDATE private.conversation_seats
  SET released_at = now(), release_reason = 'expired'
  WHERE environment_id = p_environment_id
    AND released_at IS NULL
    AND heartbeat_at < now() - make_interval(secs => p_lease_seconds);
$function$;

-- Asks a seat for a session the caller owns. Returns
-- { enforced, granted: 'video'|'voice'|null, reason, leaseSeconds, retryAfter, stationId,
--   occupancy: { video, voice, videoMax, voiceMax } }.
-- `granted = 'video'` means the call may open the live avatar; a station always takes a
-- video place when one is left, even for a voice-only character.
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

    IF v_station IS NOT NULL AND v_video < (v_limits->>'videoMax')::integer THEN
      v_granted := 'video'; v_reason := 'station';
    ELSIF v_voice < (v_limits->>'voiceMax')::integer THEN
      v_granted := 'voice';
      v_reason := CASE
        WHEN v_station IS NOT NULL THEN 'video_full'
        WHEN p_wants_video THEN 'not_station'
        ELSE 'voice' END;
    ELSE
      v_granted := NULL; v_reason := 'voice_full';
    END IF;

    IF v_granted IS NOT NULL THEN
      INSERT INTO private.conversation_seats (environment_id, session_id, user_id, kind, station_id)
      VALUES (v_env, p_session_id, v_user_id, v_granted, CASE WHEN v_granted = 'video' THEN v_station END);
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
    'retryAfter', CASE WHEN v_granted IS NULL THEN 120 ELSE 0 END,
    'occupancy', jsonb_build_object('video', v_video, 'voice', v_voice,
      'videoMax', (v_limits->>'videoMax')::integer, 'voiceMax', (v_limits->>'voiceMax')::integer)
  );
END;
$function$;

-- Keeps the caller's seat alive; `active` false once it expired or was released.
CREATE OR REPLACE FUNCTION public.heartbeat_conversation_seat(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated game identity required' USING ERRCODE = '42501';
  END IF;
  UPDATE private.conversation_seats SET heartbeat_at = now()
  WHERE session_id = p_session_id AND user_id = auth.uid() AND released_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN jsonb_build_object('active', v_count > 0);
END;
$function$;

CREATE OR REPLACE FUNCTION public.release_conversation_seat(p_session_id uuid, p_reason text DEFAULT 'ended')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated game identity required' USING ERRCODE = '42501';
  END IF;
  UPDATE private.conversation_seats
  SET released_at = now(), release_reason = left(COALESCE(p_reason, 'ended'), 40)
  WHERE session_id = p_session_id AND user_id = auth.uid() AND released_at IS NULL;
END;
$function$;

-- Admin view: live seats and today's decisions of one environment.
CREATE OR REPLACE FUNCTION public.admin_conversation_occupancy(p_environment_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_limits jsonb;
BEGIN
  IF NOT private.is_admin_member(auth.uid()) THEN
    RAISE EXCEPTION 'admin role required' USING ERRCODE = '42501';
  END IF;
  v_limits := private.conversation_limits(p_environment_id);
  RETURN jsonb_build_object(
    'limits', v_limits - 'stations',
    'seats', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'sessionId', s.session_id, 'kind', s.kind, 'stationId', s.station_id,
        'acquiredAt', s.acquired_at, 'heartbeatAt', s.heartbeat_at,
        'stale', s.heartbeat_at < now() - make_interval(secs => (v_limits->>'leaseSeconds')::integer))
        ORDER BY s.acquired_at)
      FROM private.conversation_seats s
      WHERE s.environment_id = p_environment_id AND s.released_at IS NULL), '[]'::jsonb),
    'today', COALESCE((
      SELECT jsonb_object_agg(reason, n) FROM (
        SELECT reason, count(*) AS n FROM private.conversation_admissions
        WHERE environment_id = p_environment_id AND created_at >= date_trunc('day', now())
        GROUP BY reason) t), '{}'::jsonb)
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.conversation_limits(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.expire_conversation_seats(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acquire_conversation_seat(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.heartbeat_conversation_seat(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.release_conversation_seat(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_conversation_occupancy(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acquire_conversation_seat(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.heartbeat_conversation_seat(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_conversation_seat(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_conversation_occupancy(text) TO authenticated;

-- Live definition of 14 December 2026 (identical to 20261129120000), with one change:
-- `streaming-avatar-start` checks the session's seat when limits are on. Without a video
-- seat the start is refused (the call goes on in voice); a station gets its own quota.
CREATE OR REPLACE FUNCTION public.consume_game_rate_limit(p_bucket text, p_session_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_limit integer;
  v_window_seconds integer;
  v_count integer;
  v_window_started_at timestamptz;
  v_now timestamptz := clock_timestamp();
  v_retry_after integer;
  v_env text;
  v_seat_limits jsonb;
  v_seat private.conversation_seats%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authenticated game identity required' USING ERRCODE = '42501';
  END IF;

  IF p_session_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.sessions
    WHERE id = p_session_id
      AND user_id = v_user_id
      AND started_at > now() - interval '4 hours'
  ) THEN
    RAISE EXCEPTION 'session ownership mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT limits.max_requests, limits.window_seconds
    INTO v_limit, v_window_seconds
  FROM (VALUES
    ('proxy-stt-config', 60, 60),
    ('proxy-stt', 30, 60),
    ('proxy-stt-assemblyai', 30, 60),
    ('proxy-stt-whisper', 30, 60),
    ('proxy-stt-gradium', 30, 60),
    ('proxy-llm', 60, 60),
    ('proxy-tts', 120, 60),
    ('proxy-tts-inworld', 120, 60),
    ('proxy-tts-fish', 120, 60),
    ('proxy-tts-gradium', 120, 60),
    ('proxy-tts-cartesia', 120, 60),
    ('summarize-role', 10, 600),
    ('query-rag', 120, 60),
    ('rewrite-query', 60, 60),
    ('summarize-session', 5, 600),
    ('sync-questionnaire', 40, 3600),
    ('streaming-avatar-status', 30, 60),
    ('streaming-avatar-start', 3, 600),
    ('streaming-avatar-end', 12, 600),
    ('redeem-test-invitation', 5, 600)
  ) AS limits(bucket, max_requests, window_seconds)
  WHERE limits.bucket = p_bucket;

  IF v_limit IS NULL THEN
    RAISE EXCEPTION 'unknown rate-limit bucket' USING ERRCODE = '22023';
  END IF;

  IF p_bucket = 'streaming-avatar-start' AND p_session_id IS NOT NULL THEN
    SELECT environment_id INTO v_env FROM public.sessions WHERE id = p_session_id;
    v_seat_limits := private.conversation_limits(v_env);
    IF (v_seat_limits->>'enabled')::boolean THEN
      SELECT * INTO v_seat FROM private.conversation_seats
      WHERE session_id = p_session_id AND released_at IS NULL;
      IF v_seat.id IS NULL OR v_seat.kind <> 'video' THEN
        RETURN jsonb_build_object('allowed', false, 'limit', 0, 'remaining', 0, 'retry_after', 120,
          'reason', 'no_video_seat');
      END IF;
      IF v_seat.station_id IS NOT NULL THEN
        v_limit := (v_seat_limits->>'stationStartsPer10Min')::integer;
      END IF;
    END IF;
  END IF;

  INSERT INTO private.game_rate_limits AS current_limit (
    user_id, bucket, window_started_at, request_count
  ) VALUES (v_user_id, p_bucket, v_now, 1)
  ON CONFLICT (user_id, bucket) DO UPDATE SET
    window_started_at = CASE
      WHEN current_limit.window_started_at + make_interval(secs => v_window_seconds) <= v_now
        THEN v_now ELSE current_limit.window_started_at END,
    request_count = CASE
      WHEN current_limit.window_started_at + make_interval(secs => v_window_seconds) <= v_now
        THEN 1 ELSE current_limit.request_count + 1 END
  RETURNING request_count, window_started_at INTO v_count, v_window_started_at;

  v_retry_after := GREATEST(0, CEIL(EXTRACT(EPOCH FROM (
    v_window_started_at + make_interval(secs => v_window_seconds) - v_now
  )))::integer);

  RETURN jsonb_build_object(
    'allowed', v_count <= v_limit,
    'limit', v_limit,
    'remaining', GREATEST(0, v_limit - v_count),
    'retry_after', CASE WHEN v_count <= v_limit THEN 0 ELSE v_retry_after END
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_game_rate_limit(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_game_rate_limit(text, uuid) TO authenticated;

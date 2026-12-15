-- Soleure: waiting screen when every line is busy.
-- Plan: docs/plan_soleure_ligne_occupee.md.
--
-- 1. `retryAfter` of a refusal is an estimate (it was a fixed 120 s): the time left before
--    the oldest voice conversation reaches the duration of the experience.
-- 2. `conversation_line_status` lets a refused player follow the line, without taking a seat.
-- 3. A second call of the same session takes its seat again (its released row is reused;
--    it used to fail on the unique session and the call went on uncounted).

-- Upper bound of the wait, in seconds: a conversation can always end earlier.
CREATE OR REPLACE FUNCTION private.next_voice_seat_seconds(p_environment_id text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  WITH duration AS (
    SELECT GREATEST(60, LEAST(3600, COALESCE((
      SELECT CASE WHEN jsonb_typeof(value->'TIMEOUT_SECONDS') = 'number'
        THEN (value->>'TIMEOUT_SECONDS')::numeric END
      FROM public.admin_settings
      WHERE key = 'ava_gameplay_settings' AND environment_id IN (p_environment_id, 'prod')
      ORDER BY (environment_id = p_environment_id) DESC
      LIMIT 1), 900))) AS seconds
  )
  SELECT COALESCE((
    SELECT GREATEST(0, CEIL(EXTRACT(EPOCH FROM (
      min(acquired_at) + make_interval(secs => (SELECT seconds FROM duration)::double precision) - now()))))::integer
    FROM private.conversation_seats
    WHERE environment_id = p_environment_id AND kind = 'voice' AND released_at IS NULL), 120);
$function$;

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

-- Read only: is a line free for this device, and if not, for about how long?
-- { free, retryAfter }. The caller must own the session that was refused. Reserves nothing.
CREATE OR REPLACE FUNCTION public.conversation_line_status(p_session_id uuid, p_station_code text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_env text;
  v_limits jsonb;
  v_station boolean := false;
  v_video integer;
  v_voice integer;
  v_free boolean;
BEGIN
  SELECT environment_id INTO v_env FROM public.sessions
  WHERE id = p_session_id AND user_id = auth.uid() AND started_at > now() - interval '4 hours';
  IF v_env IS NULL THEN
    RAISE EXCEPTION 'session ownership mismatch' USING ERRCODE = '42501';
  END IF;
  v_limits := private.conversation_limits(v_env);
  IF NOT (v_limits->>'enabled')::boolean THEN
    RETURN jsonb_build_object('free', true, 'retryAfter', 0);
  END IF;
  IF p_station_code IS NOT NULL AND length(p_station_code) BETWEEN 16 AND 200 THEN
    SELECT EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_limits->'stations') AS station
      WHERE station->>'codeHash' = encode(sha256(convert_to(p_station_code, 'UTF8')), 'hex')
        AND COALESCE(station->>'id', '') <> '') INTO v_station;
  END IF;
  -- Seats past their lease count as free: the next admission expires them.
  SELECT count(*) FILTER (WHERE kind = 'video'), count(*) FILTER (WHERE kind = 'voice')
    INTO v_video, v_voice
  FROM private.conversation_seats
  WHERE environment_id = v_env AND released_at IS NULL
    AND heartbeat_at >= now() - make_interval(secs => (v_limits->>'leaseSeconds')::integer);
  v_free := v_voice < (v_limits->>'voiceMax')::integer
    OR (v_station AND v_video < (v_limits->>'videoMax')::integer);
  RETURN jsonb_build_object('free', v_free,
    'retryAfter', CASE WHEN v_free THEN 0 ELSE private.next_voice_seat_seconds(v_env) END);
END;
$function$;

REVOKE ALL ON FUNCTION private.next_voice_seat_seconds(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acquire_conversation_seat(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.conversation_line_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acquire_conversation_seat(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.conversation_line_status(uuid, text) TO authenticated;

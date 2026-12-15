-- Video start quota: 30 per 10 minutes for the team (admin_users); every other account keeps 3.
-- Doc: docs/plan_video_2e_appel.md.
--
-- Live definition of 15 December 2026 (identical to 20261214120000), with two changes:
-- 1. `streaming-avatar-start`: 30 for a team account. A declared station keeps its own setting.
-- 2. `streaming-avatar-end`: 12 -> 120. Closing a room must never be refused: with 30 starts
--    (team or station), the 13th hang-up would have left a paid room open.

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
    ('streaming-avatar-end', 120, 600),
    ('redeem-test-invitation', 5, 600)
  ) AS limits(bucket, max_requests, window_seconds)
  WHERE limits.bucket = p_bucket;

  IF v_limit IS NULL THEN
    RAISE EXCEPTION 'unknown rate-limit bucket' USING ERRCODE = '22023';
  END IF;

  IF p_bucket = 'streaming-avatar-start' AND private.is_admin_member(v_user_id) THEN
    v_limit := 30;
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

-- Festival outage alerts: messages that say what to do. Plan: docs/plan_alertes_festival.md.
-- Adds the facts of the outage to each message, and separates the speech of the character (`llm`) from
-- its memory and images (`llm_side`): not the same gravity, and one can work while the other is down.
-- Apply after 20261219170000_incident_alerts_on_event.sql.

CREATE OR REPLACE FUNCTION private.incident_errors(p_environment_id text, p_since timestamptz, p_muted_replies integer)
RETURNS TABLE (kind text, subject text, session_id uuid, at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  SELECT 'service', CASE WHEN l.error_message ~ '^(HTTP|LLM error:?) 429' THEN 'rate_limit'
    WHEN l.feature_key = 'prd4_chat' THEN 'llm' ELSE 'llm_side' END, l.session_id, l.created_at
  FROM public.llm_usage l JOIN public.sessions s ON s.id = l.session_id
  WHERE s.environment_id = p_environment_id AND l.created_at >= p_since AND l.status = 'error'
    AND l.feature_key LIKE 'prd4%'
    AND l.error_message ~* '^(HTTP|LLM error:?) [45][0-9][0-9]|timed out|failed to fetch|load failed|networkerror|no response body'
    AND l.error_message !~* 'abort|cancel|blocked the request|moderation'
  UNION ALL
  SELECT 'service', 'tts', a.session_id, a.created_at
  FROM public.audio_latencies a
  WHERE a.environment_id = p_environment_id AND a.created_at >= p_since AND a.direction = 'out'
    AND a.session_id IS NOT NULL AND COALESCE(a.metadata_json->>'error_type', 'ok') <> 'ok'
    AND COALESCE(a.metadata_json->>'error_message', '') !~* 'abort|cancel'
  UNION ALL
  -- `stt` and `video` rows are written by the call page since this lot.
  SELECT CASE WHEN e.component = 'video' THEN 'video' ELSE 'service' END,
    CASE WHEN e.component = 'video' THEN 'calls' ELSE 'stt' END, e.session_id, e.created_at
  FROM public.voice_error_events e
  WHERE e.environment_id = p_environment_id AND e.created_at >= p_since AND e.component IN ('stt', 'video')
    AND COALESCE(e.error_message, '') !~* 'abort|cancel|speech interrupted|rate limit exceeded|previous[_ ]room'
    -- The player's own microphone (refused, unplugged, busy), in the words of each browser.
    AND COALESCE(e.error_message, '') !~* 'microphone|permission (denied|dismissed)|not allowed|notallowederror|device not found|audio source'
  UNION ALL
  -- The character did not answer: N failed replies in a row in one call. A microphone the player
  -- refused is not a failed reply.
  SELECT 'muted', 'calls', r.session_id, r.created_at FROM (
    SELECT t.session_id, t.created_at, t.severity,
      count(*) FILTER (WHERE t.severity = 'failed') OVER (PARTITION BY t.session_id ORDER BY t.created_at, t.id
        ROWS BETWEEN (p_muted_replies - 1) PRECEDING AND CURRENT ROW) AS failed_in_a_row
    FROM public.voice_turn_events t
    WHERE t.environment_id = p_environment_id AND t.created_at >= p_since - interval '30 minutes'
      AND t.event_name = 'voice_turn_finished' AND t.session_id IS NOT NULL AND NOT t.metadata_json ? 'capture_error'
  ) r WHERE r.created_at >= p_since AND r.severity = 'failed' AND r.failed_in_a_row >= p_muted_replies;
$function$;

CREATE OR REPLACE FUNCTION private.incident_recovered(p_environment_id text, p_kind text, p_subject text, p_since timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  SELECT CASE
    WHEN p_kind = 'video' THEN EXISTS (SELECT 1 FROM public.sessions s
      WHERE s.environment_id = p_environment_id AND s.started_at > p_since
        AND s.streaming_avatar_first_frame_ms IS NOT NULL AND s.streaming_avatar_fallback_reason IS NULL)
    WHEN p_kind = 'muted' THEN EXISTS (SELECT 1 FROM public.voice_turn_events t
      WHERE t.environment_id = p_environment_id AND t.created_at > p_since AND t.event_name = 'voice_turn_finished'
        AND t.metadata_json->>'status' = 'completed')
    WHEN p_subject IN ('tts', 'stt') THEN EXISTS (SELECT 1 FROM public.audio_latencies a
      WHERE a.environment_id = p_environment_id AND a.created_at > p_since
        AND a.direction = CASE WHEN p_subject = 'tts' THEN 'out' ELSE 'in' END
        AND COALESCE(a.metadata_json->>'error_type', 'ok') = 'ok')
    ELSE EXISTS (SELECT 1 FROM public.llm_usage l JOIN public.sessions s ON s.id = l.session_id
      WHERE s.environment_id = p_environment_id AND l.created_at > p_since
        AND l.status <> 'error' AND l.feature_key LIKE 'prd4%'
        -- The memory that works proves nothing about the speech, and the other way round.
        AND CASE p_subject WHEN 'llm' THEN l.feature_key = 'prd4_chat' WHEN 'llm_side' THEN l.feature_key <> 'prd4_chat' ELSE true END)
  END;
$function$;

-- Facts for the message: grouped errors, calls, last success. Technical fields only, never a name nor speech.
CREATE OR REPLACE FUNCTION private.incident_context(
  p_environment_id text, p_kind text, p_subject text, p_first timestamptz, p_last timestamptz)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  WITH hits AS MATERIALIZED (
    SELECT x.session_id, x.at FROM private.incident_errors(p_environment_id, p_first,
      (private.incident_settings(p_environment_id)->>'mutedReplies')::integer) x
    WHERE x.kind = p_kind AND x.subject = p_subject AND x.at <= p_last
  ), facts AS (
    SELECT h.at, l.feature_key AS source, l.model AS model, NULL::text AS code, l.error_message AS message
    FROM hits h JOIN public.llm_usage l ON l.session_id = h.session_id AND l.created_at = h.at AND l.status = 'error'
    WHERE p_subject IN ('llm', 'llm_side', 'rate_limit')
    UNION ALL
    SELECT h.at, a.metadata_json->>'provider', a.metadata_json->>'model', a.metadata_json->>'status_code',
      COALESCE(a.metadata_json->>'error_message', a.metadata_json->>'error_type')
    FROM hits h JOIN public.audio_latencies a ON a.session_id = h.session_id AND a.created_at = h.at AND a.direction = 'out'
    WHERE p_subject = 'tts'
    UNION ALL
    SELECT h.at, e.provider, NULL, NULL, e.error_message
    FROM hits h JOIN public.voice_error_events e ON e.session_id = h.session_id AND e.created_at = h.at
      AND e.component = CASE WHEN p_kind = 'video' THEN 'video' ELSE 'stt' END
    WHERE p_kind = 'video' OR p_subject = 'stt'
    UNION ALL
    -- Where the reply stopped: the first step without a time.
    SELECT h.at, CASE
        WHEN t.metadata_json->'milestones'->>'transcript_final' IS NULL THEN 'stt'
        WHEN t.metadata_json->'milestones'->>'first_token' IS NULL THEN 'llm'
        WHEN t.metadata_json->'milestones'->>'tts_text_sent' IS NULL THEN 'text'
        ELSE 'output' END,
      t.metadata_json->'output_stream'->>'output', NULL, NULL
    FROM hits h JOIN public.voice_turn_events t ON t.session_id = h.session_id AND t.created_at = h.at
      AND t.event_name = 'voice_turn_finished'
    WHERE p_kind = 'muted'
  )
  SELECT jsonb_build_object(
    'errors', (SELECT count(*) FROM hits),
    'sessions', COALESCE((SELECT jsonb_agg(s.session_id) FROM (
      SELECT h.session_id FROM hits h GROUP BY h.session_id ORDER BY max(h.at) DESC LIMIT 3) s), '[]'::jsonb),
    'details', COALESCE((SELECT jsonb_agg(jsonb_build_object('count', g.n, 'source', g.source, 'model', g.model, 'code', g.code,
        'message', g.message) ORDER BY g.n DESC, g.last DESC) FROM (
      SELECT f.source, f.model, f.code, left(f.message, 400) AS message, count(*) AS n, max(f.at) AS last
      FROM facts f GROUP BY 1, 2, 3, 4 ORDER BY 5 DESC, 6 DESC LIMIT 3) g), '[]'::jsonb),
    -- Calls that were talking around the outage: « 2 of 3 » is not « 2 of 2 ».
    'activeCalls', (SELECT count(*) FROM (SELECT h.session_id FROM hits h
      UNION SELECT t.session_id FROM public.voice_turn_events t
      WHERE t.environment_id = p_environment_id AND t.event_name = 'voice_turn_finished' AND t.session_id IS NOT NULL
        AND t.created_at BETWEEN p_first - interval '10 minutes' AND now()) a),
    'lastOkAt', CASE
      WHEN p_subject IN ('llm', 'llm_side', 'rate_limit') THEN (SELECT max(l.created_at) FROM public.llm_usage l
        JOIN public.sessions s ON s.id = l.session_id
        WHERE s.environment_id = p_environment_id AND l.created_at BETWEEN p_first - interval '24 hours' AND p_first
          AND l.status <> 'error' AND l.feature_key LIKE 'prd4%'
          AND CASE p_subject WHEN 'llm' THEN l.feature_key = 'prd4_chat' WHEN 'llm_side' THEN l.feature_key <> 'prd4_chat' ELSE true END)
      WHEN p_subject IN ('tts', 'stt') THEN (SELECT max(a.created_at) FROM public.audio_latencies a
        WHERE a.environment_id = p_environment_id AND a.created_at BETWEEN p_first - interval '24 hours' AND p_first
          AND a.direction = CASE WHEN p_subject = 'tts' THEN 'out' ELSE 'in' END
          AND COALESCE(a.metadata_json->>'error_type', 'ok') = 'ok')
      END,
    'otherOpen', COALESCE((SELECT jsonb_agg(DISTINCT i.subject) FROM private.incident_alerts i
      WHERE i.environment_id = p_environment_id AND i.closed_at IS NULL AND i.kind = 'service'
        AND i.subject <> p_subject), '[]'::jsonb));
$function$;

CREATE OR REPLACE FUNCTION public.claim_incident_alerts(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_rows jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM private.incident_alert_runner WHERE token = p_token) THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('incident_alert_claim'));
  WITH claimed AS (
    UPDATE private.incident_alerts i SET claimed_at = now()
    FROM private.incident_messages_due() d WHERE d.id = i.id
    RETURNING i.*, d.phase
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', c.id, 'phase', c.phase, 'kind', c.kind, 'subject', c.subject,
    'environment', COALESCE(e.label, c.environment_id), 'environmentId', c.environment_id, 'calls', c.calls, 'firstSeenAt', c.first_seen_at,
    'lastSeenAt', c.last_seen_at, 'mutedReplies', private.incident_settings(c.environment_id)->'mutedReplies',
    'context', private.incident_context(c.environment_id, c.kind, c.subject, c.first_seen_at, c.last_seen_at)) ORDER BY c.id), '[]'::jsonb)
  INTO v_rows FROM claimed c LEFT JOIN public.environments e ON e.id = c.environment_id;
  RETURN v_rows;
END;
$function$;

REVOKE ALL ON FUNCTION private.incident_errors(text, timestamptz, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_recovered(text, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_context(text, text, text, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_incident_alerts(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_incident_alerts(text) TO service_role;

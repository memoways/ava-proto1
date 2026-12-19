-- Festival outage alerts: the end message counted calls started after the outage as calls of the outage,
-- so it could announce a lower gravity than the start message. Plan: docs/plan_alertes_festival.md.
-- Apply after 20261219180000_incident_alert_context.sql.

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
        AND t.created_at BETWEEN p_first - interval '10 minutes' AND p_last + interval '1 minute') a),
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

REVOKE ALL ON FUNCTION private.incident_context(text, text, text, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;

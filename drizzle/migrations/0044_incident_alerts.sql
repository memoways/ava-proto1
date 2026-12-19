-- Festival outage alerts, lot 1: detection and state. Plan: docs/plan_alertes_festival.md.
--
-- `private.incident_alert_tick()` runs every minute (20261219120100_incident_alerts_schedule.sql).
-- It reads the existing journals, opens and closes incidents per environment, and calls the Edge
-- Function `incident-alerts` only when a message is due. Nothing here is on the path of a call.
--
-- Settings: admin_settings `incident_alerts`, per environment, no fallback to production.
-- Off without a setting. No player name or speech is stored or sent.

CREATE TABLE IF NOT EXISTS private.incident_alerts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  environment_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('service', 'muted', 'video')),
  -- service: llm, rate_limit, tts, stt. muted: calls. video: calls.
  subject text NOT NULL,
  first_seen_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  -- recovered: a success was seen. expired: an hour without any error nor success. disabled: alerts switched off.
  outcome text CHECK (outcome IN ('recovered', 'expired', 'disabled')),
  calls integer NOT NULL DEFAULT 0,
  open_sent_at timestamptz,
  close_sent_at timestamptz,
  claimed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS incident_alerts_one_open_idx
  ON private.incident_alerts (environment_id, kind, subject) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS incident_alerts_env_time_idx ON private.incident_alerts (environment_id, opened_at DESC);
REVOKE ALL ON private.incident_alerts FROM PUBLIC, anon, authenticated;

-- One row: the token shared by the timer and the Edge Function (never typed by anyone), and a heartbeat.
CREATE TABLE IF NOT EXISTS private.incident_alert_runner (
  only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  token text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  endpoint text NOT NULL DEFAULT 'https://iralfqlslqndgvexixis.supabase.co/functions/v1/incident-alerts',
  last_tick_at timestamptz,
  last_error text
);
INSERT INTO private.incident_alert_runner DEFAULT VALUES ON CONFLICT DO NOTHING;
REVOKE ALL ON private.incident_alert_runner FROM PUBLIC, anon, authenticated;

-- A whole number of a JSON setting within bounds, else the default.
CREATE OR REPLACE FUNCTION private.incident_number(p_value jsonb, p_key text, p_min integer, p_max integer, p_default integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $function$
  SELECT CASE WHEN jsonb_typeof(p_value->p_key) = 'number'
    THEN LEAST(p_max, GREATEST(p_min, round((p_value->>p_key)::numeric)))::integer ELSE p_default END;
$function$;

-- Same defaults and bounds as src/services/incidentAlerts.ts.
CREATE OR REPLACE FUNCTION private.incident_settings(p_environment_id text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  WITH raw AS (
    SELECT COALESCE((SELECT value FROM public.admin_settings
      WHERE key = 'incident_alerts' AND environment_id = p_environment_id AND jsonb_typeof(value) = 'object'), '{}'::jsonb) AS v
  )
  SELECT jsonb_build_object(
    'enabled', COALESCE(v->'enabled' = 'true'::jsonb, false),
    'serviceErrors', private.incident_number(v, 'serviceErrors', 1, 50, 3),
    'serviceMinutes', private.incident_number(v, 'serviceMinutes', 1, 30, 5),
    'mutedReplies', private.incident_number(v, 'mutedReplies', 2, 10, 3),
    'videoCalls', private.incident_number(v, 'videoCalls', 1, 20, 2),
    'videoMinutes', private.incident_number(v, 'videoMinutes', 1, 30, 10)
  ) FROM raw;
$function$;

-- Every error that counts, per environment. Cancellations, interruptions, refused content, benches
-- (no session, other feature keys) and planned voice calls are not errors of a service.
CREATE OR REPLACE FUNCTION private.incident_errors(p_environment_id text, p_since timestamptz, p_muted_replies integer)
RETURNS TABLE (kind text, subject text, session_id uuid, at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  SELECT 'service', CASE WHEN l.error_message ~ '^(HTTP|LLM error:?) 429' THEN 'rate_limit' ELSE 'llm' END, l.session_id, l.created_at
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

-- A real success since the last error. No call at all proves nothing.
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
        AND l.status <> 'error' AND l.feature_key LIKE 'prd4%')
  END;
$function$;

-- Opens, refreshes and closes the incidents of one environment.
CREATE OR REPLACE FUNCTION private.evaluate_incidents(p_environment_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_settings jsonb := private.incident_settings(p_environment_id);
  v_replies integer := (v_settings->>'mutedReplies')::integer;
  v_service_window interval := make_interval(mins => (v_settings->>'serviceMinutes')::integer);
  v_video_window interval := make_interval(mins => (v_settings->>'videoMinutes')::integer);
BEGIN
  IF NOT (v_settings->>'enabled')::boolean THEN
    UPDATE private.incident_alerts SET closed_at = now(), outcome = 'disabled'
    WHERE environment_id = p_environment_id AND closed_at IS NULL;
    RETURN;
  END IF;

  WITH errors AS MATERIALIZED (
    SELECT * FROM private.incident_errors(p_environment_id, now() - interval '65 minutes', v_replies)
  ), refreshed AS (
    -- An open incident lasts as long as a single error of its kind comes back.
    UPDATE private.incident_alerts i SET last_seen_at = e.last_at, calls = GREATEST(i.calls, e.calls)
    FROM (
      SELECT o.id, max(x.at) AS last_at, count(DISTINCT x.session_id)::integer AS calls
      FROM private.incident_alerts o JOIN errors x ON x.kind = o.kind AND x.subject = o.subject AND x.at >= o.first_seen_at
      WHERE o.environment_id = p_environment_id AND o.closed_at IS NULL GROUP BY o.id
    ) e WHERE i.id = e.id AND e.last_at >= i.last_seen_at
    RETURNING i.id
  )
  INSERT INTO private.incident_alerts (environment_id, kind, subject, first_seen_at, last_seen_at, calls)
  SELECT p_environment_id, x.kind, x.subject, min(x.at), max(x.at), count(DISTINCT x.session_id)
  FROM errors x
  WHERE x.at >= now() - CASE x.kind WHEN 'video' THEN v_video_window ELSE v_service_window END
    -- Errors of an incident already closed never open the next one.
    AND x.at > COALESCE((SELECT max(p.last_seen_at) FROM private.incident_alerts p
      WHERE p.environment_id = p_environment_id AND p.kind = x.kind AND p.subject = x.subject
        AND p.closed_at IS NOT NULL AND p.outcome <> 'disabled'), '-infinity'::timestamptz)
  GROUP BY x.kind, x.subject
  HAVING CASE x.kind
    WHEN 'service' THEN count(*) >= (v_settings->>'serviceErrors')::integer
    WHEN 'video' THEN count(DISTINCT x.session_id) >= (v_settings->>'videoCalls')::integer
    ELSE true END
  ON CONFLICT (environment_id, kind, subject) WHERE closed_at IS NULL DO NOTHING;

  UPDATE private.incident_alerts i SET closed_at = now(), outcome = 'recovered'
  WHERE i.environment_id = p_environment_id AND i.closed_at IS NULL AND i.last_seen_at < now() - interval '5 minutes'
    AND private.incident_recovered(p_environment_id, i.kind, i.subject, i.last_seen_at);
  -- Nobody called again: closed without a message, so that the next outage alerts again.
  UPDATE private.incident_alerts SET closed_at = now(), outcome = 'expired'
  WHERE environment_id = p_environment_id AND closed_at IS NULL AND last_seen_at < now() - interval '60 minutes';
END;
$function$;

-- Messages due. A start not delivered after 30 minutes is dropped, and then its end too.
CREATE OR REPLACE FUNCTION private.incident_messages_due()
RETURNS TABLE (id bigint, phase text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'private'
AS $function$
  SELECT i.id, CASE WHEN i.open_sent_at IS NULL THEN 'open' ELSE 'close' END
  FROM private.incident_alerts i
  WHERE (i.claimed_at IS NULL OR i.claimed_at < now() - interval '50 seconds')
    AND i.outcome IS DISTINCT FROM 'disabled'
    AND ((i.open_sent_at IS NULL AND i.opened_at > now() - interval '30 minutes')
      OR (i.open_sent_at IS NOT NULL AND i.close_sent_at IS NULL AND i.outcome = 'recovered'
        AND i.closed_at > now() - interval '30 minutes'));
$function$;

-- The timer. Never raises: an environment in error does not stop the others.
CREATE OR REPLACE FUNCTION private.incident_alert_tick()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_env text;
  v_runner private.incident_alert_runner%ROWTYPE;
  v_error text;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('incident_alert_tick')) THEN RETURN; END IF;
  FOR v_env IN
    SELECT environment_id FROM public.admin_settings WHERE key = 'incident_alerts' ORDER BY 1
  LOOP
    BEGIN
      PERFORM private.evaluate_incidents(v_env);
    EXCEPTION WHEN OTHERS THEN
      v_error := left(v_env || ': ' || SQLERRM, 300);
    END;
  END LOOP;
  SELECT * INTO v_runner FROM private.incident_alert_runner;
  BEGIN
    IF EXISTS (SELECT 1 FROM private.incident_messages_due()) THEN
      PERFORM net.http_post(
        url := v_runner.endpoint,
        body := jsonb_build_object('action', 'run'),
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-incident-token', v_runner.token),
        timeout_milliseconds := 15000);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_error := left('envoi: ' || SQLERRM, 300);
  END;
  UPDATE private.incident_alert_runner SET last_tick_at = now(), last_error = v_error;
END;
$function$;

-- Edge Function only. NULL: wrong token. Claimed rows are not handed out twice within 50 seconds.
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
    'environment', COALESCE(e.label, c.environment_id), 'calls', c.calls, 'firstSeenAt', c.first_seen_at,
    'lastSeenAt', c.last_seen_at, 'mutedReplies', private.incident_settings(c.environment_id)->'mutedReplies') ORDER BY c.id), '[]'::jsonb)
  INTO v_rows FROM claimed c LEFT JOIN public.environments e ON e.id = c.environment_id;
  RETURN v_rows;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_incident_alert_sent(p_token text, p_id bigint, p_phase text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM private.incident_alert_runner WHERE token = p_token) THEN
    RAISE EXCEPTION 'invalid token' USING ERRCODE = '42501';
  END IF;
  UPDATE private.incident_alerts SET claimed_at = NULL,
    open_sent_at = CASE WHEN p_phase = 'open' THEN now() ELSE open_sent_at END,
    close_sent_at = CASE WHEN p_phase = 'close' THEN now() ELSE close_sent_at END
  WHERE id = p_id;
END;
$function$;

-- Admin view: settings as applied, heartbeat of the timer, last incidents.
CREATE OR REPLACE FUNCTION public.admin_incident_alerts(p_environment_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
BEGIN
  IF private.is_admin_member(auth.uid()) IS NOT TRUE THEN
    RAISE EXCEPTION 'admin role required' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'settings', private.incident_settings(p_environment_id),
    'lastTickAt', (SELECT last_tick_at FROM private.incident_alert_runner),
    'lastError', (SELECT last_error FROM private.incident_alert_runner),
    'incidents', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'subject', i.subject,
        'firstSeenAt', i.first_seen_at, 'lastSeenAt', i.last_seen_at, 'closedAt', i.closed_at, 'outcome', i.outcome,
        'calls', i.calls, 'sent', i.open_sent_at IS NOT NULL) ORDER BY i.opened_at DESC)
      FROM (SELECT * FROM private.incident_alerts WHERE environment_id = p_environment_id
        ORDER BY opened_at DESC LIMIT 20) i), '[]'::jsonb));
END;
$function$;

REVOKE ALL ON FUNCTION private.incident_number(jsonb, text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_settings(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_errors(text, timestamptz, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_recovered(text, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.evaluate_incidents(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_messages_due() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_alert_tick() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_incident_alerts(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_incident_alert_sent(text, bigint, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_incident_alerts(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_incident_alerts(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_incident_alert_sent(text, bigint, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_incident_alerts(text) TO authenticated;

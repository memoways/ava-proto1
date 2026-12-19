-- Festival outage alerts: no timer. A check runs only when the journals record an error, or a success
-- while an outage waits for its end. Without a call nothing runs, so the watch itself costs nothing.
-- Apply after 20261219120000_incident_alerts.sql. Plan: docs/plan_alertes_festival.md.
-- Stop everything: DROP FUNCTION private.incident_alert_on_event() CASCADE;
CREATE EXTENSION IF NOT EXISTS pg_net;

DROP FUNCTION IF EXISTS private.incident_alert_tick();

-- Opens, refreshes and closes the incidents of one environment.
-- The end comes first: an error after a quiet period belongs to a new outage, not to the old one.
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

  UPDATE private.incident_alerts i SET closed_at = now(), outcome = 'recovered'
  WHERE i.environment_id = p_environment_id AND i.closed_at IS NULL AND i.last_seen_at < now() - interval '5 minutes'
    AND private.incident_recovered(p_environment_id, i.kind, i.subject, i.last_seen_at);
  -- An hour without any error nor success: closed without a message, so that the next outage alerts again.
  UPDATE private.incident_alerts SET closed_at = now(), outcome = 'expired'
  WHERE environment_id = p_environment_id AND closed_at IS NULL AND last_seen_at < now() - interval '60 minutes';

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
END;
$function$;

-- One check of one environment. Never raises: a journal line is always written.
CREATE OR REPLACE FUNCTION private.incident_alert_check(p_environment_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
SET lock_timeout TO '2s'
AS $function$
DECLARE
  v_runner private.incident_alert_runner%ROWTYPE;
BEGIN
  -- Two errors written at the same instant: the second check waits, then sees both.
  PERFORM pg_advisory_xact_lock(hashtext('incident_alert_check'), hashtext(p_environment_id));
  PERFORM private.evaluate_incidents(p_environment_id);
  IF EXISTS (SELECT 1 FROM private.incident_messages_due()) THEN
    SELECT * INTO v_runner FROM private.incident_alert_runner;
    -- Queued in the database, sent after the commit: the writer does not wait for the network.
    PERFORM net.http_post(
      url := v_runner.endpoint,
      body := jsonb_build_object('action', 'run'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-incident-token', v_runner.token),
      timeout_milliseconds := 60000);
  END IF;
  UPDATE private.incident_alert_runner SET last_tick_at = now(), last_error = NULL;
EXCEPTION WHEN OTHERS THEN
  BEGIN
    UPDATE private.incident_alert_runner SET last_tick_at = now(), last_error = left(p_environment_id || ': ' || SQLERRM, 300);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END;
$function$;

-- The journals call this for each line. Most lines stop at the first test.
-- The exact sorting of errors stays in private.incident_errors.
CREATE OR REPLACE FUNCTION private.incident_alert_on_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_row jsonb;
  v_env text;
  v_error boolean := true;
BEGIN
  -- Separate branches: each table only has its own columns.
  IF TG_TABLE_NAME = 'llm_usage' THEN v_error := NEW.status = 'error';
  ELSIF TG_TABLE_NAME = 'voice_turn_events' THEN v_error := NEW.severity = 'failed';
  ELSIF TG_TABLE_NAME = 'audio_latencies' THEN v_error := COALESCE(NEW.metadata_json->>'error_type', 'ok') <> 'ok';
  END IF;
  IF v_error IS NOT TRUE AND NOT EXISTS (SELECT 1 FROM private.incident_alerts i
    WHERE (i.closed_at IS NULL AND i.last_seen_at < now() - interval '5 minutes')
      -- Telegram did not take the message: offered again with the next line, for 30 minutes.
      OR (i.open_sent_at IS NULL AND i.opened_at > now() - interval '30 minutes'
        AND COALESCE(i.claimed_at, i.opened_at) < now() - interval '50 seconds')
      OR (i.outcome = 'recovered' AND i.open_sent_at IS NOT NULL AND i.close_sent_at IS NULL
        AND i.closed_at > now() - interval '30 minutes' AND COALESCE(i.claimed_at, i.closed_at) < now() - interval '50 seconds')) THEN
    RETURN NULL;
  END IF;
  v_row := to_jsonb(NEW);
  v_env := v_row->>'environment_id';
  IF v_env IS NULL AND v_row->>'session_id' IS NOT NULL THEN
    SELECT s.environment_id INTO v_env FROM public.sessions s WHERE s.id = (v_row->>'session_id')::uuid;
  END IF;
  IF v_env IS NOT NULL AND EXISTS (SELECT 1 FROM public.admin_settings WHERE key = 'incident_alerts' AND environment_id = v_env) THEN
    PERFORM private.incident_alert_check(v_env);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS incident_alert_on_event ON public.llm_usage;
CREATE TRIGGER incident_alert_on_event AFTER INSERT ON public.llm_usage
  FOR EACH ROW WHEN (NEW.feature_key LIKE 'prd4%') EXECUTE FUNCTION private.incident_alert_on_event();
DROP TRIGGER IF EXISTS incident_alert_on_event ON public.audio_latencies;
CREATE TRIGGER incident_alert_on_event AFTER INSERT ON public.audio_latencies
  FOR EACH ROW EXECUTE FUNCTION private.incident_alert_on_event();
DROP TRIGGER IF EXISTS incident_alert_on_event ON public.voice_error_events;
CREATE TRIGGER incident_alert_on_event AFTER INSERT ON public.voice_error_events
  FOR EACH ROW WHEN (NEW.component IN ('stt', 'video')) EXECUTE FUNCTION private.incident_alert_on_event();
DROP TRIGGER IF EXISTS incident_alert_on_event ON public.voice_turn_events;
CREATE TRIGGER incident_alert_on_event AFTER INSERT ON public.voice_turn_events
  FOR EACH ROW WHEN (NEW.event_name = 'voice_turn_finished') EXECUTE FUNCTION private.incident_alert_on_event();

-- Admin view: settings as applied, whether the four journals are watched, last incidents.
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
    'watching', (SELECT count(*) = 4 FROM pg_trigger WHERE tgname = 'incident_alert_on_event' AND tgenabled <> 'D'),
    'lastError', (SELECT last_error FROM private.incident_alert_runner),
    'incidents', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'subject', i.subject,
        'firstSeenAt', i.first_seen_at, 'lastSeenAt', i.last_seen_at, 'closedAt', i.closed_at, 'outcome', i.outcome,
        'calls', i.calls, 'sent', i.open_sent_at IS NOT NULL) ORDER BY i.opened_at DESC)
      FROM (SELECT * FROM private.incident_alerts WHERE environment_id = p_environment_id
        ORDER BY opened_at DESC LIMIT 20) i), '[]'::jsonb));
END;
$function$;

REVOKE ALL ON FUNCTION private.evaluate_incidents(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_alert_check(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_alert_on_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_incident_alerts(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_incident_alerts(text) TO authenticated;

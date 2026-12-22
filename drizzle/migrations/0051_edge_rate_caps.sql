-- Audit lot A3c (I6, 22 Dec 2026). Plan: docs/plan_quotas_et_surface_http_lot_a3c.md.
-- Caps per address and for everyone on the paid Edge Functions, on top of the
-- per-identity quota (an anonymous identity can be created at will).
-- Additive: three private tables, one RPC reserved to service_role.

-- One row per bucket. `window_seconds` is the per-identity window of
-- consume_game_rate_limit; the day caps use 24 h. Adjustable by SQL without a
-- redeploy (festival: raise a row, lower it afterwards).
CREATE TABLE IF NOT EXISTS private.edge_rate_caps (
  bucket text PRIMARY KEY,
  window_seconds integer NOT NULL CHECK (window_seconds > 0),
  address_window integer NOT NULL CHECK (address_window > 0),
  global_window integer NOT NULL CHECK (global_window >= address_window),
  address_day integer NOT NULL CHECK (address_day > 0),
  global_day integer NOT NULL CHECK (global_day >= address_day)
);
ALTER TABLE private.edge_rate_caps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.edge_rate_caps FROM PUBLIC, anon, authenticated;

-- Sized for one venue behind a single address: 20 players at once, about 200 a
-- day with 30 turns each (several model, voice and memory calls per turn).
-- `__identities`: new anonymous identities per address per 24 h (address_day).
INSERT INTO private.edge_rate_caps (bucket, window_seconds, address_window, global_window, address_day, global_day) VALUES
  ('__identities',           86400,  300,  300,   300,   300),
  ('proxy-llm',                   60,  900, 1800, 60000, 100000),
  ('proxy-tts',                   60, 1500, 3000, 50000, 100000),
  ('proxy-tts-inworld',           60, 1500, 3000, 50000, 100000),
  ('proxy-tts-fish',              60, 1500, 3000, 50000, 100000),
  ('proxy-tts-gradium',           60, 1500, 3000, 50000, 100000),
  ('proxy-tts-cartesia',          60, 1500, 3000, 50000, 100000),
  ('query-rag',                   60,  900, 1800, 40000,  80000),
  ('rewrite-query',               60,  600, 1200, 20000,  40000),
  ('proxy-stt',                   60,  300,  600,  5000,  10000),
  ('proxy-stt-assemblyai',        60,  300,  600, 12000,  25000),
  ('proxy-stt-whisper',           60,  300,  600, 12000,  25000),
  ('proxy-stt-gradium',           60,  300,  600, 12000,  25000),
  ('proxy-stt-config',            60,  600, 1200,  5000,  12000),
  ('summarize-session',          600,  150,  300,  4000,   8000),
  ('sync-questionnaire',        3600, 1200, 2400,  8000,  16000),
  ('streaming-avatar-start',     600,  150,  300,   800,   1500),
  ('streaming-avatar-status',     60,  300,  600,  5000,  12000),
  ('streaming-avatar-end',       600,  600, 1200,  5000,  12000),
  ('redeem-test-invitation',     600,  100,  300,   500,   2000)
ON CONFLICT (bucket) DO NOTHING;

CREATE TABLE IF NOT EXISTS private.edge_rate_counters (
  scope_key text NOT NULL CHECK (char_length(scope_key) BETWEEN 1 AND 80),
  bucket text NOT NULL,
  period text NOT NULL CHECK (period IN ('window', 'day')),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL,
  PRIMARY KEY (scope_key, bucket, period)
);
ALTER TABLE private.edge_rate_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.edge_rate_counters FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS edge_rate_counters_age_idx ON private.edge_rate_counters (window_started_at);

CREATE TABLE IF NOT EXISTS private.edge_address_identities (
  client_key text NOT NULL CHECK (char_length(client_key) BETWEEN 1 AND 80),
  user_id uuid NOT NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_key, user_id)
);
ALTER TABLE private.edge_address_identities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.edge_address_identities FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS edge_address_identities_age_idx ON private.edge_address_identities (first_seen_at);

CREATE OR REPLACE FUNCTION private.bump_edge_counter(p_scope text, p_bucket text, p_period text, p_seconds integer, p_now timestamptz)
RETURNS TABLE (hits integer, retry_after integer)
LANGUAGE sql
SET search_path TO 'pg_catalog', 'private'
AS $$
  INSERT INTO private.edge_rate_counters AS c (scope_key, bucket, period, window_started_at, request_count)
  VALUES (p_scope, p_bucket, p_period, p_now, 1)
  ON CONFLICT (scope_key, bucket, period) DO UPDATE SET
    window_started_at = CASE WHEN c.window_started_at + make_interval(secs => p_seconds) <= p_now
      THEN p_now ELSE c.window_started_at END,
    request_count = CASE WHEN c.window_started_at + make_interval(secs => p_seconds) <= p_now
      THEN 1 ELSE c.request_count + 1 END
  RETURNING c.request_count,
    greatest(1, ceil(extract(epoch FROM c.window_started_at + make_interval(secs => p_seconds) - p_now))::integer);
$$;

-- Volume alert through the existing festival alerts (production settings). One
-- open incident at a time, so one message per episode; it expires on its own.
CREATE OR REPLACE FUNCTION private.raise_edge_volume_alert()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
SET lock_timeout TO '1s'
AS $$
DECLARE
  v_runner private.incident_alert_runner%ROWTYPE;
  v_new boolean;
BEGIN
  IF (private.incident_settings('prod')->>'enabled')::boolean IS NOT TRUE THEN RETURN; END IF;
  INSERT INTO private.incident_alerts AS i (environment_id, kind, subject, first_seen_at, last_seen_at, calls)
  VALUES ('prod', 'service', 'volume', now(), now(), 0)
  ON CONFLICT (environment_id, kind, subject) WHERE closed_at IS NULL DO UPDATE SET last_seen_at = now()
  RETURNING (i.xmax = 0) INTO v_new;
  IF v_new THEN
    SELECT * INTO v_runner FROM private.incident_alert_runner;
    PERFORM net.http_post(
      url := v_runner.endpoint,
      body := jsonb_build_object('action', 'run'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-incident-token', v_runner.token),
      timeout_milliseconds := 60000);
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'edge volume alert not raised: %', SQLERRM;
END;
$$;

-- A volume incident is not "recovered" by a working model call: it only expires.
CREATE OR REPLACE FUNCTION private.incident_recovered(p_environment_id text, p_kind text, p_subject text, p_since timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  SELECT CASE
    WHEN p_subject = 'volume' THEN false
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

-- One call per paid request, after the per-identity quota. `p_client_key` is the
-- hashed address computed by the Edge Function, never sent by a browser: only
-- service_role can call this. Counters are locked address first, then global, so
-- an address over its cap never consumes the global one.
CREATE OR REPLACE FUNCTION public.consume_edge_rate_limit(p_bucket text, p_client_key text, p_user_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'private'
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_cap private.edge_rate_caps;
  v_identity_cap integer;
  v_identities integer;
  v_a record;
  v_ad record;
  v_g record;
  v_gd record;
BEGIN
  IF p_client_key IS NULL OR char_length(p_client_key) NOT BETWEEN 1 AND 80 OR p_client_key = 'global' THEN
    RAISE EXCEPTION 'invalid client key' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_cap FROM private.edge_rate_caps WHERE bucket = p_bucket;
  IF v_cap.bucket IS NULL OR p_bucket = '__identities' THEN
    RETURN jsonb_build_object('allowed', true, 'retry_after', 0, 'uncapped', true);
  END IF;

  IF p_user_id IS NOT NULL THEN
    INSERT INTO private.edge_address_identities (client_key, user_id, first_seen_at)
      VALUES (p_client_key, p_user_id, v_now) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      SELECT address_day INTO v_identity_cap FROM private.edge_rate_caps WHERE bucket = '__identities';
      SELECT count(*) INTO v_identities FROM private.edge_address_identities
        WHERE client_key = p_client_key AND first_seen_at > v_now - interval '24 hours';
      IF v_identities > v_identity_cap THEN
        DELETE FROM private.edge_address_identities WHERE client_key = p_client_key AND user_id = p_user_id;
        PERFORM private.raise_edge_volume_alert();
        RETURN jsonb_build_object('allowed', false, 'scope', 'identity', 'retry_after', 3600);
      END IF;
    END IF;
  END IF;

  -- A refused burst stops at the window: it does not eat the day budget.
  SELECT * INTO v_a FROM private.bump_edge_counter(p_client_key, p_bucket, 'window', v_cap.window_seconds, v_now);
  IF v_a.hits > v_cap.address_window THEN
    PERFORM private.raise_edge_volume_alert();
    RETURN jsonb_build_object('allowed', false, 'scope', 'address', 'retry_after', v_a.retry_after);
  END IF;
  SELECT * INTO v_ad FROM private.bump_edge_counter(p_client_key, p_bucket, 'day', 86400, v_now);
  IF v_ad.hits > v_cap.address_day THEN
    PERFORM private.raise_edge_volume_alert();
    RETURN jsonb_build_object('allowed', false, 'scope', 'address', 'retry_after', v_ad.retry_after);
  END IF;

  SELECT * INTO v_g FROM private.bump_edge_counter('global', p_bucket, 'window', v_cap.window_seconds, v_now);
  IF v_g.hits > v_cap.global_window THEN
    PERFORM private.raise_edge_volume_alert();
    RETURN jsonb_build_object('allowed', false, 'scope', 'global', 'retry_after', v_g.retry_after);
  END IF;
  SELECT * INTO v_gd FROM private.bump_edge_counter('global', p_bucket, 'day', 86400, v_now);
  IF v_gd.hits > v_cap.global_day THEN
    PERFORM private.raise_edge_volume_alert();
    RETURN jsonb_build_object('allowed', false, 'scope', 'global', 'retry_after', v_gd.retry_after);
  END IF;

  -- Alert early, at half of a global cap (once per window).
  IF v_g.hits = (v_cap.global_window + 1) / 2 OR v_gd.hits = (v_cap.global_day + 1) / 2 THEN
    PERFORM private.raise_edge_volume_alert();
  END IF;

  -- Housekeeping, about one request in 500: nothing here is kept beyond two days.
  IF random() < 0.002 THEN
    DELETE FROM private.edge_rate_counters WHERE window_started_at < v_now - interval '2 days';
    DELETE FROM private.edge_address_identities WHERE first_seen_at < v_now - interval '2 days';
  END IF;

  RETURN jsonb_build_object('allowed', true, 'retry_after', 0);
END;
$$;

REVOKE ALL ON FUNCTION private.bump_edge_counter(text, text, text, integer, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.raise_edge_volume_alert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.incident_recovered(text, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_edge_rate_limit(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_edge_rate_limit(text, text, uuid) TO service_role;

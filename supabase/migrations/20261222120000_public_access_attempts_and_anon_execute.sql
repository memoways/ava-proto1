-- Audit lot A3b (G2 + S3, 22 Dec 2026). Plan: docs/plan_securite_restante_lot_a3b.md.
-- Additive: one private table, one RPC reserved to service_role, EXECUTE withdrawn from anon.

-- G2: attempt limit of verify-public-access, per client (hashed IP) and global.
CREATE TABLE IF NOT EXISTS private.public_access_attempts (
  client_key text PRIMARY KEY CHECK (char_length(client_key) BETWEEN 1 AND 80),
  failures integer NOT NULL DEFAULT 0 CHECK (failures >= 0),
  last_failure_at timestamptz,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.public_access_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.public_access_attempts FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS public_access_attempts_updated_at_idx ON private.public_access_attempts (updated_at);

-- One call per password entry. p_success NULL: check only (before hashing).
-- p_success TRUE/FALSE: records the outcome, unless a lock started meanwhile.
-- Per client: 5 free failures, then a lock of 30 s doubling up to 15 min;
-- failures are forgotten 1 h after the last one, a success clears the client.
-- Global (all clients, last 15 min): from 100 failures ("hot"), a client is
-- locked from its first failure, while a client without failure still gets in,
-- so a flood cannot shut out players who type the right password. Backstop:
-- each block of 500 failures within 15 min makes everyone wait 1 min, so a
-- shutdown costs an attacker 500 requests per minute.
-- Rows are written on failure only; the check path never inserts.
CREATE OR REPLACE FUNCTION public.public_access_attempt(p_client_key text, p_success boolean DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_global private.public_access_attempts;
  v_client private.public_access_attempts;
  v_global_failures integer;
  v_client_failures integer;
  v_threshold integer;
  v_retry integer;
BEGIN
  IF p_client_key IS NULL OR char_length(p_client_key) NOT BETWEEN 1 AND 80 OR p_client_key = 'global' THEN
    RAISE EXCEPTION 'invalid client key' USING ERRCODE = '22023';
  END IF;

  IF p_success IS FALSE THEN
    INSERT INTO private.public_access_attempts (client_key) VALUES ('global') ON CONFLICT DO NOTHING;
    INSERT INTO private.public_access_attempts (client_key) VALUES (p_client_key) ON CONFLICT DO NOTHING;
  END IF;
  -- Same lock order for every call: global, then the client.
  SELECT * INTO v_global FROM private.public_access_attempts WHERE client_key = 'global' FOR UPDATE;
  SELECT * INTO v_client FROM private.public_access_attempts WHERE client_key = p_client_key FOR UPDATE;

  v_global_failures := CASE WHEN v_global.last_failure_at > v_now - interval '15 minutes'
    THEN v_global.failures ELSE 0 END;
  v_client_failures := CASE WHEN v_client.last_failure_at > v_now - interval '1 hour'
    THEN v_client.failures ELSE 0 END;

  v_retry := greatest(
    0,
    coalesce(ceil(extract(epoch FROM v_global.locked_until - v_now))::integer, 0),
    coalesce(ceil(extract(epoch FROM v_client.locked_until - v_now))::integer, 0)
  );
  IF v_retry > 0 THEN
    RETURN jsonb_build_object('allowed', false, 'retry_after', v_retry);
  END IF;
  IF p_success IS NULL THEN
    RETURN jsonb_build_object('allowed', true, 'retry_after', 0);
  END IF;

  IF p_success THEN
    DELETE FROM private.public_access_attempts WHERE client_key = p_client_key;
    RETURN jsonb_build_object('allowed', true, 'retry_after', 0);
  END IF;

  v_client_failures := v_client_failures + 1;
  v_global_failures := v_global_failures + 1;
  v_threshold := CASE WHEN v_global_failures >= 100 THEN 1 ELSE 5 END;
  UPDATE private.public_access_attempts SET
    failures = v_client_failures,
    last_failure_at = v_now,
    locked_until = CASE WHEN v_client_failures >= v_threshold
      THEN v_now + least(
        interval '30 seconds' * power(2, least(greatest(v_client_failures - v_threshold, 0), 10)),
        interval '15 minutes')
      ELSE NULL END,
    updated_at = v_now
  WHERE client_key = p_client_key;
  UPDATE private.public_access_attempts SET
    failures = v_global_failures,
    last_failure_at = v_now,
    locked_until = CASE WHEN v_global_failures % 500 = 0 THEN v_now + interval '1 minute' ELSE NULL END,
    updated_at = v_now
  WHERE client_key = 'global';
  -- Housekeeping: forget clients idle for a day.
  DELETE FROM private.public_access_attempts
    WHERE client_key <> 'global' AND updated_at < v_now - interval '1 day';

  RETURN jsonb_build_object('allowed', true, 'retry_after', 0, 'hot', v_global_failures >= 100);
END;
$$;

REVOKE ALL ON FUNCTION public.public_access_attempt(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_access_attempt(text, boolean) TO service_role;

-- S3: SECURITY DEFINER functions no longer executable without a login.
-- Players use anonymous sign-ins (role authenticated), which keeps its right.
REVOKE EXECUTE ON FUNCTION public.pin_current_orchestration_version(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.publish_experience_orchestration_version(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_pinned_orchestration_runtime(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_character_runtime_readiness(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_character_runtime_readiness_for_environment(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
-- Trigger function: a trigger fires without EXECUTE, nobody calls it directly.
-- It exists online only (no repository migration creates it), hence the guard.
DO $$
BEGIN
  IF to_regprocedure('private.seed_new_sandbox_environment()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION private.seed_new_sandbox_environment() FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

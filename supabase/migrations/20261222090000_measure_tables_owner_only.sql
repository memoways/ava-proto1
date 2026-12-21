-- Audit lot A3a (findings F1 + G3, 22 Dec 2026). Plan: docs/plan_couts_et_tables_de_mesure_lot_a3a.md.
-- The four measure tables follow voice_turn_events: a player writes only rows of their own session,
-- started less than 4 hours ago; nobody but an admin reads, updates or deletes. No row is changed.
-- Admins keep "Named members full access" (private.is_admin_member) and the admin read policies.
-- Apply through the Lovable chat only. Undo: recreate the four "Anon insert …" policies
-- (WITH CHECK (true), TO anon, authenticated) and the two "Anon update recent …" policies,
-- and GRANT INSERT, UPDATE ON the four tables TO anon again (section 2 revokes them).

-- 1. Who may write: drop the open policies.
DROP POLICY IF EXISTS "Anon insert llm_usage" ON public.llm_usage;
DROP POLICY IF EXISTS "Anon update recent llm_usage" ON public.llm_usage;
DROP POLICY IF EXISTS "Anon insert cost_error_logs" ON public.openrouter_cost_error_logs;
DROP POLICY IF EXISTS "Anon update recent cost_error_logs" ON public.openrouter_cost_error_logs;
DROP POLICY IF EXISTS "Anon insert audio_latencies" ON public.audio_latencies;
DROP POLICY IF EXISTS "Anon insert turn_latencies" ON public.turn_latencies;

DROP POLICY IF EXISTS "Participant inserts usage for own session" ON public.llm_usage;
CREATE POLICY "Participant inserts usage for own session"
  ON public.llm_usage FOR INSERT TO authenticated
  WITH CHECK (
    session_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.sessions AS session
      WHERE session.id = llm_usage.session_id
        AND session.user_id = (SELECT auth.uid())
        AND session.started_at > now() - interval '4 hours'
    )
  );

DROP POLICY IF EXISTS "Participant inserts cost errors for own session" ON public.openrouter_cost_error_logs;
CREATE POLICY "Participant inserts cost errors for own session"
  ON public.openrouter_cost_error_logs FOR INSERT TO authenticated
  WITH CHECK (
    session_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.sessions AS session
      WHERE session.id = openrouter_cost_error_logs.session_id
        AND session.user_id = (SELECT auth.uid())
        AND session.started_at > now() - interval '4 hours'
    )
  );

DROP POLICY IF EXISTS "Participant inserts audio latency for own session" ON public.audio_latencies;
CREATE POLICY "Participant inserts audio latency for own session"
  ON public.audio_latencies FOR INSERT TO authenticated
  WITH CHECK (
    session_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.sessions AS session
      WHERE session.id = audio_latencies.session_id
        AND session.user_id = (SELECT auth.uid())
        AND session.started_at > now() - interval '4 hours'
        AND session.environment_id = audio_latencies.environment_id
        AND session.context_type = audio_latencies.context_type
    )
  );

DROP POLICY IF EXISTS "Participant inserts turn latency for own session" ON public.turn_latencies;
CREATE POLICY "Participant inserts turn latency for own session"
  ON public.turn_latencies FOR INSERT TO authenticated
  WITH CHECK (
    session_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.sessions AS session
      WHERE session.id = turn_latencies.session_id
        AND session.user_id = (SELECT auth.uid())
        AND session.started_at > now() - interval '4 hours'
        AND session.environment_id = turn_latencies.environment_id
        AND session.context_type = turn_latencies.context_type
    )
  );

-- 2. Table rights: nothing for anon; no TRUNCATE (it ignores row security), TRIGGER or REFERENCES.
-- authenticated keeps SELECT, INSERT, UPDATE, DELETE, filtered by the policies above (admins only
-- beyond the player's own insert).
REVOKE ALL ON public.llm_usage, public.openrouter_cost_error_logs, public.audio_latencies, public.turn_latencies
  FROM anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES
  ON public.llm_usage, public.openrouter_cost_error_logs, public.audio_latencies, public.turn_latencies
  FROM authenticated;
GRANT ALL ON public.llm_usage, public.openrouter_cost_error_logs, public.audio_latencies, public.turn_latencies
  TO service_role;

-- 3. Bounded free fields. NOT VALID: history stays as it is, every new or updated row is checked.
-- Largest values of the last 60 days: metadata 840 bytes, error message 210 characters, cost 0.149 $.
ALTER TABLE public.llm_usage DROP CONSTRAINT IF EXISTS llm_usage_bounded_fields;
ALTER TABLE public.llm_usage ADD CONSTRAINT llm_usage_bounded_fields CHECK (
  pg_column_size(metadata_json) <= 16384
  AND coalesce(length(error_message), 0) <= 2000
  AND coalesce(length(feature_key), 0) <= 120
  AND coalesce(length(request_type), 0) <= 120
  AND coalesce(length(model), 0) <= 200
  AND coalesce(length(generation_id), 0) <= 200
  AND coalesce(length(status), 0) <= 40
  AND coalesce(cost_usd, 0) BETWEEN 0 AND 20
  AND coalesce(prompt_tokens, 0) BETWEEN 0 AND 10000000
  AND coalesce(completion_tokens, 0) BETWEEN 0 AND 10000000
  AND coalesce(total_tokens, 0) BETWEEN 0 AND 20000000
) NOT VALID;

ALTER TABLE public.openrouter_cost_error_logs DROP CONSTRAINT IF EXISTS cost_error_logs_bounded_fields;
ALTER TABLE public.openrouter_cost_error_logs ADD CONSTRAINT cost_error_logs_bounded_fields CHECK (
  pg_column_size(metadata_json) <= 16384
  AND coalesce(length(error_message), 0) <= 2000
  AND coalesce(length(generation_id), 0) <= 200
  AND coalesce(length(error_type), 0) <= 40
  AND coalesce(length(source), 0) <= 120
) NOT VALID;

ALTER TABLE public.audio_latencies DROP CONSTRAINT IF EXISTS audio_latencies_bounded_fields;
ALTER TABLE public.audio_latencies ADD CONSTRAINT audio_latencies_bounded_fields CHECK (
  pg_column_size(metadata_json) <= 16384
  AND coalesce(length(direction), 0) <= 40
) NOT VALID;

ALTER TABLE public.turn_latencies DROP CONSTRAINT IF EXISTS turn_latencies_bounded_fields;
ALTER TABLE public.turn_latencies ADD CONSTRAINT turn_latencies_bounded_fields CHECK (
  pg_column_size(metadata_json) <= 16384
  AND coalesce(length(character), 0) <= 120
  AND coalesce(length(voice_modality), 0) <= 120
  AND coalesce(length(max_model), 0) <= 200
  AND coalesce(length(gm_model), 0) <= 200
  AND coalesce(length(validator_model), 0) <= 200
) NOT VALID;

NOTIFY pgrst, 'reload schema';

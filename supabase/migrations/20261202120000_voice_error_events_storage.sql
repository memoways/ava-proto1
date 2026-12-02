-- Storage prerequisite for voice_error_events, confirmed missing in the sandbox
-- database: 20260522103000_voice_observability_events.sql was never applied, so
-- questionnaire_score_*, summarize_session_failed and rewrite_query_failed alerts
-- were silently dropped (client disables inserts on "table unavailable").
-- Apply only through Lovable Cloud (paste in its chat; it writes drizzle/migrations).
-- Additive and idempotent: no session, setting, prompt or existing row is changed.
-- Same access model as voice_turn_events (20261012170925_p0_voice_turn_events_storage.sql).
CREATE TABLE IF NOT EXISTS public.voice_error_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  session_id uuid,
  turn_id text,
  turn_index integer,
  component text NOT NULL,
  provider text,
  error_type text NOT NULL,
  error_message text,
  recoverable boolean DEFAULT true,
  fallback_used text,
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb
);

-- Also supports environments where the historical table was created previously.
ALTER TABLE public.voice_error_events
  ADD COLUMN IF NOT EXISTS environment_id text NOT NULL DEFAULT 'prod'
    REFERENCES public.environments(id),
  ADD COLUMN IF NOT EXISTS context_type text NOT NULL DEFAULT 'public'
    CHECK (context_type IN ('public', 'user_test', 'sandbox', 'internal'));

CREATE INDEX IF NOT EXISTS idx_voice_error_events_session ON public.voice_error_events(session_id);
CREATE INDEX IF NOT EXISTS idx_voice_error_events_turn_id ON public.voice_error_events(turn_id);
CREATE INDEX IF NOT EXISTS idx_voice_error_events_created ON public.voice_error_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_voice_error_events_component ON public.voice_error_events(component, error_type);
CREATE INDEX IF NOT EXISTS idx_voice_error_events_environment_page
  ON public.voice_error_events(environment_id, created_at DESC, id DESC);

ALTER TABLE public.voice_error_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.voice_error_events FROM PUBLIC, anon, authenticated;
GRANT INSERT, SELECT ON public.voice_error_events TO authenticated;
GRANT ALL ON public.voice_error_events TO service_role;

-- Do not restore the public read/write policies of the unapplied legacy migration.
DROP POLICY IF EXISTS "Anyone can insert voice error events" ON public.voice_error_events;
DROP POLICY IF EXISTS "Anyone can read voice error events" ON public.voice_error_events;
DROP POLICY IF EXISTS "Named members full access" ON public.voice_error_events;
DROP POLICY IF EXISTS "Participant inserts errors for own session" ON public.voice_error_events;
DROP POLICY IF EXISTS "Admins read voice errors" ON public.voice_error_events;

CREATE POLICY "Participant inserts errors for own session"
  ON public.voice_error_events FOR INSERT TO authenticated
  WITH CHECK (
    session_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.sessions AS session
      WHERE session.id = voice_error_events.session_id
        AND session.user_id = (SELECT auth.uid())
        AND session.started_at > now() - interval '4 hours'
        AND session.environment_id = voice_error_events.environment_id
        AND session.context_type = voice_error_events.context_type
    )
  );

-- Auth anonymous participants also use authenticated, so require actual membership.
CREATE POLICY "Admins read voice errors"
  ON public.voice_error_events FOR SELECT TO authenticated
  USING ((SELECT private.is_admin_member((SELECT auth.uid()))));

NOTIFY pgrst, 'reload schema';

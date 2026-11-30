-- Multilingual plan, lot M1: the session language, fixed when the session starts.
-- Additive: every existing session reads 'fr' (the only language played so far).
-- The insert policy already covers the new column, and neither
-- protect_game_session_identity nor protect_ava_session_context_update inspects it.
-- Adding a language later (lot M11) only widens the constraint.
ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'fr';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sessions_locale_check'
      AND conrelid = 'public.sessions'::regclass
  ) THEN
    ALTER TABLE public.sessions
      ADD CONSTRAINT sessions_locale_check
      CHECK (locale IN ('fr', 'en', 'de', 'es'));
  END IF;
END
$$;

COMMENT ON COLUMN public.sessions.locale IS
  'Session language fixed at start (src/services/locale): fr, en, de or es. No detection during the call.';

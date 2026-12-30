-- Ava playable, lot A2 (30 Dec 2026): the four character keys are accepted. Plan: docs/plan_ava_leo_jouables.md.
-- Additive: four checks widened, no stored row read back differently or rewritten.
ALTER TABLE public.sessions
  DROP CONSTRAINT IF EXISTS sessions_active_character_check,
  ADD CONSTRAINT sessions_active_character_check CHECK (active_character IN ('max', 'emma', 'ava', 'leo'));
ALTER TABLE public.session_summaries
  DROP CONSTRAINT IF EXISTS session_summaries_character_key_check,
  ADD CONSTRAINT session_summaries_character_key_check CHECK (character_key IS NULL OR character_key IN ('max', 'emma', 'ava', 'leo'));
ALTER TABLE public.experience_events
  DROP CONSTRAINT IF EXISTS experience_events_character_key_check,
  ADD CONSTRAINT experience_events_character_key_check CHECK (character_key IS NULL OR character_key IN ('max', 'emma', 'ava', 'leo'));
ALTER TABLE public.character_reference_lines
  DROP CONSTRAINT IF EXISTS character_reference_lines_character_key_check,
  ADD CONSTRAINT character_reference_lines_character_key_check CHECK (character_key IN ('max', 'emma', 'ava', 'leo'));

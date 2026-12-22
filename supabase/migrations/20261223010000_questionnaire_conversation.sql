-- Questionnaire attached to the last real conversation (C10, 22 Dec 2026).
-- A tester came back the next day, opened a call of two seconds only to reach the questionnaire, and their answers
-- landed on that empty session. Plan: docs/plan_fin_appel_et_questionnaire.md.
-- Additive: three functions, no table, no stored row rewritten.

-- The only place where the rule is written. Returns the session the answers belong to, or NULL to stay on p_session_id:
--   * p_session_id has fewer than 2 player sentences and no questionnaire;
--   * the target is the latest session with at least 2 player sentences of the same identity, the same test invitation
--     and the same environment, started before it and at most 7 days earlier;
--   * that latest conversation has no questionnaire yet. An older one is never searched instead.
-- Without an invitation (team, public, shared station) nothing moves: one browser may serve several people.
CREATE OR REPLACE FUNCTION private.player_sentences(p_log jsonb)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT count(*)::integer
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_log) = 'array' THEN p_log ELSE '[]'::jsonb END) AS message
  WHERE message ->> 'role' = 'user' AND btrim(COALESCE(message ->> 'content', '')) <> ''
$$;
REVOKE ALL ON FUNCTION private.player_sentences(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.questionnaire_conversation(p_session_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_current public.sessions%ROWTYPE;
  v_target uuid;
  v_answered boolean;
BEGIN
  -- Same window as the player's own updates: the session just opened, never an old one.
  SELECT * INTO v_current FROM public.sessions
  WHERE id = p_session_id AND user_id = auth.uid() AND started_at > now() - interval '4 hours';
  IF NOT FOUND OR v_current.test_invitation_id IS NULL OR v_current.questionnaire_responses IS NOT NULL
     OR private.player_sentences(v_current.conversation_log) >= 2 THEN
    RETURN NULL;
  END IF;

  SELECT id, questionnaire_responses IS NOT NULL INTO v_target, v_answered
  FROM public.sessions
  WHERE user_id = v_current.user_id
    AND test_invitation_id = v_current.test_invitation_id
    AND environment_id = v_current.environment_id
    AND id <> v_current.id
    AND started_at < v_current.started_at
    AND started_at >= v_current.started_at - interval '7 days'
    AND private.player_sentences(conversation_log) >= 2
  ORDER BY started_at DESC
  LIMIT 1;

  RETURN CASE WHEN v_answered THEN NULL ELSE v_target END;
END;
$$;
REVOKE ALL ON FUNCTION public.questionnaire_conversation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.questionnaire_conversation(uuid) TO authenticated;

-- Writes the answers on that conversation, once. False: nothing written, the page saves on its own session as before.
CREATE OR REPLACE FUNCTION public.save_questionnaire_for_conversation(p_session_id uuid, p_conversation_id uuid, p_data jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF p_conversation_id IS NULL OR p_conversation_id IS DISTINCT FROM public.questionnaire_conversation(p_session_id) THEN
    RETURN false;
  END IF;
  -- The answers name both sessions: `sync-questionnaire` reads this trace before it writes the Notion row.
  IF p_data IS NULL OR jsonb_typeof(p_data) <> 'object' OR octet_length(p_data::text) > 262144
     OR p_data #>> '{session_context,session_id}' IS DISTINCT FROM p_conversation_id::text
     OR p_data #>> '{session_context,filled_from_session_id}' IS DISTINCT FROM p_session_id::text THEN
    RAISE EXCEPTION 'invalid questionnaire' USING ERRCODE = '22023';
  END IF;
  UPDATE public.sessions SET questionnaire_responses = p_data
  WHERE id = p_conversation_id AND questionnaire_responses IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.save_questionnaire_for_conversation(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_questionnaire_for_conversation(uuid, uuid, jsonb) TO authenticated;

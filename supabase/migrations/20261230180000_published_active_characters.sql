-- Ava playable, lot A4 (30 Dec 2026): the choice screen reads which characters the published Game Master version
-- lists, before any session exists. Read only, additive; plan: docs/plan_ava_leo_jouables.md.
-- Same environment rule as get_character_runtime_readiness_for_environment: only a team member may name one.
-- Rollback: DROP FUNCTION public.get_published_active_characters(text);
CREATE OR REPLACE FUNCTION public.get_published_active_characters(p_environment_id text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
  WITH requested AS (
    SELECT CASE
      WHEN private.is_admin_member(auth.uid())
       AND EXISTS (SELECT 1 FROM public.environments WHERE id = p_environment_id)
        THEN p_environment_id
      ELSE COALESCE((SELECT environment_id FROM private.current_external_test_access()), 'prod')
    END AS environment_id
  )
  SELECT version.config -> 'activeCharacters'
  FROM public.experience_orchestration_versions version
  CROSS JOIN requested
  WHERE version.status = 'published'
    AND version.environment_id IN (requested.environment_id, 'prod')
    AND auth.uid() IS NOT NULL
  ORDER BY (version.environment_id = requested.environment_id) DESC, version.published_at DESC NULLS LAST, version.version_number DESC
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_published_active_characters(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_published_active_characters(text) TO authenticated;

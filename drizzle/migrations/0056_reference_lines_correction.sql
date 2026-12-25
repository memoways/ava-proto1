-- Reference lines (25 Dec 2026): the team corrects a line from the admin, as it already corrects a sheet.
-- Plan: docs/plan_repliques_de_reference.md. Additive: no table, no stored row changed.
-- Same writers as public.character_prompts. Only the text of a line: nobody adds, removes or moves one from a
-- browser. Provisional: the next synchronisation writes the text of Notion again.

GRANT UPDATE (reply) ON public.character_reference_lines TO authenticated;

DROP POLICY IF EXISTS "Team correct reference lines" ON public.character_reference_lines;
CREATE POLICY "Team correct reference lines"
  ON public.character_reference_lines FOR UPDATE TO authenticated
  USING (
    (SELECT private.is_admin_member((SELECT auth.uid())))
    OR (SELECT private.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  )
  WITH CHECK (
    (SELECT private.is_admin_member((SELECT auth.uid())))
    OR (SELECT private.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );

-- Reference lines, lot 4 (25 Dec 2026): how each character would say it, spoken by the author in Notion.
-- Plan: docs/plan_repliques_de_reference.md. Additive: one table, no stored row rewritten.
-- Filled only by the Edge Function `sync-reference-lines` (service role), one environment at a time. A line
-- unticked or emptied in Notion leaves the table at the next synchronisation. No fallback from a sandbox to production.
-- Read access: exactly the readers of public.character_prompts, nothing more. No write access for any browser.

CREATE TABLE IF NOT EXISTS public.character_reference_lines (
  environment_id text NOT NULL REFERENCES public.environments(id),
  notion_page_id text NOT NULL,
  character_key text NOT NULL CHECK (character_key IN ('max', 'emma')),
  question text NOT NULL CHECK (btrim(question) <> ''),
  reply text NOT NULL CHECK (btrim(reply) <> ''),
  sort_order integer NOT NULL DEFAULT 0,
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (environment_id, notion_page_id)
);

ALTER TABLE public.character_reference_lines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.character_reference_lines FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.character_reference_lines TO anon, authenticated;
GRANT ALL ON public.character_reference_lines TO service_role;

DROP POLICY IF EXISTS "Public read production reference lines" ON public.character_reference_lines;
CREATE POLICY "Public read production reference lines"
  ON public.character_reference_lines FOR SELECT TO anon
  USING (environment_id = 'prod');

DROP POLICY IF EXISTS "Anonymous identity read production reference lines" ON public.character_reference_lines;
CREATE POLICY "Anonymous identity read production reference lines"
  ON public.character_reference_lines FOR SELECT TO authenticated
  USING (
    environment_id = 'prod'
    AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false)
  );

DROP POLICY IF EXISTS "External testers read invitation reference lines" ON public.character_reference_lines;
CREATE POLICY "External testers read invitation reference lines"
  ON public.character_reference_lines FOR SELECT TO authenticated
  USING (
    COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false)
    AND EXISTS (
      SELECT 1 FROM private.current_external_test_access() test_access
      WHERE test_access.environment_id = character_reference_lines.environment_id
    )
  );

DROP POLICY IF EXISTS "Team read reference lines" ON public.character_reference_lines;
CREATE POLICY "Team read reference lines"
  ON public.character_reference_lines FOR SELECT TO authenticated
  USING (
    (SELECT private.is_admin_member((SELECT auth.uid())))
    OR (SELECT private.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );

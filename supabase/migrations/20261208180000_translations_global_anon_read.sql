-- Visitors without a session (role anon) could not read validated translations:
-- the team and invited-tester policies applied to every role and call private
-- functions anon cannot execute, so the whole SELECT failed (42501).
-- Scope those policies to authenticated; the public "validated" policy stays.
ALTER POLICY "Members read global translations" ON public.translations_global TO authenticated;
ALTER POLICY "Members insert global translations" ON public.translations_global TO authenticated;
ALTER POLICY "Members update global translations" ON public.translations_global TO authenticated;
ALTER POLICY "Members delete global translations" ON public.translations_global TO authenticated;
ALTER POLICY "External testers read reviewed global translations" ON public.translations_global TO authenticated;

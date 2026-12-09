-- Multilingue, lot M8b : lecture française d'un questionnaire répondu dans une
-- autre langue, la même pour toute l'équipe (décision d'Ulrich du 9 décembre 2026).
-- À appliquer par le chat Lovable (jamais de Supabase direct).
--
-- Additif : une table neuve, une ligne par session. `sessions`, ses déclencheurs
-- et ses politiques ne sont pas touchés. La réponse d'origine reste dans
-- `sessions.questionnaire_responses` ; ici seulement l'aide de lecture.
-- `entries` : { "<id du texte>": { "hash": "<empreinte du texte d'origine>", "fr": "<traduction>" } }.
-- Retour arrière : revenir au code précédent, puis
-- `DROP TABLE public.questionnaire_french_readings;`.

CREATE TABLE IF NOT EXISTS public.questionnaire_french_readings (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('en', 'de', 'es')),
  entries jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(entries) = 'object'),
  model text CHECK (model IS NULL OR length(model) <= 200),
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Droits (ajout de Lovable à l'application, 9 décembre : la fonction lit la table en service_role).
REVOKE ALL ON public.questionnaire_french_readings FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.questionnaire_french_readings TO authenticated;
GRANT ALL ON public.questionnaire_french_readings TO service_role;

COMMENT ON TABLE public.questionnaire_french_readings IS
  'Lecture française (aide de lecture, jamais la réponse) des questionnaires répondus hors français. Commune à l''équipe : admin, export Markdown et Notion (sync-questionnaire, action french_reading).';

DROP TRIGGER IF EXISTS questionnaire_french_readings_touch_updated_at ON public.questionnaire_french_readings;
CREATE TRIGGER questionnaire_french_readings_touch_updated_at
  BEFORE UPDATE ON public.questionnaire_french_readings
  FOR EACH ROW EXECUTE FUNCTION public.translations_touch_updated_at();

ALTER TABLE public.questionnaire_french_readings ENABLE ROW LEVEL SECURITY;

-- Membres de l'équipe (admin) seulement : les joueurs n'y ont aucun accès.
DROP POLICY IF EXISTS "Members read questionnaire french readings" ON public.questionnaire_french_readings;
CREATE POLICY "Members read questionnaire french readings" ON public.questionnaire_french_readings
  FOR SELECT TO authenticated USING ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members insert questionnaire french readings" ON public.questionnaire_french_readings;
CREATE POLICY "Members insert questionnaire french readings" ON public.questionnaire_french_readings
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members update questionnaire french readings" ON public.questionnaire_french_readings;
CREATE POLICY "Members update questionnaire french readings" ON public.questionnaire_french_readings
  FOR UPDATE TO authenticated USING ((SELECT private.is_admin_member((SELECT auth.uid()))))
  WITH CHECK ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members delete questionnaire french readings" ON public.questionnaire_french_readings;
CREATE POLICY "Members delete questionnaire french readings" ON public.questionnaire_french_readings
  FOR DELETE TO authenticated USING ((SELECT private.is_admin_member((SELECT auth.uid()))));


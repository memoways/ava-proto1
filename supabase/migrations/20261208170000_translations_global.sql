-- Multilingue, lot M3c : une seule traduction pour tous les environnements
-- (décision d'Ulrich du 8 décembre 2026).
-- À coller dans le chat Lovable après fusion (jamais de Supabase direct).
--
-- Additif : une table neuve `translations_global`, sans environnement, alimentée
-- depuis `translations`. L'ancienne table n'est ni modifiée ni supprimée : le
-- site encore publié continue de la lire. Retour arrière : revenir au code
-- précédent, puis `DROP TABLE public.translations_global;`.
--
-- L'ouverture d'une langue (`ava_locale_settings`) reste propre à chaque
-- environnement et n'est pas touchée ici.

-- Deux environnements pour un même texte : on s'arrête, rien n'est choisi à la place de l'équipe.
DO $check$
DECLARE
  conflicts text;
BEGIN
  SELECT string_agg(format('%s/%s/%s/%s (%s)', locale, scope, entity_id, field, environments), ', ')
    INTO conflicts
    FROM (
      SELECT locale, scope, entity_id, field, string_agg(environment_id, ' + ' ORDER BY environment_id) AS environments
      FROM public.translations
      GROUP BY locale, scope, entity_id, field
      HAVING count(*) > 1
      ORDER BY locale, scope, entity_id, field
      LIMIT 20
    ) duplicated;
  IF conflicts IS NOT NULL THEN
    RAISE EXCEPTION 'Traductions en double entre environnements, migration arrêtée : %', conflicts;
  END IF;
END
$check$;

CREATE TABLE IF NOT EXISTS public.translations_global (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  locale text NOT NULL CHECK (locale IN ('en', 'de', 'es')),
  scope text NOT NULL CHECK (scope IN ('ui', 'experience', 'character', 'scripted', 'video', 'questionnaire', 'pronunciation')),
  entity_id text NOT NULL DEFAULT '',
  field text NOT NULL CHECK (length(field) BETWEEN 1 AND 200),
  value text NOT NULL CHECK (length(value) <= 20000),
  source_text text NOT NULL CHECK (length(source_text) <= 20000),
  source_hash text NOT NULL CHECK (length(source_hash) BETWEEN 1 AND 64),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed', 'validated')),
  stale boolean NOT NULL DEFAULT false,
  origin text NOT NULL DEFAULT 'human' CHECK (origin IN ('llm', 'human', 'import')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  validated_by uuid,
  validated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT translations_global_unique_text UNIQUE (locale, scope, entity_id, field)
);

COMMENT ON TABLE public.translations_global IS
  'Traductions hors français, communes à toutes les sandboxes et à la production. Statut draft (brouillon) → reviewed (relu) → validated (validé) ; stale = la source française a changé depuis.';

CREATE INDEX IF NOT EXISTS translations_global_runtime_lookup
  ON public.translations_global (locale, scope, status);

DROP TRIGGER IF EXISTS translations_global_touch_updated_at ON public.translations_global;
CREATE TRIGGER translations_global_touch_updated_at
  BEFORE UPDATE ON public.translations_global
  FOR EACH ROW EXECUTE FUNCTION public.translations_touch_updated_at();

ALTER TABLE public.translations_global ENABLE ROW LEVEL SECURITY;

-- Membres de l'équipe (admin) : lecture et écriture.
DROP POLICY IF EXISTS "Members read global translations" ON public.translations_global;
CREATE POLICY "Members read global translations" ON public.translations_global
  FOR SELECT USING ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members insert global translations" ON public.translations_global;
CREATE POLICY "Members insert global translations" ON public.translations_global
  FOR INSERT WITH CHECK ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members update global translations" ON public.translations_global;
CREATE POLICY "Members update global translations" ON public.translations_global
  FOR UPDATE USING ((SELECT private.is_admin_member((SELECT auth.uid()))))
  WITH CHECK ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members delete global translations" ON public.translations_global;
CREATE POLICY "Members delete global translations" ON public.translations_global
  FOR DELETE USING ((SELECT private.is_admin_member((SELECT auth.uid()))));

-- Joueurs (anonymes compris) : les traductions validées.
DROP POLICY IF EXISTS "Public read validated global translations" ON public.translations_global;
CREATE POLICY "Public read validated global translations" ON public.translations_global
  FOR SELECT USING (status = 'validated');

-- Testeurs invités : en plus, les traductions relues.
DROP POLICY IF EXISTS "External testers read reviewed global translations" ON public.translations_global;
CREATE POLICY "External testers read reviewed global translations" ON public.translations_global
  FOR SELECT USING (
    status IN ('reviewed', 'validated')
    AND COALESCE(((auth.jwt() ->> 'is_anonymous'))::boolean, false)
    AND EXISTS (SELECT 1 FROM private.current_external_test_access())
  );

GRANT SELECT ON public.translations_global TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.translations_global TO authenticated;

-- Reprise : valeur, statut, origine, source et dates gardés. Une ligne déjà
-- reprise (migration rejouée) n'est jamais réécrite.
INSERT INTO public.translations_global (
  id, locale, scope, entity_id, field, value, source_text, source_hash, status, stale, origin,
  reviewed_by, reviewed_at, validated_by, validated_at, created_at, updated_at
)
SELECT
  id, locale, scope, entity_id, field, value, source_text, source_hash, status, stale, origin,
  reviewed_by, reviewed_at, validated_by, validated_at, created_at, updated_at
FROM public.translations
ON CONFLICT DO NOTHING;

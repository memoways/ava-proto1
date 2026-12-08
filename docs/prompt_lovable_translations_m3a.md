# Prompt Lovable — table `translations` (multilingue, lot M3a)

À coller tel quel dans le chat du projet Lovable **AVA Prototype 1**
(<https://lovable.dev/projects/1265958d-b74e-40f2-917d-182fe05163fc>). Une seule action ; l'agent
vérifie ensuite en base par le MCP Lovable.

Ce que fait cette migration : elle crée une table neuve, vide, pour les traductions anglaises,
allemandes et espagnoles. Aucune table existante, aucune ligne, aucun réglage ne change ; le jeu ne la
lit pas encore (lot M3b). Le français n'y est jamais stocké.

---

Applique exactement cette migration SQL à la base du projet (additive : une table neuve, ses règles
d'accès et un déclencheur ; ne modifie rien d'autre, ne touche à aucune autre table, aucun fichier
de l'interface, aucune Edge Function). Enregistre-la dans `drizzle/migrations` comme les précédentes.

```sql
-- Multilingue, lot M3a : table des traductions (plan multilingue, section 3.2).
-- À coller dans le chat Lovable après fusion (jamais de Supabase direct).
-- Additif : une table neuve, ses règles d'accès et un déclencheur de date ;
-- aucune table existante ni aucune ligne modifiée.
--
-- Le français n'est jamais stocké ici : c'est la référence (catalogue typé du
-- code pour l'interface, Notion pour les contenus). La table ne porte que les
-- autres langues. `source_text` / `source_hash` gardent le français traduit,
-- pour repérer une traduction périmée quand la source change ; le jeu garde
-- alors la dernière version validée (statut inchangé, `stale` vrai).

CREATE TABLE IF NOT EXISTS public.translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  environment_id text NOT NULL REFERENCES public.environments(id),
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
  CONSTRAINT translations_unique_text UNIQUE (environment_id, locale, scope, entity_id, field)
);

COMMENT ON TABLE public.translations IS
  'Traductions hors français (plan multilingue, section 3.2). Statut draft (brouillon) → reviewed (relu) → validated (validé) ; stale = la source française a changé depuis.';

CREATE INDEX IF NOT EXISTS translations_runtime_lookup
  ON public.translations (locale, scope, environment_id, status);

CREATE OR REPLACE FUNCTION public.translations_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS translations_touch_updated_at ON public.translations;
CREATE TRIGGER translations_touch_updated_at
  BEFORE UPDATE ON public.translations
  FOR EACH ROW EXECUTE FUNCTION public.translations_touch_updated_at();

ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

-- Membres de l'équipe (admin) : lecture et écriture dans tous les environnements.
DROP POLICY IF EXISTS "Members read translations" ON public.translations;
CREATE POLICY "Members read translations" ON public.translations
  FOR SELECT USING ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members insert translations" ON public.translations;
CREATE POLICY "Members insert translations" ON public.translations
  FOR INSERT WITH CHECK ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members update translations" ON public.translations;
CREATE POLICY "Members update translations" ON public.translations
  FOR UPDATE USING ((SELECT private.is_admin_member((SELECT auth.uid()))))
  WITH CHECK ((SELECT private.is_admin_member((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Members delete translations" ON public.translations;
CREATE POLICY "Members delete translations" ON public.translations
  FOR DELETE USING ((SELECT private.is_admin_member((SELECT auth.uid()))));

-- Joueurs (anonymes compris) : seules les traductions validées de production.
DROP POLICY IF EXISTS "Public read validated production translations" ON public.translations;
CREATE POLICY "Public read validated production translations" ON public.translations
  FOR SELECT USING (environment_id = 'prod' AND status = 'validated');

-- Testeurs invités : traductions relues ou validées de leur sandbox.
DROP POLICY IF EXISTS "External testers read sandbox translations" ON public.translations;
CREATE POLICY "External testers read sandbox translations" ON public.translations
  FOR SELECT USING (
    status IN ('reviewed', 'validated')
    AND environment_id <> 'prod'
    AND COALESCE(((auth.jwt() ->> 'is_anonymous'))::boolean, false)
    AND EXISTS (
      SELECT 1 FROM private.current_external_test_access() test_access
      WHERE test_access.environment_id = translations.environment_id
    )
  );

GRANT SELECT ON public.translations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.translations TO authenticated;
```

Réponds seulement par le nom du fichier de migration créé et le résultat de
`select count(*) from public.translations;` (attendu : 0).

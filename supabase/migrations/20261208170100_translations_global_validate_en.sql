-- Multilingue, lot M3c : validation des textes anglais de l'interface déjà en
-- base, sur instruction d'Ulrich du 8 décembre 2026 (« tout passer en accepté et
-- en live »). Données seulement ; à coller après 20261208170000.
--
-- Ne touche que les lignes reprises telles quelles : même valeur que dans
-- l'ancienne table, non périmées, pas encore validées. Un texte modifié depuis
-- la reprise reste à son statut. `validated_by` reste vide : validation en bloc,
-- sans compte d'éditeur.
--
-- Retour arrière :
--   UPDATE public.translations_global g SET status = t.status,
--     reviewed_at = t.reviewed_at, validated_at = t.validated_at
--   FROM public.translations t WHERE g.id = t.id;

UPDATE public.translations_global AS g
SET status = 'validated',
    reviewed_at = COALESCE(g.reviewed_at, now()),
    validated_at = now()
FROM public.translations AS t
WHERE g.id = t.id
  AND g.value = t.value
  AND g.locale = 'en'
  AND g.scope = 'ui'
  AND NOT g.stale
  AND g.status <> 'validated';

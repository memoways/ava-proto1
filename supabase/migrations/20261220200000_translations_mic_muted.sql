-- Micro ouvert d'office, lot 1 (C1 des tests de décembre), décision 2A d'Ulrich du 20 décembre 2026 :
-- traductions du libellé « Micro coupé » (mains libres, micro coupé), données seulement.
-- Anglais validé (comme la validation en bloc de l'anglais du 9 décembre) ; allemand relu, non validé.
-- `source_hash` = `sourceHash()` de `src/services/locale/catalog.ts` sur le français du catalogue.
-- N'écrase jamais une traduction déjà présente.
--
-- Retour arrière :
--   DELETE FROM public.translations_global
--   WHERE scope = 'ui' AND entity_id = '' AND field IN ('conversation.micMutedTap', 'conversation.micMutedClick');

INSERT INTO public.translations_global (locale, scope, entity_id, field, value, source_text, source_hash, status, origin, reviewed_at, validated_at)
VALUES
  ('en', 'ui', '', 'conversation.micMutedTap', 'Mic off — tap to speak', 'Micro coupé — touche pour parler', '1ba16fb5ef682e', 'validated', 'llm', now(), now()),
  ('en', 'ui', '', 'conversation.micMutedClick', 'Mic off — click to speak', 'Micro coupé — clique pour parler', '17226cbc7348f9', 'validated', 'llm', now(), now()),
  ('de', 'ui', '', 'conversation.micMutedTap', 'Mikrofon aus — zum Sprechen tippen', 'Micro coupé — touche pour parler', '1ba16fb5ef682e', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'conversation.micMutedClick', 'Mikrofon aus — zum Sprechen klicken', 'Micro coupé — clique pour parler', '17226cbc7348f9', 'reviewed', 'llm', now(), NULL)
ON CONFLICT (locale, scope, entity_id, field) DO NOTHING;

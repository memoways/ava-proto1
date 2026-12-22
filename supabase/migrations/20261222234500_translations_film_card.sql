-- Cartons après « film vu / pas vu » (docs/plan_cartons_film_vu_pas_vu.md) : traductions anglaises et allemandes, données seulement.
-- Relues, non validées. `source_hash` = `sourceHash()` de `src/services/locale/catalog.ts` sur le français.
-- N'écrase jamais une traduction déjà présente. Sans elle, ces textes s'affichent en français.
--
-- Retour arrière :
--   DELETE FROM public.translations_global WHERE scope = 'ui' AND entity_id = '' AND field LIKE 'filmCard.%';

INSERT INTO public.translations_global (locale, scope, entity_id, field, value, source_text, source_hash, status, origin, reviewed_at, validated_at)
VALUES
  ('en', 'ui', '', 'filmCard.world', 'Protogyny is a worldwide phenomenon.', 'La protogynie est un phénomène mondial.', '9a8f1bdb0b252', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.overwhelmed', 'The official services are overwhelmed, even the police.', 'Les services officiels sont débordés, même la police.', '1ab5cf97f36f60', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.volunteer', 'You are part of a group of volunteers who support traumatised people.', 'Tu fais partie d’un groupe de bénévoles qui apporte un soutien aux personnes traumatisées.', 'cd607093b0381', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.confession', 'Yesterday, the family called the police to confess everything.', 'Hier, la famille a appelé la police pour tout avouer.', '100e4ce524df02', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.report', 'The police report matches the film.', 'Le procès-verbal correspond au film.', 'f2a3b98ed9b78', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.needToTalk', 'They need to talk.', 'Ils ont besoin de parler.', '74a3f29bc729e', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.topicsSeen', 'Bring up the topics that seem important to you.', 'Aborde les thèmes qui te semblent importants.', '1541956209d096', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.askNotSeen', 'Ask them questions to understand what happened.', 'Pose-leur des questions pour comprendre ce qui s’est passé.', '17c6faead96cde', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.topicsNotSeen', 'And explore the topics that seem important to you.', 'Et approfondis les thèmes qui te semblent importants.', 'b7a4c3479373c', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.continue', 'Continue', 'Continuer', '1e386ec6c0702c', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'filmCard.back', 'Back', 'Retour', '1d937fe32da6a9', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.world', 'Die Protogynie ist ein weltweites Phänomen.', 'La protogynie est un phénomène mondial.', '9a8f1bdb0b252', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.overwhelmed', 'Die Behörden sind überlastet, sogar die Polizei.', 'Les services officiels sont débordés, même la police.', '1ab5cf97f36f60', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.volunteer', 'Du gehörst zu einer Gruppe von Freiwilligen, die traumatisierte Menschen unterstützt.', 'Tu fais partie d’un groupe de bénévoles qui apporte un soutien aux personnes traumatisées.', 'cd607093b0381', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.confession', 'Gestern hat die Familie die Polizei angerufen, um alles zu gestehen.', 'Hier, la famille a appelé la police pour tout avouer.', '100e4ce524df02', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.report', 'Das Polizeiprotokoll stimmt mit dem Film überein.', 'Le procès-verbal correspond au film.', 'f2a3b98ed9b78', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.needToTalk', 'Sie müssen reden.', 'Ils ont besoin de parler.', '74a3f29bc729e', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.topicsSeen', 'Sprich die Themen an, die dir wichtig erscheinen.', 'Aborde les thèmes qui te semblent importants.', '1541956209d096', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.askNotSeen', 'Stell ihnen Fragen, um zu verstehen, was passiert ist.', 'Pose-leur des questions pour comprendre ce qui s’est passé.', '17c6faead96cde', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.topicsNotSeen', 'Und vertiefe die Themen, die dir wichtig erscheinen.', 'Et approfondis les thèmes qui te semblent importants.', 'b7a4c3479373c', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.continue', 'Weiter', 'Continuer', '1e386ec6c0702c', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'filmCard.back', 'Zurück', 'Retour', '1d937fe32da6a9', 'reviewed', 'llm', now(), NULL)
ON CONFLICT (locale, scope, entity_id, field) DO NOTHING;

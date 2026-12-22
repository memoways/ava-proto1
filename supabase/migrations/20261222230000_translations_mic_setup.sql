-- Micro prêt avant l'appel (docs/plan_micro_pret_avant_appel.md) : traductions anglaises et allemandes, données seulement.
-- Relues, non validées. `source_hash` = `sourceHash()` de `src/services/locale/catalog.ts` sur le français.
-- N'écrase jamais une traduction déjà présente. Sans elle, ces textes s'affichent en français.
--
-- Retour arrière :
--   DELETE FROM public.translations_global
--   WHERE scope = 'ui' AND entity_id = '' AND (field LIKE 'micSetup.%' OR field = 'privacy.microphoneTest');

INSERT INTO public.translations_global (locale, scope, entity_id, field, value, source_text, source_hash, status, origin, reviewed_at, validated_at)
VALUES
  ('en', 'ui', '', 'micSetup.why', 'You will talk to the characters out loud. Your browser will ask you for access to the microphone.', 'Tu vas parler aux personnages à voix haute. Ton navigateur va te demander l’accès au micro.', '6e18ffa74f25b', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.allow', 'Allow the microphone', 'Autoriser le micro', '4caa4fa0b8071', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.skip', 'Continue without a microphone', 'Continuer sans micro', '1c8f634fe2cdc5', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.waiting', 'Answer your browser’s request to allow the microphone.', 'Réponds à la demande de ton navigateur pour autoriser le micro.', 'a05054189731f', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.listening', 'Microphone allowed. Say hello to test it.', 'Micro autorisé. Dis bonjour pour le tester.', 'e719e883e7ec1', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.heard', 'We can hear you. Your microphone is ready.', 'On t’entend. Ton micro est prêt.', '1730e61694388e', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.silent', 'We can’t hear you. Speak louder or choose another microphone.', 'On ne t’entend pas. Parle plus fort ou choisis un autre micro.', '15b6b7503ac8f5', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.granted', 'Microphone allowed', 'Micro autorisé', '1705bd46e0a90b', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.test', 'Test', 'Tester', 'd2bde97a3d478', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.onDevice', 'This test stays on your device: nothing is recorded or sent.', 'Ce test reste sur ton appareil : rien n’est enregistré ni envoyé.', '13c148c9679c75', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.level', 'Microphone level', 'Niveau du micro', '1b57e784b3fba5', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.device', 'Microphone in use', 'Micro utilisé', '102d56c8519226', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.helpAddress', 'Open the icon to the left of the site address, allow the microphone, then try again.', 'Ouvre l’icône à gauche de l’adresse du site, autorise le micro, puis réessaie.', 'f46e8ef31f6b8', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.helpSafari', 'Open the settings for this site (Safari menu on Mac, icon to the left of the address on iPhone and iPad), allow the microphone, then try again.', 'Ouvre les réglages de ce site (menu Safari sur Mac, icône à gauche de l’adresse sur iPhone et iPad), autorise le micro, puis réessaie.', '156e31e4815e9b', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.helpSystem', 'Your device blocks the microphone for this browser. Allow it in the device’s privacy settings, then try again.', 'Ton appareil bloque le micro pour ce navigateur. Autorise-le dans les réglages de confidentialité de l’appareil, puis réessaie.', '1b589cc206d48', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.retry', 'Try again', 'Réessayer', '115440aeddd27b', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.back', 'Back', 'Retour', '1d937fe32da6a9', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.gateTitle', 'You need your microphone to call', 'Il faut ton micro pour appeler', '173dd852c3b033', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.callSilent', 'Your microphone is not picking up any sound. Choose another one or check that it is not muted.', 'Ton micro ne capte aucun son. Choisis un autre micro ou vérifie qu’il n’est pas coupé.', 'ca5d1944c6d67', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'micSetup.close', 'Close', 'Fermer', '13c5d2a61a55b1', 'reviewed', 'llm', now(), NULL),
  ('en', 'ui', '', 'privacy.microphoneTest', 'The microphone test, before the video, only measures the volume on your device. Nothing is recorded or sent.', 'Le test du micro, avant la vidéo, mesure seulement le volume sur ton appareil. Rien n’est enregistré ni envoyé.', '45d9dd86e8c4', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.why', 'Du wirst laut mit den Figuren sprechen. Dein Browser fragt dich gleich nach dem Zugriff auf das Mikrofon.', 'Tu vas parler aux personnages à voix haute. Ton navigateur va te demander l’accès au micro.', '6e18ffa74f25b', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.allow', 'Mikrofon erlauben', 'Autoriser le micro', '4caa4fa0b8071', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.skip', 'Ohne Mikrofon weiter', 'Continuer sans micro', '1c8f634fe2cdc5', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.waiting', 'Beantworte die Anfrage deines Browsers, um das Mikrofon zu erlauben.', 'Réponds à la demande de ton navigateur pour autoriser le micro.', 'a05054189731f', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.listening', 'Mikrofon erlaubt. Sag Hallo, um es zu testen.', 'Micro autorisé. Dis bonjour pour le tester.', 'e719e883e7ec1', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.heard', 'Wir hören dich. Dein Mikrofon ist bereit.', 'On t’entend. Ton micro est prêt.', '1730e61694388e', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.silent', 'Wir hören dich nicht. Sprich lauter oder wähle ein anderes Mikrofon.', 'On ne t’entend pas. Parle plus fort ou choisis un autre micro.', '15b6b7503ac8f5', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.granted', 'Mikrofon erlaubt', 'Micro autorisé', '1705bd46e0a90b', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.test', 'Testen', 'Tester', 'd2bde97a3d478', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.onDevice', 'Dieser Test bleibt auf deinem Gerät: Nichts wird aufgenommen oder gesendet.', 'Ce test reste sur ton appareil : rien n’est enregistré ni envoyé.', '13c148c9679c75', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.level', 'Mikrofonpegel', 'Niveau du micro', '1b57e784b3fba5', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.device', 'Verwendetes Mikrofon', 'Micro utilisé', '102d56c8519226', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.helpAddress', 'Öffne das Symbol links neben der Adresse, erlaube das Mikrofon und versuche es erneut.', 'Ouvre l’icône à gauche de l’adresse du site, autorise le micro, puis réessaie.', 'f46e8ef31f6b8', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.helpSafari', 'Öffne die Einstellungen für diese Website (Safari-Menü auf dem Mac, Symbol links neben der Adresse auf iPhone und iPad), erlaube das Mikrofon und versuche es erneut.', 'Ouvre les réglages de ce site (menu Safari sur Mac, icône à gauche de l’adresse sur iPhone et iPad), autorise le micro, puis réessaie.', '156e31e4815e9b', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.helpSystem', 'Dein Gerät blockiert das Mikrofon für diesen Browser. Erlaube es in den Datenschutzeinstellungen des Geräts und versuche es erneut.', 'Ton appareil bloque le micro pour ce navigateur. Autorise-le dans les réglages de confidentialité de l’appareil, puis réessaie.', '1b589cc206d48', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.retry', 'Erneut versuchen', 'Réessayer', '115440aeddd27b', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.back', 'Zurück', 'Retour', '1d937fe32da6a9', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.gateTitle', 'Zum Anrufen brauchst du dein Mikrofon', 'Il faut ton micro pour appeler', '173dd852c3b033', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.callSilent', 'Dein Mikrofon nimmt keinen Ton auf. Wähle ein anderes oder prüfe, ob es stummgeschaltet ist.', 'Ton micro ne capte aucun son. Choisis un autre micro ou vérifie qu’il n’est pas coupé.', 'ca5d1944c6d67', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'micSetup.close', 'Schließen', 'Fermer', '13c5d2a61a55b1', 'reviewed', 'llm', now(), NULL),
  ('de', 'ui', '', 'privacy.microphoneTest', 'Der Mikrofontest vor dem Video misst nur die Lautstärke auf deinem Gerät. Nichts wird aufgenommen oder gesendet.', 'Le test du micro, avant la vidéo, mesure seulement le volume sur ton appareil. Rien n’est enregistré ni envoyé.', '45d9dd86e8c4', 'reviewed', 'llm', now(), NULL)
ON CONFLICT (locale, scope, entity_id, field) DO NOTHING;

# Gamilab STT — historique (décâblé le 22 décembre 2026)

Gamilab a été un moteur de transcription (STT) d'Ava. Il est **décâblé** : le code ne l'appelle plus et
la clé ne sort plus du serveur. Cette page garde la trace de ce qui a existé, pour le jour où Gamilab
reviendra avec sa nouvelle API et son nouveau SDK.

## Ce qui a existé (24 mai → 22 décembre 2026)
- Moteur `gamilab` dans la façade `src/services/stt` (ajouté le 24 mai 2026, commit `ee138215`) :
  SDK navigateur chargé depuis `gamilab.ch`, préchargé pendant le teaser, streaming, français seulement,
  sans dictionnaire. Fichiers retirés : `src/services/stt/providers/gamilabSTT.ts`,
  `gamilabTranscript.ts` (+ test).
- `supabase/functions/proxy-stt-config` renvoyait `GAMILAB_PORTAL_ID` et **la clé `GAMILAB_API_KEY`**
  (`gamilabPortalToken`) à tout appelant authentifié, joueur anonyme compris, parce que le SDK exigeait
  cette clé dans `use_portal()`. C'est le constat **G1** de l'[audit A1](audit_technique_20261222.md).
- Gamilab n'a jamais été activé en production (validation de Nicolas Goy attendue) ; Deepgram est resté
  le moteur par défaut. Au 22 décembre, aucun réglage en base ne choisissait Gamilab.

## Pourquoi décâblé
Gamilab ne fonctionne plus pour le moment, et son API comme son SDK vont changer. Garder le câblage
n'apportait rien et laissait partir une clé.

## Ce qui reste
- Un ancien choix « gamilab » (stockage local, réglage de langue) retombe sur Deepgram.
- La lecture des anciennes mesures reste : `latencySegments.ts` reconnaît encore les mesures STT
  « gamilab » (et exclut les anciennes valeurs `stt_ms` ambiguës) dans l'onglet latence.
- Les secrets `GAMILAB_PORTAL_ID` / `GAMILAB_API_KEY` ne sont plus lus par aucune fonction. La clé a été
  exposée : la faire changer côté Gamilab (Ulrich ou Nicolas Goy) et la retirer des secrets Lovable.

## Pour le rebrancher plus tard
Repartir de la nouvelle API, sans jamais envoyer de clé permanente au navigateur : jeton éphémère émis par
le serveur, ou passage par un proxy serveur comme `proxy-stt-gradium`. Ajouter l'id dans `types.ts`,
`registry.ts`, `settings.ts`, `providerSettings.ts`, `localeRequest.ts`, `locale/services.ts` et la
création de session de `src/services/stt/index.ts`. L'ancien code est dans l'historique git (avant le
commit de décâblage).

# Prompt de reprise — Multilingue, lot M2 « Voix : STT et TTS par langue »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

## Objectif

Faire écouter et parler Ava dans la langue de la session (fr / en / de, es possible) : STT et TTS
par langue, voix par personnage × moteur × langue, prononciations par langue, réglés depuis
Admin › Expérience › Langues (volet 2 « Services par langue ») et l'Atelier de parole. Le
français ne change pas de comportement.

## État vérifié (30 novembre 2026)

- Lot M1 livré (voir le CHANGELOG et la [section Exécution M1 du plan](plan_multilingue_ava.md#exécution-lot-m1-30-novembre-2026)) :
  `sessions.locale`, module `src/services/locale/` (`getSessionLocale()`, `getLocaleRuntime()`
  qui ne porte encore que `code`), statut par langue `ava_locale_settings`, sélecteur à l'accueil,
  langue sur tours et PostHog, onglet Langues volet 1, garde `noHardcodedLocale.test.ts`.
- **Vérifier d'abord** : la migration `20261130120000_session_locale.sql` est-elle appliquée sur
  Lovable (lecture `sessions.locale` par le MCP Lovable Ava) ? Si non, le signaler à Ulrich comme
  unique action humaine ; M2 n'en dépend pas pour coder, mais la recette en dépend.
- Deepgram (défaut) est déjà multilingue : `nova-3`, `language=multi`, indices `fr, en, de`
  (`supabase/functions/_shared/deepgramDefaults.ts`, 25 novembre). M2 décide s'il reste en
  détection libre ou s'il reçoit la langue de session (la langue est fixe par session : un code
  explicite peut améliorer les noms propres ; à mesurer, pas à supposer).
- `"fr"` de langue encore écrit en dur, listé par la garde pour M2 : `TTSConfigTab.tsx`,
  `stt/ProviderSettingsPanel.tsx`, `settingsService.ts` (`languageCode` ElevenLabs),
  `stt/providerSettings.ts`, `stt/providers/{assemblyai,gamilab,openaiWhisper}STT.ts`,
  `tts/providerSettings.ts`, `_shared/deepgramDefaults.ts`, `proxy-stt-whisper`,
  `proxy-tts-cartesia`, `proxy-tts`. M2 les fait passer par `src/services/locale/` et **retire
  leurs lignes** de `REMAINING_EXCEPTIONS` (le test échoue si une ligne reste sans littéral).
- Tâche Notion (Gamilab) : https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac.

## Périmètre de M2 (plan, sections 3.4 et 4)

1. `ava_locale_services` : réglage par environnement (même modèle que `ava_device_services`) :
   par langue → fournisseur et modèle STT, code de langue, dictionnaire de noms propres ; moteur
   TTS et voix par personnage ; repli. Résolution : appareil × langue → langue → appareil → global.
2. `LocaleRuntime` porte STT et TTS de la langue ; la façade `src/services/stt` reste la seule
   entrée STT et reçoit le code de langue ; liste blanche des codes côté Edge.
3. TTS : code de langue par moteur, voix par personnage × moteur × langue, prononciations
   (« Ava », « Protogyne », « Léo », « Agotha ») et nettoyage de texte par langue (la graphie
   « Ahva » et `IA` → `I A` sont propres au français), cache des phrases d'accueil indexé par langue.
   Cartesia : l'émotion n'est appliquée qu'en anglais dans notre code, à documenter.
4. Edge Functions concernées (`proxy-stt*`, `proxy-tts*`) : code de langue validé, défaut
   français inchangé ; redéploiement par Lovable.
5. Atelier de parole : choix de la langue pour écouter une voix ; Admin › Langues volet 2
   « Services par langue » avec la ligne « Joué : … ».
6. Capacités par langue des moteurs et modèles vérifiées sur documentation et essais réels
   (ElevenLabs, Gradium, Fish, Inworld, Cartesia ; STT Deepgram, AssemblyAI, Whisper, Gamilab),
   pas supposées ; consigner un tableau dans le plan.

Hors périmètre : textes de l'interface (M3), prompts et fiches des personnages (M4, ils restent
français : en M2 une voix anglaise lit donc du français, c'est attendu), avatars (M7).

## Invariants

- Français strictement inchangé : suites existantes vertes sans modifier leurs attentes.
- Langue fixe par session ; aucune détection de langue qui change la session en cours d'appel.
- Façade `src/services/stt` seule entrée STT ; décisions de tour dans `handsFreeVoice.ts`.
- Secrets côté serveur ; base Caractères Notion en lecture seule ; aucune écriture Notion hors tâches.
- Lovable seule chaîne de livraison ; accès base par le MCP Lovable Ava ; rien en production.
- Toute dépense (essais TTS/STT payants au-delà de quelques phrases) : demander l'accord d'Ulrich
  avec le montant estimé.

## Validations

`npm run test:quality` et `npm run test:delivery` verts ; tests unitaires de la résolution
appareil × langue ; garde `noHardcodedLocale.test.ts` avec les lignes M2 retirées ; E2E : une
session `en` (langue ouverte) envoie le code anglais au STT et au TTS, une session `fr` envoie
exactement les mêmes requêtes qu'avant. Essai réel en sandbox après synchro Lovable.

## Recette humaine (distincte de la livraison technique)

**Écoute d'Ulrich** : pour Max et Emma, en anglais et en allemand, voix clonée multilingue contre
voix native, depuis l'Atelier de parole ; relevé STT sur les noms propres (Léo, Protogyne,
Agotha, Ava) dans chaque langue. La décision de voix appartient à Ulrich.

## Livraison

Branche du lot depuis main à jour, commit, push, PR, CI complète verte sur le HEAD exact, puis
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`
(garde en arrière-plan), nettoyage de la branche, vérification main et synchro Lovable. Mettre à
jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion dans la branche. Migration
éventuelle (`ava_locale_services` vit dans `admin_settings` : a priori aucune) appliquée par le
chat Lovable, une seule action humaine donnée à Ulrich.

## Première action

`git status`, `git fetch --prune`, six commits de main, puis lire `src/services/locale/`,
`src/services/deviceServices.ts`, `src/services/effectiveVoice.ts`, `src/services/stt/index.ts`
(façade), `src/services/tts/providerSettings.ts` et `supabase/functions/proxy-tts/index.ts`.

## Passation

Un seul lot, puis s'arrêter. À la clôture de M2, livrer dans le même tour le prompt du lot
suivant (`docs/prompt_reprise_multilingue_lot_m3.md`, textes et traductions), avec cette même
obligation de passation.

# Plan — Ava multilingue (FR / EN / DE)

Date : 12 novembre 2026. Statut : **en cours**. Écoute seulement, 25 novembre 2026 : Deepgram détecte le français, l'anglais et l'allemand à la volée. **Lot M1 (langue de session) livré le 30 novembre 2026** ; **lot M2 (voix : STT et TTS par langue) livré le 30 novembre 2026**, en attente de l'écoute d'Ulrich ; textes et avatars ne sont pas commencés. Tâche Notion (Gamilab) :
[Multilingue AVA (FR/EN/DE)](https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac).
Premier lot : [prompt de reprise M1](prompt_reprise_multilingue_lot_m1.md), puis [M2](prompt_reprise_multilingue_lot_m2.md). Lot suivant : [prompt de reprise M3](prompt_reprise_multilingue_lot_m3.md).

Objectif : une expérience **native** en français, anglais et allemand — interface, conversation
voix à voix, voix, avatars vidéo, vidéos — réglée depuis le back-office, traductions en base.
L'espagnol est une extension : rien dans l'architecture ne doit être limité à trois langues.

## 1. Décisions d'Ulrich (12 novembre 2026)

| Sujet | Décision |
| --- | --- |
| Choix de la langue | Sélecteur à l'accueil, prérempli par le navigateur, forçable par lien, invitation ou station de festival |
| En cours d'appel | **Langue fixe par session** ; le personnage réagit en jeu s'il ne comprend pas |
| Allemand | Hochdeutsch des deux côtés, consigne à l'écran ; pas de suisse allemand |
| Identité des personnages | Natifs, sans accent ; noms, lieux et faits du film inchangés |
| Connaissances | **Hybride** : faits, timeline et RAG restent en français (Notion, source unique) ; seuls les champs qui portent la voix sont adaptés par langue en base. À confirmer par le juge |
| Production des textes | Première version par LLM dans le back-office, **validation par un relecteur natif** ; une langue n'est publiable que si tout est validé |
| Voix | Une voix et un moteur par personnage **et par langue** ; décision à l'écoute (voix clonée multilingue contre voix native) |
| Extraits du film | Une vidéo, pistes de sous-titres EN/DE activées selon la session |
| Cinématiques | Sans voix : aucune adaptation |
| Vidéo d'introduction, teaser | **Refaits par langue** : une vidéo par langue en base |
| Avatars | Fournisseur et réglages **par langue** ; repli en appel vocal si aucun ne passe la recette |
| Analyse | Texte original + langue + traduction française automatique ; filtre « Langue » dans l'admin |
| Calendrier | **FR + DE publics à Soleure (janvier 2027)** ; l'anglais sert de langue pilote en sandbox et s'ouvre après sa propre recette |
| Stockage | Traductions **en base**, gérées dans le back-office ; Notion reste la source française. La base Caractères reste en lecture seule |

## 2. État des lieux (code lu le 12 novembre, main `f21be8d`)

Aucune notion de langue n'existe : ni sur la session, ni dans les réglages par environnement.

| Domaine | Constat | Fichiers |
| --- | --- | --- |
| Session | Pas de colonne langue ; `<html lang="fr">` | table `sessions`, `index.html` |
| Interface joueur | ~170 textes français en dur | `src/components/prd4/*`, `src/pages/IndexPRD4.tsx` (3 772 lignes), `Privacy.tsx`, portes d'accès |
| Textes d'expérience | Briefing du bénévole, cadre d'expérience, questionnaire, relances : français dans le code ou dans la configuration publiée | `volunteerBriefing.ts`, `experienceFrame.ts`, `prd4Questionnaire.ts`, `conversationalQuestionnaire*.ts`, `settingsService.ts` |
| STT | `"fr"` en dur dans AssemblyAI, Gamilab, Whisper ; Deepgram `fr` par défaut côté Edge ; dictionnaire unique | `src/services/stt/providers/*`, `deepgramSTT.ts`, `proxy-stt*`, `stt/dictionary.ts` |
| TTS | `languageCode: "fr"` par défaut ; Cartesia n'applique l'émotion qu'en anglais ; graphie « Ahva » propre au français ; nettoyage de texte français (`IA` → `I A`) | `settingsService.ts`, `tts/providers/*`, `tts/textPrep.ts`, `proxy-tts*` |
| Avatars | HeyGen `language: "fr"`, Tavus `languages: ["fr"]`, Anam en mode texte avec sa propre voix | `streamingAvatar/settings.ts`, `_shared/streamingAvatarRequest.ts` |
| Prompts personnages | Trois compilateurs à gabarit français ; contrats de flux, invariant de gravité, accroche en français | `src/agents/max*PromptCompiler.ts`, `maxAgent.ts`, `gravity.ts` |
| Fiches | Notion → `character_prompts` (12 champs) et `character_runtime_profiles.opening_line`, par environnement, français seulement | `sync-notion` |
| RAG | Embeddings Voyage sur le texte français ; la reformulation de requête écrit « en français » | `ragProfiles.ts`, `rewrite-query`, `query-rag` |
| Game Master | Prompt publié par environnement (versions) ; raisonne et cite en français | `experience_orchestration_versions`, `gameMasterPRD4.ts` |
| Règles du moteur | Passage Max→Emma, acceptation ou refus, gravité, identité, découpe en phrases : **expressions régulières françaises** | `characterConversation.ts`, `characterHandoff.ts`, `handoffCoordinator.ts`, `gravity.ts`, `characterIdentityGuard.ts` |
| Vidéos | `video_triggers` : une adresse, pas de sous-titres ni de variante par langue | `GumletVideoPlayer.tsx`, `sync-notion` |
| Juge | Corpus, grille et rapports en français | `evalJudge*` |
| Back-office | ~1 300 textes français ; réglages par environnement dans `admin_settings` (héritage prod → sandbox) et par appareil dans `ava_device_services` | `Admin.tsx`, `environmentContext.ts`, `deviceServices.ts` |

Deux acquis servent directement : le mécanisme de réglages par environnement et le modèle
« réglages par appareil » (sortie, avatar, STT, moteur et voix par personnage), que la langue
prolonge d'une dimension.

## 3. Architecture cible

### 3.1 Une langue de session, un seul point de lecture

- `sessions.locale` (`fr` par défaut, contrainte sur les codes connus), figée à la création.
  Recopiée sur chaque tour (télémétrie, PostHog) pour filtrer latences et qualité par langue.
- Résolution à l'accueil, dans cet ordre : lien `?lang=de` → invitation → réglage de la station
  → choix mémorisé → langue du navigateur → `fr`. Le sélecteur n'apparaît que si plus d'une
  langue est ouverte dans l'environnement.
- Module unique `src/services/locale/` : il produit un objet `LocaleRuntime` (code, STT, TTS,
  voix, avatar, lexique, catalogue de textes). **Invariant** : aucun module ne lit la langue
  ailleurs ; un test échoue si un `"fr"` en dur réapparaît hors de ce module.
- Statut par langue et par environnement : `fermée` → `sandbox` → `publique`. Le passage à
  `publique` est refusé tant que des textes ne sont pas validés (porte de publication).

### 3.2 Traductions en base, français de référence

Une seule table, `translations_global` depuis le lot M3c (décision d'Ulrich du 8 décembre 2026 : **une seule
traduction par texte** pour toutes les sandboxes et la production ; seule l'ouverture d'une langue reste propre
à chaque environnement) :

| Colonne | Rôle |
| --- | --- |
| `locale` | Langue ; aucune colonne d'environnement |
| `scope`, `entity_id`, `field` | `ui`, `experience`, `character`, `scripted`, `video`, `questionnaire`, `pronunciation` |
| `value` | Texte dans la langue |
| `source_text`, `source_hash` | Français traduit, pour détecter un texte **périmé** quand la source change |
| `status` | `brouillon` (LLM) → `relu` → `validé` ; `périmé` si la source a changé |
| `origin`, `reviewed_by`, dates | LLM ou humain, relecteur, horodatage |

- Le français reste la référence : textes d'interface dans un catalogue typé du code (clés
  stables, testées), contenus éditoriaux dans Notion. La base ne porte **que** EN, DE et les
  langues suivantes — pas de double source en français.
- Lecture : un seul appel au démarrage par langue, mis en cache ; RLS en lecture anonyme sur
  les seules lignes `validé` (et `relu` pour les testeurs invités). Texte manquant : français en sandbox avec
  alerte, jamais en production (la porte de publication l'empêche).
- Quand une synchro Notion change un champ français, les traductions liées passent à `périmé` :
  le jeu garde la dernière version validée, l'admin affiche la liste à revoir. Rien n'est écrit
  dans Notion.

### 3.3 Personnages : faits en français, voix dans la langue

- Restent en français (source unique) : identité, timeline, résumé de situation, sujets
  sensibles, politique relationnelle, souvenirs RAG, mémoire de session, conseil du GM.
- Adaptés par langue, en base : manière de parler et description des états de parole, phrase
  d'accueil, exemples de répliques, phrases scriptées (pause, secours, transfert), invariants
  de registre. Les **noms** des états de parole restent des identifiants français stables
  (prosodie TTS, émotions d'avatar, journal du GM en dépendent).
- Le compilateur ajoute un **contrat de langue non tronquable** : langue de sortie, registre
  (tutoiement ou équivalent), noms propres inchangés, aucun mot français. Les tournures
  « moins écrites » (hésitations, phrases cassées) vivent dans les champs traduits, pas dans
  le code : elles ne se traduisent pas, elles se réécrivent par langue.
- RAG : la question du joueur est reformulée **en français** par l'appel de reformulation déjà
  présent (pas d'appel supplémentaire), puis cherchée dans l'index français. Variante à
  mesurer : recherche directe dans la langue du joueur (Voyage est multilingue).
- Game Master : même prompt publié ; il reçoit la langue de session, cite le joueur
  **mot pour mot dans sa langue** et écrit ses conseils en français.
- Ces choix sont des hypothèses mesurées au lot M4 par le juge, avec un critère
  `native_language` (naturel, absence de calque et de mot français) et un corpus par langue.
  Si l'hybride ne suffit pas : gabarit du prompt traduit, puis en dernier recours fiches
  entièrement traduites — la table `translations` le permet sans changement de schéma.

### 3.4 Chaîne vocale et avatars par langue

`ava_locale_services` (réglage par environnement, même modèle que `ava_device_services`) :
par langue → fournisseur et modèle STT, code de langue, dictionnaire de noms propres ;
moteur TTS et voix par personnage ; fournisseur d'avatar et réglages ; repli. Priorité de
résolution : appareil × langue → langue → appareil → réglage global.

- STT : code de langue transmis par la façade `src/services/stt` (seule entrée), liste blanche
  côté Edge. Les décisions de tour restent dans `handsFreeVoice.ts`, indépendantes de la langue.
- TTS : code de langue, voix, prononciations (« Ava », « Protogyne ») et nettoyage de texte par
  langue ; cache des phrases d'accueil indexé par langue.
- Avatars : en audio envoyé par Ava (Tavus Echo, LemonSlice) la synchro labiale ne dépend pas de
  la langue ; Anam en mode texte et HeyGen dépendent de leur propre voix : à mesurer avec les
  mesures `avatar_av_sync` déjà en place, par langue.

### 3.5 Règles linguistiques du moteur

Les expressions régulières françaises sortent des services vers un **lexique par langue**
(`src/services/lexicon/{fr,en,de}.ts`, interface typée) : demande de parler à un autre
personnage, accord, refus, report, légèreté déplacée, usurpation d'identité, frontières de
phrase. Le français garde exactement son comportement (tests actuels inchangés) ; chaque langue
arrive avec son corpus de phrases, relu par le natif. Quand le lexique ne conclut pas, la preuve
du GM tranche, comme aujourd'hui.

### 3.6 Vidéos

- **Sous-titres dans Gumlet** (décision d'Ulrich, 9 décembre 2026, remplace `subtitle_tracks`) : les fichiers SRT/VTT
  vivent dans Gumlet, rendus comme pistes du flux HLS ; ni la base ni le back-office ne stockent leur texte. Le lecteur
  active la piste de la langue de session (hls.js et Safari natif) ; aucune piste en français (lot M6b).
- Teaser : une adresse par langue (`src/services/locale/teaser.ts`), repli français signalé (lot M6b).
- À venir (lot M6c, accord requis) : générer les sous-titres depuis l'application et les envoyer à Gumlet par son API.
- Cinématiques : inchangées. Titres et capsules (« Une vidéo arrive ») passent par `translations`.

### 3.7 Back-office

Nouvelle entrée **🧭 Expérience → Langues** (l'admin reste en français) :

1. **Langues** : statut par environnement, porte de publication (sur les traductions communes), compteur validé / périmé.
2. **Services par langue** : STT, TTS, voix par personnage, avatar, repli ; ligne « Joué : … ».
3. **Traductions** : filtre par portée, statut et langue ; français à gauche, langue à droite ;
   « Générer un brouillon », « Marquer relu », « Valider » (par ligne ou sur la sélection filtrée) ; liste des textes périmés ; export
   et import pour un relecteur externe.
4. **Recette** : liste de contrôle par langue, dernier passage du juge, sessions de recette.

Ailleurs : filtre « Langue » dans Sessions, Questionnaires, Latences, Consommation ; la langue
dans l'export Markdown ; l'Atelier de parole prend une langue.

## 4. Lots

Chaque lot : une branche, une PR, CI complète, garde, prompt de reprise du suivant. Le français
ne change jamais de comportement : c'est le critère de non-régression de tous les lots.
L'anglais est la langue pilote en sandbox ; l'allemand suit dans le même lot dès que le
relecteur natif est disponible.

| Lot | Contenu | Dépend de | Recette humaine |
| --- | --- | --- | --- |
| **M1 — Socle** | `sessions.locale`, module `locale`, résolution (lien, navigateur, sélecteur masqué par défaut), statut par langue, onglet Langues (volet 1), télémétrie et filtre Sessions, test anti-`"fr"` en dur | — | Session `?lang=en` en sandbox : langue enregistrée, rien d'autre ne change |
| **M2 — Voix** | `ava_locale_services`, STT et TTS par langue, voix par personnage × moteur × langue, dictionnaire et prononciations par langue, Edge Functions, Atelier de parole par langue | M1 | **Écoute d'Ulrich** : voix clonée multilingue contre voix native, EN et DE ; relevé STT sur noms propres |
| **M3 — Textes** (M3a : table, catalogue, éditeur ; M3b : écrans, porte, export) | Table `translations`, catalogue français typé, interface joueur externalisée (accueil, briefing, film, appel, fin, confidentialité, portes d'accès), éditeur Traductions, brouillons LLM, périmé, porte de publication | M1 | Parcours complet sans voix en EN et DE ; relecteur natif sur l'export |
| **M4 — Personnages** | Contrat de langue dans les trois compilateurs, champs de voix et phrases d'accueil traduits, phrases scriptées, reformulation RAG vers le français, langue transmise au GM, critère `native_language` et corpus EN/DE du juge, comparaison des variantes | M2, M3 | Dix échanges avec Max puis Emma par langue ; rapport du juge |
| **M5 — Règles du moteur** | Lexiques `fr` / `en` / `de`, passage Max→Emma, gravité, identité, découpe de phrases, parcours du questionnaire à la voix | M4 | Demander Emma, refuser, revenir, dans chaque langue |
| **M6 — Vidéos** | Pistes de sous-titres, introduction et teaser par langue, champs admin préservés par la synchro, titres et capsules | M3 | Extrait sous-titré, introduction dans la bonne langue, cinématique inchangée |
| **M7 — Avatars** | Fournisseur et réglages par langue, voix Anam et HeyGen par langue, repli vocal, mesure de synchro par langue | M2 | Synchro labiale EN et DE par fournisseur, sur ordinateur et iPad |
| **M8 — Analyse** | Questionnaire à la voix dans la langue, traduction française à côté de l'original, langue dans Notion (questionnaires), filtres et exports | M3, M4 | Un questionnaire DE lu en français dans l'admin et Notion |
| **M9 — Ouverture DE** | E2E par langue, juge par langue, supervision par langue, recette native complète, passage `sandbox` → `publique` | M1–M8 | **Recette native** ; publication production sur autorisation distincte |
| **M10 — Ouverture EN** | Même recette pour l'anglais | M9 | Recette native EN |
| **M11 — Espagnol** | Preuve d'extension : une langue ajoutée sans migration ni code hors lexique | M10 | — |

Chemin critique pour Soleure : M1 → M2 → M3 → M4 → M5 → M9, avec M6, M7 et M8 en parallèle
de M4–M5 une fois M3 livré. M2 vient tôt parce que ses écoutes décident des voix, et que les
enregistrements éventuels de comédiens ont le délai le plus long.

Migrations : `sessions.locale` (M1), `translations` (M3), colonnes de `video_triggers` (M6) —
appliquées par le chat Lovable, comme les précédentes.

### Exécution lot M1 (30 novembre 2026)

Livré sur la branche du lot, main de départ `aa7b2c9f`.

- **Base** : `supabase/migrations/20261130120000_session_locale.sql` — `sessions.locale text not null
  default 'fr'`, contrainte `fr | en | de | es`. Les sessions existantes lisent `fr`. Appliquée par le
  chat Lovable (action d'Ulrich). Avant son application, `createPRD4Session` repère l'erreur
  « colonne `locale` absente » et crée la session sans sa langue ; toute autre erreur reste levée.
- **Module** `src/services/locale/` : `locales.ts` (codes, noms, lecture `de-CH` → `de`),
  `resolve.ts` (`resolveSessionLocale`), `runtime.ts` (`getSessionLocale`, `LocaleRuntime { code }`,
  `<html lang>`, choix mémorisé `ava:locale:choice`), `settings.ts` (`ava_locale_settings`).
- **Règle de résolution retenue** : la première source qui nomme une langue connue décide ; si cette
  langue n'est pas ouverte, c'est le français (on ne passe pas à la source suivante) ; une valeur
  inconnue est ignorée. Invitation et station sont prévues dans la signature, sans donnée encore.
- **Statuts** : « Fermée », « Sandbox » (ouverte aux contextes `sandbox`, `internal` et `user_test`,
  jamais `public`), « Publique ». Par défaut (aucune ligne) : français seul, sélecteur masqué.
- **Sélecteur** à l'accueil (noms natifs, boutons radio), visible seulement avec deux langues ouvertes.
  Les textes restent français (M3). Une reprise d'appel relit la langue de sa session.
- **Télémétrie** : `locale` dans chaque `voice_turn_completed`, `voice_turn_*` V2, `avatar_av_sync`,
  `voice_error` (métadonnées, pas de nouvelle colonne) et dans toutes les propriétés PostHog.
- **Admin** : filtre et fiche « Langue » dans Sessions (« Inconnue » si la colonne n'est pas lisible),
  ligne « Langue » dans l'export Markdown, onglet **Expérience › Langues** (volet 1).
- **Garde** `src/services/locale/noHardcodedLocale.test.ts` : aucun `"fr"` de langue hors du module ;
  la casse et le tri de texte français (`toLocaleLowerCase("fr")`, `localeCompare(…, "fr")`) ne
  comptent pas. 15 exceptions listées : STT et TTS (M2), inscription newsletter (M3), avatars (M7).
  La liste ne peut que diminuer : une exception disparue fait échouer le test.
- **Non-régression** : aucune attente de test existante modifiée, sauf la liste des onglets
  Expérience (`Admin.navigation.test.ts`), qui reçoit « Langues ».
- **Reste** : migration à faire appliquer ; recette d'Ulrich (anglais en « Sandbox » sur
  sandbox-ulrich, session `?lang=en`, langue lue dans Sessions). STT, TTS et avatars restent en
  français : c'est le lot M2 (voix) puis M7.

### Exécution lot M2 (30 novembre 2026)

Livré sur la branche du lot, main de départ `aa53e390`.

- **Réglage** `ava_locale_services` (admin_settings, par environnement, héritage prod → sandbox), dans
  `src/services/locale/services.ts`. Par langue : STT (fournisseur, modèle, code, noms propres ajoutés
  au dictionnaire), TTS (code envoyé au moteur, prononciations « écrit = prononcé »), par personnage
  (moteur de la langue, une voix par moteur), par appareil × personnage (moteur). Tout champ vide
  hérite ; aucune ligne = comportement d'avant. Aucune migration (une clé de plus dans `admin_settings`),
  chargée avec les autres réglages de l'expérience.
- **Résolution de la voix** (`resolveLocaleVoice`, appelée par l'expérience et par la ligne « Joué ») :
  appareil × langue → langue → appareil (`ava_device_services`) → réglage global. Un moteur de langue
  sans voix propre prend la voix du catalogue pour ce moteur, sinon la voix de base si le moteur est le
  même, sinon la voix par défaut du moteur. **Repli** = cette chaîne : sans voix de la langue, la voix
  française du personnage lit le code de langue reçu.
- **Code de langue** (`serviceLanguageCode`) : code explicite de la langue ; sinon le français garde le
  réglage du fournisseur, une autre langue envoie son propre code — la langue est fixe pour la
  session : `auto`, `any` ou le code d'une autre langue donnent la langue choisie au départ.
- **STT** : `LocaleRuntime` porte `stt` et `tts`. La façade `createConfiguredSTT` est seule à lire la
  langue et passe `STTCreateOptions.language` (code, modèle, noms propres) ; sans réglage en français,
  aucun champ n'est passé. Un fournisseur qui ne sert pas la langue (Gamilab hors français) passe à
  Deepgram, signalé comme repli. **Décision Deepgram** (Ulrich, 16 décembre 2026,
  après un appel réel) : `multi` avec les indices `fr, en, de` dans **toutes** les parties ; le joueur parle la langue
  qu'il veut, le personnage répond toujours dans la langue choisie au départ. Seul un code de la langue de la partie
  (`fr`, `en-GB`) écrit dans « Langues » limite l'écoute. Remplace le verrou livré le matin même (PR 546) ;
  prix mesuré : [constat](constat_fins_de_phrases_coupees.md).
  **Remplacé le 20 décembre 2026** (Ulrich, après les tests de décembre) : chaque partie écoute sa propre langue
  (`fr`, `en`, `de`), dans l'appel et le questionnaire ; `multi`, `auto` ou `any` dans « Langues » rend la détection ;
  aucun message de refus. Raison : en français, 94 % des mots retrouvés en `fr` contre 87 % en `multi`.
- **TTS** : ElevenLabs `language_code`, Cartesia `language`, Inworld `language` (langue de la
  session, plus de `AUTO` depuis le 16 décembre), Gradium `rewrite_rules` ; Fish lit le texte tel quel. Nettoyage : « Ahva »
  (ElevenLabs v3/v4), `IA` → « I A », `RAG` → « rague » seulement en français ; prononciations de la
  langue appliquées en dernier (mot entier ; une forme parlée qui contient encore le mot écrit est
  refusée, le texte étant préparé plusieurs fois). Cache des phrases d'accueil indexé par langue.
  Cartesia : l'émotion n'est envoyée qu'en anglais (choix de notre code, conforme à la documentation).
- **Edge Functions** : liste blanche `edgeLanguageCode` dans `supabase/functions/_shared/locales.ts`
  (codes connus, `auto`/`any` pour la détection, sinon `fr`) dans `proxy-tts`, `proxy-tts-cartesia`,
  `proxy-stt-whisper`, `proxy-stt-gradium`. À redéployer par Lovable. `proxy-tts-inworld` inchangé.
- **Admin** : Expérience › Langues, volet 2 « Services par langue », avec la ligne « Joué » par appareil
  et personnage (moteur, voix, source « langue », code envoyé). **Atelier de parole** : Max ou Emma,
  langue d'écoute (code, prononciations et voix de la langue, comme en session) ; l'essai noté garde la
  langue.
- **Garde** : les 12 exceptions M2 de `noHardcodedLocale.test.ts` retirées ; la liste partagée
  `supabase/functions/_shared/locales.ts` devient la seconde source autorisée. Restent newsletter (M3)
  et avatars (M7).
- **Non-régression** : aucune attente de test existante modifiée, sauf la forme de `getLocaleRuntime()`
  dans le test du module. E2E : chaque session → sa langue (`fr`, `en`, `de`) vers Deepgram, sans indice (depuis le
  20 décembre ; `multi` + `fr, en, de` du 16 au 20) et le code de la partie (`en`, `fr`) vers ElevenLabs.
- **Reste** : migration M1 non appliquée (lue le 30 novembre par le MCP Lovable : `sessions.locale`
  absente) ; synchro Lovable et redéploiement des Edge Functions ; essai réel en sandbox ; écoute
  d'Ulrich (voix clonée multilingue contre voix native, Max et Emma, EN et DE) et relevé STT sur les
  noms propres. Aucune dépense engagée par ce lot.

#### Capacités par langue (documentation lue le 30 novembre 2026 ; essais réels à faire à la recette)

| Service | Langue transmise | fr / en / de / es | Notes |
| --- | --- | --- | --- |
| Deepgram Nova-3 (STT) | `language` (code ou `multi` + `language_hint`) | oui, monolingue et `multi` | Keyterms avec `multi` : non documenté, à essayer |
| AssemblyAI streaming v3 (STT) | aucun code ; `language_detection`, `language_codes` | oui (32 langues, modèle par défaut) | Le modèle « universal-streaming-multilingual » n'existe plus dans la doc : non utilisé |
| OpenAI Whisper / gpt-4o-transcribe (STT) | `language` ISO 639-1 | oui | — |
| Gradium (STT) | `json_config.language` | `en, fr, de, es, pt`, `any` | Requête sans langue refusée selon la doc : `auto` du réglage actuel à vérifier |
| Gamilab (STT) | — | français seulement (à confirmer avec Nicolas Goy) | Repli Deepgram hors français |
| ElevenLabs (TTS) | `language_code` ISO 639-1 | oui | **Ignoré par `eleven_multilingual_v2`** (modèle par défaut) : la langue vient du texte ; imposée sur Flash/Turbo v2.5 |
| Cartesia Sonic 3.x (TTS) | `language` | oui (44 langues) | Émotion « seulement en anglais » (doc) |
| Inworld TTS-2 (TTS) | `language` BCP-47 | oui (niveau 1) | Pas de valeur `AUTO` dans la doc : champ absent = détection ; notre `AUTO` est envoyé tel quel, à vérifier |
| Gradium (TTS) | `rewrite_rules` (`en`, `fr`, `de`, `es`, `pt`, `none`) | règles de réécriture | Liste des langues de voix non publiée |
| Fish Audio S2 (TTS) | aucun (champ `language` optionnel : normalisation seulement) | 83 langues annoncées | Détection par morceau |

### Pause du chantier (30 novembre 2026)

Décision d'Ulrich : le chantier s'arrête après M2 et reprendra plus tard par M3.

- État laissé : M1 et M2 sur main ; migration `20261130120000_session_locale.sql` appliquée par
  Lovable (`drizzle/migrations/0028_session_locale.sql`, commit `c4e38b2f`). Rien en production.
- Sans risque pour le jeu : le français garde le comportement d'avant (critère de chaque lot) ;
  les autres langues restent fermées ou en sandbox (Admin › Expérience › Langues).
- En attente : l'écoute EN/DE de Max et Emma dans l'Atelier de parole (recette M2), qui décide
  des voix avant M4 et M7.
- Ajout au périmètre de M3 (demande d'Ulrich, 30 novembre) : sur l'accueil, le choix de langue
  vient en premier et un clic bascule aussitôt titre, accroche, introduction et bouton dans la
  langue choisie ; aujourd'hui ces textes restent en français. Détail dans le prompt M3.
- Reprise : [prompt du lot M3](prompt_reprise_multilingue_lot_m3.md), à revérifier sur origin/main
  (main a pu avancer entre-temps).

### Exécution lot M3a (8 décembre 2026)

M3 est coupé en deux (demande d'Ulrich, 8 décembre) : **M3a** pose la table, le catalogue et l'éditeur
sans changer aucun écran joueur (campagne de tests du 11 au 26 décembre sur sandbox-benoit) ;
**M3b** branche les écrans joueur, une fois le texte d'accueil et le rôle du joueur fixés. Main de
départ `c036ea7d`.

- **Vérifié en lecture seule (MCP Lovable, 8 décembre)** : `sessions.locale` existe (`text`, défaut
  `fr`, non nulle) ; 278 sessions `fr`, une `de` (1er décembre). Statut des langues : anglais et
  allemand « Sandbox » sur sandbox-ulrich, sandbox-romed et **sandbox-benoit** (le sélecteur de langue
  s'y affiche déjà à l'accueil ; ce lot n'y change rien). Edge Functions M2 : le code synchronisé dans
  Lovable contient `edgeLanguageCode` ; le redéploiement des quatre fonctions est consigné dans la tâche
  Notion M (30 novembre, depuis main `0ea5d546`), absent du dépôt ; effet en session `en` non encore
  observé (appel réel payant, à faire lors de M3b ou de la recette M2).
  **Écoute EN/DE d'Ulrich non consignée** : aucun essai `en`/`de` enregistré dans l'Atelier de parole,
  aucune voix choisie dans `ava_locale_services`.
- **Base** : `supabase/migrations/20261208120000_translations.sql`, additive. Colonnes de la section
  3.2 ; `locale` limitée à `en | de | es` (le français n'est jamais en base) ; statut `draft → reviewed
  → validated` et **`stale` booléen à part** : une traduction périmée garde son statut, le jeu garde la
  dernière version validée (section 3.2) ; `validated_by` / `validated_at` en plus du relecteur ; une
  ligne par (environnement, langue, portée, entité, champ). RLS : membres admin tout ; tout joueur (y
  compris anonyme) lit les seules lignes `validated` de production ; un testeur invité lit en plus les
  lignes `reviewed` et `validated` de **sa** sandbox. Test PGlite `translationsRls.integration.test.ts`.
  Prompt Lovable : [prompt_lovable_translations_m3a.md](prompt_lovable_translations_m3a.md). **Appliquée par Lovable
  le 8 décembre** (`drizzle/migrations/0032_translations_table.sql`, commit `208b8b8c`) ; relu par le MCP : 18
  colonnes, RLS active, 6 règles, déclencheur, 0 ligne. Éditeur vu en local sur sandbox-ulrich (34 manquants, coût
  LLM < 0,01 $, aucune erreur).
- **Catalogue** `src/services/locale/catalog.ts` : 34 clés stables (porte d'accès, accueil, question
  du film, boutons du briefing, appel, consentement newsletter). Chaque entrée nomme son fichier
  source ; `catalog.test.ts` vérifie que le texte y figure mot pour mot, pour que le catalogue ne
  dérive pas des écrans avant M3b. Pas encore listés : cartes du briefing, conversation, fin,
  questionnaire (M3b). Repères `{name}` conservés obligatoirement ; empreinte `sourceHash` (cyrb53).
- **Chargement** `src/services/locale/translations.ts` : `loadUiTranslations(langue, environnement)`
  — un appel par langue et environnement, en cache (un échec n'est pas gardé), la sandbox remplace la
  production ; le français ne fait aucun appel. `createUiTextLookup` : texte manquant ou repère perdu →
  français, signalé une fois par clé, **alerte en sandbox, erreur en production** (où la porte de
  publication de M3b l'empêche). Aucun écran ne l'appelle encore.
- **Newsletter** : `requestGamiwaysNews` prend par défaut la langue de la session via
  `newsletterLocale` (`fr | en` ; une autre langue s'inscrit en français, comme avant). Exception M3
  retirée de `noHardcodedLocale.test.ts` ; restent les deux fichiers avatars (M7).
- **Éditeur** `TranslationsPanel.tsx`, volet 3 d'Expérience › Langues : filtres langue, statut
  (manquants, brouillons, relus, validés, périmés), écran, recherche ; français à gauche (lecture
  seule), langue à droite ; « Enregistrer » (brouillon, source française du moment), « Marquer
  relu », « Valider » (interdits sur une ligne périmée, modifiée ou héritée de production) ; compteurs ;
  « Enregistrer les périmés ». Une ligne héritée de production se modifie en créant celle de
  l'environnement. Sans la table : message « migration à appliquer », pas d'erreur.
- **Brouillons LLM** (`translationDrafts.ts`) : un appel `proxy-llm`, `openai/gpt-5.6-luna`, schéma JSON
  strict, réponses sans repère refusées. **Coût affiché avant l'appel** et confirmation ; refus au-delà
  de 60 textes ou 0,05 $. Catalogue entier : moins de 0,01 $ par langue. Aucun brouillon généré par
  l'agent dans ce lot.
- **Non-régression** : aucun écran joueur modifié ; aucune attente de test existante modifiée.
- **Reste pour M3b** : écrans joueur sur `uiText()` (accueil avec langue en premier et bascule au clic,
  briefing, film, appel, fin, confidentialité, portes d'accès), cartes du briefing et textes restants
  au catalogue, porte de publication (une langue « Publique » seulement si tout est validé), export et
  import pour le relecteur externe, E2E par langue. [Prompt M3b](prompt_reprise_multilingue_lot_m3b.md).

### Exécution lot M3b (8 décembre 2026)

**Décision d'Ulrich (8 décembre)** : finir le multilingue, l'anglais d'abord, parce que des testeurs de la
campagne ne parlent qu'anglais. Mécanique actuelle de la cellule de soutien gardée ; les textes d'accueil
et de briefing actuels sont la référence, traduits tels quels, sans réécriture ni nouveau rôle. Lot
autorisé pendant la campagne du 11 au 26 décembre (sandbox-benoit) à une condition : français strictement
identique, anglais seulement dans une session `en`.

- **Catalogue** : 166 clés (34 en M3a). S'ajoutent la porte invitée et ses erreurs, les cartes actuelles du
  briefing (`volunteerBriefing.ts` porte des clés ; le français en dérive), le choix du personnage, l'appel,
  la conversation (états du micro, mains libres, raccourci, cinématique annoncée), le questionnaire écrit,
  la fin et la page de confidentialité. Espaces insécables et apostrophes typographiques identiques au rendu.
- **Lecture** : `UiTextProvider` dans `IndexPRD4` suit la langue de la session ; `useUiText()` sans
  fournisseur rend le français (tests, portes d'accès). Une langue chargée l'est une fois (cache de
  `loadUiTranslations`) ; pendant le chargement l'écran garde ses textes ; texte manquant → français,
  alerte en sandbox, erreur en production. Les règles RLS de M3a décident ce que voit le joueur
  (validé en production ; relu ou validé dans sa sandbox pour un testeur invité).
- **Preuve du français** : 55 instantanés `document.body.innerHTML` des écrans, pris sur main avant tout
  changement (commit `4b336a64`), verts après ; aucune attente des suites existantes modifiée.
- **Accueil** : sélecteur de langue au-dessus du titre, seulement si une seconde langue est ouverte ;
  clic → titre, accroche, introduction et bouton dans la langue ; retour au français identique.
- **Porte de publication** (`publicationCheck`) : « Publique » désactivée et refusée à l'enregistrement
  tant qu'un texte du catalogue n'est pas validé ou est périmé dans l'environnement (lignes de production
  héritées comprises). Une langue déjà publique n'est pas rétrogradée.
- **Relecteur externe** : export CSV (UTF-8 avec BOM, lisible par un tableur) et JSON, colonnes clé, écran,
  français, traduction, statut ; import CSV ou JSON → brouillons `origin = import` seulement. Lignes
  ignorées et signalées : clé inconnue, en double, repères `{…}` absents, français changé depuis l'export
  (comparaison sans espaces insécables ni apostrophes typographiques).
- **Brouillons LLM** : lots de 60 textes au plus, fermés plus tôt pour rester sous 4 000 jetons de réponse et
  4 000 caractères de schéma (bornes de proxy-llm, correctif du 8 décembre) ; 240 textes au plus, plafond
  0,05 $ ; catalogue entier ≈ 0,015 $ par langue (4 appels). Aucun brouillon généré par l'agent.
- **Restent en français** : portes d'accès (avant le choix de langue), bouton « Passer » du lecteur
  vidéo (M6), questionnaire à la voix (M8), messages d'erreur et notifications du parcours (M5). La
  langue d'une session peut venir du navigateur quand l'anglais est ouvert (règle M1 inchangée).
- **Recette** : générer les brouillons anglais dans sandbox-benoit (coût affiché), relire, « Marquer
  relu » : les testeurs invités voient alors l'anglais dans une session `en`. Publication production :
  autorisation distincte (M10).

#### Feuille de route jusqu'à la fin de l'anglais (8 décembre 2026)

M3b (fait) → **M4** personnages (Max et Emma répondent dans la langue, contrat de langue, phrases
scriptées traduites, juge `native_language`) → **M5** règles du moteur → **M8** analyse → **M6** vidéos →
**M7** avatars (fait le 9 décembre) → **M10** ouverture anglaise (partie technique faite le 9 décembre ; recette
native et décision de statut restent) → **M10b** porte de publication tenue dans le temps. **M9**
(allemand) quand un relecteur natif existe. [Prompt M4](prompt_reprise_multilingue_lot_m4.md) ·
[prompt M10](prompt_reprise_multilingue_lot_m10.md).

### Exécution lot M3c (8 décembre 2026)

**Décisions d'Ulrich** : pas de traductions différentes entre sandboxes et production ; puis, en cours de lot,
les traductions anglaises sont à considérer comme validées et à mettre en ligne, anglais **« Publique » en
production maintenant**, en sachant que Max et Emma répondent encore en français jusqu'à M4. Cela remplace la
limite initiale « ne pas ouvrir l'anglais en production » et avance l'ouverture prévue en M10 (la recette
native de M10 reste à faire).

- Table neuve `translations_global` plutôt qu'une modification de `translations` : le site publié continue de
  lire l'ancienne jusqu'à sa mise à jour ; retour arrière sans perte. L'ancienne table sera supprimée plus tard.
- Conséquence à connaître : modifier ou réimporter un texte validé le repasse en brouillon **partout**,
  production comprise (français affiché) jusqu'à sa nouvelle validation.
- 166 textes vérifiés avant validation : source à jour avec le catalogue, repères `{…}` conservés, aucun vide.
  Leur qualité anglaise n'a été relue par personne en base ; `film.question` garde « Où est Ava ? » avec
  l'espace française avant « ? ».
- Ordre de mise en ligne : fusion → migrations (Ulrich, chat Lovable) → publication du site → anglais
  « Publique » en production, chacune vérifiée.

### Exécution lot M4 (8 décembre 2026)

**Contrat de langue** (`src/agents/languageContract.ts`), appliqué une fois après l'assemblage de n'importe quelle
variante, donc hors de tous les budgets de coupe. En français, rien n'est touché (quatre variantes comparées octet
pour octet entre main et la branche). Hors français : la règle « à la première personne, en français » nomme la
langue de session, et ce bloc est ajouté en fin de prompt (ici en anglais) :

> # LANGUE DE LA CONVERSATION — INVARIANT PRIORITAIRE NON TRONQUABLE
> - Cette conversation se déroule en anglais. Tu réponds uniquement en anglais oral, comme une personne dont c'est la
>   langue au téléphone : aucun calque du français, aucun mot français.
> - Ta fiche, ta mémoire, tes souvenirs et les consignes sont écrits en français : ce sont tes faits. Tu les dis en
>   anglais, sans les citer en français ni parler de traduction.
> - Le tutoiement ou le vouvoiement décrit par ta fiche se rend par l'équivalent naturel en anglais.
> - Les noms propres (personnes, lieux, titres) restent tels quels.
> - Les répliques d'exemple écrites en français donnent le ton, pas les mots.

Pourquoi, sans redondance : ni les fiches Notion ni les invariants ne parlent d'une autre langue que le français ;
la seule consigne existante est la règle de langue, remplacée et non doublée. Aucun trait de personnage, aucun fait.

**Répliques scriptées** : portée `character` de `translations_global` (`entity_id` = personnage, `field` =
empreinte de la phrase française ; une phrase française réécrite redevient sans traduction). Inventaire : décrochage
(profil, répertoire approuvé de sandbox-ulrich, repli), rappel (neutre et de retour), secours. **Il n'existe plus de
phrase de transfert ni de phrase de pause dite.** Hors français, seul le jeu « vous » est traduit. Ces textes ne
comptent pas dans la porte de publication des écrans. Un texte validé est dit en production aussitôt ; un membre de
l'équipe connecté entend aussi les brouillons (règles de lecture inchangées, comme pour les écrans). L'agent n'a
généré ni écrit aucune traduction.

**Game Master** : note « Langue de la session » dans le message de données seulement ; prompt publié et
`GM_CODE_VERSION` inchangés.

**Écart avec la spécification (RAG)** : en direct, aucun appel ne reformule la question avant la recherche
(`rewrite-query` ne sert qu'au labo RAG). Ajouter un appel était exclu : la recherche reste directe, dans la langue
du joueur (variante prévue en 3.3, Voyage multilingue). Qualité des souvenirs trouvés en anglais non mesurée ;
décision d'Ulrich : garder, ou ajouter un appel de traduction (latence à mesurer).

**Juge** : critère `native_language` séparé des critères pondérés français (`src/services/nativeLanguageJudge.ts`),
corpus `scripts/eval-judge/languageCorpus.en.json`, `npm run eval:language` (simulation gratuite ; payant avec
plafond). Passage du 8 décembre sur sandbox-ulrich : 20 répliques en anglais, aucun mot français, Max 9 natives et
1 calque, Emma 7 et 3 ([rapport](eval/langue_en_20261208.md)). Note d'un modèle, pas d'un natif. Corpus allemand :
avec M9.

**Restent en français ou non vérifiés** : lexiques du moteur (gravité, relation, demande de compte, au revoir,
registre, identité) → M5 ; extraits vidéo probablement jamais choisis en anglais (le lien demande un mot commun avec
les textes français, non vérifié) → M5/M6 ; aucun appel réel, aucune voix écoutée, comparaison des variantes de
gabarit non faite.

### Exécution lot M5 (8 décembre 2026)

Branche `claude/multilingue-m5-lexique`, code client seul. Aucun appel au modèle, aucun réglage, aucune migration,
aucune Edge Function, Base Caractères non touchée.

**Inventaire des expressions françaises du moteur**

| Règle | Exécutée en direct | Sortie vers le lexique |
| --- | --- | --- |
| Demander un autre personnage, accord, refus, report | **Non : ce code n'existe plus** (appels par boutons, les personnages ne proposent aucun passage) | — |
| Demande de récit, suite, acceptation (`accountRequest.ts`) | Oui | Oui |
| Gravité : légèreté et détails du quotidien (`gravity.ts`) | Oui | Oui |
| Identité revendiquée, identité interrompue | Oui | Oui |
| Nom donné par le joueur, présentation retenue pour un rappel | Oui | Oui |
| Au revoir et départ sans au revoir | Oui | Liste française inchangée (réglable dans Expérience) ; l'anglais ajoute sa liste, **dans le code** |
| Fin de phrase hésitante (délai mains libres) | Oui | Oui |
| Découpe de phrases (abréviations), question « tu veux savoir ? », phrase adressée | Oui | Oui |
| Questions sans extrait, récit au passé (retient les cinématiques) | Oui | Oui |
| Sujets sensibles de la relation (`relationshipEngine.ts`) | Oui, mots tirés des titres français des fiches | Non : donnée Notion ; en anglais le mot ne concorde guère, la preuve du Game Master tranche |
| Tutoiement / vouvoiement (`characterRegister.ts`) | Français seulement, déjà gardé | Non |
| Mots vides et noms de l'histoire du choix de vidéo | Oui, appliqués aux textes vidéo français | Non (M6) |
| Tics et longueur de réplique | Mesure hors ligne | Non |
| Scores du questionnaire à la voix, relances interdites | Oui | Non (M8) |

**Lexique** : `getLexicon()` lit la langue de la session à chaque appel. Allemand et espagnol gardent les règles
françaises (comportement d'avant), jusqu'à M9. La phrase « C'est bien <prénom>. Reprenons. » devient une réplique
scriptée traduisible.

**Preuves de non-régression française** : 3 131 tests existants verts sans modification ; mêmes décisions avant et
après sur 11 765 phrases tirées des tests et du banc ; entrées du prompt du banc S1 identiques (22/22,
`--inputs-only`).

**Interface** : 60 textes ajoutés au catalogue (226 en tout), lus hors du fournisseur React par `sessionUiText`.
Restent en français : questionnaire à la voix et consentement newsletter qui s'y affiche (M8), messages techniques
d'une erreur non prévue, libellé « Video player » lu par les lecteurs d'écran (déjà anglais).

**Extraits vidéo en session anglaise (lecture seule, rien réglé)** : un extrait **peut** être choisi. Observé avec
le contrôle du code et une réponse de sélecteur écrite à la main (pas de modèle) : accepté quand l'extrait est lié à
un souvenir envoyé pour la réplique ; sinon seulement si un mot anglais ressemble au texte français (« camp »,
« lantern » / « lanterne »), refusé pour « tyre » / « pneu ». En base le 8 décembre : 33 extraits sur 37 portent une
référence de souvenir (les 4 autres sont réservés à Ava et Léo), « lien avec la mémoire » sur « préférence » en
production. Le classement par la question ne joue presque pas en anglais. Fréquence réelle non mesurée.
**Correctif proposé (M6)** : textes de vidéo traduits par langue (portée `video`), lus par le sélecteur et par le
contrôle du mot commun.

**Non vérifié** : aucune relecture native du corpus anglais, aucun appel réel, aucune voix écoutée.

### Exécution lot M8 (9 décembre 2026)

Branche `claude/great-elgamal-038196`, code client seul. Aucune migration, aucune Edge Function, aucun réglage,
aucun appel au modèle, Base Caractères et Notion non touchés.

**Inventaire de ce qui était encore français dans le questionnaire à la voix** : écrans (accueil, profil, chips
des choix rapides, familiarité et durée, titres d'étape, progression lue par les lecteurs d'écran, question de note,
pastilles, relecture, radar, bilan, consentement newsletter, boutons), questions posées (réglage admin
`ava_questionnaire_questions`), relances du modèle (instruction de langue et liste de relances interdites), note
inférée (instruction de langue), messages d'erreur de la dictée (`useDictation.ts`), titres de l'export et de l'admin.

**Fait**
- **Écrans joueur** : 97 textes de plus au catalogue (323 en tout, clés `voiceQuestionnaire.*`, `voiceReview.*`),
  lus par `useUiText` ; texte manquant → français. Le français reste identique au caractère près (instantanés
  `frenchScreens` et `catalog.test.ts` inchangés dans leur fond).
- **Questions de l'admin** : nouvelle portée `questionnaire` dans `translations_global`, éditées par le panneau
  Expérience › Langues › Questions du questionnaire (même mécanique que les répliques scriptées : empreinte du
  français, brouillon → relu → validé, périmé si le français change). Brouillons LLM à coût affiché avant l'appel.
- **Relances et notes** : une ligne « langue de la personne » n'est ajoutée qu'hors français (prompt français
  identique octet pour octet) ; relances interdites anglaises ajoutées (nombres, latence, « we noticed »…).
- **Valeurs stockées** : restent françaises (options des choix rapides = noms des options Notion, titres de
  dimension, libellés de synthèse). Seul l'affichage change : l'admin, l'export et Notion lisent ce qu'ils
  lisaient.
- **Texte de consentement** : il n'est **pas stocké** (seuls les booléens le sont). Rien de stocké n'a changé. Ce
  que la personne a vu est le texte du catalogue dans sa langue, tel quel ; le français reste la phrase d'avant.
- **Réponse d'origine et sa langue** : conservées. L'admin (onglet Questionnaires) filtre par langue, affiche la
  langue de chaque verbatim, et propose « Lire en français » : estimation affichée avant, confirmation, appel
  borné (`MAX_DRAFT_COST_USD` 0,05 $). La lecture est gardée dans ce navigateur seulement (rien en base, rien dans
  Notion). L'export Markdown ajoute « Langue des réponses » et, si une lecture existe, la ligne « Traduction
  française (aide de lecture) » sous chaque texte.
- **Garde-fou de brouillons** : `MAX_DRAFT_TEXTS` passe de 240 à **400** (le catalogue en compte 323), plafond de
  coût 0,05 $ inchangé.

**Validations** : `test:quality` (3 074 tests), `test:delivery` (42), `test:e2e:prepush`.

**Proposé, non fait (accord d'Ulrich requis)**
1. **Langue dans Notion** : ajouter une propriété « Langue » (sélection) à la base des questionnaires, remplie par
   `sync-notion`, pour filtrer et ventiler côté Notion. Touche une base Notion et une Edge Function.
2. **Lecture française en base** : stocker la traduction (colonne `questionnaire_french` de `sessions` ou table
   dédiée) pour qu'elle soit la même pour toute l'équipe, dans l'export et dans Notion. Touche le schéma
   (migration par Lovable) ; sans elle, chaque navigateur relance l'appel.
3. Validation des 97 textes d'interface et des questions de l'admin en anglais : **à faire par Ulrich** ; d'ici là
   ils s'affichent en français.

**Non vérifié** : aucune écoute, aucun parcours réel en anglais, aucun appel au modèle, anglais non relu par un natif.

### Lot M8b — langue dans Notion et lecture française en base (9 décembre 2026)

Décisions d'Ulrich du 9 décembre : oui aux deux propositions de M8.

**Plan**
- **Schéma** : table neuve `questionnaire_french_readings` (une ligne par session : `session_id` → `sessions`,
  `locale` en/de/es, `entries` = `{ id du texte: { hash, fr } }`, auteur et dates). Lecture et écriture
  réservées aux membres admin (RLS `private.is_admin_member`, rôle `authenticated`). Additive : `sessions`, ses
  déclencheurs et ses politiques ne bougent pas. Empreinte (`sourceHash`) du texte d'origine : une réponse
  corrigée perd sa traduction, comme dans le cache navigateur de M8.
- **Notion** : propriété « Langue » (sélection Français, Anglais, Allemand, Espagnol) sur « Questionnaire AVA »
  (31d62322…), seule modification de la base. La traduction française ne crée **aucune colonne** : elle est
  ajoutée sous le texte d'origine dans les colonnes verbatim et « Avis global », marquée « Traduction française
  (aide de lecture) ».
- **Edge Function** : c'est `sync-questionnaire` (et non `sync-notion`, qui synchronise personnages et vidéos)
  qui écrit cette base. (1) Elle lit `sessions.locale` côté serveur et remplit « Langue » à chaque écriture : le
  site déjà publié en profite sans changement côté client. (2) Nouvelle action admin `french_reading`
  (`requireAdmin`) : relit en base la session et sa lecture française, vérifie les empreintes, puis met à jour la
  ligne Notion existante (Langue + verbatims). Elle ne crée jamais de ligne et n'appelle aucun modèle.
- **Client** : « Lire en français » (coût affiché avant, plafond inchangé) enregistre la lecture en base puis
  l'envoie à Notion ; l'admin et l'export Markdown lisent la base (le cache navigateur reste un secours si la
  table est illisible).
- **Retour arrière** : revenir au code précédent, redéployer `sync-questionnaire`, puis
  `DROP TABLE public.questionnaire_french_readings;` ; la colonne Notion « Langue » peut rester (vide pour les
  anciennes lignes) ou être retirée à la main.

**Fait** : PR #444, main `beecf65b`. Propriété Notion « Langue » ajoutée (Gamilab vérifié). Migration appliquée par
Lovable avec un droit `service_role` en plus (fichier du dépôt aligné), fonction redéployée et appel réel.
**Non vérifié** : « Langue » sur une vraie ligne, lecture française de bout en bout (aucun questionnaire hors
français en base), admin non publié.

### Exécution lot M6 (9 décembre 2026)

Branche `claude/multilingue-m6-videos`, code client seul. Aucune migration, aucune Edge Function, aucun réglage, aucun
appel au modèle, Notion et Base Caractères non touchés. Site publié sur `2e0f64eb` (M8b) au début du lot.

**Inventaire de ce qui est français dans le parcours vidéo** (en base le 9 décembre : 86 vidéos, dont 37 extraits,
31 parlés ; 0 traduction de portée `video`)

| Élément | Vu par le joueur | Lu par la sélection | Traité |
| --- | --- | --- | --- |
| Capsule « Une vidéo arrive », boutons du lecteur (plein écran, passer, tourner le téléphone) | Oui | — | Déjà au catalogue (M3) |
| Titres, Contexte, Description, Description IA | Non | Oui (sélecteurs et contrôle du mot commun) | **M6** : traduits par vidéo |
| Transcription d'un extrait parlé | Entendue en français (son du film) | Oui | **M6** pour la sélection ; sous-titres : M6b |
| Mots vides et mots vagues du contrôle du lien | — | Oui | **M6** : lexique `fr` (inchangé) et `en` |
| Contexte post-vidéo donné au personnage, bloc vidéos du Game Master | Non | Non (GM : choix par le sens) | Restent français (faits en français, §3.3) |
| Teaser d'introduction | Oui (image et son) | — | Une seule adresse, écrite dans le code : M6b |
| Cinématiques | Oui | — | Inchangées (§3.6) |

**Fait**
- **Textes vidéo traduits** : portée `video` de `translations_global` (permise depuis M3c, RLS inchangées) ;
  `entity_id` = id Notion de la vidéo (id de ligne à défaut), `field` = nom du texte + empreinte du français : un
  texte réécrit dans Notion perd sa traduction et réapparaît comme manquant (jamais de traduction qui décrit une autre
  scène). La synchro Notion n'écrit pas cette table : les traductions sont préservées sans changer `sync-notion`.
- **Lecture** (`src/services/locale/videoTexts.ts`) : une lecture par langue au début d'une session non française,
  jamais attendue ; texte manquant → français, signalé une fois (alerte en sandbox, erreur en production).
- **Sélection** : cinématique superposée et extraits reçoivent les vidéos traduites (candidats, classement par la
  question, mots spécifiques, sélection, contrôle du mot commun). L'id choisi revient à la ligne française : vidéo
  jouée, contexte post-vidéo du personnage, journal, admin et Notion inchangés. Le bloc vidéos du Game Master reste
  français.
- **Lexique** : `linkStopwords` et `vagueLinkWords` (français déplacé tel quel depuis `overlayVideoSelector.ts`,
  anglais ajouté) ; hors français, les deux listes s'additionnent.
- **Admin** Expérience › Langues › « Textes des vidéos » : choix de la vidéo, français à gauche, traduction à droite,
  Relu / Valider, brouillons LLM **par vidéo** (un appel, coût affiché et confirmé avant, plafond 0,05 $ inchangé).

**Preuves** : tests `videoTexts.test.ts` (français sans lecture ; traduction lue ; texte réécrit ignoré ; « tyre »
lié au texte traduit et pas au français « pneu » ; mots vides anglais jamais liés ; listes françaises identiques).
`test:quality` (3 086 tests), `test:delivery` (42), `test:e2e:prepush`.

**Effet en jeu à la livraison : aucun** tant qu'aucun texte vidéo n'est traduit et validé (0 en base). Coût pour
tout traduire, à confirmer dans l'admin vidéo par vidéo : quelques millièmes de dollar par vidéo.

**Proposé, non fait (lot M6b, accord d'Ulrich requis)**
1. **Sous-titres des extraits parlés** (31) : colonne `subtitle_tracks` (langue → adresse VTT) sur `video_triggers`,
   saisie dans l'admin Vidéos et préservée par `sync-notion` (Edge Function à modifier et redéployer), lue par le
   lecteur (`<track>` sur le `<video>` natif hls.js), aucune piste en français. Sources à décider : fichiers VTT
   rédigés depuis la transcription traduite (validée), hébergés où Ulrich l'indique (Gumlet ou stockage Lovable).
   Variante sans migration : piste stockée comme ligne `translations_global` (`field` `subtitle_track`), sans saisie
   dans l'admin Vidéos.
2. **Teaser par langue** : aujourd'hui une adresse Gumlet écrite dans `IndexPRD4.tsx`. Il faut une version anglaise
   du teaser (montage ou sous-titres incrustés) fournie par Ulrich, puis une adresse par langue (code ou réglage).
3. Traduction et validation des textes vidéo : **à faire par Ulrich** dans l'admin.

**Non vérifié** : aucun parcours anglais réel avec extrait, aucun appel au modèle, anglais non relu par un natif.

### Exécution lot M6b (9 décembre 2026)

Branche `claude/multilingue-m6b-sous-titres`, code client seul. Aucune migration, aucune Edge Function, aucun réglage,
aucun appel au modèle, Notion et Base Caractères non touchés. Site publié sur `2e0f64eb` (M8b) au début du lot.

**Décisions d'Ulrich (9 décembre)** : sous-titres **dans Gumlet**, pas dans la base ni le back-office (ni colonne
`subtitle_tracks`, ni lignes `translations_global`) ; l'application les génère à partir des transcriptions et
traductions validées, puis les envoie à Gumlet par l'API (idéal) ou les propose au téléchargement. Pas encore de teaser
anglais.

**Fait**
- Lecteur (`GumletVideoPlayer.tsx`, `src/services/locale/videoSubtitles.ts`) : piste de sous-titres du flux Gumlet dont
  la langue principale est celle de la session (`en-US` vaut `en`) ; hls.js (`subtitleTracks`, `subtitleTrack`,
  piste `DEFAULT` coupée en français) et HLS natif Safari/iOS (`textTracks`, `addtrack`). Français : aucune piste.
  Langue sans piste : vidéo sans sous-titres.
- Teaser (`src/services/locale/teaser.ts`) : adresse par langue ; seule la française existe, jouée pour les autres
  langues, signalé une fois (alerte en sandbox, erreur en production). Adresse française inchangée.

**Constats**
- `sync-notion` écrit `video_triggers` par un upsert limité à ses colonnes : une colonne ajoutée serait conservée sans
  modifier l'Edge Function (le plan disait l'inverse). Sans objet après la décision Gumlet.
- Manifeste du teaser lu le 9 décembre : une piste audio, aucune piste de sous-titres ; `access-control-allow-origin: *`.
- Documentation Gumlet ([pistes additionnelles](https://docs.gumlet.com/developers/vod-developers-section/additional-streams),
  [création d'asset](https://docs.gumlet.com/reference/tag/video-assets/post/video/assets)) : SRT ou WebVTT ;
  `additional_tracks` (adresse, `subtitle`, code BCP 47) et `generate_subtitles` (`audio_language`, jusqu'à quatre
  `subtitle_languages`) documentés **à la création** d'un asset. Ajout à un asset existant (`/subtitle/upload` vu dans
  un résultat de recherche) : **non confirmé** dans la référence lue. Rendu exact dans `main.m3u8` : non vérifié.
- Les transcriptions en base sont du texte **sans horodatage** : un SRT/VTT a besoin des temps. Sources possibles :
  sous-titres générés par Gumlet depuis l'audio, ou transcription horodatée par le STT.

**Preuves** : `videoSubtitles.test.ts` (aucune piste en français même `DEFAULT` ; `en-US` choisi en anglais ; langue
sans piste ; pistes natives `metadata` ignorées ; adresse française du teaser identique ; repli signalé une fois).

**Non vérifié** : aucune vidéo Gumlet d'Ava n'a encore de piste de sous-titres, donc aucun affichage réel observé ;
rendu Safari/iOS non testé sur appareil.

**Proposé, non fait (lot M6c, accord d'Ulrich requis)**
1. Vérifier sur une vidéo test (dashboard Gumlet) : ajout d'un SRT anglais, présence dans `main.m3u8`, affichage dans
   Ava en session anglaise.
2. Génération : SRT/VTT par extrait parlé et par langue, depuis les temps (Gumlet ou STT horodaté) et la traduction
   validée de la transcription (M6) ; bouton « Télécharger » dans l'admin, sans stocker le texte.
3. Envoi : Edge Function avec clé API Gumlet en secret (accord, secret et redéploiement), si l'API d'ajout à un asset
   existant est confirmée ; sinon téléchargement puis ajout manuel dans Gumlet.

### Exécution lot M7 (9 décembre 2026)

Branche `claude/multilingue-m7-avatars`, code client et un fichier partagé Edge sans changement de comportement.
Aucune migration, aucun redéploiement, aucun réglage modifié, aucun appel au modèle ni minute d'avatar ; Notion et Base
Caractères non touchés. Site publié sur `2e0f64eb` (M8b) au début du lot.

**Fait**
- Réglage : bloc `avatar` dans `ava_locale_services[langue]` (aucune migration, même clé `admin_settings`), lu par
  `src/services/locale/avatars.ts` : service vidéo de la langue (`provider`, vide = appareil puis global) et voix HeyGen
  et Anam par personnage (Max, Emma) dans la langue. Vide par défaut : tout hérite.
- Résolution (`applyLocaleAvatar`, appelée par `resolveCallVideo` après appareil et lien personnage) : le service de la
  langue remplace celui de l'appareil pour un appel **sans** lien personnage ; un lien garde son service (il désigne un
  visage). Code envoyé : français = réglage du fournisseur (inchangé) ; autre langue = son code (HeyGen `language`,
  Anam `languageCode`, Tavus `languages: [code]`). Un appel en voix seule reste en voix seule.
- **Repli vocal documenté** (`voice: "fallback"`, console et ligne « Joué ») : HeyGen et Anam sans voix de la langue
  gardent la voix du personnage, qui lit avec le code reçu (voix multilingue : la langue ; monolingue : son accent) ;
  voix PAL de Tavus et persona Nuance (aucun paramètre de langue) parlent avec leur voix. Tavus en voix Ava et
  LemonSlice jouent la voix Ava de la langue (M2) : pas de repli.
- Appel (`IndexPRD4.tsx`) : langue de session passée à la résolution ; événement `prd4_session_started` complété de
  `locale` et `avatar_locale_voice`. Enregistrement des réglages effectifs : inchangé en français, décrit avec les
  services de la langue sinon.
- Synchro : `avatar_av_sync` portait déjà `locale` et `device_class` (M1). Agrégat par langue
  (`summarizeAvatarSyncByLocale`) et panneau Expérience › Langues « Synchro labiale par langue (Anam) » : sessions,
  répliques mesurées, écart et étendue médians, part dans ±80 ms (repère de comparaison, pas un seuil de perception),
  corrections, appareils.
- Admin : volet « Services par langue », section « Avatar vidéo » (service de la langue, voix HeyGen et Anam de Max et
  Emma), avec le texte du repli.
- Garde : les deux dernières exceptions de `noHardcodedLocale.test.ts` retirées ; la liste est vide. `"fr"` des avatars
  remplacé par `DEFAULT_LOCALE` ; noms de langue Tavus hérités déplacés dans `_shared/locales.ts`
  (`LEGACY_LANGUAGE_NAME_CODES`).

**Preuves** : `src/services/locale/avatars.test.ts` (pour chaque fournisseur, en français, réglages et corps de requête
HeyGen, Anam et Tavus égaux à ceux construits sans langue, codes `fr` conservés ; codes `en`/`de` ; voix de la langue ;
replis ; service de langue jamais au-dessus d'un lien ; voix seule inchangée ; résumé admin) et
`avatarSyncByLocale.test.ts`.

**Edge** : `supabase/functions/_shared/streamingAvatarRequest.ts` importe désormais `./locales.ts` ; valeurs
identiques (`"fr"` → `DEFAULT_LOCALE = "fr"`). Aucun redéploiement nécessaire : le code en ligne se comporte de même ;
le prochain redéploiement de `streaming-avatar-session` l'emportera.

**Non vérifié** : aucun appel avatar réel en anglais ou allemand (aucune minute engagée) ; voix HeyGen/Anam EN et DE
non choisies (décision d'Ulrich) ; synchro labiale EN/DE sur ordinateur et iPad (recette humaine) ; comportement réel
de HeyGen et Anam avec une voix française et un code `en`/`de`.

**Non fait (hors périmètre ou à décider)** : service avatar par appareil × langue (la langue seule suffit pour la
recette) ; voix PAL Tavus et persona Nuance par langue (réglées chez le fournisseur) ; ventilation par langue des
autres mesures avatar (latence, pannes).

### Exécution lot M10 (9 décembre 2026)

Partie technique de l'ouverture anglaise. Code client, tests et documentation ; aucune migration, Edge Function,
réglage, traduction, appel au modèle ni minute d'avatar ; Notion et Base Caractères non touchés.

- **Inventaire** en lecture seule : [inventaire_ouverture_anglaise_m10.md](inventaire_ouverture_anglaise_m10.md).
  Constat principal : anglais « Publique » en production depuis M3c, alors que `publicationCheck` refuserait ce
  passage aujourd'hui (97 textes `voiceQuestionnaire.*` / `voiceReview.*` ajoutés par M8, en brouillon, affichés en
  français en production). La porte ne s'applique qu'au changement de statut.
- **Supervision par langue** : `src/services/alertsByLocale.ts` attribue chaque erreur voix, tour, latence et appel
  de modèle à une langue (métadonnée `locale` de l'événement, sinon `sessions.locale`, sinon « Inconnue », jamais
  le français par défaut) ; Admin › Alertes a un filtre « Langue » appliqué à toutes les cartes et listes et un
  tableau par langue avec les pannes par fournisseur. Sessions lues sans `locale` si la colonne est illisible.
- **E2E** : « langue M10 » dans `tests/e2e/prd4-happy-path.spec.ts`, parcours anglais complet avec un échange à la
  voix ; le parcours français et ses tests restent la référence, inchangés.
- **Juge** : `formatNativeLanguageReport` nomme le code de langue et le corpus, ajoute une ligne Total et la part
  native ; `npm run eval:language` simulé (gratuit) seulement. Corpus allemand : M9.

**Non vérifié** : aucun appel réel en anglais, aucune écoute, aucune lecture Gumlet des pistes ; concordance des 12
questions traduites avec les questions réglées par environnement ; Admin › Alertes vu seulement par les tests
unitaires (aucune donnée anglaise en production sur 30 jours).

**Reste humain pour l'anglais** : relire et valider 97 + 12 + 1 textes, choisir les voix EN, teaser et sous-titres,
recette native, et décider du statut de l'anglais en production d'ici là. Lot suivant proposé :
[M10b](prompt_reprise_multilingue_lot_m10b.md) (fait, section suivante).

### Exécution lot M10b (9 décembre 2026)

Porte de publication tenue dans le temps. Code client, tests et documentation ; aucune migration, Edge Function,
réglage, traduction, appel au modèle ni changement de statut ; Notion et Base Caractères non touchés.

- **Bilan par portée** (`src/services/locale/publicationGate.ts`, sources lues par
  `src/services/publicationGateSources.ts`) : écrans (catalogue, même calcul que `publicationCheck`), répliques
  scriptées (Max et Emma, comme le panneau M4), questions réglées dans l'environnement actif (M8), textes vidéo
  (M6) ; validés, relus, brouillons, périmés, manquants, et la liste des textes en cause. Une portée illisible est
  dite « illisible », jamais « conforme ». Remplace le relevé manuel de l'inventaire M10.
- **Écart signalé** : Expérience › Langues affiche, pour chaque langue « Publique » de l'environnement dont la porte
  échouerait aujourd'hui, un avertissement avec le nombre et la liste des textes en cause, plus les portées non
  bloquantes en écart. Le statut n'est jamais changé. Nouveau panneau « Porte de publication — bilan par portée »
  (langue au choix, bouton Recalculer).
- **Alerte** : le même avertissement en tête d'Admin › Alertes pour l'environnement actif.
- **Blocage inchangé** : seuls les écrans refusent « Publique » (`BLOCKING_GATE_SCOPES = ["ui"]`), en attendant la
  décision ci-dessous.

Lu en local le 9 décembre (sandbox-ulrich, anglais, traductions communes) : écrans 323 dont 226 validés et
97 brouillons ; répliques 23 dont 21 validées, 1 brouillon, 1 manquante ; questions 12 brouillons ; textes vidéo
216 manquants. Avertissement non affiché sur sandbox-ulrich (anglais « Sandbox ») ; en production il s'affiche tant
que les 97 textes restent en brouillon (vu par les tests, pas à l'écran de production).

**Décision attendue d'Ulrich** : quelles portées doivent refuser « Publique » ?
(a) écrans seuls (aujourd'hui) ; (b) écrans + questions du questionnaire ; (c) écrans + questions + répliques
scriptées ; (d) les quatre, textes vidéo compris (216 textes à traduire avant toute ouverture). Le blocage élargi
se code au lot [M10c](prompt_reprise_multilingue_lot_m10c.md), après sa réponse. *Sans objet depuis le lot M10c
réalisé (tout l'anglais validé, section suivante).*

### Exécution lot M10c (9 décembre 2026) — anglais prêt pour les testeurs

**Décision d'Ulrich (9 décembre)** : tout l'anglais généré est validé d'un coup, sans relecture une à une ; les
testeurs diront en conditions réelles ce qui est à corriger. La question des portées bloquantes devient sans objet
(les quatre portées sont validées) : le blocage reste sur les écrans seuls. L'anglais peut ne pas être public en
production ; son statut n'a pas été changé (toujours « Publique » en production, « Sandbox » ailleurs).

- **Page Langues compactée** : statut des langues en tête, puis sept sections repliables (porte et validation,
  écrans, répliques, questions, textes vidéo, services, synchro labiale) avec leur état en anglais dans l'en-tête ;
  le contenu reste monté (saisies non enregistrées gardées).
- **Terminer une langue en deux clics** (panneau Porte de publication, `src/services/finishLanguage.ts`) :
  « Brouillons des textes manquants » (toutes portées, appels groupés sous la borne de proxy-llm, coût estimé
  affiché et confirmé) puis « Tout valider » (brouillons et relus à jour, toutes portées, statuts relus en base ;
  un texte périmé est laissé). Chaque panneau relit la base après l'action.
- **Données, 9 décembre après-midi, par Ulrich via l'agent** (session admin locale, sandbox-ulrich) : 217 brouillons
  LLM (1 réplique, 216 textes vidéo ; coût estimé 0,04 $), puis **327 traductions validées**. Relu dans les cinq
  environnements : écrans 323/323, répliques 23/23, questions 12/12 (sandbox-ulrich) et 6/6 (autres), textes vidéo
  216/216. Aucun écart « Publique » en production.

**Ce qui ne bloque pas les testeurs anglais mais reste à juger à l'écoute** : voix EN de Max et Emma non choisies
(TTS et avatars parlent anglais avec la voix du personnage) ; dictionnaire STT des noms propres vide ; teaser et
sous-titres français ; aucune traduction relue par un natif. Prochain lot : [M9a, allemand prêt pour les
testeurs](prompt_reprise_multilingue_lot_m9a.md) ; partie code faite, voir ci-dessous.

### Exécution lot M9a, partie code (9 décembre 2026) — règles du moteur en allemand

**Décisions attendues d'Ulrich** (laissées vides dans le prompt du lot) : validation en bloc de l'allemand (oui / non)
et registre allemand. Conformément au prompt, **seule la partie code est faite** : aucun brouillon généré, aucun texte
validé, aucun coût engagé.

- **Lexique allemand** `src/services/lexicon/de.ts`, branché dans `getLexicon` : demande de récit, suite, acceptation,
  refus, gravité (sur la phrase repliée : « Türklinke » → « turklinke »), identité revendiquée ou interrompue, nom du
  joueur, présentation retenue, au revoir (ajoutés à la liste réglable), fin de phrase hésitante, abréviations et
  dates (« z. B. », « am 3. Dezember »), questions de satisfaction, phrase adressée, questions sans extrait, récit au
  passé. **Les deux registres sont lus** (« du » et « Sie ») : la décision de registre ne change donc pas le lexique,
  seulement les textes générés. « Sie » se lit en respectant la casse ; suivi d'un verbe à la 3ᵉ personne du
  singulier (« Sie war… »), c'est « elle ».
- **Propre à l'allemand** : pronoms et particules verbales finissent des phrases complètes (« Das weiß ich »,
  « Hör auf ») : ils ne comptent pas comme hésitation. « Ich bin Emma begegnet » n'est pas une usurpation ;
  « bis dann » et « ich melde mich » ne sont pas des au revoir (ils ouvrent des phrases ordinaires).
- **Corpus** `de.corpus.test.ts` : phrases à attraper et phrases ordinaires à laisser, pour chaque règle, lues par les mêmes fonctions qu'en direct.
- **Français et anglais inchangés** : tous les tests existants verts ; **une seule assertion modifiée**,
  dans `en.corpus.test.ts` : elle vérifiait que l'allemand gardait les règles françaises, elle vérifie maintenant
  l'espagnol (seule langue encore sans lexique).
- **Constat sur le registre français** (catalogue, 74 textes concernés) : les écrans du parcours **tutoient**
  (38 : accueil, briefing, film, appel, questionnaire écrit, confidentialité), le questionnaire à la voix et sa relecture
  **vouvoient** (33), la page de remerciement mélange (1 tu, 2 vous) ; les personnages suivent leur fiche (contrat de
  langue M4). « Suivre le français » donnerait donc « du » sur le parcours et « Sie » au questionnaire à la voix.

**Ce qui bloque encore des testeurs allemands dans les sandboxes** (selon les lots M2–M10c, non relu en base dans ce
lot) : aucun texte allemand validé, donc **écrans, répliques scriptées, questions et textes vidéo en français**
alors que Max et Emma répondent en allemand (contrat M4) — c'est le point 2 du lot ; voix DE de Max et Emma non
choisies (la voix du personnage lit l'allemand, accent non jugé) ; STT Gamilab français seulement (repli Deepgram),
dictionnaire des noms propres vide ; teaser français (repli signalé), aucune piste de sous-titres allemande dans
Gumlet ; aucun natif n'a relu le lexique ni les textes. **Statut de l'allemand non changé** (« Sandbox » partout).

**Message aux testeurs (brouillon, à envoyer par Ulrich une fois les textes validés)** :

> Bonjour, Ava peut maintenant se jouer en allemand dans votre sandbox. Ouvrez votre lien habituel et choisissez
> « Deutsch » à l'accueil (ou ajoutez `?lang=de` au lien). Tout le parcours devrait être en allemand : écrans, appels
> avec Max et Emma, questionnaire. Les textes ont été traduits automatiquement et validés en bloc : signalez tout ce
> qui sonne faux (traduction, tutoiement ou vouvoiement, voix, accent, mots mal compris par la reconnaissance vocale),
> avec l'heure et l'écran. Le teaser et les extraits restent en français, sans sous-titres allemands pour l'instant.
> Une session en français ou en anglais ne change pas.

### Exécution lot M9a, suite (9 décembre 2026) — textes allemands pour les testeurs

**Décisions d'Ulrich (9 décembre)** : validation en bloc de l'allemand = oui ; registre = « suivre le français »
(« du » sur le parcours, « Sie » au questionnaire à la voix et à sa relecture).

- **Registre transmis aux brouillons** (`REGISTER_RULES` dans `src/services/locale/translationDrafts.ts`, code client) :
  pour l'allemand, les consignes des écrans, des répliques et des questions disent « tu » → « du », « vous » à une
  personne → « Sie », texte sans adresse neutre. Sans cette règle, la consigne des écrans demandait un ton
  « informel » partout. **Anglais inchangé** (consignes identiques, test à l'appui) ; textes vidéo sans règle (ils
  ne s'adressent à personne).
- **Constat avant génération** : 348 brouillons allemands existaient déjà (323 écrans, 11 répliques, 12 questions,
  2 textes vidéo), d'un lot antérieur. **Les 323 écrans tutoyaient tous**, y compris les 36 textes au vouvoiement
  (questionnaire à la voix, relecture, remerciement, avis à l'administrateur). Questions et répliques étaient déjà
  au « Sie », comme le français.
- **Données, 9 décembre au soir, par l'agent** (session admin locale, sandbox-ulrich, code du lot) :
  « Brouillons des textes manquants » : **226 brouillons** (12 répliques, 214 textes vidéo ; 13 appels, coût estimé
  0,04 $) ; **36 écrans régénérés au « Sie »** avec la nouvelle consigne (1 appel, estimé < 0,01 $) ; 5 retouches
  à la main (adresse d'exemple « ihre@email.com » au lieu de « votre@email.com », guillemets allemands „…“) ;
  puis « Tout valider » : **574 traductions validées** (538, puis les 36 réécrites, écartées du premier passage
  parce que le bilan affiché datait d'avant leur réécriture).
- **Relu dans les cinq environnements** (allemand) : écrans 323/323, répliques 23/23, questions 12/12
  (sandbox-ulrich) et 6/6 (production, Romed, Benoît, Julien), textes vidéo 216/216 ; porte franchie partout.
  Anglais inchangé (tout validé). **Statut de l'allemand non changé** : « Sandbox » partout, production comprise.
- **Relecture du registre** : parcours au « du » (« Du bist freiwillig engagiert. », « Deine Rolle: da sein. »),
  questionnaire à la voix au « Sie » (« Antworten Sie frei laut… », « Welche Bewertung würden Sie… »), questions
  au « Sie », répliques de Max et Emma au « Sie » comme leurs répliques françaises. Remerciement : titre et texte
  au « Sie », rappel newsletter au « du » (comme le français). Un nom de bouton d'administration reste en français
  dans l'avis à l'administrateur (« Tester moi-même », libellé réel du back-office).

**Ce qui bloque encore, non réglé dans ce lot** : voix DE de Max et Emma non choisies (la voix du personnage lit
l'allemand, accent non jugé) ; STT Gamilab français seulement (repli Deepgram), dictionnaire des noms propres vide ;
teaser français (repli signalé) et aucune piste de sous-titres allemande dans Gumlet ; aucun natif n'a relu ni le
lexique ni les textes ; parcours allemand complet pas encore joué de bout en bout (lot suivant).

**Message aux testeurs (prêt à envoyer par Ulrich)** :

> Bonjour, Ava peut maintenant se jouer en allemand dans votre sandbox. Ouvrez votre lien habituel et choisissez
> « Deutsch » à l'accueil (ou ajoutez `?lang=de` au lien). Tout le parcours est en allemand : écrans, appels
> avec Max et Emma, questionnaire. Le parcours vous tutoie (« du »), le questionnaire à la voix vous vouvoie
> (« Sie »), comme en français. Les textes ont été traduits automatiquement et validés en bloc : signalez tout ce
> qui sonne faux (traduction, tutoiement ou vouvoiement, voix, accent, mots mal compris par la reconnaissance
> vocale), avec l'heure et l'écran. Le teaser et les extraits restent en français, sans sous-titres allemands pour
> l'instant. Une session en français ou en anglais ne change pas.

Prochain lot : [M9b, parcours allemand vérifié de bout en bout](prompt_reprise_multilingue_lot_m9b.md).

### Exécution lot M9b (9 décembre 2026) — parcours allemand vérifié de bout en bout

Code de test, documentation et un essai payant de 0,15 $ ; aucune migration, Edge Function, réglage, traduction,
changement de statut ni minute d'avatar ; Notion et Base Caractères non touchés.

- **E2E** « langue M9b » (`tests/e2e/prd4-happy-path.spec.ts`) : accueil → film → choix → appel avec un échange à la
  voix → questionnaire à la voix (6 questions, micro ouvert) → relecture → remerciement → retour à l'accueil. Textes
  marqués « DE-du » (parcours) et « DE-Sie » (questionnaire à la voix et relecture) ; chaque écran vérifié sans ligne
  non marquée (seuls les noms des personnages et le sélecteur de langue restent tels quels) ; STT `language=de`, TTS
  `de`, réplique d'accueil allemande, session `locale: de`, réponses enregistrées. Parcours anglais (M10) et français inchangés.
- **Essai simulé** `npm run eval:language` en allemand sur sandbox-ulrich (nouveau corpus
  `languageCorpus.de.json`, 20 échanges, coût annoncé 0,30 $, constaté **0,15 $**) : [rapport](eval/langue_de_20261209.md).
  Max 80 % natif ; **Emma 10 %** (calques, style écrit) ; aucune réponse en français. Note du juge, non celle d'un natif.
- **Inventaire** en lecture seule : [inventaire_services_allemands_m9b.md](inventaire_services_allemands_m9b.md).
  Services allemands vides dans les cinq environnements ; propositions de voix, STT et dictionnaire **non saisies**.
  Registre relu en base : conforme au français ; un défaut noté non corrigé (« Start und deine Rolle »).

**Non vérifié** : aucun appel réel en allemand, aucune écoute, aucun natif. Site publié sur `d67788e1` (relu).
Lot suivant : [M9c, allemand à l'écoute](prompt_reprise_multilingue_lot_m9c.md).

### Audit des trois langues — 31 décembre 2026

Quatre personnages joués dans les trois langues, écrans vérifiés avec les vrais textes. Corrigé : Léo muet, seuil des souvenirs hors
français, « Leo » sans accent, mots français restants, 43 textes sans traduction. Mesures, limites et décisions attendues :
[constat](constat_trois_langues_20261231.md).

## 5. Chantiers à venir déjà pris en compte

Lecture des 47 tâches ouvertes de la base Tâches Storygami, idées comprises (12 novembre).

| Tâche | Conséquence pour l'architecture |
| --- | --- |
| Dialogues moins écrits, rumination, parole sous le choc | La rugosité vit dans les champs de voix par langue ; le lot R (bloqué) s'écrira une fois en français puis s'adaptera, sans toucher au code |
| LLM juge (J1–J3), Core de Julien | Corpus et critère par langue ; la langue est un paramètre explicite du contrat de jeu, pas un état global, pour rester portable vers le Core |
| Hors Lovable Cloud (Coolify, Supabase autogéré) | Tables et SQL standards, aucun service de traduction propre à la plateforme |
| Avatars photoréalistes (Tavus prioritaire), Ava et Léo | Réglages par personnage × langue, sans liste de personnages en dur |
| Raccrochage par le GM, rappel sortant par Max | Dernières répliques et messages passent par `translations` (`scripted`) |
| Parcours d'appel après le film à Soleure (QR, smartphone) | Un QR par langue (`?lang=`), sans sélecteur |
| Supervision des incidents en festival | Alertes et pannes fournisseur ventilées par langue ; repli par langue |
| Extraits « film pas vu », 50 cinématiques | Sous-titres par piste ; cinématiques sans voix |
| Tests utilisateurs, base de tests | Langue sur la session et dans les exports Notion |
| Tableau de bord post-expérience, partage d'un extrait | Textes par le catalogue ; langue portée par la session |
| Chunking RAG, contexte spatial des scènes | Travail sur la seule source française : l'hybride évite de le refaire par langue |
| Triggers narratifs du GM | Thèmes décrits au sens (déjà le cas depuis le lot 3 vidéos), pas par mots-clés français |
| Landing page, making-of, teaser de communication | Hors application ; même convention de codes de langue |

## 6. Risques et points à vérifier

- **Qualité native non garantie par construction** : la tâche demande de ne rien promettre
  avant validation par langue. Seule la recette native (M9, M10) ouvre une langue.
- Capacités par langue à vérifier sur documentation et essais réels au lot M2, pas supposées :
  modèles ElevenLabs v3/v4, Gradium, Fish, Inworld, Cartesia (émotion en anglais seulement dans
  notre code), Deepgram, AssemblyAI, Gamilab STT (activation en production à valider avec
  Nicolas Goy), voix Anam et HeyGen.
- Noms propres français prononcés et reconnus en allemand et en anglais (Léo, Protogyne, Agotha).
- Latence : la reformulation traduit en plus de reformuler ; à mesurer par langue.
- Mélange de langues dans le prompt (faits français, voix étrangère) : mots français qui
  fuient ; c'est ce que mesure le critère `native_language`.
- Dérive : une fiche modifiée dans Notion périme ses traductions ; sans relecteur disponible,
  la langue reste sur l'ancienne version.
- Triple coût de recette : chaque changement de jeu se réécoute dans trois langues.

## 7. Budget : postes à chiffrer (dossier Cinéforom)

Aucun montant n'est avancé ici ; le lot M2 fournit les mesures.

- Initial : relecteurs natifs DE et EN (interface, voix des personnages, corpus du juge),
  voix (clonage multilingue ou comédiens par langue), vidéo d'introduction et teaser par langue,
  sous-titres des extraits, recettes natives.
- Récurrent : STT, TTS et avatar par minute et par langue, appels LLM de brouillon et de
  traduction d'analyse, relecture à chaque changement éditorial, passages du juge par langue.

## 8. Questions encore ouvertes (non bloquantes pour M1)

1. Qui sont les relecteurs natifs allemand et anglais, et quand sont-ils disponibles ?
2. Allemand : tutoiement (« du ») confirmé pour le bénévole et les personnages ?
3. Titre de l'expérience par langue (« Où est Ava ? »).
4. Les comédiens du film peuvent-ils enregistrer des échantillons dans chaque langue ?
5. Qui produit les fichiers de sous-titres et les introductions par langue, pour quelle date ?
6. Stations de Soleure : une langue par iPad ou sélecteur sur chaque station ?
7. Ava et Léo entrent-ils dans le périmètre avant Soleure ?

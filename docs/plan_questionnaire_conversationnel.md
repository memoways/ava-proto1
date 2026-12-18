# Plan — Questionnaire conversationnel de fin d'expérience

Mise à jour : 8 novembre 2026. Tâche Notion (Gamilab) :
https://app.notion.com/p/3db62322e59580d6a482f195c6df5bb1. Base cible : « Questionnaire AVA »
(`31d62322e595804795cbca5bf679d053`, data source `collection://31d62322-e595-8036-af64-000b1236aaf2`).

## But

Remplacer le formulaire PRD4 (10 curseurs) par un échange court, à la voix, qui :

- comprend ce qui fonctionne et ce qui ne fonctionne pas, et pourquoi ;
- s'adapte à l'appareil et à l'usage réel de la session ;
- explore 5 dimensions, recueille du qualitatif, puis une note 1–5 confirmée par dimension, pour un radar ;
- se termine par une validation humaine de la synthèse avant tout enregistrement définitif ;
- reste lisible et utilisable au pouce sur smartphone, au toucher sur tablette, au clavier/souris sur desktop.

## Décisions d'Ulrich (8 novembre 2026)

1. **Voix d'entrée seulement.** La personne répond à la voix (saisie au clavier toujours possible). Questions et
   relances sont **affichées**, jamais lues : aucune voix de sortie, aucun TTS dans ce parcours.
2. **Dimensions de Notion** : fluidité, intérêt, immersion, crédibilité des personnages, engagement émotionnel. Le rôle
   de bénévole, « ce qui marche / ne marche pas » et les projections AVA sont explorés par les relances.
3. **Ne jamais demander ce que la session connaît déjà.** Film vu / pas vu / rappel (`state.hasSeenFilm`, choisi au
   démarrage), personnages appelés et passages Max ↔ Emma, durée, nombre de tours, latences, erreurs micro, appareil
   et mode d'appel (vidéo avatar ou appel vocal) sont **repris des données de session**, pas posés. On ne pose que ce
   qui ne peut pas être inféré de l'usage. Les choix rapides PRD4 (film, personnage suivant, durée ressentie) ne sont
   pas reconduits comme questions séparées.
4. **Conservation** : transcription des réponses et synthèse validée. L'audio n'est jamais stocké.
5. **Radar** montré au participant dans la validation finale, et radar agrégé dans l'admin (filtrable par appareil).

## Règles de conduite (reprises de Notion, non négociables)

- Qualitatif d'abord : chaque dimension s'ouvre par une question ouverte ; la note arrive après, comme confirmation.
- Une question à la fois, **une seule relance maximum par dimension**, 2 à 3 minutes au total ; repère « X/5 ».
- La relance sert seulement à lever une réponse incomplète ou une contradiction ; elle ne complète jamais à la place
  de la personne et ne suggère pas de réponse.
- Une note n'est jamais déduite en silence : une note proposée à partir des propos (« je dirais 4 ») est affichée et
  confirmée ; sinon la personne touche une pastille 1–5 ou choisit « je préfère ne pas noter ».
- « Non évalué » (`null`) est distinct de toute note ; jamais de valeur par défaut (le formulaire PRD4 pré-réglait 3).
- Aucune avance automatique avant validation ; transcript visible pendant la relance ; pas de densité excessive mobile.

## Questions par dimension (texte de base, ajusté au contexte de session)

| Dimension | Question ouverte | Contexte de session utilisé (jamais demandé) |
|---|---|---|
| Fluidité | Déroulé : qu'est-ce qui a bien fonctionné, qu'est-ce qui a accroché, et pourquoi ? | appareil, mode d'appel (avatar / voix seule), latences, erreurs micro, mains libres |
| Intérêt | À quel moment l'envie de continuer était la plus forte, et quand l'attention est-elle retombée ? | durée, nombre de tours, raison de fin |
| Immersion | À quel moment l'expérience a cessé d'être un test pour devenir une histoire, et qu'est-ce qui l'a cassée ? | film vu / pas vu / rappel, teaser vu ou passé, cinématiques déclenchées |
| Crédibilité des personnages | Qu'est-ce qui a rendu {personnages appelés} crédibles, ou au contraire faux ? | personnages appelés, passage Max ↔ Emma |
| Engagement émotionnel | Qu'est-ce que tu as ressenti, et à quel moment ? | rôle de bénévole et posture de départ |

Adaptation à l'appareil : sur smartphone (appel vocal sans avatar), la relance de fluidité peut viser la voix seule ;
sur tablette/desktop (avatar vidéo), la synchronisation et la présence de l'avatar. Le texte de la question reste
neutre : le contexte oriente la relance, il n'oriente pas la réponse (« on a mesuré des latences » est interdit).

## Données

Nouveau format dans `sessions.questionnaire_responses`, `version: "conversational-v1"` ; les réponses `prd4` et
antérieures restent lues telles quelles et ne sont jamais réécrites.

```ts
type DimensionKey = "fluidity" | "interest" | "immersion" | "character_credibility" | "emotional_engagement";
interface DimensionAnswer {
  question: string;            // texte affiché
  answer: string;              // transcription validée
  follow_up: { question: string; answer: string } | null;
  score: 1 | 2 | 3 | 4 | 5 | null; // null = non évalué
  score_source: "touch" | "voice_confirmed" | null;
  score_comment: string | null;
}
interface QuestionnaireConversationalData {
  version: "conversational-v1";
  dimensions: Record<DimensionKey, DimensionAnswer>;
  summary: { text: string; edited_by_user: boolean; validated_at: string };
  consent: { transcript_storage: true; contact_email?: string; opt_in_updates: boolean; opt_in_feedback: boolean };
  session_context: { /* repris de la session : film, personnages, durée, tours, latences, appareil, mode d'appel */ };
}
```

Notion : ajout de colonnes, **aucune colonne existante renommée ni vidée**. Préfixe « Conv » : 5 notes (`Conv Fluidité`,
`Conv Intérêt`, `Conv Immersion`, `Conv Crédibilité`, `Conv Engagement`, number, vide = non évalué), 5 verbatims
(texte), `Conv Synthèse`, `Conv Version`, `Conv Appareil`, `Conv Mode appel`. Le contexte déjà couvert par les
colonnes PRD4 techniques (film, personnage actif, durée, tours, latences) réutilise ces colonnes. `sync-questionnaire`
garde ses branches legacy et PRD4 et gagne une branche `conversational-v1`.

## Lots

1. **Modèle, contexte de session et stockage** — types, construction du `session_context` depuis l'état et la base
   (personnages réellement appelés, appareil, mode d'appel), sauvegarde, branche `conversational-v1` de
   `sync-questionnaire`, colonnes Notion « Conv », tests unitaires (non évalué ≠ 0, legacy intact). Aucun écran.
2. **Parcours vocal** — écran `ConversationalQuestionnaire` derrière un réglage admin (repli sur PRD4) ; saisie par la
   façade `src/services/stt` seule ; texte affiché au fil de la parole ; relance unique générée par `proxy-llm` avec
   le contexte de session (prompt éditorial dans Notion, défaut dans `settingsService.ts`) ; note confirmée.
3. **Validation finale et radar** — synthèse par dimension éditable, radar 5 axes avec dimensions non évaluées à
   part, consentement/email, « Valider et envoyer » ; radar agrégé et verbatims dans l'admin Questionnaires, filtre
   appareil.
4. **Appareils et recette** — smartphone (une question par écran, micro en bas, 44 px, radar compact), tablette
   (`touchFirst`), desktop (question et transcript côte à côte) ; E2E `@iphone` / `@ipad` ; recette humaine.

## Exécution lot 1 (8 novembre 2026)

- **Source fiable des personnages et passages** : le journal `conversationRef` (celui que `endPRD4Session` écrit dans
  `sessions.conversation_log`). Un personnage est « appelé » s'il a une réplique non vide (`role` `max`/`emma`) ; un
  passage est un changement de locuteur entre deux répliques, `returning` si le personnage avait déjà parlé. Plus
  fiable que `voice_turn_events` (télémétrie, absente si l'outbox échoue) et que `handoffCountRef` (compte les offres).
- **Mode d'appel** : `callModeRef` dans `IndexPRD4` (mode résolu par `resolveCallOutputMode` au décrochage, repli
  avatar → voix marqué par `activateTTSFallback`). Appareil : `getDeviceClass()`. Film : `state.hasSeenFilm`
  (`rappel` = vu, comme `experienceFrame`).
- **Code** : types dans `src/types/index.ts` ; `src/services/conversationalQuestionnaire.ts` (pur) ;
  `saveConversationalQuestionnaire` / `syncConversationalQuestionnaireToNotion` dans `src/services/prd4Questionnaire.ts`
  (écriture seulement si `questionnaire_responses` est vide) ; mapping Notion extrait tel quel dans
  `supabase/functions/_shared/questionnaireNotionProps.ts` + branche `conversational-v1`.
- **Notion** (data source `collection://31d62322-e595-8036-af64-000b1236aaf2`, ajout seul, schéma relu après écriture) :
  `Conv Fluidité`, `Conv Intérêt`, `Conv Immersion`, `Conv Crédibilité`, `Conv Engagement` (number, vide = non évalué),
  cinq `… verbatim` (texte : réponse, relance, commentaire de note), `Conv Synthèse`, `Conv Version`, `Conv Appareil`,
  `Conv Mode appel` (Avatar vidéo / Voix seule / Avatar puis voix (repli)), plus `Conv Personnages appelés`
  (multi-select) et `Conv Passages` (number), que les colonnes PRD4 ne couvraient pas. Le contexte connu va dans les
  colonnes PRD4 techniques (film, teaser, personnage de départ, durée, tours, latences, erreurs micro, raison de fin,
  rôle JSON, transcript) ; email et opt-ins réutilisent les canaux PRD4.
- **Pas de migration SQL** : le jsonb suffit. Lecture admin/export inchangée (le rendu dédié arrive au lot 3).
- Redéploiement de `sync-questionnaire` : par Lovable après la fusion.

## Exécution lot 2 (8 novembre 2026)

- **Réglage** : `GameplaySettings.QUESTIONNAIRE_MODE` (`"prd4"` | `"conversational"`, défaut `"prd4"`, toute autre valeur
  → PRD4 via `normalizeQuestionnaireMode`), interrupteur « Questionnaire conversationnel (à la voix) » dans l'onglet
  Game Master, actif seulement si le questionnaire final est affiché. `IndexPRD4` lit le mode avec `SHOW_QUESTIONNAIRE` ;
  `handleEndContinue` et le formulaire PRD4 sont inchangés.
- **Parcours** : machine à états pure `src/services/conversationalQuestionnaireFlow.ts` (réponse → relance éventuelle
  → note → dimension suivante, `review` à la fin) ; aucune étape n'avance seule. Une relance au plus par dimension
  (`followUpRequested`). `detectSpokenScore` repère « je dirais 4 », « 3 sur 5 », « je mettrais cinq » ; la note est
  seulement proposée, `voice_confirmed` uniquement si la personne confirme la note entendue, sinon `touch`.
- **Écran** : `src/components/prd4/ConversationalQuestionnaire.tsx`, repère « X/5 », question affichée, réponse
  précédente visible pendant la relance et la note. Dictée par `src/hooks/useDictation.ts` sur `createConfiguredSTT`
  (façade seule, micro demandé dans le geste, mode manuel, « J'ai fini de parler » appelle `flush`) ; texte affiché au
  fil de la parole, champ modifiable, validation bloquée pendant l'écoute, saisie clavier toujours possible. Aucun TTS.
- **Relance** : `src/services/conversationalFollowUp.ts` (pur) + `conversationalFollowUpClient.ts` (`callLLM` →
  `proxy-llm`, `feature_key: questionnaire_follow_up`, température 0,2). Le modèle reçoit la question, la réponse et un
  contexte **qualitatif** seulement (appareil, avatar/voix seule et repli, mains libres, film vu ou non, personnages
  entendus, passage) : aucune latence, durée ni compte. Sortie JSON `{"follow_up": …}` ; rejet si chiffre, mot de
  mesure (« latence », « mesuré », « secondes », « erreur micro », « on a remarqué »…), plus de 220 caractères ou pas
  une question. Échec, délai (6 s par défaut) ou rejet : pas de relance.
- **Prompt éditorial** : texte dans la tâche Notion (section « Prompt de relance ») ; défaut identique
  `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT` dans `settingsService.ts`, surchargeable par environnement dans
  admin_settings, clé `ava_questionnaire_followup_settings` (`prompt`, `timeoutMs`, `model` ; vide = `LLM_MODEL`).
  Aucune surcharge n'existait au 8 novembre (clé nouvelle).
- **Enregistrement provisoire** : écran « Tes réponses » avec synthèse brute (`rawSummary`, non éditée,
  `edited_by_user: false`), case de consentement à la conservation de la transcription obligatoire, puis
  `saveConversationalQuestionnaire` et, si écrit, `syncConversationalQuestionnaireToNotion` ; évènement PostHog
  `conversational_questionnaire_submitted` (notes données, relances, appareil). Email/opt-ins : lot 3.
- **Tests** : unitaires (enchaînement des 5 dimensions, relance unique, null ≠ 0, aucune question sur le contexte, repli
  PRD4, relance absente en échec, filtre des mesures, dictée par la façade) et deux E2E clavier (relance puis relance en
  503) vérifiant l'absence d'appel TTS, la sauvegarde et l'appel `sync-questionnaire`.
- **Non fait** : recette voix réelle smartphone/desktop ; aucune Edge Function modifiée (pas de redéploiement).

## Exécution lot 3 (8 novembre 2026)

- **Validation finale** : `src/services/conversationalQuestionnaireReview.ts` (pur) et
  `src/components/prd4/ConversationalReview.tsx` remplacent l'étape « Tes réponses ». Par dimension : question,
  réponse, relance (si posée) et commentaire de note éditables ; la note ne change qu'après « Modifier la note » et
  un toucher de pastille (`touch`), « Ne pas noter » = `null` ; retaper la note d'origine garde sa source
  (`voice_confirmed` conservé). `edited_by_user` vrai dès qu'un texte (hors espaces) ou une note diffère de la
  conversation. Synthèse validée (`validatedSummary`) recalculée depuis les textes corrigés.
- **Radar participant** : `src/components/questionnaire/ConversationalRadar.tsx`, SVG 5 axes 1–5, une seule série en
  `--primary`, textes en encre neutre, grille `--border`. Dimension non évaluée : axe pointillé, aucun point, listée
  sous le radar ; le polygone n'est rempli que si les 5 axes sont notés, sinon segments entre axes voisins notés.
  Info-bulle par point. Libellés courts lisibles à 375 px (capture vérifiée).
- **Consentement et contact** : case de conservation de la transcription obligatoire (l'audio n'est jamais
  enregistré) ; email facultatif, refusé s'il est mal formé ; opt-ins PRD4 (actualités, feedback détaillé) actifs
  seulement avec un email valide, sinon `false`. « Valider et envoyer » est le seul déclencheur ; rien n'est écrit
  avant (vérifié en E2E). L'enregistrement provisoire du lot 2 (`buildProvisionalQuestionnaire`, `rawSummary`) est
  retiré.
- **Admin Questionnaires** : `conversationalQuestionnaireAggregate.ts` (pur) et
  `ConversationalQuestionnairesPanel.tsx`. Radar des moyennes (seules notes données), tableau moyenne / notes /
  non évalué, verbatims par dimension (réponse, relance, commentaire, appareil, note), filtre Tous / Smartphone /
  Tablette / Desktop sur `session_context.device_class`. Ligne de tableau « Conversationnel · appareil » et détail
  dédié (radar, réponses, mode d'appel, contact). Rendu PRD4/legacy inchangé.
- **Export Markdown** : section « Questionnaire conversationnel » (notes, non évalué, questions, relances,
  commentaires) ; PRD4/legacy restent dans les métadonnées brutes comme avant.
- PostHog `conversational_questionnaire_submitted` : `provisional` remplacé par `edited_by_user` et
  `contact_email_given`.
- **Notion** : aucune ligne de « Questionnaire AVA » n'a de « Conv Version » au 8 novembre (requête du data source).
  Le premier envoi réel de la branche `conversational-v1` reste **à faire** en recette (réglage conversationnel actif,
  `sync-questionnaire` redéployée par Lovable depuis le lot 1). Aucune Edge Function modifiée dans ce lot.
- Tests : `conversationalQuestionnaireReview.test.ts` (édition, note explicite, consentement, email/opt-ins, radar
  sans 0, agrégat, filtre appareil, PRD4/legacy écartés), `QuestionnairesTab.test.tsx`, export Markdown, test de
  composant et deux E2E clavier jusqu'à « Valider et envoyer ».
- **Non fait** : recette voix réelle smartphone/desktop (lots 2 et 3) ; envoi réel vers Notion.

## Exécution lot 4 (9 novembre 2026) — dernier lot

- **Premier envoi réel** (8 novembre, iPhone, avatar vidéo, session `a3586dec`) : colonnes « Conv » remplies dans
  « Questionnaire AVA » et visibles sur la page Données Questionnaire. Les lots 1 à 3 sont validés de bout en bout.
- **Mise en page par appareil** depuis `session_context.device_class` (`conversationalQuestionnaireLayout.ts`) :
  téléphone = micro et validation fixés en bas (`QuestionnaireActionBar`, zone sûre, fond opaque), micro sur sa
  propre ligne quand il y a deux actions (relance), radar compact, cartes de synthèse repliées (« Relire ou
  corriger » ouvre la carte), « Valider et envoyer » en bas ; tablette = cibles de 44 px (« Passer le questionnaire »,
  cases à cocher) ; desktop = question et transcript côte à côte. Chaque étape repart en haut de l'écran. Captures
  375 × 812, iPad Pro 11 et 1280 × 720 regardées.
- **Fin de dictée** : la précision d'engagement de `a3586dec` s'arrête sur « J'étais un peu ». Lecture du code :
  Deepgram (fournisseur par défaut) attend l'accusé de `Finalize` jusqu'à 1,5 s ; la cause n'est pas établie.
  Correction défensive dans `useDictation` : si aucun texte final n'arrive à l'arrêt, le texte déjà affiché est gardé
  au lieu d'être effacé. Évènement PostHog `conversational_dictation_finished` (longueurs seulement : affiché à
  l'arrêt, final, gardé ; échec du flush) pour diagnostiquer en recette.
- **Tests** : unitaires (mise en page, texte gardé sans final, barre fixée et cartes repliées sur téléphone, deux
  colonnes sur desktop) ; E2E `@device @iphone` et `@device @ipad` (WebKit) au toucher jusqu'à « Valider et
  envoyer », cibles ≥ 44 px, barre fixée dans l'écran sur téléphone.
- **Fiche de recette** : [recette_questionnaire_conversationnel.md](recette_questionnaire_conversationnel.md).
- **Aucun lot ne suit.** Restent la recette humaine (voix réelle Android, iPad, desktop ; fin de dictée) et la
  décision d'Ulrich d'activer le mode conversationnel par défaut. Aucune Edge Function modifiée.

## v2 — Mise à jour questionnaire (tâche Notion du 25 novembre 2026)

Tâche : https://app.notion.com/p/42362322e5958036bdb0e6de216610fb. La base « Questionnaire AVA » a été nettoyée par
Ulrich le 27 novembre : les colonnes v1 (« Conv Fluidité »…), PRD1–3 et les questions PRD4 remplacées n'existent
plus. Découpage décidé par Ulrich le 29 novembre (option « Nouvelles questions ») :

- **Lot 1 (livré le 29 novembre, code)** : enregistrement progressif, nouveau mapping `sync-questionnaire` et les six
  questions ouvertes des étapes 1 à 6 (textes de la tâche, vouvoiement). Relance et note restent celles de la v1
  (relance unique libre, note au toucher ou dite puis confirmée).
- **Lot 2** : étapes 0 et 7 et choix rapides de l'étape 6 (âge, familiarité, durée ressentie, recommandation,
  contexte d'usage, prêt à payer, montant, dernier mot), relance ciblée sur les points à couvrir, note inférée puis
  validée (« note IA » enregistrée à part), banc d'essai du modèle. **Livré le 29 novembre (code)**, voir ci-dessous.

### Exécution lot 1 (29 novembre 2026)

- **Format `conversational-v2`** : six étapes `start_role`, `interface`, `characters`, `immersion`, `technical`,
  `wrap_up` (Bilan, hors radar) ; radar à cinq axes (`RADAR_DIMENSIONS`) ; repère « X/6 » ; `status`
  (`in_progress` / `completed`), `started_at`, `last_step`.
- **Accueil** : mention de confidentialité et « D'accord » (le consentement de conservation de la transcription est
  donné là ; la case de la synthèse finale disparaît), puis « Répondez à voix haute, librement… ».
- **Enregistrement progressif** : la ligne Notion est créée au « D'accord » (« En cours »), mise à jour après chaque
  réponse, relance et note validées (« Dernière étape » = nombre d'étapes notées), puis « Complété » à « Valider et
  envoyer » avec synthèse et contact. File côté client (`createConversationalNotionSync`) : un envoi à la fois, seul
  le dernier instantané en attente part, la validation finale part en dernier. `sync-questionnaire` retrouve la
  ligne par Session ID (idempotent) et ne rouvre jamais une ligne « Complété ». `sessions.questionnaire_responses`
  n'est toujours écrit qu'à la validation finale (un questionnaire abandonné n'existe que dans Notion).
- **Mapping** : uniquement les colonnes de la base nettoyée (test qui liste le schéma). PRD4 réduit aux colonnes
  restantes (« Durée ressentie », « Dernier mot » pour la question libre) ; legacy et v1 : identification seulement.
  Colonnes « note IA » et étapes 0 / 7 : vides jusqu'au lot 2.
- **Limite d'appels** : `sync-questionnaire` passe de 5 à 40 par heure et par joueur (migration
  `20261129120000_sync_questionnaire_progressive_rate_limit.sql`, accord d'Ulrich le 29 novembre). **Tant qu'elle
  n'est pas appliquée par le chat Lovable, la ligne s'arrête vers la troisième étape et « Complété » est refusé.**
- **Tests** : unitaires (modèle, déroulé, synthèse, mapping, file d'envoi, composant avec abandon à mi-parcours),
  E2E clavier (deux variantes) et `@iphone` / `@ipad` jusqu'à « Valider et envoyer ».
- **Non fait** : envoi réel vers Notion, recette voix réelle, captures d'écran de l'accueil.

### Exécution lot 2 (29 novembre 2026)

- **Sept étapes** : étape 0 « Profil » (Âge, Familiarité interactif, choix rapides facultatifs, « Continuer »), étapes
  1 à 6 ouvertes, puis à l'étape 6 deux choix rapides (Durée ressentie, Recommandation 1–5) après la note globale,
  étape 7 « Usage et suite » (Contexte d'usage à choix multiples, Prêt à payer, Montant seulement après « Peut-être » /
  « Oui », « Un dernier mot ? » facultatif avec « Passer »). Repère « X/7 » (aucun sur le profil). Valeurs = noms
  exacts des options Notion (`ConversationalQuickChoices`, `normalizeQuickChoices` écarte le reste).
- **« Dernière étape »** : 0 après le profil, 1 à 5 après chaque note, 6 après les choix du bilan, 7 après l'usage ;
  vide à la seule ouverture.
- **Relance ciblée** : `COVERAGE_POINTS` (points à couvrir de la tâche, du plus important au moins important ;
  « moment d'hésitation » en tête pour l'interface). Le prompt reçoit question, points et réponse, relance seulement
  sur le point manquant le plus important, aucune relance si tout est couvert. 25 mots au plus (contrôlé à la
  réception), vouvoiement, aucune mesure citée ; le contexte de session (qualitatif) oriente l'angle.
- **Note inférée puis validée** : `conversationalScoreInference.ts`, sortie typée `{score: 1–5 | null, confidence:
  0–1}` par proxy-llm avec schéma JSON OpenRouter (`response_format`, filtré par `sanitizeResponseFormat`), prompt
  `DEFAULT_QUESTIONNAIRE_SCORE_PROMPT` surchargeable (`ava_questionnaire_score_settings`). Proposée seulement si
  la confiance atteint 0,6 : « Je dirais 4/5 — est-ce correct ? », ✓ / − / + / « je préfère ne pas noter » (null).
  Sinon, ou en cas d'échec, la note est demandée directement (pastilles). Une note dite par la personne
  (« je dirais 4 ») reste prioritaire, sans appel au modèle. `ai_score` / `ai_confidence` à part de la note validée,
  sources `ai_confirmed` / `ai_adjusted`. Notion : « … note IA ».
- **Micro** : gros bouton plein « Répondre à la voix » pour les réponses principales ; petit pour les champs
  facultatifs ; le clavier reste disponible.
- **TypeSafe AI (Jev)** : évalué sur sa page publique, non retenu. Modèle hébergé en accès anticipé (« Version
  0.01 »), sans SDK ni méthode de calibration publiés ; il enverrait les verbatims des participants à un nouveau
  prestataire. Le schéma JSON d'OpenRouter donne déjà la sortie typée, et le banc ci-dessous mesure la calibration
  qui compte ici (proposer seulement quand c'est juste). Aucun gain net démontré.
- **Banc d'essai** : `npm run eval:questionnaire-score` (corpus lu à l'exécution : réponses v1 réelles notées par
  les participants eux-mêmes, jamais versionnées). Sur 24 réponses et 5 modèles (accord d'Ulrich, ≈ 0,014 $), `google/gemini-2.5-flash` est retenu par défaut : 95 % des notes proposées à un point près, latence médiane 421 ms. La note exacte n'est trouvée qu'une fois sur deux au mieux : la validation par la personne reste indispensable. [Rapport](eval/questionnaire_score_bench_20261129.md).
- **Edge Functions à redéployer par Lovable** : `sync-questionnaire` (mapping partagé) et `proxy-llm`
  (`response_format`). Sans le redéploiement de `proxy-llm`, le schéma est ignoré et la sortie JSON du prompt suffit.
- **Tests** : unitaires (déroulé 0–7, choix, relance ciblée, analyse de la note, mapping « note IA » et choix,
  composant : ✓, − / +, ne pas noter, confiance basse, montant conditionnel, gros micro), E2E clavier (deux
  variantes) et `@iphone` / `@ipad` jusqu'à « Valider et envoyer », captures du profil, de la note proposée et de
  l'usage regardées.
- **Non fait** : envoi réel vers Notion (limite à 5 toujours en place le 29 novembre), recette voix réelle.

Suite : [prompt du lot 3 (essai réel et recette)](prompt_reprise_questionnaire_v2_lot_3.md).

### Exécution lot 3 (29 novembre 2026)

- **Limite** relue en lecture seule (MCP Lovable, `consume_game_rate_limit`) : `'sync-questionnaire', 5, 3600`.
  La migration du lot 1 n'est toujours pas appliquée ; points 2 à 4 du lot (essai réel, recette, réglages) non
  faits et reportés au [lot 3 bis](prompt_reprise_questionnaire_v2_lot_3_bis.md).
- **Edge Functions** : le code du lot 2 est dans le dépôt Lovable (`buildConversationalProps` lu par `grep_files`).
  Le déploiement effectif n'est pas lisible par le MCP Lovable sans `send_message` (crédits) ; non vérifié.
- **Titre de fiche lisible** (ajout d'Ulrich du 29 novembre) : `conversationalTitle` dans le mapping pur, recalculé
  à chaque PATCH progressif. Forme : `29.11.2026 14:05 · En cours · Global 4/5 · Smartphone · 26–35 · « mots du
  bilan… » · abcdef12`. Date d'ouverture (`started_at`, sinon `submitted_at`, sinon « Questionnaire »), statut
  seulement si en cours, note globale validée sinon moyenne des notes validées (une décimale), appareil, âge (option
  exacte seulement), extrait du Bilan sinon du « Dernier mot » coupé sur un mot. Suffixe de session toujours gardé,
  100 caractères au plus. Aucun modèle ; emails, liens, numéros de téléphone et guillemets retirés de l'extrait.
  PRD4 et legacy gardent « PRD4 … » / « Session … ».
- **Tests** : en cours, complété, ouverture sans réponse, réponses vides et date illisible, texte long, caractères
  spéciaux et contact, heure d'été. `npm run test:quality` et `npm run test:delivery` verts. Aucun E2E touché (le
  mapping n'a pas d'interface).

Prompt du lot 4 (historique) : [prompt_reprise_questionnaire_conversationnel_lot_4.md](prompt_reprise_questionnaire_conversationnel_lot_4.md).
Prompt du lot 3 (historique) : [prompt_reprise_questionnaire_conversationnel_lot_3.md](prompt_reprise_questionnaire_conversationnel_lot_3.md).
Prompt du lot 2 (historique) : [prompt_reprise_questionnaire_conversationnel_lot_2.md](prompt_reprise_questionnaire_conversationnel_lot_2.md).
Prompt du lot 1 (historique) : [prompt_reprise_questionnaire_conversationnel_lot_1.md](prompt_reprise_questionnaire_conversationnel_lot_1.md).

### Exécution lot 3 bis (29 novembre 2026)

- **Limite** relue en lecture seule (MCP Lovable, `consume_game_rate_limit`) : `'sync-questionnaire', 40, 3600`.
  La migration est appliquée.
- **Déploiement** prouvé par l'usage, sans lecture directe des Edge Functions : `proxy-llm` a servi
  `questionnaire_follow_up` (`openai/gpt-5.6-luna`) et `questionnaire_score` (`google/gemini-2.5-flash`) dans
  `llm_usage`, et `sync-questionnaire` a écrit le titre du lot 3 et les colonnes du lot 2.
- **Essai réel** (sandbox `sandbox-ulrich`, serveur local, Browser pane connecté, micro simulé silencieux, réponses
  écrites au clavier, séance « Voix seule » ouverte puis terminée aussitôt). Coût réel : 0,0019 $ pour 13 appels
  (annoncé ≈ 0,03 $, plafond 0,10 $).
  - Complet, Session ID `245e38bf-67ac-4399-9c0d-4f8cb87ecdf7`
    ([ligne](https://app.notion.com/42762322e59581d1b04cf3f04c7b17bb)) : une seule ligne, « En cours » et étape 1
    après la première réponse, puis « Complété » et étape 7. Notes validées et notes IA à part (Démarrage 4 / IA 5
    après « − » ; Personnages vide / IA 5 après « Je préfère ne pas noter » ; Immersion 3 dite « je dirais 3 », sans
    note IA). Choix rapides exacts (26–35, Parfois, Trop court, Recommandation 4, Téléphone après le film + Chez
    soi, Peut-être, 5–15 CHF). Verbatims avec « Relance — … » et « Note — … ». Titre passé de
    « 29.11.2026 17:50 · En cours · moy. 4/5 · Desktop · 26–35 · 245e38bf » à « 29.11.2026 17:50 · Global 4/5 ·
    Desktop · 26–35 · « J'ai le plus aimé parler avec Max… » · 245e38bf ».
  - Abandonné, Session ID `bb4ddab7-3224-4fed-bb91-4e404c6b4624`
    ([ligne](https://app.notion.com/42762322e5958109a70ee51c94b76b5a)) : page quittée à l'étape 2 sans la valider.
    Une seule ligne « En cours », « Dernière étape » 1, pas de note globale, Emma, « A vu le film » Non, titre
    « 29.11.2026 17:56 · En cours · moy. 5/5 · Desktop · 51–65 · bb4ddab7 ».
- **Relances conformes** : celles des étapes 3 (« un exemple précis ») et 4 (« ce que vous avez pensé de ne jamais
  oublier l'IA ») portent sur des points à couvrir de la tâche Notion absents de la réponse (« crédibilité, avec un
  exemple », « oubli de l'IA et ce qu'on en a pensé »). Pas de relance aux étapes 5 et 1 (essai 2), où la réponse
  couvrait tout ; à l'étape 2, relance sur les consignes, non évoquées, puis « Passer » essayé. Aucun réglage fait :
  le lot n'en prévoit que sur retour humain.
- **Recette humaine non faite** (voix réelle sur iPhone, pertinence des relances, justesse ressentie des notes) :
  [grille](eval/questionnaire_v2_recette_grille.md). Aucun code modifié ; aucune ligne Notion supprimée.

### Recette voix d'Ulrich (29 novembre 2026)

- Passe complète sur iPhone, Session ID `a8dd3b1f-6510-489a-820e-9b2a667dc9dc`
  ([ligne](https://app.notion.com/42762322e59581fdb957f8dcb91125ed)). Notes proposées : 2/4/2/3/2/4 pour des notes
  retenues 3/4/2/3/2/4, soit 5 sur 6 exactes.
- Relances jugées très mauvaises (Démarrage, Interface, Personnages, Technique) : elles pinaillent, reposent la
  question ou creusent un point délicat, et donnent envie d'arrêter. Les relances « conformes aux points à couvrir »
  de l'essai technique ne suffisent donc pas : ce sont les points à couvrir eux-mêmes qui poussent à pinailler.
- Corrections demandées (interface, questions, relances, note, email) : [reprise lot 4](prompt_reprise_questionnaire_v2_lot_4.md).

### Exécution lot 4 (29 novembre 2026)

Corrections de la recette voix d'Ulrich, dans le code (aucune migration, schéma Notion inchangé).

- **Relances presque jamais** : `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT` réécrit (pas de relance par défaut ; jamais pour
  approfondir, demander un exemple, creuser un point délicat ou reformuler ; « tout était clair » couvre l'essentiel ;
  15 mots, 18 au plus à la réception). Les points à couvrir deviennent une **information essentielle** par étape
  (`COVERAGE_POINTS`) ; rythme, scènes, découverte et priorité de correction passent en **aspects secondaires**,
  jamais une raison de relancer (`SECONDARY_ASPECTS`). Retirés : « crédibilité, avec un exemple », « moment
  d'hésitation », « malaise et pourquoi ». La tâche Notion décrit encore les anciens points : à Ulrich de décider.
- **Questions courtes**, une idée par question (130 caractères et un seul « ? » au plus, testé).
- **Note validée sans « C'est correct »** : une note proposée (modèle ou parole) est présélectionnée, « Question
  suivante » la valide (`ai_confirmed` / `voice_confirmed`), − / + ou une pastille la change, « Je préfère ne pas
  noter » (lien discret) la vide. Note IA toujours à part.
- **Moins de boutons** : « Valider ma réponse » n'apparaît qu'une fois la dictée finie et du texte présent ; pendant
  la dictée, seul « J'ai fini de parler ». Avec du texte, le micro devient secondaire (« Compléter à la voix », icône
  seule sur téléphone). Relance : « Passer » toujours, « Valider ma réponse » avec du texte. Commentaire de note
  replié derrière « Ajouter un mot sur la note ».
- **Sortie** : accueil sans « Passer le questionnaire », bouton « D'accord, je réponds de vive voix » (ancré en bas sur
  téléphone) ; croix discrète en haut à droite (« Quitter le questionnaire »), sur toutes les pages, accueil compris.
- **En-tête** : « Votre retour » retiré ; nom de la dimension en titre, barre de progression et « X/7 ».
- **Email** : le texte dit ce qu'on obtient (nouvelles du projet, être recontacté pour un retour plus détaillé),
  opt-ins séparés inchangés. **L'envoi de la synthèse par email n'existe pas** : rien n'est promis.
- **Banc des relances** (`npm run eval:questionnaire-followup`) : 42/42 conformes, aucune relance sur les réponses de
  `a8dd3b1f` et `245e38bf`, coût 0,0082 $ au total. [Rapport](eval/questionnaire_followup_bench_20261129.md).
- **Essai réel** (sandbox, serveur local, Browser pane, micro simulé, réponses écrites) :
  - Téléphone, réponses de `a8dd3b1f`, Session ID `4ee8297b-44d9-4d7a-84a1-fe186085f985`
    ([ligne](https://app.notion.com/42762322e59581008f6ef9cddfa60bab)) : **aucune relance** sur les six étapes, notes
    proposées 3/4/2/3/3/4 validées par « Question suivante » (Démarrage 3 comme Ulrich, Technique 3 au lieu de 2). La
    ligne est restée « En cours », étape 6 : les derniers envois ont reçu « Rate limit exceeded » (40 par heure et par
    compte, atteint avec la recette d'Ulrich et les deux passes du jour sur le même compte admin). Pas un défaut du lot.
  - Bureau, Session ID `9c0f1d51-ac09-43a9-832d-4cec782b726c`
    ([ligne](https://app.notion.com/42762322e5958124ae8ecc3081abcad9)) : pas de relance sur « Tout était clair… »,
    une relance « Quel problème technique vous a gêné ? » après « Oui. », puis sortie par la croix à la synthèse : la
    ligne reste « En cours », étape 7.
  - Captures regardées à 375 px et en bureau : accueil, étape avec note proposée, relance, synthèse.
- **Non fait** : nouvelle recette voix d'Ulrich ; aucune ligne Notion supprimée.


### Recette voix d'Ulrich après le lot 4 (29 novembre 2026, lot 5)

- Passe complète sur iPhone, Session ID `9485bfe1-0787-4b3f-b222-9a1da72cb47b` (« Complété », étape 7, Global 4/5),
  sans blocage par la limite d'envois. Aucun code changé dans ce lot.
- Verdict : le parcours tient, mais il faut **avoir la main sur les questions** et **nettoyer Notion**. Demandes :
  1. **Questions éditables dans le back-office** (Admin › Données › Questionnaires, nouvel onglet « Questions ») au
     lieu du texte en dur dans `baseDimensionQuestions` : pour chaque dimension, la question principale et une liste
     en vrac de **questions complémentaires**. Ce ne sont pas des relances : quand la personne dit très peu, le
     système choisit dans cette liste la question qui apporte le plus de finesse et l'envoie. La question d'avis
     global (point 4) s'édite au même endroit.
  2. **Notion lisible** : retirer tous les préfixes cryptiques (« PRD4 Erreurs PTT », « PRD4 Durée parole Max s »…,
     et aussi « Conv … ») au profit de noms clairs, descriptions à jour.
  3. **Note** : retirer « Ajouter un mot sur la note » (champ facultatif, pas vocal). **Décision d'Ulrich du
     29 novembre (lot 6)** : la note proposée **reste modifiable au doigt** (− / +, pastilles) ; seul le champ de
     commentaire disparaît.
  4. **Dernière étape** « Usage et suite » : retirer « Seriez-vous prêt à payer pour la vivre ? » et le montant ;
     **remplacer** « Un dernier mot ? » par une **question libre d'avis global**, à la voix (encouragement, critique,
     idée, envie, ce à quoi l'expérience a fait penser), éditable dans le back-office au lot 8.
- Découpage (un lot par conversation) :
  - **Lot 6 — Notion lisible** : mapping par identifiant de propriété (insensible aux renommages), puis renommage des
    colonnes PRD4 / Conv et descriptions. [Reprise lot 6](prompt_reprise_questionnaire_v2_lot_6.md).
  - **Lot 7 — Parcours allégé** (décision d'Ulrich du 29 novembre) : retirer seulement « Ajouter un mot sur la
    note », la note restant modifiable au doigt ; retirer « Prêt à payer » et « Montant » ; remplacer « Un dernier
    mot » par l'avis global à la voix. [Reprise lot 7](prompt_reprise_questionnaire_v2_lot_7.md).
  - **Lot 8 — Questions dans le back-office** : questions principales, complémentaires et avis global éditables,
    choix de la complémentaire par le modèle quand la réponse est maigre, banc rejoué.

### Exécution lot 6 (29 novembre 2026)

- **Écriture par identifiant** : `QUESTIONNAIRE_COLUMNS` (nom lisible → identifiant de propriété connu et anciens noms)
  et `resolveNotionProperties` dans `supabase/functions/_shared/questionnaireNotionProps.ts`. `sync-questionnaire` lit
  le schéma à chaque envoi et envoie chaque valeur sous l'identifiant de la colonne (avant, le filtre par nom aurait
  écarté sans erreur les colonnes renommées). Recherche de la ligne par Session ID et lecture du statut par
  identifiant aussi. La réponse donne `property_ids`. PR #340, main `2ebbe327`, redéployée par Lovable (0,4 crédit).
- **Noms validés par Ulrich** et appliqués par MCP Notion Gamilab (get-self vérifié) : « Film vu avant », « Rappel du
  film affiché », « Rappel du film passé », « Durée de session (s) », « Nombre de répliques », « Temps de réponse moyen
  (ms) », « Temps de réponse max (ms) », « Erreurs micro », « Transcription disponible », « Raison de fin », « Email »,
  « Veut des nouvelles », « Accepte d'être recontacté », « Appareil », « Mode d'appel », « Passages Max ↔ Emma »,
  « Personnages appelés », « Synthèse », « Version du questionnaire ». Descriptions réécrites en clair. Options de
  sélection et leurs identifiants inchangés, aucune donnée ni ligne supprimée.
- **Durées de parole** : « Ancien : durée de parole Max (s) » et « Ancien : durée de parole participant (s) » masquées
  de la vue principale (ordre et largeurs des autres colonnes rétablis), gardées pour les anciennes lignes. Aucune
  suppression demandée.
- **Essai réel** (sandbox, serveur local, Browser pane, micro simulé, réponses écrites, coût LLM de quelques
  millièmes de dollar) : Session ID `0c2c5c05-2b8e-4a47-9f6a-219aa34dc0d6`
  ([ligne](https://app.notion.com/42762322e5958156a832f65dae4e0a4d)). Ouverture et profil envoyés avant le renommage :
  la ligne se remplit sous les anciens noms. Étapes 1 à 7 et validation après : « Complété », étape 7, six notes et
  six notes IA, verbatims, choix rapides, synthèse, email de test, opt-ins, appareil, mode d'appel, durée, erreurs
  micro, version et titre lisible, tous sous les nouveaux noms. Temps de réponse vides (aucune réplique) : attendu.
- **Validations** : `npm run test:quality`, `npm run test:delivery`, `questionnaireNotionProps.test.ts` (25 tests,
  dont identifiants identiques avant / après renommage), E2E conversationnels (2) verts.
- **Décision d'Ulrich pour le lot 7** reportée plus haut (point 3 et découpage). Les descriptions encore liées aux
  étapes (« Étape 7 », paiement) changent avec le lot 7.

### Exécution lot 7 (29 novembre 2026)

- **Libellé et colonne validés par Ulrich** : « Pour finir, votre avis sur l'ensemble ? Un encouragement, une
  critique, une idée, une envie, ou ce à quoi l'expérience vous a fait penser. » (facultatif, en dur dans
  `GLOBAL_OPINION_QUESTION`) ; colonne « Dernier mot » renommée « Avis global ».
- **Interface** : commentaire de note retiré (étapes et synthèse) ; « Prêt à payer » et montant retirés ; avis global
  avec le champ vocal des autres réponses (micro principal, « Passer » toujours, « Terminer » dès qu'il y a du texte,
  barre ancrée sur téléphone). La synthèse montre l'avis seulement s'il a été donné, corrigeable.
- **Données** : `choices.global_opinion` ; champs retirés conservés en lecture (`score_comment`, `willing_to_pay`,
  `amount`, `last_word`). Admin : liste des avis globaux et avis dans le détail ; export Markdown : section « Avis
  global ».
- **Notion** : `sync-questionnaire` écrit « Avis global » (trouvée aussi sous « Dernier mot ») et plus « Prêt à
  payer » / « Montant » ; une ancienne page qui envoie encore `last_word` remplit « Avis global ». Titre : avis global
  à défaut du bilan.
- **Validations** : `npm run test:quality`, `npm run test:delivery`, tests du questionnaire et du mapping, E2E
  conversationnels et tactiles (4) verts ; captures 375 px et bureau regardées.
- **Observation pour le lot 8** : la question du bilan et l'avis global commencent toutes deux par « Pour finir ».
- **Livraison** : PR #342, main `a835c558`, `sync-questionnaire` redéployée par Lovable (sans autre changement).
- **Notion** (MCP Gamilab, get-self vérifié) : « Dernier mot » renommée « Avis global », description réécrite ;
  descriptions de « Prêt à payer » et « Montant » mises à jour, les deux colonnes masquées de la vue (ordre et
  largeurs rétablis), non supprimées. La commande combinée renommage + description a créé une colonne vide
  « Avis global 1 », supprimée avec l'accord d'Ulrich : **renommer puis décrire en deux appels séparés**. Mêmes
  valeurs avant et après (10 lignes, 1 avis, 2 « Prêt à payer », 2 « Montant »).
- **Essai réel** (sandbox, serveur local, Browser pane 375 px, appel écourté, réponses écrites, coût de quelques
  centimes au plus) : Session ID `56affea9-bab3-45fe-bd3a-cebd2e8ee936`
  ([ligne](https://app.notion.com/42762322e595813384c4d72f6df252b2)). « Complété », étape 7, six notes et six notes
  IA, verbatims, choix rapides, « Avis global » avec la correction faite à la relecture, synthèse qui le reprend,
  titre lisible, « Prêt à payer » et « Montant » vides. Temps de réponse vides (aucune réplique) et email vide (non
  saisi) : attendu.
- **Non fait** : dictée de l'avis global à la voix (micro simulé muet) ; recette voix d'Ulrich sur iPhone.

### Lot 7 bis (30 novembre 2026)

- **Recette voix d'Ulrich** après le lot 7 : Session ID `88fe2efd-8e2e-4165-b30e-aa8861ceeca7` (iPhone, « Complété »).
  Le reste convient ; la page « Usage et suite » est à retirer en entier : « Dans quel contexte… » est sans intérêt,
  et l'avis sur l'ensemble double la question du bilan. Cette décision remplace le point 4 de la recette du lot 4.
- **Réalisation** : étape `usage` supprimée ; « Voir ma synthèse » après les choix du bilan ; X/6 et « Dernière
  étape » 0–6 (les anciennes lignes gardent 7). `usage_contexts`, `global_opinion`, `willing_to_pay`, `amount` et
  `last_word` ne sont plus saisis, restent lisibles. `sync-questionnaire` non modifiée, pas de redéploiement.
- **Notion** : « Contexte d'usage » et « Avis global » masquées de la vue, non supprimées.
- **Validations** : `npm run test:quality`, `npm run test:delivery`, E2E conversationnels et tactiles verts.

### Retours voix du 30 novembre (lot 7 ter, à faire)

Micro activé une fois et ouvert jusqu'à la fin, passage par « Question suivante » ; bilan regroupant aimé / moins aimé
et idées, propositions, tout retour. [Reprise lot 7 ter](prompt_reprise_questionnaire_v2_lot_7_ter.md), avant le lot 8.


## Lot 7 ter (30 novembre 2026) — micro ouvert : parcours validé par Ulrich

- Micro demandé au geste « D'accord, je réponds de vive voix », gardé pendant tout le questionnaire. La session de
  transcription (façade `src/services/stt` seule) s'ouvre à la question 1 ; rien n'est ouvert pendant le profil.
- Question et relance : l'écoute est active ; « Question suivante » fait `flush` (derniers mots conservés), valide, puis
  met en pause. « J'ai fini de parler » et « Valider ma réponse » disparaissent ; « Passer » reste sur la relance.
- Attente du modèle, écran de note, choix rapides : pause, rien n'est transcrit ; indicateur d'état du micro.
- Toucher le texte met l'écoute en pause (« Reprendre le micro »). « Couper le micro » : repli écrit, qui reste jusqu'à
  réactivation. Micro refusé : repli écrit sans blocage.
- Micro fermé à la synthèse, à la croix, en arrière-plan (bouton « Reprendre le micro » au retour) et à la fin.
- Bilan : « Pour finir : qu'avez-vous aimé ou moins aimé ? Idées, propositions ou tout autre retour sont les
  bienvenus. » Relances seulement sur ce qui a plu ou déplu ; description Notion de « Bilan verbatim » à mettre à jour.
- Réalisation : le micro reste autorisé, mais chaque réponse a sa propre session de transcription (clone du flux),
  fermée à « Question suivante ». « Je vous écoute » ne s'affiche qu'une fois la connexion prête (1,1 à 1,6 s dans
  l'essai, Browser pane en arrière-plan). Entre deux réponses, rien n'est envoyé.
- Pourquoi pas pause / reprise : à l'essai réel, des sessions Deepgram reprises après pause ont été fermées par le
  fournisseur (code 1000). Micro simulé, cause non établie ; une session par réponse l'évite.
- Essai réel (sandbox, serveur local, 375 px, appel écourté, phrases de synthèse françaises envoyées à Deepgram) :
  une seule demande de micro, sept sessions (six questions et une relance), micro libéré à la synthèse, « Complété ».
  Une réponse tronquée et un « flou » perdu : reproduits avec un silence numérique parfait, absents avec un bruit de
  fond léger (artefact du micro simulé). La recette voix sur iPhone reste à faire.

## Lot 8 (30 novembre 2026) — questions dans le back-office

- **Recette voix d'Ulrich du lot 7 ter** (iPhone) : « tout va bien », Session ID `4c24561d-f702-4962-802b-92a711464d48`,
  « Complété ». Aucun défaut.
- **Mécanisme validé par Ulrich avant le code** : au plus une question en plus par étape. L'essentiel manque : relance
  écrite par le modèle, prioritaire. L'essentiel est là et la réponse compte 8 mots au plus (seuil réglable) : le modèle
  choisit dans la liste de l'étape la question qui apporte le plus de finesse, ou rien ; elle part telle quelle. Réponse
  plus longue ou liste vide : comme avant. Listes livrées vides.
- **Éditable** : six questions principales, listes complémentaires, seuil. **En dur** : noms des étapes, questions de
  note, information essentielle (`COVERAGE_POINTS` : changer le sujet d'une question principale ne la change pas),
  profil, choix rapides, consignes au modèle.
- **Réalisation** : `ava_questionnaire_questions` (`settingsService.ts`), `QuestionnaireQuestionsEditor.tsx`, consigne
  de choix ajoutée au prompt de relance seulement quand une liste est offerte (`conversationalFollowUp.ts`). Écriture
  permise par les règles existantes (`ava_%`). Héritage : une sandbox sans enregistrement suit la production ;
  « Enregistrer » écrit tout le réglage, la sandbox suit alors ses propres textes.
- **Banc** : premier passage, « Oui. » (technique) a reçu une question de la liste ; consigne précisée. Second passage
  55/58, aucune question en trop ni prise à la mauvaise source ; manques : « Oui. » sans liste 1 fois sur 2, « Le micro
  m'a un peu gêné. » sans choix 2 fois sur 2. [Rapport](eval/questionnaire_followup_bench_20261130.md), 0,013 $.
- **Essai réel** (sandbox, serveur local, 375 px, appel écourté, phrases de synthèse, micro simulé avec bruit léger) :
  Session ID `18f33580-78bd-4e3d-b4b5-dda255c087ab` ([ligne](https://app.notion.com/42862322e59581c6a856f65dfd8e58cb)),
  « Complété ». Question principale réécrite affichée ; « Plutôt facile. » et « Bof, pas très convaincants. » (transcrit
  « Boeuf… ») ont reçu une question de la liste ; « Rien à signaler. » et les réponses longues, rien. Le réglage venait
  du stockage local du navigateur (retiré après) : aucune ligne `admin_settings` créée.
- **Validations** : `npm run test:quality`, `npm run test:delivery`, E2E questionnaire (7, dont la complémentaire),
  onglet regardé au bureau et à 375 px.
- **Non fait** : enregistrement réel depuis l'onglet vers la base (test unitaire seulement) ; recette voix d'Ulrich ;
  production non publiée.

## Lot 9 (30 novembre 2026) — recette des questions complémentaires

- **Enregistrement réel** depuis l'onglet (sandbox-ulrich, 10:41 UTC), relu en lecture seule dans `admin_settings` :
  complémentaires pour le démarrage (1), les personnages (1), l'immersion (1), la technique (2) et le bilan (1) ; prise en
  main vide ; seuil 8 mots ; questions principales identiques aux défauts.
- **Passe voix sur iPhone** (appel écourté, un tour), Session ID `8411e712-b846-4310-8a38-89e68501bb82`
  ([ligne](https://app.notion.com/42862322e5958112bdc6d3608ba98498)), « Complété », étape 6, voix seule, aucune erreur
  micro. Les textes enregistrés ont été lus depuis le téléphone.

| Étape | Réponse | Question en plus |
|---|---|---|
| Démarrage | longue | aucune |
| Prise en main | longue, liste vide | aucune |
| Personnages | « Plutôt crédible. » | celle de la liste, mot pour mot |
| Immersion | « Alors, oui, j'ai j'ai j'ai bien aimé. » (courte) | celle de la liste, mot pour mot |
| Technique | « Rien à signaler. » | aucune |
| Bilan | plus de 8 mots | aucune |

- **Recette** : aucun défaut signalé par Ulrich.
- **Constat non traité** : la question sur les vidéos intercalaires a été posée alors que la session n'en avait joué
  aucune (`cinematics` vide), et la réponse dit qu'elles ont aidé. Le choix dans la liste ne reçoit pas les vidéos vues.
  Sans code : reformuler la question dans l'onglet (« Si des vidéos sont apparues… »).
- **Non traité, sur demande seulement** : information essentielle éditable, envoi de la synthèse par email, « Points à
  couvrir » de la tâche Notion. Publication : aucune faite par l'agent.

Suite (18 décembre 2026) : questions liées à ce que le joueur a vécu, dont le constat « vidéos intercalaires » ci-dessus, traité :
[plan_questionnaire_contextuel.md](plan_questionnaire_contextuel.md).

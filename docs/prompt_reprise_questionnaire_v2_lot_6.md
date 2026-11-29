# AVA — Reprise questionnaire v2, lot 6 : base Notion « Questionnaire AVA » lisible

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant.

## Objectif

Ulrich ne veut plus de noms cryptiques dans la base Notion « Questionnaire AVA » (« PRD4 Erreurs PTT », « PRD4 Durée
parole Max s », « Conv Passages »…). Ce lot rend chaque colonne compréhensible sans connaître le code, **sans casser
l'enregistrement** et **sans perdre aucune donnée**.

## État vérifié au départ (29 novembre)

- Recette voix du lot 5 : `9485bfe1-0787-4b3f-b222-9a1da72cb47b`, iPhone, « Complété ». Verdict et découpage des lots
  6 à 8 : `docs/plan_questionnaire_conversationnel.md`, « Recette voix d'Ulrich après le lot 4 ».
- Base : `collection://31d62322-e595-8036-af64-000b1236aaf2` (Gamilab, get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Le mapping est dans `supabase/functions/_shared/questionnaireNotionProps.ts` et utilise les **noms** de colonnes :
  `buildPRD4Props` (ancien formulaire PRD4, `QuestionnaireScreenPRD4.tsx`) et `buildConversationalProps` (v2). Un
  renommage dans Notion avant le déploiement ferait échouer chaque envoi (propriété inconnue).
- Colonnes à préfixe : `PRD4 A vu le film`, `PRD4 Teaser vu`, `PRD4 Teaser skippé`, `PRD4 Durée réelle secondes`,
  `PRD4 Nb tours`, `PRD4 Latence moyenne ms`, `PRD4 Latence max ms`, `PRD4 Erreurs PTT` (en v2 : erreurs micro),
  `PRD4 Transcript disponible`, `PRD4 Raison fin`, `PRD4 Email contact`, `PRD4 Être tenu au courant`,
  `PRD4 Contact feedback détaillé`, `PRD4 Durée parole Max s` et `PRD4 Durée parole utilisateur s` (plus remplies par
  la v2), `Conv Appareil`, `Conv Mode appel`, `Conv Passages`, `Conv Personnages appelés`, `Conv Synthèse`,
  `Conv Version`. Les descriptions citent encore « Étape 7 » et le paiement, qui disparaîtront au lot 7.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`. Relire le schéma (fetch du
`collection://`). Puis proposer à Ulrich, dans un tableau court, **ancien nom → nouveau nom** (exemples : « Film vu
avant », « Rappel du film affiché », « Rappel du film passé », « Durée de session (s) », « Nombre de répliques »,
« Temps de réponse moyen (ms) », « Temps de réponse max (ms) », « Erreurs micro », « Transcription disponible »,
« Raison de fin », « Email », « Veut des nouvelles », « Accepte d'être recontacté », « Appareil », « Mode d'appel »,
« Passages Max ↔ Emma », « Personnages appelés », « Synthèse », « Version du questionnaire ») et le sort des deux
colonnes de durée de parole (masquer de la vue, ou supprimer : **suppression seulement sur accord explicite**, les
anciennes lignes ont des valeurs). Une seule action pour Ulrich : valider ou corriger le tableau.

## Réalisation

1. Code : faire écrire `questionnaireNotionProps.ts` par **identifiant de propriété** Notion (stable au renommage),
   avec une table nom lisible → id relue dans le schéma ; tests unitaires mis à jour (les deux builders, le titre).
   Livrer et faire redéployer `sync-questionnaire` par Lovable (vérifier par un essai qui écrit une ligne).
2. Seulement ensuite, renommer les colonnes et réécrire les descriptions par le MCP Notion Gamilab
   (`notion-update-data-source`), après get-self. Aucune donnée effacée, aucune option de sélection renommée.
3. Essai réel sandbox (une passe, ≈ 11 envois sur 40 par heure) : la ligne se remplit sous les nouveaux noms.
4. Mettre à jour les docs qui citent les anciens noms (`grep -rn "PRD4 " docs src supabase`), sans toucher aux
   libellés internes du code qui ne sont pas des colonnes Notion.

## Limites d'autorisation

- Ulrich a demandé explicitement ce nettoyage du schéma de « Questionnaire AVA » (29 novembre) : renommer et décrire
  est autorisé après validation du tableau ; supprimer une colonne exige un « oui » séparé. Base Caractères
  intouchable. Production distincte, non publiée sans accord. Ne supprimer aucune ligne.
- Tout appel payant (essai) : annoncer le coût avant.

## Validations

`npm run test:quality`, `npm run test:delivery`, tests de `questionnaireNotionProps`, E2E conversationnels de
`tests/e2e/prd4-happy-path.spec.ts` verts ; ligne Notion de l'essai relue colonne par colonne.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` : branche du lot, CI complète sur la PR au HEAD exact contenant main à jour, fusion par
`node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, CHANGELOG, STORY, `docs/etat_courant.md`, plan et tâche Notion
« Mise à jour questionnaire » (https://app.notion.com/p/42362322e5958036bdb0e6de216610fb) à jour.

## Lots suivants (déjà décidés par Ulrich, un par conversation)

- **Lot 7 — Parcours allégé** : retirer « Ajouter un mot sur la note » et la modification de la note (− / +,
  pastilles) ; à l'étape « Usage et suite », retirer « Seriez-vous prêt à payer » / « Combien » et « Un dernier mot » ;
  ajouter une question libre d'**avis global**, à la voix (encouragement, critique, idée, envie, ce à quoi cela a fait
  penser), écrite dans une colonne claire.
- **Lot 8 — Questions dans le back-office** : onglet « Questions » dans Admin › Données › Questionnaires (réglage
  `admin_settings` sur le modèle de `settingsService.ts`) ; par dimension, question principale + questions
  complémentaires en vrac (pas des relances : envoyées seulement si la personne dit très peu, le modèle choisit celle
  qui apporte le plus de finesse) ; question d'avis global éditable ; banc des relances rejoué.

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot 7
(`docs/prompt_reprise_questionnaire_v2_lot_7.md`), avec cette même obligation.

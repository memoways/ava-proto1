# AVA — Reprise questionnaire v2, lot 8 : questions dans le back-office

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant.

## Objectif (recette voix d'Ulrich du 29 novembre)

Donner à Ulrich la main sur les questions du questionnaire `conversational-v2` :

1. Onglet **« Questions »** dans Admin › Données › Questionnaires, réglage `admin_settings` sur le modèle de
   `settingsService.ts` (défauts = textes actuels du code).
2. Par dimension : la **question principale** et une liste en vrac de **questions complémentaires**. Ce ne sont pas
   des relances : envoyées seulement si la personne dit très peu, et le modèle choisit dans la liste celle qui apporte
   le plus de finesse.
3. La **question d'avis global** (`GLOBAL_OPINION_QUESTION`) éditable au même endroit.
4. Banc des relances rejoué (`npm run eval:questionnaire-followup`, payant : annoncer le coût avant).

## État au départ

- Lot 7 : parcours allégé (commentaire de note, « prêt à payer » et montant retirés ; avis global à la voix,
  `choices.global_opinion`, colonne « Avis global »). Redéploiement, renommage et essai réel `56affea9…` consignés ;
  la recette voix d'Ulrich sur iPhone après le lot 7 reste à demander (dictée de l'avis non essayée à la voix). Vérifier dans `docs/etat_courant.md`, le CHANGELOG et la tâche
  Notion que le redéploiement de `sync-questionnaire`, le renommage de la colonne et l'essai réel du lot 7 sont bien
  consignés ; sinon, s'arrêter et le dire.
- Code concerné : `src/services/conversationalQuestionnaire.ts` (`baseDimensionQuestions`, `COVERAGE_POINTS`,
  `SECONDARY_ASPECTS`, `GLOBAL_OPINION_QUESTION`), `conversationalFollowUp.ts`, `questionnaireFollowUpBench.ts`,
  `settingsService.ts`, `QuestionnairesTab.tsx`, `IndexPRD4.tsx`.
- À trancher avec Ulrich : la question du bilan (« Pour finir, qu'avez-vous le plus aimé, et le moins aimé ? ») et
  l'avis global commencent toutes deux par « Pour finir ».

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main` et les sections « Recette voix
d'Ulrich après le lot 4 » et « Exécution lot 7 » de `docs/plan_questionnaire_conversationnel.md`. Puis expliquer
concrètement à Ulrich le mécanisme (quand une complémentaire part, qui la choisit, un exemple, ce qui est éditable ou
en dur) et obtenir sa validation avant de coder.

## Limites d'autorisation

- Base Caractères intouchable. Production distincte, non publiée sans accord. Aucune ligne ni colonne supprimée.
- Tout appel payant (banc, essai réel, message Lovable ≈ 0,5 crédit) : annoncer le coût avant. Toute migration ou
  écriture en base distante : passer par Lovable, avec accord.

## Validations

`npm run test:quality`, `npm run test:delivery`, tests du questionnaire, E2E conversationnels de
`tests/e2e/prd4-happy-path.spec.ts` verts ; captures 375 px et bureau (onglet Questions compris) ; banc rejoué ; essai
réel sandbox (≈ 11 envois sur 40 par heure) ; recette voix d'Ulrich sur iPhone à proposer.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` : branche du lot, CI complète sur la PR au HEAD exact contenant main à jour, fusion par
`node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, redéploiement par Lovable si une Edge Function change,
CHANGELOG, STORY, `docs/etat_courant.md`, plan et tâche Notion « Mise à jour questionnaire »
(https://app.notion.com/p/42362322e5958036bdb0e6de216610fb) à jour.

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot suivant, ou dire qu'il ne reste rien.

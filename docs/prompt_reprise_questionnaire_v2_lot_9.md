# AVA — Reprise questionnaire v2, lot 9 : recette des questions complémentaires

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant (ou dire qu'il ne reste rien), avec cette même obligation.

## Objectif

Recueillir la recette d'Ulrich sur le lot 8, corriger les seuls défauts qu'il signale, la consigner.

## État au départ

- Lot 8 livré (30 novembre, vérifier la PR fusionnée sur `origin/main`) : Admin › Données › Questionnaires ›
  « Questions » ; réglage `ava_questionnaire_questions` par environnement ; listes vides par défaut, seuil de 8 mots ;
  relance prioritaire, au plus une question en plus par étape.
- Essai réel sandbox `18f33580-78bd-4e3d-b4b5-dda255c087ab` « Complété » (micro simulé, réglage en stockage local).
- Jamais vérifié en vrai : enregistrement depuis l'onglet vers la base, relecture sur un autre appareil.
- Banc : 55/58 (`docs/eval/questionnaire_followup_bench_20261130.md`) ; « Le micro m'a un peu gêné. » n'a reçu aucune
  question de la liste 2 fois sur 2.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main` et la section « Lot 8 » de
`docs/plan_questionnaire_conversationnel.md`. Puis demander à Ulrich une seule chose à la fois, d'abord : écrire ses
questions complémentaires dans l'onglet (sandbox-ulrich) et toucher « Enregistrer ». Vérifier la ligne
`admin_settings` en lecture seule, puis lui proposer la passe à la voix sur iPhone avec une ou deux réponses courtes.

## Limites d'autorisation

- Base Caractères intouchable. Production distincte, non publiée sans accord. Aucune ligne ni colonne supprimée.
- Tout appel payant : annoncer le coût avant. Écriture ou migration distante par Lovable, avec accord.
- Hors périmètre sans demande : information essentielle éditable, envoi de la synthèse par email, « Points à couvrir »
  de la tâche Notion.

## Validations et livraison

Si du code change : `npm run test:quality`, `npm run test:delivery`, tests du questionnaire, E2E conversationnels,
captures 375 px et bureau, banc des relances (environ 0,009 $ par passage), essai réel sandbox. Livraison selon
`CLAUDE.md` / `AGENTS.md` : PR, CI au HEAD exact, `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET
--merge` via `~/CodeProjects/_shared/scripts/github-delivery-exec`, CHANGELOG, `docs/etat_courant.md`, plan et tâche
Notion « Mise à jour questionnaire » (https://app.notion.com/p/42362322e5958036bdb0e6de216610fb) à jour.

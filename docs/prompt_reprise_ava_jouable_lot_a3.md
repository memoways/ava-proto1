# Reprise — Ava jouable, lot A3 : Ava préparée (phrases et admin à quatre)

Prompt autonome, à coller dans un nouveau chat sur `/Users/ulrich/CodeProjects/memoways/ava-proto1`.

## Lire d'abord
`AGENTS.md`, `docs/etat_courant.md`, [`docs/plan_ava_leo_jouables.md`](plan_ava_leo_jouables.md) (§3.4, §3.5, §5 lot A3), `git status`,
six derniers commits d'`origin/main`, début du CHANGELOG, PR ouvertes. Vérifier qu'aucun autre agent ne travaille sur Ava.

## État au 30 décembre 2026
- A1 est fusionné et en ligne (`f4961248`) ; A2 est fusionné (SHA final dans le compte rendu et `git log origin/main`), non publié côté site.
- La base et `summarize-session`, `sync-reference-lines`, `sync-questionnaire` acceptent les quatre personnages.
- Registre : `ava` et `leo` en `unavailable`. Cinq versions publiées du Game Master : `[max, emma]`.
- Ava et Léo disent seulement « Allô ? » : aucune phrase d'accueil, de reprise, de rappel ou de secours.

## Objectif
Tout ce qu'il faut pour préparer Ava existe, sans la rendre jouable.

## Périmètre
1. Phrases d'Ava en fr, en, de (accueil, reprise, rappel, secours, texte « tu peux appeler Max et Emma ») : Claude propose, Romed relit.
   La relecture se fait dans une **page Notion Gamilab** (Tâches Storygami), jamais dans un fichier à remplir ; Ulrich transmet le lien.
2. Admin du §3.5 à quatre, dont `ReferenceLinesPage` (`HAS_LINES`), `useReferenceLines` (comptes des quatre) et `QuestionnairesTab`
   (Ava et Léo y sont nommés « Emma »).
3. « Comparer les environnements » : identifiants communs et quatre personnages. Contrôle de publication des langues.

## Hors périmètre
Registre `availability`, écran de choix, profils, versions du Game Master (A4). Production et publication du site.
Migration ou redéploiement sans accord. **Base Caractères Notion : lecture seule.**

## Autorisations
Écrire la page de relecture Notion et la tâche du lot : dans le périmètre. Tout le reste sur la base, les fonctions ou le site : accord d'Ulrich.

## Validations
Tests des écrans ; consignes envoyées pour Max et Emma identiques ; `npm run test:quality`, `npm run test:delivery`,
`npm run test:e2e:prepush` ; captures sans fenêtre ; relecture par un agent à contexte neuf ; schémas si un parcours change.
Les phrases ne sont pas validées tant que Romed ne les a pas relues : le dire.

## Livraison
Branche du lot, plan, CHANGELOG, `etat_courant.md`, PR (quoi, pourquoi, comment vérifié), CI verte sur le HEAD exact, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, branche du lot supprimée.

**Obligation à transmettre** : terminer par le prompt autonome du lot A4 (Ava ouverte en sandbox, plan §4 et §5), dans `docs/`, précédé de
son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), et transmettre cette même obligation.
Si aucun lot ne suit, le dire. Cette passation ne lance rien.

## Première action
`git pull --ff-only`, puis inventorier les phrases de Max et d'Emma à écrire pour Ava (`characterConversationContinuity.ts` et écrans).

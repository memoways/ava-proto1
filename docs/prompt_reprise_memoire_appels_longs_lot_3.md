# Prompt de reprise — S5 lot 3 : mesurer le protocole C et décider de la suite (mesure, puis petit code)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

À lancer **après** les appels du protocole C faits par Ulrich sur une sandbox où le lot 2 est publié. Si la décision
« où vivent les principes » (Ulrich + Romed) est prise, S3 lot 1 passe devant ; si la campagne de tests lot 2
(`docs/prompt_reprise_campagne_tests_decembre_lot_2.md`) est lancée, elle passe avant.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_memoire_appels_longs.md` (lots 1 et 2) et la section « Protocole C » de
`docs/feuille_de_route_decembre_2026.md`.

## État vérifié (8 décembre 2026, à revérifier contre origin/main)

- S5 lot 2 livré : prénom protégé, bloc « Faits établis » en tête de la mémoire (600 caractères hors des 1 200),
  résumé de session envoyé en `optimized_v3` (800 caractères), identifiants écartés. Fin d'appel sur les trois appels
  mesurés : 7 faits présents sur 15, 0 déformé, 8 perdus (avant : 5, 1, 9). Non publié à la livraison.
- Panne du résumé du 1er au 3 décembre établie (modèle retiré dans `summarize-session`). Restent silencieux : délai
  ou coupure réseau du résumé (`catch` de `summarizeSessionAsync`), et aucune ligne `llm_usage` pour le résumé.

## Objectif

1. Lister les appels du protocole C (`npm run eval:measure:long-calls -- --list --min 20`), écrire pour chacun le
   fichier de faits (`docs/eval/long_calls/facts_ID.json`, faits placés par Ulrich) et mesurer présents / déformés /
   perdus aux rangs 10, 20, 25 et après un raccrochage ; lire les répliques où les faits sont redemandés (retrouvés,
   déformés, inventés).
2. Dire si le résumé est bien envoyé à chaque tour à partir du 4e (relevé `session_summary` des sections du journal)
   et si le prénom tient.
3. Petit code client si utile et seulement lui : journaliser l'échec du résumé sur délai ou coupure réseau
   (`recordVoiceError` dans le `catch` de `summarizeSessionAsync`), avec test.
4. Proposer, chiffres à l'appui, s'il faut toucher aux plafonds du stockage (16 révélations) ou à la fenêtre ;
   décision d'Ulrich avant tout code.

## Limites

- Aucun réglage, aucune migration, aucune Edge Function, aucune production, aucune publication. Rejeu payant et banc
  seulement plafonnés et annoncés.
- Un seul agent actif sur Ava. Base Caractères Notion en lecture seule ; écriture Notion limitée à la tâche S5 (point
  daté, relu), workspace Gamilab vérifié par son ID (`7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md (`gh` et la garde via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`) ; Gami DigiDouble exclu.

## Validations et livraison

- Lot documentaire : rien. Si le point 3 touche `src/` : `npm run test:quality`, `npm run test:delivery`,
  `npm run test:e2e:prepush`.
- Livraison selon AGENTS : branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`, nettoyage de notre branche ;
  `docs/etat_courant.md`, CHANGELOG, STORY et `docs/plan_memoire_appels_longs.md` à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main, publication non faite. Puis le prompt de reprise suivant,
précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même
obligation ; ou dire qu'il n'en reste pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent n'est en cours, vérifier que la sandbox des
appels du protocole C portait bien le lot 2 (`data-commit-sha` de la page publiée, ou version de code relevée dans le
journal), puis lister les appels.

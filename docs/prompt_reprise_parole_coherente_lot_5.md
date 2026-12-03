# Prompt de reprise — parole cohérente entre fiches et code (lot 5)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/audit_longueur_maniere_de_parler_20261203.md`.

## État vérifié (3 décembre 2026, à revérifier)

- Base : main contenant l'audit (PR docs après `b00243f0`, #378). Aucun code ni fiche modifiés.
- Recette d'Ulrich : mécanique d'appel bonne ; Max récite et dérive. Retour de Romed sur les souvenirs : non reçu.

## Objectif

1. Première action : demander à Ulrich sa décision sur l'audit : S1, S2 ou autre ; textes proposés ; plafond (70 mots
   ou environ 180 avec `LLM_MAX_TOKENS` ≈ 700) ; avant ou après les tests des 4 à 6 décembre ; retour de Romed.
2. Appliquer la solution validée côté code, sans injonction contraire aux fiches ; mettre à jour tests et snapshots,
   aperçu « Ce que reçoit le personnage » et juge s'ils reprennent les textes changés. Rester souple.
3. Donner à Ulrich les retouches Notion exactes (une action à la fois) ; ne pas écrire dans les fiches.
4. Mesurer avant/après (longueur, répliques courtes, images répétées) ; annoncer le coût avant tout appel payant.

## Limites

Sandbox seulement ; aucune migration sans accord ; Base Caractères et prompts Notion en lecture seule ; changement de
`LLM_MAX_TOKENS` seulement après accord ; phrase fixe changée signalée dans la tâche Bible des réponses ; Edge
Functions touchées annoncées ; Gami DigiDouble exclu.

## Validations et livraison

`npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates` sur le HEAD exact ;
fusion par `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head
SHA_COMPLET --merge` (branche locale du même nom que la tête de PR) ; vérifier arbre et parent, nettoyer notre
branche, synchroniser main. Mettre à jour STORY, CHANGELOG, docs/etat_courant.md et la feuille de route.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié (mesures, écoute Romed, retouches de fiches), écrire le prompt
du lot suivant avec cette même obligation ; sinon le dire explicitement.

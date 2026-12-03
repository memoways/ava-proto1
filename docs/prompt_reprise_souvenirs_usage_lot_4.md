# Prompt de reprise — souvenirs, ligne d'usage et mesures (lot 4)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md (invariants expérience, cadre partagé, parole), docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis les points 1 et 5 de [l'ancien prompt](prompt_reprise_souvenirs_absents_lot_2.md), `docs/eval/souvenirs_lot1_mesures_20261124.md` et `docs/guide_romed_test_souvenirs_lot1.md`.

## État vérifié (3 décembre 2026, à revérifier)

- Sur main (lot « question qui rend la parole, autre prénom, prénom fantaisiste ») : `stopAfterQuestion` (`src/services/responseIntentStream.ts`), `earlierSelfIntroductions`, `RECALL_CONTEXT`, `ABRUPT_LEAVE_CONTEXT` (`src/services/callFarewell.ts`), `OPENING_PHASE_CONTEXT` (`src/services/volunteerBriefing.ts`), `frameChars` = 3 400.
- Orchestration sandbox-ulrich publiée `88c5eb8c` (n° 16) : `frame.enabled = true`, texte égal au défaut. Rien à publier.
- Retour de Romed sur les souvenirs : non reçu.
- Recette d'appel réel de ce lot : à faire par Ulrich après publication sandbox. Scénario : appeler Max en donnant un prénom fantaisiste (il tique), raccrocher sans au revoir, rappeler avec un autre prénom (il relève la coupure et le prénom), vérifier qu'après sa question il se tait.

## Objectif

1. D'abord demander à Ulrich le retour de sa recette et celui de Romed. Un défaut restant se diagnostique sur la session réelle (`conversation_log` en lecture seule via Lovable `query_database`). Regarder aussi si la coupure après question tronque des répliques utiles (questions rhétoriques).
2. Point 1 : ligne d'usage des souvenirs, une phrase, formulation validée par Ulrich. Seulement si le retour de Romed est arrivé.
3. Point 5 : mesures avec bruit (rejeu souvenirs, juge factualité 2 passages, tokens, latence). Annoncer le coût avant.

## Limites

Sandbox seulement ; aucune migration sans accord ; Base Caractères et prompts Notion en lecture seule ; phrase fixe changée signalée dans la tâche Bible des réponses ; Edge Functions touchées annoncées ; Gami DigiDouble exclu.

## Validations et livraison

`npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates` sur le HEAD exact ; fusion par `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA_COMPLET --merge` (branche locale du même nom que la tête de PR) ; vérifier arbre et parent, nettoyer notre branche, synchroniser main. Mettre à jour STORY, CHANGELOG, docs/etat_courant.md et la feuille de route.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire explicitement.

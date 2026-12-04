# Prompt de reprise — S1 lot 2 : scénarios fixes, mesures et juge

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), `docs/etat_courant.md`, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_banc_conversation.md` (lot 1 : usage, inventaire, limites)
et `docs/plan_chantiers_structurels.md` (S1).

## Objectif

Second lot de S1 : un banc de **~20 scénarios fixes** rejoués à chaque changement de parole, avec des mesures
automatiques et un juge. Il produit un rapport avant / après qui servira de preuve aux chantiers S2 à S5, à la place
de « publier pour écouter ».

## État vérifié (4 décembre 2026, à revérifier contre origin/main)

- Le lot 1 est livré sur main (SHA dans le CHANGELOG et la tâche Notion S1) :
  - `npm run eval:replay:call` rejoue un appel enregistré tour par tour ;
  - pas de nouvelle recherche, pas de nouveau Game Master ;
  - consigne réellement transmise, mémoire reconstruite depuis les deltas.
- Le lot 1 a ajouté les `evaluationOverrides` de `processPRD4Turn` (sans session seulement) :
  `frozenRagMatches`, `directorRuntime`, `speechRuntime`, `stateProfile`, `sessionSummary`, `skipPostTurn`.
- Mesures pures de `src/services/callReplay.ts` (`measureReply`) : mots, phrases, tics de `replyTics.ts`, phrases
  déjà dites plus tôt dans l'appel.
- Essai : appel `973aea25`, 0,0256 $, consigne identique sur 10 répliques
  ([rapport](eval/replay_call_20261204_973aea25.md)).
- Le rejeu ne poursuit pas sa propre conversation : chaque tour garde l'historique d'origine.
- Outils plus anciens à réutiliser ou à remplacer :
  - `npm run eval:tics` (`scripts/eval-judge/tics.ts`) ;
  - le corpus `scripts/eval-judge/speechLengthTurns.json` ;
  - le juge existant de `scripts/eval-judge/` (clé `llm_as_judge`, coûts via `llm_usage`).
- Télémétrie proposée au lot 1 et **non faite** (`pipeline` de chaque réplique, sans migration) :
  - `memory_last_turn` et palier lus ;
  - niveau de fiche ;
  - modèle, température et plafond ;
  - versions des réglages de jeu.

  Demander à Ulrich s'il la veut dans ce lot.

## Périmètre du lot

1. Choisir ~20 scénarios fixes, Max et Emma, tirés d'appels sandbox réels via le rejeu du lot 1. Chaque scénario est
   un tour figé, avec ses entrées et ce qui est attendu :
   - récit demandé et sa suite ;
   - question directe ;
   - transcription ratée ;
   - début d'appel ;
   - rappel ;
   - adieu ;
   - morts d'hier ;
   - relance courte.

   Les versionner sous forme de données (sans clé ni donnée personnelle hors sandbox).
2. Mesures automatiques sur chaque réplique, mises en commun avec `callReplay.ts` :
   - longueur et phrases ;
   - tics ;
   - redites dans l'appel ;
   - souvenirs donnés deux fois ;
   - chronologie du récit, si mesurable sans modèle ;
   - langue et alphabet.
3. Juge : une grille courte et écrite, qui dit si la réplique répond, reste dans le personnage et n'ajoute aucun
   fait absent des souvenirs. Le calibrer sur quelques répliques notées par Ulrich, sinon le dire.
4. Rapport avant / après entre deux SHA ou deux réglages, plusieurs passages par scénario, écart et bruit indiqués.
   Coût annoncé avant tout appel payant.

Hors périmètre : tout changement de comportement de la parole ; S2 (configuration commune) ; S4 (état d'appel).

## Limites

Données sandbox ; aucune écriture en base ni dans Notion hors tâches ; Base Caractères en lecture seule ; publication,
production, réglages, migration et redéploiement seulement avec accord ; coût annoncé avant tout appel payant ;
clés via `~/CodeProjects/_shared/scripts/agent-env` ; aucun accès au Trousseau ; GitHub par la voie directe
d'AGENTS.md ; Gami DigiDouble exclu ; préserver le travail étranger du checkout canonique.

## Validations et livraison

- Contrôles locaux : `npm run test:quality`, `npm run test:delivery` et les tests du banc.
- Fusion : CI `regression-gates` verte sur le HEAD exact, puis la garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`.
- Mettre à jour :
  - STORY et CHANGELOG ;
  - `docs/etat_courant.md` ;
  - `docs/plan_banc_conversation.md` ;
  - `docs/plan_chantiers_structurels.md` ;
  - la tâche Notion « S1 — Rejeu d'appel et banc de conversation ».
- Un seul lot, puis stop. Laisser le prompt du lot suivant (S2 lot 1 : configuration commune des sandbox, selon
  `plan_chantiers_structurels.md`) sous la même obligation, ou dire qu'il n'en reste pas.

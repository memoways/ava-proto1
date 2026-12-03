# Prompt de reprise — début d'appel, ton sur les morts, parité des sandbox (lot 8)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français), après la clôture du lot 7.

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/diagnostic_deux_sandbox_20261203.md`.

## État (3 décembre 2026, à revérifier)

**Lot réalisé le 3 décembre** ([plan et décisions](plan_parole_debut_appel_parite.md)) ; prompt conservé pour mémoire.

Lot 7 livré : filtre des déchets en fin de réplique (`stripTrailingGarble`). Non écouté ; publié et relu le
3 décembre (`6bbf2f98`). Température 1,4 comme cause : hypothèse non testée (rejeu estimé à 2,70 $, accord requis).

Écarts mesurés entre sandbox-ulrich et sandbox-romed dans le diagnostic ; fiches identiques. Constats : fin de
parole décidée trop tôt à la présentation ; fragment coupé compté comme échange dans le crescendo ; « La digue
cède » jouée sur la question des morts, avec énumération des tirs. Réglages non modifiés.

## Objectif

1. Proposer, puis avec accord appliquer : un fragment ou une réponse annulée n'avance pas le crescendo.
2. Proposer le réglage de fin de parole et des poussées de Max (valeurs, effet sur la latence).
3. Proposer quels réglages doivent être communs aux sandbox et comment les voir côte à côte ; Ulrich décide.

## Limites

Données sandbox seulement ; toute écriture de réglage, publication ou redéploiement seulement avec accord ; aucune
migration sans accord ; Base Caractères et prompts Notion en lecture seule ; coût annoncé avant tout appel payant ;
aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu ; préserver
`docs/prompt_reprise_ci_fiabilite_tous_projets.md` du checkout canonique.

## Validations et livraison

`npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates` sur le HEAD exact,
garde `ship-pr`. STORY, CHANGELOG, docs/etat_courant.md, feuille de route.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même
obligation ; sinon le dire explicitement.

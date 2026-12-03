# Prompt de reprise — ce qui a été entendu avant une coupure (lot 9)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français), après la clôture du lot 8.

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_parole_debut_appel_parite.md` et
`docs/diagnostic_deux_sandbox_20261203.md`.

## État (3 décembre 2026, à revérifier)

**Lot réalisé le 3 décembre** ([règles et limites](plan_replique_coupee.md)) ; prompt conservé pour mémoire, état ci-dessous dépassé (lot 8 publié, `67582efc`).

Lot 8 livré : le crescendo ne compte que les échanges entendus (texte livré ou 2 s de voix, `crescendoExchange`) ;
en voix ou avatar non progressifs, une réplique coupée enregistre `audibleMs`. Non écouté. À la clôture du lot 8,
publication non faite : relire `data-commit-sha`. Dernière publication connue : `6bbf2f98` (lot 7). Réglages non
modifiés.

Défauts constatés : (a) en sortie non progressive, une interruption nette enregistre « rien livré » même après 3 à
13 secondes de voix : le personnage ne sait pas qu'il a dit ce que le joueur a entendu ; (b) la phrase du joueur
n'est recollée (`continueCancelledPlayerTurn`) que si la réponse est annulée pendant la réflexion, pas quand elle
est coupée avant d'être entendue (session `fcd2eb8a`).

## Objectif

1. Proposer, puis avec accord appliquer : ce que l'historique du personnage garde d'une réplique coupée en sortie non
   progressive (rien n'est connu au mot près : ne pas inventer un texte entendu).
2. Proposer, puis avec accord appliquer : recoller la phrase du joueur quand la réponse est coupée avant d'être
   entendue.
3. Si Ulrich l'a demandé : rejeu pour la cause des déchets en fin de réplique (température 1,4, estimé 2,70 $).

## Hors lot

Parité des sandbox : lot à part, seulement après l'échange d'Ulrich avec Benoît et Romed ([tâche Notion](https://app.notion.com/p/42b62322e595810682eeef8c7c7fda66) ;
base : section 3 du plan du lot 8).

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

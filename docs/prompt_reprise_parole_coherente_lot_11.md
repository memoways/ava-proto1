# Prompt de reprise — panne du modèle après un début de voix (lot 11)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français), après la clôture du lot 10.

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_replique_coupee.md`.

## État (3 décembre 2026, à revérifier)

Lot 10 livré : en texte en flux, une coupure pendant l'écriture laisse un reçu (`cutStreamedReply.ts`,
`recordCutReply` dans `IndexPRD4.tsx`). Non écouté. Publication du lot 10 non faite à la clôture (lot 9 publié,
`4d832266`) : relire `data-commit-sha`. Redéploiement de `rewrite-query`, `rag-question-corpus`, `describe-video` et
`transcribe-video` non vérifié.

## Objectif

1. En texte en flux, si le modèle échoue (sans coupure) alors que la voix a commencé, rien n'est enregistré : ni
   réplique ni reçu (lu dans le code, non reproduit). Le reproduire par un test, proposer, puis avec accord appliquer
   (même mécanisme que le lot 10, statut `failed`).
2. Si Ulrich le demande : rejeu pour la cause des déchets en fin de réplique (température 1,4, estimé 2,70 $).

## Hors lot

Parité des sandbox : lot à part, après l'échange d'Ulrich avec Benoît et Romed
([tâche Notion](https://app.notion.com/p/42b62322e595810682eeef8c7c7fda66)).

## Limites

Données sandbox seulement ; écriture de réglage, publication, redéploiement et migration seulement avec accord ;
Base Caractères et prompts Notion en lecture seule ; coût annoncé avant tout appel payant ; aucun accès au
Trousseau ; GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu ; préserver
`docs/prompt_reprise_ci_fiabilite_tous_projets.md` du checkout canonique.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, CI `regression-gates` sur le HEAD exact, garde `ship-pr`. STORY,
CHANGELOG, docs/etat_courant.md, feuille de route.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même
obligation ; sinon le dire explicitement.

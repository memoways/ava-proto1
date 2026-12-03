# Prompt de reprise — écoute du récit demandé (parole cohérente, lot 12)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français), après la publication du lot 11 et un appel d'essai.

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_recit_demande.md`.

Exécuté le 3 décembre 2026 : voir [lot 12](plan_recit_demande.md#lot-12--un-moment-vécu-pas-une-déposition). Conservé pour trace.

## État (3 décembre 2026, à revérifier)

Lot 11 fusionné (récit demandé, reçu `failed` après panne). Non publié et non écouté à la clôture ; relire
`data-commit-sha`. Retouches Notion proposées pour Max et Emma, non appliquées à la clôture : les fiches disent encore
« tu ne vérifies pas systématiquement sa satisfaction ». Redéploiement de `rewrite-query`, `rag-question-corpus`,
`describe-video` et `transcribe-video` non vérifié.

## Objectif

Lire en lecture seule l'appel d'essai d'Ulrich sur sandbox-ulrich et dire, répliques à l'appui : chaque demande de
récit est-elle reconnue ; Max entre-t-il dans le récit sans annoncer de limite ; répond-il à ce qui est demandé ;
s'arrête-t-il en vérifiant ; une réplique est-elle coupée par le code ; les questions simples restent-elles brèves.
Corriger seulement les défauts constatés (formules reconnues, nombres, consigne), après explication concrète et accord
pour toute règle de jeu.

## Hors lot

Rejeu température (environ 2,70 $) seulement sur demande. Parité des sandbox : lot à part
([tâche Notion](https://app.notion.com/p/42b62322e595810682eeef8c7c7fda66)).

## Limites

Données sandbox seulement ; écriture de réglages, production, publication, redéploiement et migration seulement avec
accord ; Base Caractères et prompts Notion en lecture seule ; coût annoncé avant tout appel payant ; aucun accès au
Trousseau ; GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu ; préserver
`docs/prompt_reprise_ci_fiabilite_tous_projets.md` du checkout canonique.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, CI `regression-gates` sur le HEAD exact, garde `ship-pr`. STORY,
CHANGELOG, etat_courant, feuille de route. Un seul lot, puis stop, avec le prompt du lot suivant sous la même
obligation (ou dire qu'il n'en reste pas).

# Prompt de reprise — écoute du récit sans redites (parole cohérente, lot 15)

> **Remplacé le 4 décembre 2026** : micro-lots de parole gelés par Ulrich. Ne pas exécuter ; voir
> [chantiers structurels](plan_chantiers_structurels.md) et [S1 lot 1](prompt_reprise_banc_conversation_lot_1.md).

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français), après la publication du lot 14 et un appel d'essai.

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_recit_demande.md` (lots 13 et 14).

## État (4 décembre 2026, à revérifier)

Lot 13 publié (`73af31bc`). Lot 14 : PR et SHA dans le compte rendu de livraison ; non publié et non écouté à la
clôture, relire `data-commit-sha`. Texte Notion de Max (lot 13) sur sandbox-ulrich seulement ; Emma non retouchée.
Redéploiement de `rewrite-query`, `rag-question-corpus`, `describe-video`, `transcribe-video` non vérifié.

## Objectif

Demander d'abord à Ulrich son impression, puis lire en lecture seule son appel d'essai (sandbox-ulrich) et dire,
répliques à l'appui : faits redits ; « et après » reconnu ; souvenirs envoyés (`conversation_log[].pipeline.prompt`)
sans doublon sur les suites, et s'ils avancent ou reculent dans la chronologie ; gestes absents du canon ; fins
différentes jusqu'à la question. Selon le résultat, proposer avec exemple : (a) suivre l'ordre de la chronologie à une
suite de récit ; (b) premier récit « hier » sans souvenir d'hier ; (c) retouche des phrases toutes faites de la fiche
de Max (Ulrich l'applique) ; (d) tempérament vocal de Max ; puis le texte d'Emma. N'appliquer rien sans accord.

## Limites

Données sandbox ; publication, production, réglages, migration et redéploiement seulement avec accord ; Base
Caractères et prompts Notion en lecture seule ; coût annoncé avant tout appel payant ; aucun accès au Trousseau ;
GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu ; préserver
`docs/prompt_reprise_ci_fiabilite_tous_projets.md` du checkout canonique.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, CI `regression-gates` sur le HEAD exact, garde `ship-pr`. STORY,
CHANGELOG, etat_courant, feuille de route. Un seul lot, puis stop, avec le prompt du lot suivant sous la même
obligation (ou dire qu'il n'en reste pas).

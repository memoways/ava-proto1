# Prompt de reprise — écoute du récit pénible (parole cohérente, lot 14)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français), après la publication du lot 13 et un appel d'essai.

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_recit_demande.md` (sections lot 12 et lot 13).

## État (4 décembre 2026, à revérifier)

Lot 13 fusionné (PR et SHA dans le compte rendu de livraison ; relire origin/main). Non publié et non écouté à la
clôture ; relire `data-commit-sha` (le lot 12, `0a5d7e04`, était publié). Texte Notion proposé pour Max au lot 13, non
appliqué à la clôture ; texte d'Emma non retouché. Redéploiement de `rewrite-query`, `rag-question-corpus`,
`describe-video` et `transcribe-video` non vérifié.

## Objectif

Demander d'abord à Ulrich son impression à l'oreille, puis lire en lecture seule son appel d'essai sur sandbox-ulrich
et dire, répliques à l'appui : le récit coûte-t-il (mots cherchés, reprises) sans tic répété ; chaîne de faits au
premier récit ; fins différentes (cale, détail, question) ; question qui met en cause, jamais de vérification ;
« pourquoi pas » continue ; questions simples brèves ; répliques tronquées par le retrait d'une question. Si le texte
convient mais que la manière de le dire reste légère : examiner le tempérament vocal de Max (sans éclat, intensité 1
au plus sur sandbox-ulrich), trace de diagnostic activée pour connaître les états joués. Ensuite compléter le texte
d'Emma. Proposer avec exemple et n'appliquer rien sans accord.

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

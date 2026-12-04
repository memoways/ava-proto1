# Prompt de reprise — écoute du récit vécu (parole cohérente, lot 13)

**Exécuté le 4 décembre 2026** : voir [plan](plan_recit_demande.md#lot-13--raconter-coûte-la-fin-change) et [reprise lot 14](prompt_reprise_parole_coherente_lot_14.md).

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français), après la publication du lot 12 et un appel d'essai.

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_recit_demande.md` (section lot 12).

## État (3 décembre 2026, à revérifier)

Lot 12 fusionné (PR et SHA dans le compte rendu de livraison ; relire origin/main). Non publié et non écouté à la
clôture ; relire `data-commit-sha` (le lot 11, `8707e653`, était publié). Textes Notion proposés pour Max et Emma, non
appliqués à la clôture. Redéploiement de `rewrite-query`, `rag-question-corpus`, `describe-video` et
`transcribe-video` non vérifié.

## Objectif

Lire en lecture seule l'appel d'essai d'Ulrich sur sandbox-ulrich et dire, répliques à l'appui : un seul moment par
réplique ; vécu et sans recul plutôt que chronologie ; faits non redits ; « comment tu l'as vécu » répond au vécu ; la
question de vérification est dite (compter les phrases : coupe à 14 ou 105 mots) ; « et après ? » avance ; les
questions simples restent brèves. Vérifier si les textes Notion sont appliqués et synchronisés. Corriger seulement les
défauts constatés, après explication concrète et accord pour toute règle de jeu.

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

# Prompt de reprise — situation actuelle régénérée : une seule personne, phrases justes

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, `git status`, les six derniers commits de main, le début du
CHANGELOG, puis `docs/synchro_notion_sans_effacement.md` et `supabase/functions/_shared/situationSummaryPrompt.ts`.

## État vérifié (3 décembre 2026, à revérifier)

`sync-notion` redéployée (`eee3c82f`), plus d'effacement. Les textes régénérés par `gpt-5.6-luna` sur sandbox-ulrich
mélangent 3e personne, « tu » et « vous » ; celui d'Emma contient « La police, surchargée, ne peut pas arrêter. ».
sandbox-romed et sandbox-benoit portent la copie du texte de production. Production intacte.

- Crescendo de la parole codé et fusionné sur main ([plan](plan_crescendo_parole.md)) : non publié, non écouté,
  écran Admin non vu. Publication (elle emporte le lot 5 et touche `prod`) et retouche Notion « récit seulement une
  fois la confiance installée » : à Ulrich. Vérifier où elles en sont avant de commencer ; ne rien publier sans accord.
- Fichier étranger non suivi `docs/prompt_reprise_ci_fiabilite_tous_projets.md` (checkout canonique) à préserver.

## Objectif

1. Comparer les textes sandbox-ulrich à la fiche (faits, personne grammaticale), proposer à Ulrich la correction
   (consigne `v1_coverage`, `v2_second_person` ou autre) avec un exemple ; annoncer le coût avant tout appel payant.
2. Appliquer le choix, tests, faire redéployer `sync-notion` avec son accord (fonction commune à la production),
   resynchroniser Max une fois et vérifier qu'aucun champ ne disparaît.

## Limites, livraison, clôture

Sandbox seulement pour les données ; aucune migration sans accord ; Base Caractères Notion en lecture seule ; Gami
DigiDouble exclu. Coût annoncé avant tout appel payant ; publication et redéploiement Lovable seulement avec accord.
Garde `ship-pr`. Un seul lot, puis stop, avec le prompt du lot suivant sous la même obligation ;
ensuite `docs/prompt_reprise_parole_coherente_lot_6.md`.

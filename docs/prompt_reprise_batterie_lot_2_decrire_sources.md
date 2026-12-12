# Reprise — batterie de cinématiques, lot 2 : décrire les 302 sources

Lis `docs/plan_batterie_cinematiques.md` dans `~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier
`git status`, branches et PR ouvertes) et réalise **le lot 2, et seulement lui**. Réponds en français simple.

## Objectif

Écrire un brouillon de description sur chacune des 302 lignes de la base Notion « Sources cinématiques », pour qu'Ulrich
ou Romed n'aient plus qu'à relire, en commençant par la scène pilote « devant le chalet, J-1 » (images 209 à 261 environ).

## État vérifié (fin du lot 1, 12 décembre 2026)

- Workspace Notion Gamilab, get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2` (à vérifier avant toute écriture).
- Base « Sources cinématiques » `43462322e5958194bd4bf432cb1e62e9`, source de données
  `collection://43462322-e595-8174-bc5a-000b6d1eb75b` : 302 lignes, numéros 1 à 302, Type « Image fixe », PNG d'origine
  dans « Fichier » et en couverture, « Nom du fichier » exact, « Relu » décoché. Titres tirés du nom de fichier, **sans
  accents** (« 237 — une femme agee braque un pistolet visage en colere »).
- Bases « Plans cinématiques » (`collection://43462322-e595-819e-9e73-000b8bb63cad`) et « Essais cinématiques »
  (`collection://43462322-e595-8133-ba37-000be2c03916`) : vides. Identifiants et écarts : section 5 du plan, « Créé au lot 1 ».
- Les mêmes PNG sont lisibles en local, lecture seule :
  `~/Library/CloudStorage/Dropbox-Comptepersonnel2/MEMOProjets/AVA/Images/Images du film/Exports ciblés sans bandes`.

## À faire

1. **Rassembler les repères** (lecture seule) : timeline de Max et des autres personnages (codes `max:J-1.08`, jours,
   lieux tels qu'écrits) dans les prompts personnages (`character_prompts`, et docs du dépôt qui la citent :
   `docs/eval/cinematiques_fiches_production_20261212.md`, `docs/plan_cinematiques_souvenirs.md`) ; Base Caractères et
   Storyworld AVA en **lecture seule**. Noter les sources utilisées.
2. **Regarder chaque image** (fichier local, aucun service payant) et proposer : Jour du film, Lieu (formulation des
   souvenirs), À l'écran (personnages nommés seulement si sûr ; sinon « autre personne »), Souvenirs (codes de timeline,
   seulement si la correspondance est claire), Cadre, Lumière, Description IA (2 à 4 phrases factuelles : qui, où, quoi,
   ce qui pourrait bouger), et un **titre relu** (accents rétablis, personnages nommés : « 237 — Agotha braque un
   pistolet, visage en colère »). Doute : le dire dans « Notes » plutôt que deviner.
3. **Ordre** : d'abord 209 à 261 (devant le chalet, J-1), montrées à Ulrich comme échantillon avant le reste ; puis
   toutes les autres, par blocs de jours.
4. **Écrire dans Sources seulement** ; « Relu » reste **décoché** (c'est l'humain qui le coche). Ne pas toucher à
   « Fichier », « Numéro », « Nom du fichier », « Type ».
5. **Contrôler** : 302 lignes avec Description IA non vide, Jour du film et Cadre remplis ; liste des lignes en doute.
6. Mettre à jour le plan (écarts, nombre de lignes en doute), CHANGELOG, STORY, `docs/etat_courant.md` ; reçu daté
   sur la tâche de référence ([Cadrer une centrale…](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f)) et sur
   `43262322e5958121bbaac7df7ccc088f`, après accord d'Ulrich sur le texte.

## Limites

Écritures Notion autorisées : les lignes de « Sources cinématiques » et les deux tâches. **Rien d'autre** : aucune
modification de « Vidéos AVA », de Plans ou d'Essais ; Base Caractères en lecture seule (interdiction formelle) ;
aucune automatisation. Aucune génération d'image ou de vidéo, aucun appel payant (pas de Magnific, Higgsfield ni
autre service de vision externe), aucun dépôt Gumlet, aucun réglage, migration, redéploiement ni publication. Pas de
plan ni de prompt (lot 3). Dossier Dropbox en lecture seule. Aucun accès au Trousseau ; jeton éventuel par
`~/CodeProjects/_shared/scripts/agent-env` seulement.

## Validations et livraison

Docs seulement : `npm run test:quality` et `npm run test:delivery`. Livraison selon CLAUDE.md et AGENTS.md : commit,
push, PR, CI, fusion par `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, vérification sur origin/main, synchronisation, nettoyage de la
branche du lot.

Puis arrête-toi et donne le prompt de reprise du lot 3 du plan (plans et prompts du pilote), précédé de son
explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation
pour le lot suivant.

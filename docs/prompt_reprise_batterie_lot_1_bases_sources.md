# Reprise — batterie de cinématiques, lot 1 : créer les trois bases Notion et importer les 302 images

Lis `docs/plan_batterie_cinematiques.md` dans `~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier
`git status`, branches et PR ouvertes) et réalise **le lot 1, et seulement lui**. Réponds en français simple.

## Objectif

Créer dans Notion Gamilab les trois bases de la production des cinématiques, puis remplir la base Sources avec les
302 images du film exportées par Ulrich.

## État vérifié (12 décembre 2026)

- Plan approuvé par Ulrich : trois bases (Sources, Plans, Essais), sous « Bases éditoriales AVA », PNG d'origine dans
  Notion. Structure et propriétés : section 5 du plan.
- Workspace Notion : Gamilab, get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2` (à vérifier avant toute écriture).
- Page parente : « Bases éditoriales AVA », `30362322e595801d8c7becae6896c79c` (celle qui contient « Vidéos AVA »,
  base `478685a5b31e45b5bc534bcf905b9124`).
- Images : 302 PNG, 1920 × 1012, 416 Mo, nommés `NNN_titre-descriptif.png` (001 à 302, ordre du film, titres écrits
  par une IA), dans
  `~/Library/CloudStorage/Dropbox-Comptepersonnel2/MEMOProjets/AVA/Images/Images du film/Exports ciblés sans bandes`.
  Ulrich a donné ce chemin ; lecture seule, ne rien déplacer ni renommer.
- Rien n'existe encore : aucune base, aucune ligne.

## À faire

1. **Montrer à Ulrich la structure finale** des trois bases (noms, propriétés, types, options, relations, vues), telle
   que dans le plan, avec les ajustements éventuels, et **attendre son accord une fois** avant de créer.
2. **Créer les trois bases** sous « Bases éditoriales AVA » : « Sources cinématiques », « Plans cinématiques »,
   « Essais cinématiques », avec leurs relations (Sources ↔ Plans, Plans ↔ Essais, Essais → Sources). Les liens vers
   « Vidéos AVA » restent de simples liens : **aucune propriété ajoutée à « Vidéos AVA »**.
3. **Choisir la voie d'import** des fichiers et le dire en une phrase : outil Notion natif fichier par fichier, ou
   script local avec l'API Notion (jeton par `~/CodeProjects/_shared/scripts/agent-env` seulement ; si une validation
   d'Ulrich est nécessaire, abandonner cette voie). Essayer sur 3 images, montrer le résultat, puis importer le reste.
4. **Importer les 302 images** : une ligne par image, Titre (« 237 — femme âgée braque un pistolet », tiré du nom de
   fichier), Numéro, Type « Image fixe », Nom du fichier, Fichier (le PNG, aussi en couverture), « Relu » décoché.
   Les autres propriétés restent vides : elles sont l'objet du lot 2.
5. **Vues** : une galerie triée par Numéro, un tableau ; dans Plans et Essais, un tableau et un tableau par État.
6. **Contrôler** : 302 lignes, 302 fichiers lisibles, numéros 001 à 302 sans trou ni doublon ; ouvrir 5 lignes au
   hasard et comparer au fichier d'origine.
7. Mettre à jour `docs/plan_batterie_cinematiques.md` (identifiants des bases, écarts avec le plan), CHANGELOG, STORY,
   `docs/etat_courant.md`. Si un script d'import est écrit, il va dans `scripts/` avec son test ou sa notice.
8. Reçu daté sur la tâche de référence
   ([Cadrer une centrale…](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f)) et sur
   `43262322e5958121bbaac7df7ccc088f`, après accord d'Ulrich sur le texte.

## Limites

Écritures Notion autorisées : les trois nouvelles bases et leurs lignes, les deux tâches. **Rien d'autre** : aucune
modification de « Vidéos AVA » (schéma, pages, vues), Base Caractères en lecture seule, aucune automatisation, aucun
bouton, aucun worker. Aucune génération d'image ou de vidéo, aucun appel payant, aucun dépôt Gumlet, aucun réglage,
aucune migration, aucun redéploiement, aucune publication. Pas de description des images (lot 2), pas de plan ni de
prompt (lot 3). Aucun accès au Trousseau ; aucun secret dans un fichier versionné.

## Validations et livraison

Docs seulement, ou docs et un script : `npm run test:quality` et `npm run test:delivery`. Livraison selon CLAUDE.md et
AGENTS.md : commit, push, PR, CI, fusion par `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, vérification sur origin/main, synchronisation, nettoyage de la
branche du lot.

Puis arrête-toi et donne le prompt de reprise du lot 2 du plan (décrire les sources), précédé de son explication
simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation pour le lot
suivant.

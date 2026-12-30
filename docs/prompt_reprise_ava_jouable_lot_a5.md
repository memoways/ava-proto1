# Reprise — Ava jouable, lot A5 : recette d'Ava

Prompt autonome, à coller dans un nouveau chat sur `/Users/ulrich/CodeProjects/memoways/ava-proto1`.

## Lire d'abord
`AGENTS.md`, `docs/etat_courant.md`, [`docs/plan_ava_leo_jouables.md`](plan_ava_leo_jouables.md) (§3.4, §4, §6, §7), `git status`,
six derniers commits d'`origin/main`, début du CHANGELOG, PR ouvertes. Vérifier qu'aucun autre agent ne travaille sur Ava.
Lire les réponses de Romed dans sa [page de relecture des phrases](https://app.notion.com/p/44662322e59581929ab0ce73fb02ee68).

## État au 30 décembre 2026
- A1 à A4 livrés. Ava est active dans le code, appelable là où son profil est activé et complet et où la version publiée du Game
  Master la nomme. Léo fermé. Production : liste `[max, emma]`, garde-fou « suicide » encore présent dans ses consignes.
- **À vérifier avant tout** : le site publié contient A4 ; pour chaque sandbox, profil d'Ava activé et complet, et version du Game
  Master avec Ava (Admin › Personnages et Game Master). Les cases « tests » et « isolation » d'Ava y sont **provisoires**.
- Phrases d'Ava non validées tant que Romed n'a pas répondu ; anglais et allemand non saisis.

## Objectif
Savoir si Ava tient à l'oreille et ne déborde pas, et corriger ce qui doit l'être.

## Périmètre
1. Page Notion (Gamilab) avec la grille du §6, une ligne par point, à remplir par Romed et Ulrich ; Ulrich transmet le lien.
2. Lire les réponses et les parties réelles (conversations et journal), corrections bornées avec test ou exemple versionné.
3. Non-régression : un appel Max et un appel Emma réels.
4. Confirmer ou retirer les cases provisoires d'Ava selon le verdict.

## Hors périmètre
Production (lot A6, accord distinct), Léo, vidéo et visages. Base Caractères Notion : **lecture seule**. Ne pas réindexer souvenirs
ni vidéos sans prévenir Ulrich.

## Décisions à demander à Ulrich
Toute écriture dans une base de sandbox, la saisie de l'anglais et de l'allemand (base commune), la publication du site.

## Validations
Grille remplie par un humain ; `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` si du code change ;
relecture par un agent à contexte neuf.

## Livraison
Branche du lot, plan, CHANGELOG, `etat_courant.md`, PR, CI verte sur le HEAD exact, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, branche supprimée.

**Obligation à transmettre** : si un lot suit (A6, production), terminer par son prompt autonome dans `docs/`, précédé de son
explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), et transmettre cette même obligation. Si
rien ne suit, le dire. Cette passation ne lance rien.

## Première action
`git pull --ff-only`, lire les réponses de Romed, vérifier l'état d'Ava dans les quatre sandbox.

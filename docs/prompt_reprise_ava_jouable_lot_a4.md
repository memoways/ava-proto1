# Reprise — Ava jouable, lot A4 : Ava ouverte en sandbox

Prompt autonome, à coller dans un nouveau chat sur `/Users/ulrich/CodeProjects/memoways/ava-proto1`.

## Lire d'abord
`AGENTS.md`, `docs/etat_courant.md`, [`docs/plan_ava_leo_jouables.md`](plan_ava_leo_jouables.md) (§3.4, §4, §5 lot A4, §7), `git status`,
six derniers commits d'`origin/main`, début du CHANGELOG, PR ouvertes. Vérifier qu'aucun autre agent ne travaille sur Ava.
Lire les réponses de Romed dans sa [page de relecture des phrases](https://app.notion.com/p/44662322e59581929ab0ce73fb02ee68).

## État au 30 décembre 2026
- A1 en ligne ; A2 (base, fonctions) et A3 (phrases, admin à quatre) fusionnés ; A3 non publié (SHA : `git log origin/main`).
- Registre : `ava` et `leo` en `unavailable`. Cinq versions publiées du Game Master : `[max, emma]`.
- Phrases d'Ava non validées tant que Romed n'a pas répondu ; anglais et allemand non saisis dans l'app.

## Objectif
Ava peut être appelée dans `sandbox-romed`, et nulle part ailleurs.

## Périmètre
1. Corrections de Romed sur les phrases, s'il en a.
2. Registre `ava` actif. Écran de choix piloté par les données : pour Ava et Léo, `enabled === true` **et** `ready` ; Max et Emma gardent
   leur règle actuelle. Texte « tu peux appeler… » (fr, en, de, propositions dans la page de Romed).
3. **Avant toute ouverture** : contrôle de la liste du Game Master au premier appel, à la reprise et à l'écran de choix (faille du §4), avec test.
4. Contrôle des fiches limité aux environnements où Ava a une fiche ; raccourci d'appel ; voix « grave » (`tts/performanceIntent.ts`).
5. Garde-fou « suicide » du Game Master étendu à Ava et Léo : **change les consignes pour Max et Emma aussi**, demander l'accord.
6. Textes vidéo du questionnaire qui ne nomment que Max et Emma.
7. Puis, avec accord, données de `sandbox-romed` seulement : synchroniser Ava seule, réenregistrer le profil, cases « tests » et « isolation »
   provisoires, activer, publier une version du Game Master avec Ava.

## Hors périmètre
Production, Léo, vidéo et visages. Base Caractères Notion : **lecture seule**. Ne pas réindexer souvenirs ni vidéos sans prévenir Ulrich.

## Décisions à demander à Ulrich
Ouvrir Ava en voix seule (proposé : oui) ; garde-fou « suicide » étendu (proposé : oui) ; écriture dans `sandbox-romed` ; saisie de
l'anglais et de l'allemand (base commune) ; publication du site.

## Validations
e2e : Ava visible avec `enabled` vrai, grisée sinon ; **profil complet mais absent de la liste du Game Master : pas d'appel** ; Léo grisé ;
Max et Emma inchangés. Un appel réel en voix, reprise et rappel. `npm run test:quality`, `npm run test:delivery`,
`npm run test:e2e:prepush` ; captures sans fenêtre ; relecture par un agent à contexte neuf ; schémas `05_notion_app` et `06_donnees`.

## Livraison
Branche du lot, plan, CHANGELOG, `etat_courant.md`, PR, CI verte sur le HEAD exact, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, branche du lot supprimée.

**Obligation à transmettre** : terminer par le prompt autonome du lot A5 (recette d'Ava, plan §6), dans `docs/`, précédé de son explication
simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), et transmettre cette même obligation. Si aucun lot ne suit,
le dire. Cette passation ne lance rien.

## Première action
`git pull --ff-only`, lire les réponses de Romed, puis écrire le test « absent de la liste du Game Master : pas d'appel ».

# Prompt de reprise — Multilingue, lot M6 « Vidéos »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : rien d'obligatoire. Valider avant ou après les textes anglais ajoutés par M5 et M8
(323 au catalogue). Les deux propositions de M8 sont faites par M8b (langue dans Notion, lecture française en
base).

---

Ava — lot « Multilingue M6 : vidéos en anglais » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (sections 3.6, 4,
« Exécution lot M5 » : correctif proposé pour les extraits, « Exécution lot M8 », « Lot M8b »).

## État à la clôture de M8b (9 décembre 2026) — à revérifier

- M8b : propriété « Langue » dans la base Notion « Questionnaire AVA » ; lecture française des questionnaires en
  base (`questionnaire_french_readings`), envoyée à Notion par `sync-questionnaire` (action admin
  `french_reading`). Migration appliquée (drizzle 0036), fonction redéployée ; site publié encore sur M5 à la clôture.
  Non vérifié : « Langue » sur une vraie ligne et lecture française de bout en bout (vérifier au premier questionnaire
  anglais, sans le provoquer).

- Interface, personnages, règles du moteur et questionnaire à la voix suivent la langue de la session ; anglais
  « Publique » en production ; le site publié suit main : lire `data-commit-sha` sur https://ava-proto1.lovable.app
  avant toute affirmation de publication.
- Extraits en session anglaise : possibles surtout par le lien avec un souvenir ; les textes vidéo restent français.
- PR ouvertes à préserver : relire la liste. Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M6)

1. Inventorier ce qui est français dans le parcours vidéo : introduction, teaser, cinématiques, sous-titres,
   titres et capsules, textes lus par le sélecteur d'extraits et par le contrôle du mot commun.
2. Textes de vidéo traduits par langue (portée `video` de `translations_global`), lus par le sélecteur et le contrôle ;
   champs admin préservés par la synchro Notion.
3. Pistes de sous-titres par langue pour les extraits ; introduction et teaser dans la bonne langue ; cinématique
   inchangée en français.
4. Toute migration, Edge Function, base Notion ou réglage : le proposer d'abord (accord d'Ulrich requis).

## Limites

Français inchangé ; Base Caractères Notion en lecture seule, interdiction formelle ; aucune traduction écrite ni
validée par l'agent ; aucun réglage, aucune production, aucune migration ni Edge Function sans accord ; toute
dépense LLM annoncée avant ; Notion limité à la tâche M ; un seul agent actif.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage, vérification de main ; état
courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action pour Ulrich « À toi maintenant », puis le prompt
de reprise du lot suivant (M7, avatars) précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant
de le lancer, comment), avec cette même obligation.

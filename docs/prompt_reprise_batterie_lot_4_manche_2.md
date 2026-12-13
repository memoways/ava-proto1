# Reprise — batterie de cinématiques, lot 4, manche 2

Lis `docs/plan_batterie_cinematiques.md` (section « Fait au lot 4, manche 1 ») et
`docs/eval/cinematiques_pilote_manche1_higgsfield_20261213.md` dans `~/CodeProjects/memoways/ava-proto1` (main à
jour ; vérifier `git status`, branches et PR ouvertes). Réalise **la manche 2 du lot 4, et seulement elle**. Réponds
en français simple.

## Objectif

Générer les quatre autres plans C4 (J-1.06, J-1.07, J-1.09, J-1.12) et refaire J-1.10 avec un prompt resserré, sur
les modèles retenus en manche 1 (Seedance 2.0 et Grok dans Higgsfield), puis comparer, inscrire les essais dans Notion
et proposer un essai à retenir par plan.

## État vérifié (13 décembre 2026, fin de la manche 1)

- Tableau Higgsfield « AVA — Cinématiques (pilote C4) » : `cc641f1e-3511-4da4-91d3-acb6714be53e`, deux lignes
  (J-1.08, J-1.10) avec images et six vidéos. Notion Gamilab (get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) :
  Plans `collection://43462322-e595-819e-9e73-000b8bb63cad` (6 « Prompt validé », J-1.08 et J-1.10 « À juger ») ;
  Essais `collection://43462322-e595-8133-ba37-000be2c03916` (6 lignes « À juger »).
- Images recadrées 16:9 prêtes : `~/Downloads/ava-cinematiques-pilote/J-1.0x_srcNNN.jpg`.
- Dans la session Claude Code, le connecteur Higgsfield n'expose ni le dépôt d'image, ni `generate_video`, ni
  `jobs_wait` ; il expose le tableau (`canvas_add`, `canvas_run` avec prix, `canvas_read` avec résultats).

## Règles d'Ulrich (permanentes)

Droits acquis : jamais une question. Personne ne parle, aucune musique ; ambiance naturelle seulement ; jeu sobre,
fidèle à l'image. Abonnements existants seulement (Higgsfield, Magnific, Runway, Grok), dans leurs projets ; pas de
nouveau service payant. Ne s'arrêter que s'il manque une clé ou un connecteur.

## À faire

1. Relire les notes d'Ulrich dans Essais, s'il y en a, et en tenir compte.
2. Chercher d'abord une voie de dépôt automatique (connecteur complet dans la session, ou API de l'abonnement) ; si
   aucune, demander à Ulrich de glisser les quatre images sur le tableau, en une seule action.
3. Resserrer le prompt de J-1.10 dans Notion (Max reste en place, ne fait aucun pas ; aucune tache sur les vêtements).
4. Ajouter les nœuds Seedance 2.0 et Grok pour les cinq plans, relier les images, chiffrer, lancer, lire les
   résultats (trois images par vidéo), inscrire chaque essai dans Essais, passer les plans « À juger ».
5. Compléter la comparaison dans `docs/eval/`, mettre à jour le plan, CHANGELOG, STORY, état courant.

## Limites

Écritures Notion : Essais, état des Plans (« En génération », « À juger »), prompt de J-1.10. Jamais « Retenu »,
« En test » ni « En ligne ». Sources, « Vidéos AVA » et Base Caractères non modifiés. Aucun dépôt Gumlet, aucune
automatisation, migration, redéploiement ni publication. Dropbox en lecture seule. Secrets par `agent-env`
seulement ; aucun accès au Trousseau.

## Validations et livraison

Docs seulement : `npm run test:quality` et `npm run test:delivery`. Livraison selon CLAUDE.md et AGENTS.md (PR, garde
`ship-pr` via `github-delivery-exec`, vérification sur origin/main, synchronisation). Puis s'arrêter et donner le
prompt de reprise suivant, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le
lancer, comment), avec la même obligation pour le lot suivant.

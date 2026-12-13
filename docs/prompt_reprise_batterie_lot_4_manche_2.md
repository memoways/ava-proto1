# Reprise — batterie de cinématiques, lot 4, manche 2 (après le lot 4 bis)

Lis `docs/plan_batterie_cinematiques.md` (« § 6 bis » et « Fait au lot 4 bis ») et
`docs/eval/cinematiques_pilote_manche1_higgsfield_20261213.md` dans `~/CodeProjects/memoways/ava-proto1` (main à
jour ; vérifier `git status`, branches et PR ouvertes). Réalise **la manche 2 du lot 4, et seulement elle**. Réponds
en français simple.

## Objectif

Corriger J-1.06 et J-1.10 d'après le verdict d'Ulrich, puis faire les plans restants (J-1.07, J-1.09, J-1.12), par le
circuit du plan (§ 6 bis), un essai à la fois.

## État vérifié (13 décembre 2026, fin du lot 4 bis)

- Tableau Higgsfield `cc641f1e-3511-4da4-91d3-acb6714be53e`. Notion Gamilab (get-self
  `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) : Plans `collection://43462322-e595-819e-9e73-000b8bb63cad` (J-1.06, J-1.08,
  J-1.10 « À juger » ; J-1.07, J-1.09, J-1.12 « Prompt à relire ») ; Essais
  `collection://43462322-e595-8133-ba37-000be2c03916`.
- J-1.06 essai 1 : **Écarté, 1/5** (caméra trop rapide et violente, pistolet de travers, Emma méconnaissable,
  dramatisation). Prompt réécrit, « Prompt à relire ».
- Commentaires : « Commentaire humain » est à Ulrich et Romed (ne pas y écrire) ; l'agent écrit « Commentaire agent ».
- J-1.10 essai 2 : « À juger ». Coup de feu entendu ; taches inventées sur le pull de Max, fusil qui descend. Piste :
  joindre l'image 256 (fumée dissipée, pull propre) en seconde image de référence.
- Images 16:9 : `~/Downloads/ava-cinematiques-pilote/J-1.0x_srcNNN.jpg`. Images du film :
  `Dropbox …/AVA/Images/Images du film/Exports ciblés sans bandes` (lecture seule). Dépôt d'image sur le tableau :
  geste d'Ulrich.

## Règles d'Ulrich (permanentes)

Droits acquis : jamais une question. Personne ne parle, aucune musique ; ambiance naturelle seulement ; jeu sobre,
fidèle à l'image. Abonnements existants seulement (Higgsfield, Magnific, Runway, Grok), dans leurs projets ; pas de
nouveau service payant. Ne s'arrêter que s'il manque une clé ou un connecteur.

## À faire

1. Lire les « Commentaire humain » d'Essais et en tenir compte.
2. Faire relire le prompt réécrit de J-1.06, avec le prix, puis les suivants.
3. Pour chaque plan : essai, planche de 12 images et son (`scripts/inspect_generated_video.swift`), dépôt dans
   « Vidéo », « Reçu » / « À juger ».
4. Mettre à jour `docs/eval/`, le plan, CHANGELOG, STORY, état courant.

## Limites

Écritures Notion : Essais, prompts et états des Plans (jusqu'à « À juger »). Jamais « Retenu »,
« En test » ni « En ligne ». Sources, « Vidéos AVA » et Base Caractères non modifiés. Aucun dépôt Gumlet, aucune
automatisation, migration, redéploiement ni publication. Dropbox en lecture seule. Secrets par `agent-env`
seulement ; aucun accès au Trousseau.

## Validations et livraison

Docs seulement : `npm run test:quality` et `npm run test:delivery`. Livraison selon CLAUDE.md et AGENTS.md (PR, garde
`ship-pr` via `github-delivery-exec`, vérification sur origin/main, synchronisation). Puis s'arrêter et donner le
prompt de reprise suivant, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le
lancer, comment), avec la même obligation pour le lot suivant.

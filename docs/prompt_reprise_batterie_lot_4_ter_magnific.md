# Reprise — batterie de cinématiques, lot 4 ter : Magnific, autres images, autres moments

Lis `docs/plan_batterie_cinematiques.md` (« § 6 bis » et « Fait au lot 4, manche 2 ») et
`docs/eval/cinematiques_pilote_manche2_higgsfield_20261213.md` dans `~/CodeProjects/memoways/ava-proto1` (main à
jour ; vérifier `git status`, branches et PR ouvertes). Réalise **le lot 4 ter, et seulement lui**. Réponds en
français simple.

## Objectif

Câbler Magnific dans le circuit de génération, puis le tester sur **d'autres images et d'autres moments** que les six
plans du pilote C4 (demande d'Ulrich, 13 décembre).

## Étapes

1. **Reconnaître Magnific** par le connecteur (`magnific_start` d'abord) : crédits, modèles image → vidéo, prix,
   projet ou Space permanent « AVA — Cinématiques », et surtout la voie de dépôt d'une image locale (un geste
   d'Ulrich si aucune n'existe). Dire ce qui est possible avant de créer quoi que ce soit.
2. **Proposer 2 ou 3 moments** hors du pilote C4, avec leur image de Sources et une phrase sur ce que le plan
   raconte. Ulrich choisit. Un plan qui n'a pas de sens ne se fait pas (cas J-1.09).
3. Pour chaque moment choisi : ligne dans Plans, prompt relu contre son image, prix, accord, **un essai à la fois**.
4. Comparer avec Higgsfield (fidélité, mouvement, niveau du son, coût, gestes humains) dans `docs/eval/`, et compléter
   le § 6 bis avec la voie Magnific.

## Consignes d'Ulrich

Mouvement de caméra imperceptible, sobriété, moment suspendu comme en boucle, aucune dramatisation, visages
reconnaissables et crédibles, arme pointée comme sur l'image, jamais un sourire, coup de feu audible quand le plan en
contient un, ni musique ni paroles. Juger chaque vidéo sur la planche de 12 images et le son
(`scripts/inspect_generated_video.swift`), **et** vérifier la visée et la crédibilité de chaque visage.

## État vérifié (13 décembre 2026)

- Notion Gamilab (get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) : Sources
  `collection://43462322-e595-8174-bc5a-000b6d1eb75b`, Plans `collection://43462322-e595-819e-9e73-000b8bb63cad`,
  Essais `collection://43462322-e595-8133-ba37-000be2c03916`.
- Pilote : J-1.07, J-1.08, J-1.10 retenus ; J-1.12 jugé bon en conversation ; J-1.06 à refaire plus tard (pas dans ce
  lot sans demande) ; J-1.09 abandonné.
- Images du film : `Dropbox …/AVA/Images/Images du film/Exports ciblés sans bandes` (lecture seule). Copie 16:9 :
  `sips`, voir § 6 bis.

## Limites

N'écrire dans « Commentaire humain » que sur demande. Jamais « Retenu », « En test » ni « En ligne ». Sources,
« Vidéos AVA » et Base Caractères non modifiés. Abonnements existants seulement, prix donné et accord avant chaque
envoi. Aucun dépôt Gumlet, migration, redéploiement ni publication. Aucun accès au Trousseau.

## Livraison

Selon CLAUDE.md et AGENTS.md (`npm run test:quality`, `npm run test:delivery`, PR, garde `ship-pr` via
`github-delivery-exec`, vérification sur `origin/main`, synchronisation). Puis s'arrêter et donner le prompt de
reprise suivant, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), avec la même obligation pour le lot suivant.

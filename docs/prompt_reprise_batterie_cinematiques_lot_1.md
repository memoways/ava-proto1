# Reprise — batterie de génération de cinématiques, lot 1 : plan et prompts du lot pilote

Lis docs/eval/cinematiques_fiches_production_20261212.md (fiches R1, C1 à C5) et docs/plan_cinematiques_souvenirs.md,
puis réalise le lot 1 de ce nouveau chantier, et seulement lui : un plan de la « batterie de génération de
cinématiques » et les prompts écrits du lot pilote, sans rien générer. Réponds en français simple.

État au 12 décembre 2026 : le chantier « cinématiques-souvenirs » est fini côté jeu (lots 1 à 6, main après le lot 6).
Appel d'Ulrich du 12 décembre 21 h 51 (sandbox-ulrich, session ab50af53, version publiée b149abfc) : 7 choix,
5 montrés en 1,2 à 1,7 s, notes 5/5, 2 perdus (réseau ; un départ raté avec réserve pleine, cause non établie).
Ulrich : « la mécanique commence à bien fonctionner » ; il faut maintenant plus de cinématiques, un jeu d'acteur mieux
maîtrisé et des micro-narrations qui font sens, à partir des images du film ou de moments et d'ambiances inventés.
Avis de Romed (11 décembre) : pas de jeu inventé par l'IA ; vent, fumée, ralenti, zoom, prompts précis, validation
artistique. Dépôt ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Vérifie git
status, branches et PR ouvertes, puis pars de main à jour sur une branche du lot.

Sources à lire, en lecture seule :
- Notion Gamilab (get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2) : tâches « Cadrer une centrale de production des
  cinématiques » (0a962322e59582a7b138810260a6d03f), « Création nouvelles cinématiques »
  (43262322e595809cbe1adc53aa4a6217), « 2026-12-11 Point avec Romed » (43362322e595803fb5cbf1f0711caff7), la tâche
  Cinématiques AVA (43262322e5958121bbaac7df7ccc088f), et la base « Vidéos AVA » ; cherche où se trouve la base
  d'images du film (extraits, photogrammes) et dis-le, ou dis qu'elle n'existe pas encore.
- Par le MCP Lovable Ava (1265958d-b74e-40f2-917d-182fe05163fc) : `cinematic_feedback` et `experience_events`
  récents (nouveaux retours depuis le 12 décembre 21 h), `video_triggers` (extraits avec `memory_refs`), timeline des
  personnages (`character_prompts.timeline`).

Ce que le lot produit (docs seulement) :
1. docs/plan_batterie_cinematiques.md : comment on passe des conversations (retours, souvenirs racontés sans
   cinématique, journal) à une liste de plans à produire ; l'inventaire d'images sources ; le format d'une fiche de
   plan (image de départ, durée, prompt, outil, versions, résultat, validation) ; le flux inventaire → génération →
   validation artistique (Ulrich, Romed) → intégration dans « Vidéos AVA » ; les lots suivants. Chaque proposition
   avec un exemple réel et ce qui est réglable ou fixe.
2. Les prompts écrits du lot pilote : la fiche C4 (devant le chalet, J-1, un plan suspendu par moment violent : les
   6 souvenirs sans cinématique), un prompt par plan, l'image source nommée, en respectant l'avis de Romed.
3. Une liste « souvenirs racontés sans cinématique » tirée du journal (tours où `memoryLink.refs` contient un souvenir
   qu'aucune cinématique ne porte), classée par fréquence : c'est la file de production à venir.

Limites : aucune génération vidéo ou image (coût, droits) sans accord explicite d'Ulrich ; Base Caractères et
« Vidéos AVA » en lecture seule ; aucune base, propriété ou automatisation Notion créée ; aucune écriture Notion hors
la tâche 43262322e5958121bbaac7df7ccc088f ; aucun réglage, aucune migration, aucune publication. Si la structure de
la centrale doit être choisie, propose-la et demande l'accord d'Ulrich avant toute écriture.

Validations : npm run test:quality et npm run test:delivery (docs seulement) ; tests unitaires si un script est ajouté.

Livraison selon CLAUDE.md et AGENTS.md : commit, push, PR, CI verte avec regression-gates, fusion par
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (via ~/CodeProjects/_shared/scripts/github-delivery-exec),
vérification sur origin/main, synchronisation, nettoyage de la branche du lot ; CHANGELOG, STORY, docs/etat_courant.md
et le plan mis à jour, reçu daté sur la tâche Notion 43262322e5958121bbaac7df7ccc088f.

Puis arrête-toi et donne le prompt de reprise du lot suivant (ou dis qu'il ne reste rien), précédé de son
explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même
obligation pour le lot suivant.

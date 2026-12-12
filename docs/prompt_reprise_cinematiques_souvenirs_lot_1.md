# Prompt de reprise : cinématiques-souvenirs, lot 1 (page Retours)

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : refait la page Admin › Vidéo › Décisions vidéo › « Retours cinématiques ». En haut, l'essentiel
en une ligne. Puis deux onglets : « Actions », une carte par moment avec une action proposée (Algorithme, Décrire,
Refaire, Créer) ; « Analyse », en lecture seule.

**Pourquoi** et **enjeu** : la page actuelle répète les mêmes lignes trois fois et ne dit pas quoi faire. Or la moitié
des moments manqués ont déjà leur vidéo : c'est l'algorithme qu'il faut corriger, pas la production. Sans ce tri, on
risque de produire des vidéos qui existent et de rater les vrais défauts du choix.

**Quand** : maintenant. Rien ne bloque, et les lots suivants (fiches, algorithme) partent des cas triés ici.

**Avant de le lancer** : rien à faire. Les trois questions du plan ont leur réponse (12 décembre).

**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_souvenirs.md, puis réalise le lot 1, et seulement lui : page « Retours cinématiques »,
l'essentiel et les actions. Réponds en français simple.

État vérifié au 12 décembre 2026 : main contient la suppression de la règle du passé (PR 494, 304666df) et le plan
(lot 0 bis). Dépôt ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Vérifie
d'abord git status, les branches et PR ouvertes, puis pars de main à jour sur une branche du lot.

Sources : src/components/CinematicFeedbackPanel.tsx, src/services/cinematicFeedbackBoard.ts (et leurs tests),
src/components/VideoDecisionsTab.tsx, docs/eval/cinematiques_annotations.json, scripts/eval-judge/cinematicsReplay.ts.
Données réelles en lecture seule par le MCP Lovable Ava (1265958d-b74e-40f2-917d-182fe05163fc) : cinematic_feedback,
video_triggers. Tâche Notion Gamilab 43262322e5958121bbaac7df7ccc088f (get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Périmètre :
- La page sert à Ulrich, Romed et Benoît : vocabulaire de tournage et de production, pas de termes techniques ;
  chaque carte dit qui a fait le retour ; filtre par testeur.
- Bandeau « L'essentiel » : nombre de retours, notes et moyenne, contresens (note 0), moments manqués, et le compte
  des actions à traiter.
- Onglet « Actions » : une carte par moment (session, tour, phrase du personnage), une action proposée sans modèle
  quand c'est sûr (moment manqué qui nomme une vidéo existante → Algorithme ; note 0 → Algorithme ; vidéo réservée à
  un autre personnage → Décrire ; « jeu », « cadrage », « prompt » → Refaire ; aucune vidéo → Créer), sinon à choisir.
  Boutons : changer d'action, « Traité », « Ajouter au banc » (export d'une entrée pour
  docs/eval/cinematiques_annotations.json), « Préparer » pour Refaire et Créer (fiche Markdown prête pour la future
  centrale de production, export seulement).
- Onglet « Analyse » : par cinématique, raisons de blocage, en lecture seule.
- Corriger le regroupement des scènes manquantes (abri effondré et devant le chalet ne sont pas la même scène).
- Écritures en ajout seul (nouvelle ligne source « admin », comme le lot 4 du plan précédent), aucune migration.
  La structuration par modèle existante reste disponible, coût affiché, toujours validée.

Limites : Base Caractères et « Vidéos AVA » en lecture seule ; aucune écriture Notion hors tâche ; aucun réglage ni
publication sans accord d'Ulrich ; la sélection des vidéos ne change pas dans ce lot.

Validations : tests unitaires des règles pures, tests du panneau, npm run test:quality, tests de garde ; vérifier la
page sur l'admin locale avec les lignes réelles (cartes attendues : Max s'effondre → Algorithme, thermos → Algorithme,
Emma au téléphone → Décrire, jeu exagéré → Refaire, hôtel → Créer).

Livraison selon CLAUDE.md et AGENTS.md : commit, push, PR, CI verte avec regression-gates, fusion par
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge, vérification sur origin/main, synchronisation, nettoyage
de la branche du lot ; CHANGELOG, STORY, docs/etat_courant.md et reçu daté sur la tâche Notion.

Puis arrête-toi et donne le prompt de reprise du lot 2, précédé de son explication simple (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), avec cette même obligation pour le lot suivant.
```

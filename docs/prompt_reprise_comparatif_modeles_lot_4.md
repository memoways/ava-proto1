# Reprise : comparatif des modèles pour la parole de Max et Emma, lot 4 (consignes)

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 4 du comparatif (consignes de parole), et seulement ce lot.
Tâche Notion `43b62322e595818fa94cec14ae463da5` (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, [plan](plan_comparatif_modeles_personnages.md) (« Lot 4 »),
[comparatif](eval/comparatif_modeles_20261219.md), [39 réponses notées par Ulrich](eval/lecture_aveugle_20261219.json).

État vérifié le 19 décembre 2026 : lot 3 réalisé. À l'aveugle, Luna, DeepSeek et Sol sont à égalité : 7 réponses bien dites, 18 moyennes,
14 mauvaises sur 39. Luna reste en place ; DeepSeek (température 1,0, Fireworks) est le remplaçant possible ; Sol et Haiku sont écartés.
Dépense du chantier : environ 18,3 $ sur 30 $. Pars de main à jour, sur une branche du lot.

Acquis, à ne pas refaire :

- Ne pas relancer de comparaison de modèles. Le juge du naturel ne prédit pas les choix d'Ulrich : jamais un verdict.
- Le contrôle des faits ne lit que la fiche : ses signalements se relisent avec les souvenirs (`--mode verify`, 106 sur 130 étaient justes).
- `eval:finalists` joue des conversations entières et fabrique l'écran de lecture. Demander « est-ce bien dit ? » réponse par réponse,
  avec un bouton « les trois sont mauvaises », jamais « la plus vraie ».

À faire, dans cet ordre :

1. Lire les 39 réponses notées et dire, en quelques constats vérifiables, ce qui sépare les bien dites des mauvaises.
2. Retrouver, pour chaque constat, la consigne qui le provoque ou qui manque : fiche du personnage, Game Master, ou texte ajouté par le
   code. Donner l'endroit exact et dire s'il se modifie dans Notion ou dans le code.
3. Proposer deux ou trois changements de texte courts. Pour chacun : le mécanisme, un exemple, ce que cela remplace.
4. Les essayer en mémoire au banc, sur Luna et sur DeepSeek 1,0, sans rien écrire dans Notion ni dans les réglages. Contrôler les faits.
5. Faire lire Ulrich à l'aveugle : réponses d'aujourd'hui contre réponses avec les nouvelles consignes, 15 minutes au plus.
6. Écrire le résultat. Si un texte gagne, donner à Ulrich le texte exact à coller dans Notion : c'est Ulrich qui l'écrit.

Limites d'autorisation : plafond payant du lot 6 $, simulation d'abord ; sandbox seulement, rien en production ; aucun réglage d'Ava
modifié ; Base Caractères en lecture seule ; bancs payants hors des appels d'Ulrich ; aucun redéploiement sans son accord. Dépôt public :
jamais de dialogue du film dans un fichier versionné. Une seule demande à la fois à Ulrich.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main. Mettre à
jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion (case du lot 4, dépense cumulée). Finir par le prompt de reprise du
lot suivant, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment). Un seul lot, puis arrêt.

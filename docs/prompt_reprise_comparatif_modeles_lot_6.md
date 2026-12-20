# Reprise : comparatif des modèles pour la parole de Max et Emma, lot 6 (partir de la parole d'Ulrich)

**Remplacé le 20 décembre 2026 : ne pas lancer.** Suite : [Répliques de référence](plan_repliques_de_reference.md).

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 6 du comparatif (partir de répliques dites par Ulrich), et seulement ce lot.
Tâche Notion `43b62322e595818fa94cec14ae463da5` (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

Coller ce prompt vaut accord d'Ulrich pour essayer cette piste. Il ne vaut pas accord pour publier ni pour modifier une fiche.

À lire d'abord : CLAUDE.md, AGENTS.md (dont les invariants parole), `docs/etat_courant.md`,
[plan](plan_comparatif_modeles_personnages.md) (« Lot 6 »), [consignes essayées](eval/consignes_parole_20261219.md),
[en-tête privé](eval/entete_prive_20261219.md).

État vérifié le 19 décembre 2026 : lot 5 réalisé. L'en-tête privé manquait dans 267 réponses réelles de Luna sur 1079 ; un rappel de format
le rétablit au banc (72 sur 72). Code fusionné, **pas publié** au moment d'écrire ce prompt. Luna reste en place. Dépense du chantier :
environ 24,4 $ sur 30 $. Pars de main à jour, sur une branche du lot. Au départ, `npm run check:deps` doit rester muet ; sinon `npm ci`.

À faire, dans cet ordre :

1. Lire le SHA de la version en ligne (`data-commit-sha`). Si le correctif du lot 5 est publié et qu'il y a eu des appels depuis, relancer
   la requête du rapport à partir de la date de publication et écrire la part sans en-tête. Sinon, le dire et continuer.
2. Choisir 8 questions au plus (4 Max, 4 Emma) parmi celles où les réponses ont été jugées mauvaises. Les montrer à Ulrich une par une ; il
   dit ou réécrit la réplique comme le personnage la dirait. Ne jamais proposer de texte à sa place.
3. Essayer ces répliques en mémoire, comme exemples de ton, avec Luna. Les questions données en exemple ne servent pas au test.
4. Rejouer des conversations neuves avec et sans ces exemples, en alternance. Vérifier les faits, et que les exemples ne sont pas recopiés.
5. Lecture à l'aveugle par Ulrich : « est-ce bien dit ? », réponse par réponse, avec la possibilité de tout juger mauvais. Règle de
   décision écrite avant la lecture.
6. Écrire le résultat. Si l'essai gagne, proposer où placer ces répliques ; Ulrich décide et écrit lui-même dans Notion.

Acquis, à ne pas refaire : pas de nouvelle comparaison de modèles, pas de nouvelles règles de parole, pas de bascule vers DeepSeek.

Limites d'autorisation : plafond payant du lot 5 $, simulation d'abord ; sandbox seulement, rien en production ; aucun réglage d'Ava
modifié ; Base Caractères en lecture seule ; bancs payants hors des appels d'Ulrich ; aucune publication ni redéploiement sans son accord.
Dépôt public : jamais de dialogue du film dans un fichier versionné, et les répliques d'Ulrich seulement s'il l'accepte. Une seule demande
à la fois à Ulrich.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main. Mettre à
jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion (case du lot 6, dépense cumulée). Finir par le prompt de reprise du
lot suivant, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette même obligation. Un seul
lot, puis arrêt.

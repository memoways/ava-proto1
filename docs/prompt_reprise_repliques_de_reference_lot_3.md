# Reprise : répliques de référence, lot 3 (essai au banc)

**À lancer seulement quand au moins 10 des 15 questions sont prêtes dans Notion** : « À synchroniser » cochée et
« Réplique de Romed » remplie (lot 2, fait par Romed).

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 3 du chantier « Répliques de référence », et seulement ce lot.
Tâche Notion `43c62322e595812db8afd738de987d7b` (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md (dont les invariants parole), `docs/etat_courant.md`,
[plan](plan_repliques_de_reference.md), [consignes essayées](eval/consignes_parole_20261219.md).

État au 22 décembre 2026 : une seule base Notion, 15 questions (9 Max, 6 Emma), source
`43c62322-e595-8183-a6bd-000b5b7b7562`, aucune réplique encore. L'app ne connaît pas cette base. Pars de
main à jour, sur une branche du lot ; `npm run check:deps` doit rester muet, sinon `npm ci`.

À faire, dans cet ordre :

1. Compter les lignes prêtes (« À synchroniser » cochée et « Réplique de Romed » remplie). Moins de 10, ou moins de 3 pour l'un des
   deux personnages : le dire, ne rien lancer et s'arrêter.
2. Comparer chaque réplique à la fiche et aux souvenirs (lecture seule). Donner les écarts à Ulrich dans le compte rendu, sans toucher
   au texte ni recopier la réplique dans le dépôt, et lui demander avant d'utiliser une réplique douteuse.
3. Si des appels ont eu lieu depuis le 19 décembre, 22:16 UTC, mesurer la part de réponses sans en-tête (requête du plan).
4. Banc, en mémoire, avec Luna : sans exemple, quelques exemples fixes, exemples choisis selon la question. Conversations neuves, en
   alternance, dont des questions sans exemple. Les phrases du joueur données en exemple ne servent pas au test.
5. Mesurer : faits, copie mot à mot des répliques, première phrase, taille de la demande.
6. Écrire la règle de décision, puis une seule lecture à l'aveugle d'environ 20 réponses par Ulrich et Romed : « est-ce bien dit ? ».
7. Écrire le résultat. Si l'essai gagne, proposer le lot 4 ; sinon, dire ce qu'il apprend.

Limites d'autorisation : plafond payant 5 $, simulation d'abord ; sandbox seulement ; aucun réglage d'Ava modifié ; Base Caractères et
Bible en lecture seule ; aucune publication ni redéploiement sans accord d'Ulrich ; bancs hors de ses appels. Ne jamais écrire ni réécrire
une réplique. **Dépôt public : aucune réplique ni dialogue du film dans un fichier versionné** ; les sorties restent dans `output/`.
Une seule demande à la fois.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main, plan, état
courant, CHANGELOG et tâche Notion à jour. Finir par le prompt de reprise du lot suivant, précédé de son explication (ce qu'il fait,
pourquoi, quand, avant de le lancer, comment), avec cette même obligation. Un seul lot, puis arrêt.

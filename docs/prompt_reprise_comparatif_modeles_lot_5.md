# Reprise : comparatif des modèles pour la parole de Max et Emma, lot 5 (en-tête manquant)

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 5 du comparatif (en-tête privé manquant), et seulement ce lot.
Tâche Notion `43b62322e595818fa94cec14ae463da5` (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md (dont les invariants parole), `docs/etat_courant.md`,
[plan](plan_comparatif_modeles_personnages.md) (« Lot 5 »), [comparatif](eval/comparatif_modeles_20261219.md) (« L'en-tête manquant »),
[consignes](eval/consignes_parole_20261219.md).

État vérifié le 19 décembre 2026 : lot 4 réalisé, les nouvelles consignes ont perdu à l'aveugle (13 mauvaises sur 22, contre 8 sur 21
aujourd'hui). Rien n'a changé dans Notion ni dans les réglages. Luna reste en place. Dépense du chantier : environ 21,8 $ sur 30 $. Pars de
main à jour, sur une branche du lot. Au départ, `npm run check:deps` doit rester muet ; sinon lancer `npm ci` avant tout.

Le défaut : chaque réponse doit commencer par un court en-tête privé qui donne l'état de la voix. Au banc, en conversation, Luna l'oublie
dans 63 répliques sur 156 et DeepSeek dans 142 sur 156. La voix attend alors la réponse entière. Jamais vérifié sur de vrais appels.

À faire, dans cet ordre :

1. Mesurer le défaut sur de vrais appels déjà enregistrés, en lecture seule : part des réponses de Luna sans en-tête, et retard de la
   première phrase quand il manque. Si les données ne le disent pas, le dire et proposer la mesure la plus simple.
2. Si le défaut est rare en vrai (moins de 5 % des réponses) : l'écrire et s'arrêter là, sans correction.
3. Sinon, vérifier la cause supposée au banc : le modèle imite ses répliques précédentes, qui n'ont plus d'en-tête.
4. Corriger au plus simple, avec un test. Le texte parlé ne doit pas changer, et aucun en-tête ne doit jamais être prononcé.
5. Mesurer avant et après au banc, en alternance : en-têtes présents, temps de la première phrase, faits.
6. Écrire le résultat. Toute publication ou tout redéploiement attend l'accord d'Ulrich.

Acquis, à ne pas refaire : pas de nouvelle comparaison de modèles, pas de nouvelles règles de parole, pas de bascule vers DeepSeek.

Limites d'autorisation : plafond payant du lot 3 $, simulation d'abord ; sandbox seulement, rien en production ; aucun réglage d'Ava
modifié ; Base Caractères en lecture seule ; bancs payants hors des appels d'Ulrich ; aucun redéploiement sans son accord. Dépôt public :
jamais de dialogue du film dans un fichier versionné. Une seule demande à la fois à Ulrich.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main. Mettre à
jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion (case du lot 5, dépense cumulée). Finir par le prompt de reprise du
lot suivant, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette même obligation. Un seul
lot, puis arrêt.

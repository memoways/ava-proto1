# Reprise : consistance de Max et Emma, lot 2 (lire ce que Romed désigne)

**Ce qu'il fait** : il lit les réponses que Romed dit gênantes, les compare aux notes des lecteurs, et propose **une seule** chose à changer.
**Pourquoi** : au lot 1, les vrais appels valent le banc avec notre grille, alors que Romed les trouve à côté. La grille ne voit pas ce qu'il entend.
Sans sa désignation, tout réglage se ferait à l'aveugle. **Quand** : dès que Romed a rempli la page. **Avant de le lancer** : Ulrich transmet à Romed le
lien de la page « Romed : quelles réponses de Max et Emma te gênent ? » et attend qu'il l'ait remplie (5 à 10 minutes).
**Comment** : coller le texte ci-dessous dans un nouveau chat.

---

Projet Ava, dépôt memoways/ava-proto1, checkout /Users/ulrich/CodeProjects/memoways/ava-proto1. Suivre CLAUDE.md et AGENTS.md.

Objectif : trouver ce que Romed entend quand il dit que Max et Emma répondent à côté, et proposer une seule chose à changer. Sans changer l'app.

État au 26 décembre 2026 : lot 1 livré (docs/eval/consistance_vrais_appels_20261226.md) : vrais appels aussi bons que le banc sur refus, à côté et
non répondu ; réponses moins concrètes les 21 et 22 (fiches du 10 décembre), près du banc les 25 et 26 (fiches du 23, cause non prouvée) ; 1 réponse sur 5
jamais entendue (le joueur reprend la parole). Branches locales non poussées, à laisser telles
quelles : fix/repliques-et-voix-emma (2e399b4a, ne pas fusionner) et fix/voix-emma-enchainement (d6af34b9, voix, ne pas livrer sans accord).

Sources : page Notion Gamilab 44262322-e595-8155-aca5-f3ce8d6a40df (réponses de Romed) ; tâche 43c62322e595812db8afd738de987d7b ; notes locales dans
output/eval-judge/consistance-appels/ (non versionnées ; choix.json dit quelle ligne du mélange est chaque réponse 1 à 8, toutes des appels du 26 décembre ; cle.json son origine).

À faire :
1. vérifier que Romed a répondu ; sinon s'arrêter et le dire ;
2. comparer ses réponses aux notes des deux lecteurs : où ils jugent bien ce qu'il juge mauvais ;
3. nommer le défaut avec ses mots, puis écrire le critère qui le mesure et vérifier qu'un lecteur neuf le retrouve sur les mêmes réponses ;
4. proposer à Ulrich et à Romed une seule cause à traiter, avec l'essai qui la jugerait et son coût. Un avis de Romed n'est pas une décision :
   attendre l'accord d'Ulrich avant tout changement.

Limites : aucun appel payant au banc sans accord ; aucun changement de prompt publié, de réglage ou de production ; Base Caractères en lecture seule ;
appels de Romed et d'Ulrich seulement ; aucune réplique, aucune question ni réponse d'un appel réel dans le dépôt public.

Livraison : documentation, sur une branche neuve depuis main : contrôles, PR, CI verte, garde ship-pr, SHA vérifié sur main. Tâche Notion à jour.
Finir par le prompt du lot suivant, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette même
obligation.

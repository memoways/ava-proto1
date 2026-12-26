# Reprise : consistance de Max et Emma, lot 1 (lire les vrais appels)

**Exécuté le 26 décembre 2026**, ne pas relancer : [résultat](eval/consistance_vrais_appels_20261226.md).

**Ce qu'il fait** : il fait lire les vrais appels de Romed et d'Ulrich, sans dire d'où ils viennent, avec la grille déjà utilisée au banc. **Pourquoi** :
Romed trouve les personnages peu consistants et souvent à côté, mais au banc ils ne refusent ou ne répondent à côté que 2 fois sur 60. Sans cette lecture, on continue
de régler des choses qui ne sont peut-être pas en cause. **Quand** : maintenant, avant tout autre réglage. **Avant de le lancer** : rien à faire.
**Comment** : coller le texte ci-dessous dans un nouveau chat.

---

Projet Ava, dépôt memoways/ava-proto1, checkout /Users/ulrich/CodeProjects/memoways/ava-proto1. Suivre CLAUDE.md et AGENTS.md.

Objectif : savoir si Max et Emma sont moins consistants dans les vrais appels qu'au banc, et si oui, où ça se perd. Sans changer l'app.

État au 26 décembre 2026 : l'essai « Game Master moins retenu » est sur main, aucune version proposée ; partir de main à jour. Branches locales non
poussées, à laisser telles quelles : fix/repliques-et-voix-emma (2e399b4a, essai échoué, ne pas fusionner) et fix/voix-emma-enchainement (d6af34b9, voix,
ne pas livrer sans accord).

Sources : docs/eval/ouverture_game_master_20261226.md (grille, résultat, limites) ; sur la première branche, docs/eval/repliques_reference_20261226.md
(retour de Romed) ; réponses du banc dans output/eval-judge/finalists-ouverture.jsonl (local, non versionné) ; vrais appels en base, lecture seule par
MCP Lovable ; tâche Notion Gamilab 43c62322e595812db8afd738de987d7b.

À faire :
1. retrouver les appels de Romed et d'Ulrich depuis le 23 décembre et compter les tours utilisables ; si Romed a moins de 30 tours, le dire et élargir à
   ses appels de décembre ;
2. écrire la règle avant de lire. Base proposée : l'appel est « moins bon » si refus + à côté dépassent le banc d'au moins 10 points. Mesurer d'abord
   le niveau de départ de chaque critère, pour ne pas fixer un seuil impossible ;
3. préciser la grille : ajouter « la question a-t-elle vraiment reçu sa réponse ? », car « au moins un fait concret » est trop large ;
4. mélanger les tours réels et les 60 réponses « actuel » du banc, puis les faire lire par un sous-agent neuf. Ne pas lui dire qu'il y a deux origines ;
5. pour chaque tour réel raté, chercher la cause visible : question mal transcrite, réponse coupée, appel long, souvenir absent, répétition ;
6. verdict, puis proposition à Ulrich et Romed : une seule cause à traiter, ou, si les appels valent le banc, demander à Romed de montrer dans une page
   Notion les réponses qui le gênent.

Limites : aucun appel payant au banc ; aucun changement de prompt publié, de réglage ou de production ; Base Caractères en lecture seule ; appels de Romed
et d'Ulrich seulement, aucun autre joueur ; aucune réplique de Romed, aucune question ni réponse d'un appel réel dans le dépôt public.

Livraison : documentation, et banc si besoin, sur une branche neuve depuis main : contrôles, PR, CI verte, garde ship-pr, SHA vérifié sur main. Tâche
Notion à jour. Finir par le prompt du lot suivant, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette
même obligation.

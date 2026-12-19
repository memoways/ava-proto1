# Reprise : comparatif des modèles pour la parole de Max et Emma, lot 3

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 3 du comparatif (finalistes et réglages), et seulement ce lot.
Tâche Notion `43b62322e595818fa94cec14ae463da5` (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, [plan](plan_comparatif_modeles_personnages.md) (« Lot 3 »),
[présélection](eval/preselection_modeles_20261219.md).

État vérifié le 19 décembre 2026 : lot 2 réalisé. Finalistes : `deepseek-41-flash` et `gpt62-sol`, témoin `luna-latency`. Haiku 5.5
éliminé en l'état (71 réponses propres sur 74). Dépense du chantier : environ 6,60 $ sur 30 $. Pars de main à jour, sur une branche du lot.

Acquis, à ne pas refaire :

- Juge du naturel : les notes sur 5 ne séparent pas le film des appels. Deux par deux (`naturalnessPairs.ts`), 90 % d'accord avec Ulrich et
  68 % sur le film (seuil 70 %) : un indice, jamais un motif d'élimination. Ne pas déplacer les seuils.
- Luna et GPT-6.2 Sol n'ont pas de température. DeepSeek en a une, et accepte `top_p` et les pénalités (200 au lot 1, effet non mesuré).
  Le réglage live 1,4 ne doit jamais partir vers un autre modèle que Luna.
- `eval:bench --candidate ID` remplace le modèle en mémoire (`scripts/eval-judge/characterModelOverride.ts`), sans toucher aux réglages.
  Il retire aujourd'hui tous les réglages de tirage : à étendre pour en envoyer un.
- Tout banc qui rejoue un tour réserve sa place avant (`bookCharacterTurn`), sinon l'attente compte dans le temps du personnage.

À faire, dans cet ordre :

1. Haiku 5.5, contre-vérification courte (0,50 $ au plus) : 100 réponses sans envoyer `reasoning_effort: none`, d'où vient peut-être la
   balise vue dans la parole. Il redevient finaliste seulement à 97 % de réponses propres ou plus.
2. Réglages : DeepSeek à température 0,7 / 1,0 / 1,3, puis pénalités si la température ne suffit pas. Sol et Luna sans réglage. Passages
   en alternance, jamais un réglage après l'autre.
3. Conversations entières de 15 à 20 tours (`eval:judge:sequences`, à étendre au remplacement de modèle), 3 passages : variété
   (`conversationVariety.ts`), paires contre Luna, faits (`eval:facts`). **Un modèle qui invente sort, quelle que soit sa note.**
   Surveiller : phrases incompréhensibles (Sol raconte au lieu de faire répéter), redites de Sol, vitesse irrégulière de DeepSeek.
4. Même question posée 5 fois : écart entre les réponses.
5. Lecture à l'aveugle pour Ulrich : mêmes questions, réponses côte à côte, modèles masqués, ordre tiré au sort, **un écran où cliquer,
   jamais une feuille à remplir**, 20 minutes au plus. La correspondance des modèles reste hors de l'écran.
6. Rapport `docs/eval/comparatif_modeles_<date>.md` : tableau qualité / vitesse / prix. Recommandation seulement après la lecture d'Ulrich.

Limites d'autorisation : plafond payant du lot 13 $, simulation d'abord ; sandbox seulement, rien en production ; aucun réglage d'Ava modifié ;
Base Caractères en lecture seule ; bancs payants hors des appels d'Ulrich ; aucun redéploiement sans son accord. Dépôt public : jamais de
dialogue du film dans un fichier versionné.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main. Mettre à
jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion (case du lot 3, dépense cumulée). Finir par le prompt de reprise du
lot 4, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment). Un seul lot, puis arrêt.

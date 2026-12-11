# Prompt de reprise : lot 5, banc de rejeu des cinématiques

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : un banc de rejeu, `npm run eval:cinematics`, rejoue hors appel les tours déjà joués et mesure
si la sélection des cinématiques est juste : elle montre les vidéos notées 4-5, évite celles notées 0-1, trouve les
moments où il en manquait une, et ne joue pas toujours les mêmes. Il donne la **ligne de base** avant de toucher à
la sélection.
**Pourquoi** et **enjeu** : les lots 6 et 7 vont changer la sélection (émotions, ambiance, variété). Sans banc, on ne
saura pas si ces changements améliorent ou dégradent l'expérience : on jugerait au ressenti d'un appel. Le banc
utilise directement tes notes et tes commentaires du mode test.
**Quand** : maintenant ou après quelques appels de plus en mode test. Plus il y a de notes (surtout des 0 et des
moments manqués), plus la mesure est fiable. Aujourd'hui : 4 notes et 2 moments manqués, c'est peu.
**Avant de le lancer** : idéalement, faire deux ou trois appels en sandbox-ulrich, mode test allumé, en notant chaque
cinématique et en signalant les moments manqués ; et valider quelques structures dans l'onglet « Retours
cinématiques ». Sinon : rien à faire, le banc partira des lignes existantes.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_justesse_notation.md (lot 5), puis réalise ce lot, et seulement ce lot : banc de rejeu des
cinématiques et ligne de base, sans changer la sélection.

État au 11 décembre 2026 : main contient le lot 4 (Admin › Décisions vidéo : note et commentaire après coup,
« il en fallait une ici », filtre « non notées », onglet « Retours cinématiques », structuration validée par un humain,
listes « à refaire » et « à produire », exports ; src/services/cinematicFeedbackBoard.ts). Lignes cinematic_feedback au
11 décembre 7 h : 4 notes (dont un 0 sur « Emma regard feu avec Max »), 1 commentaire, 2 moments manqués, toutes
source live, sandbox-ulrich ; aucune structure validée. Une note par session × vidéo, la dernière gagne (direct ou
après coup) : réutiliser showingRatings et feedbackItems, ne pas réécrire ces règles.

Avant de coder : data-commit-sha publié, git status, branches et PR ouvertes, tâche Notion
https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f ; compter par le MCP Lovable Ava
(1265958d-b74e-40f2-917d-182fe05163fc) : select kind, source, count(*) from cinematic_feedback group by 1,2, et les
tours cinématiques du journal (experience_events) des sessions notées.

Périmètre :
1. scripts/eval-judge/cinematicsReplay.ts sur le modèle de scripts/eval-judge/extractsReplay.ts, commande
   « eval:cinematics » dans package.json. Rejoue le sélecteur de superposition (src/services/overlayVideoSelector.ts)
   et les gardes existantes sur la réplique de chaque tour, sans appel réel au personnage.
2. Corpus versionné docs/eval/cinematiques_corpus.json tiré de cinematic_feedback et du journal : notes 4-5 =
   attendu, 0-1 = à éviter, moment manqué = une vidéo attendue (laquelle si la structure validée la nomme, sinon
   « n'importe laquelle pertinente »), plus des tours sans retour pour la variété. Aucune donnée personnelle hors
   extraits déjà stockés ; dire combien de lignes réelles le corpus contient.
3. Mesures : justesse (attendues retrouvées), faux positifs (choix notés 0-1), rappel des moments manqués, variété
   (distinctes, part du top 3), latence et coût. Rapport Markdown dans docs/eval/ avec la ligne de base datée.
4. Si le corpus est trop maigre pour conclure, le dire en chiffres et proposer le nombre d'appels utiles.

Limites : sélection, gardes et réglages inchangés (lots 6 et 7) ; Base Caractères et Vidéos AVA en lecture seule ;
aucun réglage admin ni production modifié ; aucune migration ; appels LLM du banc bornés, coût estimé affiché avant
le lancement et rapporté ; rien vers le personnage, le Game Master ou conversation_log.

Validations : tests unitaires du calcul des mesures et de la construction du corpus ; npm run test:quality,
test:delivery, test:e2e:prepush si src/ ou la configuration de test change ; un passage réel du banc.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md, docs/etat_courant.md, le plan et la tâche Notion (case du lot 5, reçu daté).

À la clôture : un lot puis stop, avec le prompt de reprise du lot 6 (émotions, enjeux et thèmes des cinématiques)
écrit dans docs/ et précédé de son explication en langage simple (ce qu'il fait, pourquoi et enjeu, quand, avant de
le lancer, comment).
```

# Le personnage relit tout l'appel

29 décembre 2026. Demande d'Ulrich après un retour de Romed : supprimer les coupes inutiles, sans ajouter de latence.

## Constat

- Fiches : envoyées en entier à chaque réplique. Les coupes supprimées en novembre ne sont pas revenues.
- Historique : 4 à 8 messages envoyés, sur des appels de 39 à 79 messages (4 appels, 95 tours).
- Mémoire : 1 200 caractères, remplis du plus ancien au plus récent. Appel Max du 26 décembre : 7 révélations envoyées sur 16, les 9 plus récentes perdues.
- Game Master : 500 caractères de Dynamique, 160 à 240 par sujet sensible, 6 messages.

## Ce qui change

| Élément | Avant | Après |
| --- | --- | --- |
| Historique du personnage | 8 messages, 1 200 caractères | tout l'appel, borne de sécurité 24 000 caractères |
| Mémoire de l'appel | 1 200 caractères, anciens d'abord | 3 000 caractères, récents d'abord |
| Game Master : Dynamique, Sujets sensibles | début seulement, 12 sujets | entiers, 40 sujets au plus |
| Game Master : historique | 3 échanges | 10 échanges |

- La place de l'historique s'ajoute à la limite du prompt : un long appel ne retire rien à la mémoire, au canon ni aux souvenirs.
- L'historique reste celui du personnage actif (`sliceConversationForCharacter`) : aucune confidence faite à l'autre n'y entre.
- Inchangés : le stockage de 16 révélations, la consigne de relation (500 caractères de Dynamique, 1 400 en tout), le démarrage retenu.

## Latence

Ajout maximal attendu : environ 12 000 caractères en fin de long appel, soit moins de 4 000 tokens. Seuil fixé avant : 0,1 s.

- **28 novembre, même jour, même modèle, à partir du 4e tour** : 831 ms en moyenne à 9 500 tokens (22 réponses), 791 ms à 18 000 tokens (11 réponses).
  Écart −40 ms, erreur type 59 ms : pour 8 500 tokens de plus, la borne haute à 95 % est d'environ +75 ms.
- **1 010 réponses de 84 appels, de plus de 14 000 tokens, à partir du 4e tour** : aucune hausse avec la taille. La pente est même négative
  (−152 ms par 1 000 tokens, erreur type 49), ce qui n'est pas un effet réel de la taille : d'autres causes varient avec elle.
- Le Game Master tourne après la réponse : ses ajouts ne retardent pas la voix.

**Limites** : relevés de vrais appels, pas une comparaison contrôlée. Le banc `eval:llm-latency` n'a pas pu tourner (serveur inaccessible depuis la
session, ordinateur d'Ulrich hors ligne).

## À contrôler après publication

Comparer `pipeline.max_ms` des premiers appels à la médiane de décembre (1 137 à 1 874 ms par appel), surtout après le 20e échange.
Retour arrière : `OPTIMIZED_HISTORY_MAX_CHARS` à 1 200 redonne une fenêtre courte.

## Correctif du 30 décembre : nombre de messages

Ce lot bornait l'historique en caractères, pas en messages. `proxy-llm` en acceptait 60 : au-delà de 28 échanges (56 messages, plus la fiche,
la parole du joueur et le rappel d'en-tête), chaque tour était refusé (400) et le personnage ne disait plus que sa réplique de secours.
Deux appels du 29 décembre montrent cette erreur à partir du tour 31 (`3f46dd22`, `8b09299d`).

- `PROXY_LLM_MAX_MESSAGES` passe de 60 à 400. Le coût reste borné par les 120 000 caractères.
- `selectOptimizedConversation` respecte ce nombre, moins les 3 messages ajoutés autour de l'historique.
- **En ligne le 30 décembre** (accord d'Ulrich) : `proxy-llm` d'abord (400 messages acceptés, 401 refusés), puis l'app (`5c11fce3`).
- Contrôle restant : un appel de plus de 30 échanges sans `LLM error: 400`
  dans `voice_error_events`.

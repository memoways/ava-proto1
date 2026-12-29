# Mémoire des appels longs (chantier S5)

> **Mise à jour du 29 décembre 2026** : la fenêtre courte et la limite de 1 200 caractères décrites ici n'existent plus.
> Voir [Le personnage relit tout l'appel](plan_appel_entier_au_personnage.md).

Chantier S5 de [plan_chantiers_structurels.md](plan_chantiers_structurels.md) : savoir ce que Max et Emma retiennent
d'un appel long avant d'écrire du code. Protocole C : [feuille de route](feuille_de_route_decembre_2026.md#protocole-c--mémoire-des-appels-longs).

## Lot 1 — mesure d'abord (8 décembre 2026, lecture seule, aucun changement du jeu)

### Ce que le personnage peut recevoir d'un appel

Quatre canaux, en plus de la fiche et des souvenirs :

| Canal | Où | Taille | Dans le prompt `optimized_v3` (variante de toutes les sandbox et de la production) |
|---|---|---|---|
| Fenêtre des derniers messages | `selectOptimizedConversation` (`conversationMemory.ts`) | au plus 8 messages et 1 200 caractères (en pratique 2 à 8 messages) | oui |
| Mémoire structurée | deltas du Game Master fusionnés (`conversationMemoryV1.ts`) | stockage plafonné (16 révélations, 10 promesses, 8 fils, 12 sujets, 12 faits du joueur) ; texte coupé à **1 200 caractères** (`formatConversationMemory`) | oui, coupée |
| Consigne du Game Master | `gm_post_turn_log[].injected` | une phrase | oui |
| Résumé de session | `summarize-session` tous les 4 tours (`RAG_SUMMARY_EVERY_N_TURNS`), un par personnage, écrasé à chaque fois | environ 1 300 caractères | **non** : l'assemblage `optimized_v3` ne le reçoit pas (`maxAgent.ts`, seules les variantes `legacy` et `rich_v2` ont la section « MÉMOIRE DE SESSION ») |

L'ancienne fenêtre de 10 messages (`legacy`) est donnée dans les mesures pour comparer, elle n'est plus jouée.

### Appels disponibles

`npm run eval:measure:long-calls -- --list` (lecture seule, quatre sandbox) : 47 appels d'au moins 10 échanges entendus.

- **Max : aucun appel d'au moins 25 échanges entendus.** Les plus longs : `e019831f` (sandbox-romed, 2 décembre, 24
  échanges avec Max) et `5215c870` (sandbox-romed, 23 novembre, 22 avec Max puis 6 avec Emma).
- **Emma : un seul**, `0f3aef0c` (sandbox-benoit, 14 septembre, 31 échanges), ancien : journal sans relevé des
  sections du prompt, mémoire d'un format antérieur ; ce qu'il aurait reçu est donc mesuré avec le code d'aujourd'hui.
- Le protocole C (deux appels Max, un appel Emma, faits placés exprès et redemandés à 10, 20 et 25) **reste à faire
  par Ulrich** ; les mesures ci-dessous portent sur des appels où personne n'a redemandé les faits.
- Résumé gardé : 45 appels sur 47. **Deux appels sans aucun résumé** ni échec journalisé (`bbfbf228` du 1er décembre
  et `e019831f` du 2 décembre, sandbox-romed) ; `bbfbf228` n'a pas non plus de mémoire structurée (aucun delta du Game
  Master). Cause non établie.

### Méthode

1. `npm run eval:measure:long-calls -- --env ENV --session ID --facts docs/eval/long_calls/facts_ID.json` reconstruit
   chaque réplique comme le rejeu S1 (`buildReplayTurns`) : fenêtre, mémoire au moment du tour, mémoire telle que
   formatée pour le prompt, consigne du Game Master, résumé quand il est connaissable, relevé des sections du prompt
   enregistré dans le journal (variante, taille, mémoire incluse ou coupée).
2. Cinq faits par appel, établis dans les premiers tours (prénom, statut, détail donné, avis du joueur, condition),
   écrits dans `docs/eval/long_calls/facts_*.json` avec leurs motifs de recherche.
3. Contrôle par `npm run eval:replay:call -- --inputs-only` (gratuit) aux tours mesurés : entrées relevées 3/3, 3/3,
   4/4.
4. « Présent » : le fait est dans ce que reçoit le personnage en `optimized_v3` (fenêtre, mémoire formatée ou
   consigne). « Déformé » : présent mais faux. « Perdu » : absent. Les incohérences des répliques sont relevées à la
   lecture.

Aucun appel au modèle, aucune écriture, coût nul.

### Résultats

Rang = n-ième réplique du personnage dans l'appel (« t » = numéro du tour au journal).

**`e019831f` — Max, 25 répliques, sans résumé** (relevé du journal : mémoire coupée à 1 200 caractères sur 24
répliques sur 25)

| Fait (tour) | Rang 10 | Rang 20 | Rang 25 |
|---|---|---|---|
| Prénom du joueur, Romed (1) | **déformé** : « Interlocuteur : Max » | déformé | déformé |
| Statut, bénévole (1) | présent (mémoire) | présent | présent |
| Max l'a appris il y a cinq jours (4) | présent (mémoire) | perdu | perdu |
| Mona protogyne depuis trois semaines (5) | présent (mémoire) | perdu | perdu |
| Le chalet d'Éric (6) | présent (fenêtre, mémoire) | perdu | perdu |
| **Total** | 4 présents, 1 déformé | 1, 1, 3 perdus | 1, 1, 3 perdus |

**`5215c870` — Max, 23 répliques avec trace** (résumé écrit, mais pas dans le prompt `optimized_v3`)

| Fait (tour) | Rang 10 (t20) | Rang 20 (t44) | Rang 23 (t54) |
|---|---|---|---|
| Max l'a appris il y a cinq jours (5) | présent (mémoire) | perdu | perdu |
| Max n'est pas d'accord avec son père (7) | présent | présent | présent (et dans le résumé) |
| Emma contaminée en prenant Ava dans ses bras (9) | présent | présent | présent |
| Ava contaminée par Lise / Peter (10) | présent | présent | présent |
| Le joueur : « ne te fais pas de reproches » (14) | perdu (seulement dans l'ancienne fenêtre de 10) | perdu | perdu (**dans le résumé**, non envoyé) |
| **Total** | 4 présents, 1 perdu | 3, 2 perdus | 3, 2 perdus |

**`0f3aef0c` — Emma, 31 répliques** (septembre ; mémoire réduite au prénom dans ce format)

| Fait (tour) | Rang 10 | Rang 20 | Rang 25 | Rang 31 |
|---|---|---|---|---|
| Prénom du joueur, Benoît (1) | présent (mémoire) | présent | présent | présent |
| Emma attend que la police rappelle (1) | présent (fenêtre) | présent (fenêtre) | perdu | perdu |
| En couple avec Max depuis vingt-deux ans (3) | perdu | perdu | perdu | perdu |
| Condition : qu'il reconnaisse ce qu'il a fait (4) | perdu | perdu | perdu | perdu |
| Ne pas décider seule, ni dans la colère (5) | perdu (ancienne fenêtre seulement) | perdu | perdu | perdu |
| **Total** | 2 présents, 3 perdus | 2, 3 | 1, 4 | 1, 4 |

**Ensemble, au dernier point mesuré : 5 faits présents sur 15, 1 déformé, 9 perdus** (au rang 10 : 10 présents,
1 déformé, 4 perdus). Ce qui reste : ce que le Game Master a gardé en mémoire et qui tient encore dans les
1 200 caractères. Les détails donnés au début (dates, durée, lieu, avis du joueur, condition d'Emma) tombent entre le
rang 10 et le rang 20.

### Pourquoi

1. **Le résumé n'est jamais lu en `optimized_v3`.** Il est calculé tous les 4 tours (un appel au modèle), écrit, puis
   ignoré. Il contenait pourtant le fait perdu de `5215c870` (« ne pas se faire de reproches ») et le prénom chez Emma.
2. **La mémoire formatée est coupée à 1 200 caractères**, dans un ordre fixe : interlocuteur, relation, dernier
   échange, fils ouverts, ce qu'il a montré, faits confiés, déjà révélé, promesses, déjà abordé. Les promesses viennent
   presque en dernier : dans `e019831f`, la promesse du joueur de rappeler Max est en mémoire et **n'entre jamais dans
   le prompt** (0 sur 3 tours) ; dans `5215c870`, 4 tours sur 18.
3. **Plafonds du stockage** : 16 révélations au plus, les plus anciennes tombent. Dans la limite des 1 200 caractères,
   ce sont ensuite les plus récentes qui sont coupées.
4. **Le prénom n'est pas protégé** : dans `e019831f`, le delta du Game Master du tour 6 écrit « Max » comme prénom de
   l'interlocuteur ; `mergeConversationMemory` remplace sans contrôle, et tout le reste de l'appel dit au personnage
   que son interlocuteur s'appelle Max.
5. **Entrées illisibles dans la mémoire** : identifiants à la place d'un texte (« max_thread_ycrgkl »,
   « maxDisclosures.emma_transformation_fear ») ; ils prennent de la place dans les 1 200 caractères.
6. **La fenêtre est très courte** : 2 à 8 messages ; au-delà de trois ou quatre échanges, seul ce que le Game Master a
   noté survit.

### Incohérences relevées dans les répliques (lecture)

- `0f3aef0c`, Emma : qui a tué Karine ? Léo (rang 13), puis Max (rang 14, « je n'ai pas dit qu'il avait tué
  Karine »), puis « je me suis trompée, ce n'est pas arrivé » (rang 25), puis Léo (rangs 27, 28). Sa propre phrase du
  rang 13 était sortie de la fenêtre et absente de la mémoire.
- `5215c870`, Max : le fusil « du chalet, je ne sais pas comment il est arrivé là » (t28, t29), puis « celui de mon
  père » (t31), puis « je ne peux pas confirmer qu'il l'a donné à Léo » (t32, t33), alors qu'il l'affirme dans
  d'autres appels. Mélange de mémoire courte et de fiche, à revoir avec S3.
- `e019831f`, Max : même réplique mot pour mot aux tours 18 et 19 (redite, hors mémoire).

### Proposition (lot 2, code, à décider par Ulrich)

Dans l'ordre du gain attendu, chaque point mesurable seul :

1. **Prénom protégé** (petit) : refuser un prénom d'interlocuteur égal au nom d'un personnage (Max, Emma, Ava, Léo,
   Mona…) ; une fois posé, ne le changer que sur une correction explicite du joueur.
2. **Faits établis à part, jamais coupés** (état d'appel S4) : prénom, statut, promesses et faits confiés par le joueur
   dans un bloc court placé en tête de la mémoire, hors de la limite de 1 200 caractères ; promesses avant les fils
   ouverts. C'est la piste « faits établis gardés à part dans l'état d'appel » du plan des chantiers.
3. **Résumé : choisir.** Soit l'envoyer en `optimized_v3` avec une place fixe (par exemple 800 caractères, après les
   faits établis), seul canal des tours anciens ; soit cesser de le calculer (économie d'un appel au modèle tous les
   4 tours). Recommandation : l'envoyer, c'est le seul canal qui garde les détails du début.
4. **Nettoyer la mémoire** : écarter les textes qui sont des identifiants.
5. **Comprendre les deux appels sans résumé ni mémoire** de sandbox-romed (1er et 2 décembre), journaux du Game
   Master et de `summarize-session` (lecture seule) ; à faire avant le point 3.

Hors lot : plafonds du stockage (16 révélations) et longueur de la fenêtre, à revoir seulement si la mesure après les
points 1 à 3 reste mauvaise.

### Ce qu'il faudra mesurer avant / après

- Gratuit : `npm run eval:measure:long-calls` sur les trois appels et les mêmes fichiers de faits (présents, déformés,
  perdus aux rangs 10, 20 et 25), et `npm run eval:replay:call -- --inputs-only` (la mémoire et le résumé envoyés).
- Payant, plafonné : rejouer les tours tardifs où un fait du début est en jeu (`--turns`, `--confirm-cost
  --max-cost-usd`), et le banc S1 (`npm run eval:bench`) pour vérifier que longueur, tics et redites ne bougent pas.
- Humain : les appels du protocole C par Ulrich (faits placés exprès et redemandés), seule mesure d'un appel de plus de
  25 échanges avec Max.

### Outil

`scripts/eval-judge/longCallMemory.ts` (`npm run eval:measure:long-calls`) : `--list [--min 25]` (appels les plus
longs, résumé gardé, mémoire écrite) ; `--env --session --facts` (sortie brute `output/eval-judge/long-call-*.json`,
non versionnée). Lecture seule, production refusée, aucun appel au modèle.

## Lot 2 — faits établis jamais coupés (8 décembre 2026, code client)

Décision d'Ulrich (8 décembre) : **le résumé de session est envoyé** en `optimized_v3`.

### Point 5 d'abord — pourquoi deux appels n'ont aucun résumé (lecture seule, cause établie)

`sessions`, `session_summaries` et `llm_usage` de sandbox-romed, sandbox-ulrich et sandbox-benoit, du 30 novembre au
7 décembre :

- **Aucun résumé dans aucune sandbox entre le 1er décembre 15 h 32 et le 3 décembre vers 19 h (UTC)** : 6 appels de
  sandbox-romed (dont `bbfbf228` et `e019831f`), 5 de sandbox-ulrich ; ils reprennent ensuite (`a123050a`, 3 décembre
  19 h 06 ; `0ab0e185`, 20 h 19).
- Cause : `summarize-session` appelait `google/gemini-2.5-flash`, retiré d'OpenRouter (404) depuis le 1er décembre
  (#368, 2 décembre) ; la fonction a dû être redéployée le 3 décembre en fin de journée (le moment exact du
  redéploiement n'est pas journalisé, la reprise l'est dans les données).
- `bbfbf228` (1er décembre 15 h 32) : le Game Master utilisait encore le même modèle, **26 échecs
  `prd4_gm_post_turn` sur 26** (et 22 `prd4_overlay_video_selection`) : aucun delta, donc aucune mémoire structurée.
- `e019831f` (2 décembre 15 h 53) : le client avait déjà le nouveau modèle du Game Master (`openai/gpt-5.6-luna`,
  23 tours réussis, migration du réglage à la lecture, #368 fusionnée à 15 h 02) ; seule la fonction Edge du résumé
  restait sur l'ancien modèle.
- Pourquoi rien ne l'a signalé : `summarize-session` n'écrit aucune ligne `llm_usage` ; l'alerte
  `summarize_session_failed` (`voice_error_events`) n'existe que depuis #368 et la table manquait alors en sandbox
  (CHANGELOG du 2 décembre). Reste silencieux aujourd'hui : un délai dépassé (5 s côté client) ou une coupure réseau
  passe par le `catch` de `summarizeSessionAsync`, qui ne journalise que dans la console (constat, non corrigé ici).

### Ce qui change

1. **Prénom protégé** (`mergeConversationMemory`, `resolveInterlocutorName`) : un prénom égal au nom d'un personnage
   de la famille (Ava, Max, Emma, Léo, Mona, accents et casse ignorés) n'est jamais pris. Les autres noms de
   l'histoire (Karine, Peter, Lise, Anne, Philippe, Éric…) restent possibles, ce sont des prénoms qu'un joueur peut
   porter. Un prénom posé ne change que s'il est seulement complété (« Romed » → « Romed Dupont ») ou si le joueur se
   nomme lui-même dans la phrase du tour : « je m'appelle », « je me nomme », « mon prénom c'est », « appelle-moi »,
   « on m'appelle », « moi c'est », « c'est moi », « je suis » suivi du nouveau prénom (`playerNamesHimself`). La
   phrase du joueur est transmise par le Game Master (`persistPostTurnMemory`) et par le rejeu (`rebuildMemoryAtTurn`).
2. **Faits établis en tête, hors des 1 200 caractères** (`formatEstablishedConversationFacts`,
   `formatConversationMemoryForPrompt`) : bloc « Faits établis de l'appel » avec l'interlocuteur (prénom et statut),
   les décisions ou promesses, puis les faits confiés, du plus ancien au plus récent, borné à **600 caractères**
   (`ESTABLISHED_MEMORY_MAX_CHARS`) ; ce qui n'y tient pas reste dans la mémoire habituelle, sans redite. Dans le reste
   de la mémoire, les promesses passent avant les fils ouverts. Section `conversation_memory` : 1 200 + 600 réservés.
   **Pas dans l'état d'appel S4** : `callState.ts` replie le journal des répliques, alors que ces faits viennent des
   deltas du Game Master déjà fusionnés dans `conversation_memory` ; les lire ailleurs ferait une seconde copie.
3. **Résumé envoyé** (`maxAgent.ts` → `buildOptimizedPromptAssembly`, `sessionSummary`) : section « MÉMOIRE DE
   SESSION — TOURS ANCIENS » juste après la mémoire, coupée à une fin de phrase dans **800 caractères**
   (`formatSessionSummaryForPrompt`), réservée comme la mémoire. Limite de contexte : + 1 400 caractères (600 + 800),
   pour que rien d'autre ne recule. Le calcul (tous les 4 tours, un appel au modèle) ne change pas.
4. **Identifiants écartés** (`stripIdentifierText`) : un texte qui n'est qu'un identifiant (« max_thread_ycrgkl »,
   « maxDisclosures.emma_transformation_fear ») n'entre plus en mémoire ; un identifiant collé devant une phrase
   (« max_disclosure_611831 — Je ne suis pas monté… ») est retiré. Vaut aussi pour les mémoires déjà enregistrées, à
   la lecture.

Outil : `eval:measure:long-calls` mesure désormais la mémoire telle que le prompt l'envoie (bloc compris) et le
résumé tel qu'il est envoyé (`inSentSummary`).

### Avant / après (gratuit, mêmes fichiers de faits)

| Appel | Rang | Avant | Après |
|---|---|---|---|
| `e019831f` (Max) | 10 | 4 présents, 1 déformé (« Interlocuteur : Max ») | **5 présents** (« Romed — bénévole ») |
| | 20 et 25 | 1 présent, 1 déformé, 3 perdus | **2 présents**, 3 perdus |
| `5215c870` (Max) | 10 | 4 présents, 1 perdu | 4 présents, 1 perdu |
| | 20 | 3 présents, 2 perdus | 3 présents, 2 perdus |
| | 23 (t54) | 3 présents, 2 perdus | **4 présents** (« ne te fais pas de reproches » par le résumé), 1 perdu |
| `0f3aef0c` (Emma) | 10 à 31 | 2 puis 1 présent | inchangé (le résumé n'a que le prénom) |
| **Ensemble, fin d'appel** | | **5 présents, 1 déformé, 9 perdus** | **7 présents, 0 déformé, 8 perdus** |
| Ensemble, rang 10 | | 10 présents, 1 déformé, 4 perdus | 11 présents, 0 déformé, 4 perdus |

- Promesses envoyées : `e019831f` 0 tour sur 3 → **3 sur 3** ; `5215c870` 4 sur 12 → **12 sur 12**.
- Identifiants dans le prompt : 6 tours (`e019831f`) et 3 tours (`5215c870`) → **0**.
- Mémoire envoyée : environ 1 200 → 1 300 à 1 420 caractères.
- `eval:replay:call --inputs-only` (t10, 20, 25 ; t20, 44, 54 ; t10, 20, 31) : 9/9 entrées relevées ; prénom Romed aux
  trois tours de `e019831f`, aucun identifiant, résumé transmis là où il est connu (t54 : 1 296 caractères ; t31 Emma :
  1 385).
- Rejeu payant (≈ 0,01 $) : `e019831f` t25, Max répond « À tout à l'heure, Romed. Je serai là. » (l'original ne
  nommait personne) ; `5215c870` t54 : Max ne passe plus le téléphone (cadre des boutons d'appel depuis le 2 décembre,
  hors mémoire). Rapports `docs/eval/replay_call_20261208_*.md`.

- Banc S1 (`npm run eval:bench`, 22 scénarios × 3 passages, 0,84 $ ; 6 scénarios reçoivent désormais un résumé,
  18 une mémoire) : mots par réplique 34,41 (34,77 au banc S4 lot 2), tics 1,67 (1,77), phrases déjà dites 0,02
  (0,09), note du juge 5,26 sur 6 (5,09) ; contre l'origine, tout est « pareil » dans le bruit sauf les phrases déjà
  dites (mieux) et les souvenirs redonnés (+0,03, moins bien). [Rapport](eval/banc_conversation_20261208_s5-lot2.md).

**Limite de la mesure** : seul le dernier résumé de chaque personnage est gardé en base ; le rejeu ne le connaît
qu'après son dernier tour (t54 de `5215c870`, t31 de `0f3aef0c`). En jeu, un résumé existe dès le 4e tour : l'effet
réel du résumé est plus large que ce tableau. `e019831f` n'en a aucun (panne du point 5) : ses trois révélations
perdues (« cinq jours », « trois semaines », chalet d'Éric) sont sorties du stockage (16 révélations au plus), que
seul le résumé aurait gardées.

### Reste

- **Protocole C par Ulrich**, sur une sandbox où ce lot est publié : seule mesure d'un appel de plus de 25 échanges
  avec des faits placés exprès et redemandés.
- Plafonds du stockage (16 révélations) et longueur de la fenêtre : à revoir seulement si le protocole C reste mauvais.
- Échec silencieux du résumé sur délai ou coupure réseau (`catch` de `summarizeSessionAsync`) ; aucune ligne
  `llm_usage` pour `summarize-session` (fonction Edge, hors de ce lot).

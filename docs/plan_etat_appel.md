# État d'appel unique (chantier S4)

Chantier S4 de [plan_chantiers_structurels.md](plan_chantiers_structurels.md), diagnostic point 3 : l'état de l'appel
n'existait pas comme objet ; chaque lecteur reparcourait l'historique avec sa propre boucle. But : un module pur
(réducteur) qui tient cet état en un seul objet, **sans changement de comportement**, preuve par rejeu S1.

## Inventaire des parcours de l'historique (main `59ea320b`, 7 décembre 2026)

Relevé dans le code, pas de mémoire. « Historique joint » = celui que rend `joinUnheardPlayerTurn` ; « projeté » =
`projectDeliveredConversation` (une réplique compte pour ses seuls mots livrés, une réplique sans mot livré disparaît) ;
« du personnage » = `sliceConversationForCharacter` (attribution par `spokenWith`, sinon le rôle, sinon le message
étiqueté suivant puis précédent ; une réplique qui prend l'identité de l'autre personnage est écartée).

| # | Fichier · fonction | Historique lu | Ce qu'il calcule | Qui le lit |
|---|---|---|---|---|
| 1 | `characterConversation.ts` · `joinUnheardPlayerTurn` | journal complet avec reçus + phrase du tour | la phrase du joueur prolongée sur les répliques coupées avant d'être entendues ; l'historique sans ces échanges | `processPRD4Turn` : tous les lecteurs du tour (personnage, Game Master, recherche). Le journal enregistré garde tout |
| 2 | `responseDelivery.ts` · `projectDeliveredConversation` | joint | historique tel qu'entendu | `processPRD4Turn` (`input.conversationHistory` : messages récents du prompt, Game Master, n° 7 à 9) ; `callReplay.ts`, `conversationBench.ts`, `replyTics.ts` (mesures) |
| 3 | `characterConversation.ts` · `sliceConversationForCharacter` | joint, non projeté | la conversation d'un personnage | entrée des n° 4 à 6 (`characterHistory`) |
| 4 | `speechPace.ts` · `crescendoExchange` | du personnage, non projeté | rang de l'échange (répliques entendues : mots livrés ou 2 s de voix) | `replyLimitForTurn` → limite annoncée dans le format de sortie (prompt), coupe du flux (`streamControl.onReplyLimit`), phase d'ouverture du cadre d'expérience (prompt et Game Master). **Depuis S4 lot 1 : lu dans l'état d'appel** |
| 5 | `speechPace.ts` · `accountState` | du personnage, non projeté | récits entendus dans l'appel en cours, demande encore ouverte, questions déjà posées | `replyLimitForTurn` (fin du récit qui tourne, questions à ne pas reposer) → prompt ; n° 6 |
| 6 | `speechPace.ts` · `isAccountFollowUp`, `souvenirsToSetAside` | du personnage + phrase | suite d'un récit ; souvenirs déjà reçus dans l'appel à écarter | recherche de souvenirs (nombre demandé, filtre, fusion coupée) → souvenirs du prompt ; `scripts/eval-judge/queryReplay.ts` |
| 7 | `alreadySaid.ts` · `buildAlreadySaidBlock` | projeté (découpé par personnage dedans) | ses propres phrases entendues dans la session, les plus récentes d'abord | prompt du personnage (bloc « DÉJÀ DIT ») |
| 8 | `callFarewell.ts` · `isRecallOfCharacter`, `previousCallLeftAbruptly`, `earlierSelfIntroductions` | projeté | rappel dans la session, appel précédent quitté sans au revoir, mots du joueur se nommant | cadre d'expérience → prompt du personnage **et** Game Master après le tour (`experienceFrame` transmis au post-tour) |
| 9 | `characterConversationContinuity.ts` · `latestCallTransfer` | projeté, du personnage | transfert d'appel exécuté (anciennes sessions) | cadre d'expérience |
| 10 | `callFarewell.ts` · `isAbruptCallLeave` (`lastPlayerSentenceOfCall`) | journal non projeté (`conversationRef`) | départ sans au revoir | `IndexPRD4.tsx` au raccrochage : écrit `callClose.abrupt` dans le journal, relu ensuite par le n° 8 |
| 11 | `characterConversationContinuity.ts` · `characterRegister`, `characterRecoveryLine`, `characterRecallGreeting`, `lastCallWithCharacterEndedAbruptly`, `hasSpokenWithCharacter` | journal (projeté dans le tour, brut dans `IndexPRD4.tsx`) | tu / vous, phrases écrites déjà dites, salut du rappel | phrases écrites dites à voix haute (reprise après erreur, salut de rappel), pas le prompt |
| 12 | `prd4Orchestrator.ts` · `selectRecentConversation`, `selectOptimizedConversation` | projeté | fenêtre des derniers messages | prompt (pas un état : une fenêtre) |

Les reçus existent deux fois : `message.delivery` dans le journal (lu par 1, 4, 5, 6 et la projection) et
`conversation_memory.deliveryByCharacter` (`normalizeDeliveries`, 16 derniers par personnage, fusionnés par
`sessionConversationMemory.ts`), lu par `maxAgent.ts` pour le contexte privé d'une réplique coupée
(`formatPrivateDeliveryContext`).

Le report du Game Master vit dans les refs de `src/pages/IndexPRD4.tsx` (4 187 lignes, 123 `useRef`) :
`pendingGmGuidanceRef`, `pendingSpeechStateRef`, `pendingEmotionalStateRef`, `gmTopicsCoveredRef`,
`characterStateRef`, `pendingPostVideoContextRef`, `watchedVideosRef`. Écrits par le post-tour N, lus au tour N + 1
et passés à `processPRD4Turn` (`gmGuidanceParts`, `gmSpeechState`, `gmTopicsCovered`, `characterStateLogged`,
`postVideoContext`, `watchedVideos`). Le Game Master n'est pas un parcours de l'historique : il reçoit l'historique
projeté et le cadre d'expérience.

`directorMayEndAfter` ne lit que la phrase du joueur : ce n'est pas un parcours.

## Lot 1 — le réducteur, ses tests, un consommateur (7 décembre 2026)

### Module

`src/services/callState.ts`, pur :
- événements : `player_turn` (phrase du joueur), `reply` (une ligne du personnage entre au journal, avec son reçu
  s'il est connu), `revise` (un message déjà au journal change : reçu entendu ou coupé, appel clos) ;
- état : le journal avec ses reçus (seule copie lue ici), l'état précédent, et par personnage un registre plié
  message par message (échanges entendus, récits, questions posées, souvenirs reçus dans l'appel, répliques telles
  qu'entendues) ; les appels de l'historique projeté (rappel, départ brusque, présentations) et la dernière phrase
  du joueur dans l'appel (journal brut) ;
- les messages du joueur sans `spokenWith` attendent le message étiqueté suivant, comme `inferSpokenWith` ; en fin
  de journal, ils reviennent au dernier personnage étiqueté ;
- `joinUnheardTurn` rend l'état sans les échanges coupés avant d'être entendus et la phrase jointe (n° 1) ;
- sélecteurs : `selectCrescendoExchange` (4), `selectAccountState`, `selectIsAccountFollowUp`,
  `selectSouvenirsToSetAside` (5, 6), `selectAlreadySaidBlock` (7), `selectIsRecall`,
  `selectPreviousCallLeftAbruptly`, `selectEarlierSelfIntroductions` (8), `selectIsAbruptCallLeave` (10).

Pas encore dans l'état : 9 et 11 (lectures historiques ou phrases écrites), 12 (fenêtre), le report du Game Master et
la seconde copie des reçus. Exports ajoutés sans changer le comportement : `replyWasHeard` (speechPace),
`cutBeforeHeard` (characterConversation), `SELF_INTRODUCTION` (callFarewell), `pickAlreadySaid` (alreadySaid, la
sélection des phrases désormais partagée).

### Consommateur branché

`processPRD4Turn` lit le rang de l'échange par `selectCrescendoExchange(callStateFromHistory(receiptedHistory), …)`
au lieu de `crescendoExchange(characterHistory)`. Les autres lecteurs gardent leur boucle (lot 2).

### Preuves

- `src/services/callState.test.ts` : sur chaque préfixe des 22 historiques réels du banc, pour Max et Emma et six
  phrases du joueur, chaque sélecteur rend exactement la valeur de l'ancienne fonction (dans le même enchaînement que
  l'orchestrateur : jointure, découpe, projection) ; idem sans `spokenWith` sur les phrases du joueur, avec des
  répliques coupées, et sur un historique synthétique à trois appels (rappel, départ brusque, présentations,
  souvenirs écartés), cas absents des 22 historiques. Contre-épreuve : deux mutations du réducteur font échouer les
  tests.
- Rejeu S1, nouveau mode gratuit `--inputs-only` (`eval:replay:call` et `eval:bench`) : le tour s'arrête une fois le
  prompt construit, avant le modèle, et l'on enregistre `maxInput` et la limite de réplique. Appel `176f605c`
  (sandbox-ulrich, 6 décembre ; `973aea25` n'est plus lisible) : **8 tours sur 8 identiques** avant (`6d6b9449`) /
  après (`0bc10e4f`) ; banc : **22 scénarios sur 22 identiques**.
- Banc payant, un passage (0,47 $) : [rapport](eval/banc_conversation_20261207_s4-lot1-0bc10e4f.md). Mots et note
  du juge « pareils » face au passage S1 de `55b6c737`. Les lignes « mieux » (tics, chronologie) ne peuvent pas venir
  du code, puisque les entrées sont identiques : écart de tirage du modèle, un seul passage contre trois.

Comparer deux relevés :

```bash
npm run eval:replay:call -- --env sandbox-ulrich --session 176f605c --inputs-only
npm run eval:bench -- --env sandbox-ulrich --inputs-only
```

Puis comparer les deux fichiers `output/eval-judge/prompt-inputs-*.json` clé par clé (`captured[].inputs`).

## Lot 2 — l'état devient la seule source (7 décembre 2026)

### Branchements

- `processPRD4Turn` part de `joinUnheardTurn(callStateFromHistory(historique), phrase)` : la phrase jointe et l'état
  sans les échanges coupés avant d'être entendus ; l'historique projeté (prompt, Game Master) se calcule ensuite sur
  `état.messages`, dans le même ordre qu'avant (jointure, puis projection).
- Lus dans cet état : rang de l'échange, récit en cours (`selectAccountState`, passé à `replyLimitForTurn` par le
  nouveau champ `account` au lieu de l'historique du personnage), suite de récit et souvenirs écartés (recherche),
  déjà dit, rappel, départ brusque et présentations (cadre d'expérience).
- `IndexPRD4.tsx` au raccrochage : `selectIsAbruptCallLeave(callStateFromHistory(conversationRef.current), …)`. Aucune
  autre retouche du composant.
- `scripts/eval-judge/queryReplay.ts` lit les souvenirs écartés par le sélecteur.

### Anciennes boucles retirées

`crescendoExchange`, `accountState`, `isAccountFollowUp`, `souvenirsToSetAside` (speechPace), `alreadySaidSentences`,
`buildAlreadySaidBlock` (alreadySaid), `joinUnheardPlayerTurn` (characterConversation), `lastPlayerSentenceOfCall`,
`isAbruptCallLeave`, `previousCallLeftAbruptly`, `isRecallOfCharacter`, `earlierSelfIntroductions` (callFarewell) :
plus aucune copie dans le code de l'application. Elles sont figées telles qu'elles étaient sur `4bb09047` dans
`src/services/callState.legacyOracle.ts`, **pour les seuls tests d'égalité** (`callState.test.ts`) : une future
retouche du réducteur qui change une valeur échoue là. Les tests de ces fonctions (speechPace, alreadySaid,
callFarewell, characterConversation, accountRequest) lisent désormais les sélecteurs, cas inchangés : 208 tests sur
les sept fichiers concernés, comme sur main. Restent hors de l'état, comme prévu : n° 9, 11 et 12 de l'inventaire.

### Preuves

- Entrées du prompt (`--inputs-only`, gratuit) avant (`4bb09047`) / après : appel `176f605c` **8 tours sur 8
  identiques**, banc **22 scénarios sur 22 identiques** (`maxInput` et limite de réplique, clé par clé).
- Contre-épreuve : avec deux sélecteurs volontairement faussés (rang de l'échange + 1, rappel inversé), le banc donne
  0 scénario sur 22 identique ; code rétabli ensuite. La mesure voit donc un écart.
- Banc payant, un passage (0,41 $) face au passage du lot 1 :
  [rapport](eval/banc_conversation_20261207_s4-lot2-b687a26e.md). Mots, souvenirs redonnés, chronologie « pareils » ;
  tics 1,59 → 1,77 et note 5,14 → 5,09 lus « moins bien », mais les entrées sont identiques : tirage du modèle (un
  passage contre un, bruit non mesurable ; 1,77 est la valeur du passage S1 de `55b6c737`).

### Décision — report du Game Master et seconde copie des reçus

**Report du Game Master** (refs d'`IndexPRD4.tsx`). Ce n'est pas un parcours de l'historique : ces valeurs viennent du
post-tour du Game Master (asynchrone, ignoré s'il arrive après un tour plus récent), de la reprise de session
(`gm_post_turn_log`) et de la lecture des vidéos. Elles ne se déduisent pas du journal ; le rejeu `--inputs-only`
les reçoit en entrée et ne peut donc pas prouver leur cycle de vie. **Non implémenté dans ce lot.** Proposé :

| Ref | Source | Lu par | Proposition |
|---|---|---|---|
| `pendingGmGuidanceRef`, `pendingSpeechStateRef` | post-tour N (si version « guidance » active), reprise | tour N + 1, puis vidé | dans un réducteur pur du report (`gmCarryOver`), événement `gm_post_turn` / `turn_started` (consommé) |
| `pendingEmotionalStateRef` | post-tour exécuté | voix (réglages d'émotion) du tour suivant | même réducteur |
| `gmTopicsCoveredRef` | post-tour (cumul, 24 derniers), reprise | tour suivant | même réducteur |
| `characterStateRef` | post-tour (par personnage), reprise (`rebuildCharacterStates`) | tour suivant | même réducteur, par personnage |
| `pendingPostVideoContextRef`, `watchedVideosRef` | lecture d'un extrait / d'une cinématique | tour suivant ; fin de session | restent hors de l'état d'appel (faits de lecture vidéo, pas du Game Master) ; à revoir avec S5 |

Le réducteur du report vit à côté de `callState.ts` (même forme : événements, état, sélecteurs), pas dans le pli du
journal, puisque sa source n'est pas le journal. Preuve possible sans changer le comportement : un test par site
d'écriture actuel (sept sites : post-tour, reprise, nouvelle session, changement de personnage, transfert, fin de
session, vidéo), puis le composant passe par lui. Asymétries relevées dans le code actuel, **à garder telles quelles**
jusqu'à décision d'Ulrich : la nouvelle session (`IndexPRD4.tsx` ~1443) ne vide pas l'état de parole proposé ; la
remise à zéro de fin (~3917) ne vide ni l'état de parole, ni les sujets, ni l'état du personnage.

**Seconde copie des reçus** (`conversation_memory.deliveryByCharacter`, 16 derniers par personnage, superposés en local
par `sessionConversationMemory.ts`). Lue par `maxAgent.ts` pour le bloc « CONTINUITÉ PRIVÉE »
(`formatPrivateDeliveryContext`, deux derniers reçus). Le journal porte les mêmes reçus (`message.delivery`), mais
la copie en mémoire peut contenir un reçu sans message au journal (tour annulé) et se trie par n° de tour. **Gardée
dans ce lot.** Proposé : mesurer d'abord, sur les sessions rejouables et le banc, si les deux derniers reçus lus dans
l'état d'appel donnent exactement le même bloc ; si oui sur tout, lire l'état et cesser d'écrire la copie (aucune
migration : le champ est ignoré) ; sinon, documenter l'écart et la garder.

## Lot 3 — report du Game Master (7 décembre 2026)

### Sites relevés dans `IndexPRD4.tsx` (main `d7a7ab6d`)

| Site | Ligne (avant) | Écrit | Événement |
|---|---|---|---|
| Reprise de session | ~1300 | conseil et état de parole (si post-tour exécuté et version « guidance » active), émotion vidée, état des personnages (`rebuildCharacterStates`), sujets du dernier post-tour du personnage | `session_resumed` |
| Nouvelle session | ~1443 | conseil, émotion, états des personnages, sujets vidés | `session_started` |
| Début de tour | ~1948 | conseil et état de parole lus puis vidés (consommation unique) | `turn_started` |
| Post-tour | ~2848 | si tour courant : conseil et état de parole (vidés si non exécuté ou « off »), état du personnage (même non exécuté), émotion (si exécuté, sinon gardée), sujets (si exécuté : cumul, casse ignorée, 24 derniers) | `gm_post_turn` (`current`) |
| Appel ouvert depuis la grille | ~3695 | conseil, état de parole, émotion, sujets vidés | `call_opened` |
| Remise à zéro de fin | ~3918 | conseil et émotion vidés | `session_reset` |

Lectures : émotion par la voix (trois endroits), conseil et état de parole au début du tour, sujets et état du
personnage actif passés à `processPRD4Turn`. Le transfert d'appel (`pending_handoff`) n'écrit aucune de ces valeurs :
pas d'événement. La vidéo (`pendingPostVideoContextRef`, `watchedVideosRef`) reste hors de l'état, comme décidé.

### Module et branchement

`src/services/gmCarryOver.ts` : état (`guidance`, `speechState`, `emotionalState`, `characterStates`,
`topicsCovered`), six événements, cinq sélecteurs, réducteur pur. `IndexPRD4.tsx` garde une seule ref
(`gmCarryOverRef`) et ne la change que par ces événements ; les cinq refs et le code des sites sont retirés, aucune
autre retouche du composant. La garde « tour courant » du post-tour passe dans l'événement (`current`), le retour
anticipé du composant reste.

### Asymétries gardées, à décider par Ulrich

Reproduites telles quelles, nommées dans `gmCarryOver.test.ts` :

1. **Nouvelle session** : l'état de parole proposé n'est pas vidé (le conseil l'est).
2. **Remise à zéro de fin** : ni l'état de parole, ni les sujets, ni les états des personnages ne sont vidés.
3. **Appel ouvert depuis la grille** : les états des personnages ne sont pas vidés (les sujets, si).

Effet pour le joueur non mesuré. Correction possible dans un lot à part, sur décision.

### Preuves

- 17 tests du réducteur : un par site et par cas (garde « tour courant », version « guidance off », post-tour non
  exécuté, conseil vide, émotion absente, état par personnage, cumul et coupe à 24, reprise depuis
  `gm_post_turn_log`), plus une égalité avec une copie du code des six sites (`legacyRefs` dans le test) sur toutes
  les suites de trois événements d'un ensemble de 16 (12 288 comparaisons).
- Contre-épreuve : en vidant l'état de parole à la nouvelle session (asymétrie « corrigée »), deux tests échouent.
- Entrées du prompt avant / après (`--inputs-only`, gratuit) : appel `176f605c` **8/8 identiques**, banc **22/22
  identiques** (`maxInput` et limite de réplique). Le rejeu reçoit le report en entrée : il prouve le prompt, pas le
  cycle de vie, prouvé par les tests ci-dessus. Banc payant non lancé : le prompt ne peut pas changer.
- `test:quality`, `test:delivery`, `test:e2e:prepush` verts en local.

### Seconde copie des reçus — mesure et décision

Outil : `npm run eval:measure:delivery-copy -- --env sandbox-ulrich [--limit N] [--session ID]` (lecture seule). Pour
chaque personnage et chaque n° de tour où il a un reçu, le bloc « CONTINUITÉ PRIVÉE » d'aujourd'hui (copie
`conversation_memory.deliveryByCharacter`) est comparé à celui que donneraient les reçus du journal (même
normalisation, 16 derniers).

| Source | Blocs comparés | Identiques | Écart |
|---|---|---|---|
| Appel `176f605c` | 9 | 9 | — |
| 80 dernières sessions sandbox-ulrich (77 avec reçus) | 608 | 606 | 2 : sessions `16afa049` (tour 11) et `97c82a12` (tour 13), un reçu d'**ouverture d'appel** en échec (`…:opening`, `failed`) au journal, jamais écrit dans la copie |
| Banc (22 scénarios) | 111 | 88 | 23 : copie figée vide dans les scénarios, reçus interrompus au journal |

**Décision : la copie est gardée, rien n'est branché.** Lire le journal ajouterait un bloc « Tour n : livraison
failed » après une ouverture ratée, absent aujourd'hui : c'est un changement de comportement (peut-être souhaitable,
à décider). Le banc diffère aussi, mais par construction (scénarios figés sans copie) ; s'il fallait brancher un jour,
il faudrait d'abord y figer la copie réelle.

S4 est terminé. Suite : S3 lot 1 dès la décision « où vivent les principes », sinon S5 lot 1
([prompt](prompt_reprise_memoire_appels_longs_lot_1.md)) ; S2 lot 2 après la décision commune.

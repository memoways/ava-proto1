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

## Lot 2 — à faire

Faire de l'état la seule source : brancher 5 à 8 et 10 sur les sélecteurs (même preuve `--inputs-only`), retirer
les anciennes boucles (`crescendoExchange`, `accountState`, `souvenirsToSetAside`, `alreadySaidSentences`,
`joinUnheardPlayerTurn`, les trois lecteurs de `callFarewell.ts`) ou en faire de minces enveloppes du sélecteur, et
décider pour le report du Game Master (refs de `IndexPRD4.tsx`) et la seconde copie des reçus. Prompt :
[prompt_reprise_etat_appel_lot_2.md](prompt_reprise_etat_appel_lot_2.md).

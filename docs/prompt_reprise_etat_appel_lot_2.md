# Prompt de reprise — S4 lot 2 : l'état d'appel devient la seule source (aucun changement de comportement)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_etat_appel.md` (inventaire, lot 1, lot 2) et `docs/plan_chantiers_structurels.md`
(ligne S4).

## Objectif

Second et dernier lot de S4 : `src/services/callState.ts` devient la seule source des valeurs tirées de l'historique.
Brancher sur ses sélecteurs les lecteurs encore sur leur propre boucle dans `processPRD4Turn` (récit en cours
`accountState`, suite de récit `isAccountFollowUp`, souvenirs écartés `souvenirsToSetAside`, déjà dit
`buildAlreadySaidBlock`, phrase jointe `joinUnheardPlayerTurn`, rappel / départ brusque / présentations de
`callFarewell.ts`) et `isAbruptCallLeave` au raccrochage dans `IndexPRD4.tsx` ; puis retirer les anciennes boucles ou
en faire de minces enveloppes du sélecteur (une seule implémentation). Aucun changement de comportement.

## État vérifié (7 décembre 2026, à revérifier contre origin/main)

- S4 lot 1 livré (voir `docs/etat_courant.md` et la PR du lot) : réducteur `callState.ts`, 29 tests dont l'égalité
  avec les anciennes fonctions sur chaque préfixe des 22 historiques du banc ; seul `crescendoExchange` est branché.
- Preuve d'identité gratuite : `npm run eval:replay:call -- --env sandbox-ulrich --session 176f605c --inputs-only`
  et `npm run eval:bench -- --env sandbox-ulrich --inputs-only` écrivent `output/eval-judge/prompt-inputs-*.json`
  (entrées du prompt, sans appel au modèle). Lot 1 : 8/8 et 22/22 identiques avant / après.
- Non couverts par le lot 1 et à trancher ici : report du Game Master dans les refs de `src/pages/IndexPRD4.tsx`
  (`pendingGmGuidanceRef`, `pendingSpeechStateRef`, `pendingEmotionalStateRef`, `gmTopicsCoveredRef`,
  `characterStateRef`, `pendingPostVideoContextRef`, `watchedVideosRef`) ; seconde copie des reçus
  (`conversation_memory.deliveryByCharacter`, lue par `formatPrivateDeliveryContext`). Proposer dans
  `docs/plan_etat_appel.md` ce qui entre dans l'état et ce qui reste ; n'implémenter que ce qui se prouve sans changer
  le comportement, le reste en lot suivant.
- Campagne de tests du 11 au 26 décembre sur sandbox-benoit ; son lot 2
  (`docs/prompt_reprise_campagne_tests_decembre_lot_2.md`) passe avant si Ulrich le lance. S2 lot 2 attend la
  décision commune. PR ouvertes à préserver : #24, #235, #263.

## Périmètre

1. Brancher chaque lecteur listé sur son sélecteur, un par un, avec `--inputs-only` avant / après (appel et banc).
   La jointure (`joinUnheardTurn`) rend aussi la phrase jointe : garder l'ordre actuel des lectures dans
   `processPRD4Turn` (jointure, puis projection pour le prompt et le Game Master).
2. Supprimer les boucles devenues inutiles ou les réduire à `selectX(callStateFromHistory(history), …)`. Adapter les
   tests existants (`speechPace.test.ts`, `alreadySaid.test.ts`, `callFarewell.test.ts`,
   `characterConversation.test.ts`) sans en perdre un cas ; garder les tests d'égalité tant qu'une ancienne forme
   existe.
3. `IndexPRD4.tsx` : `isAbruptCallLeave(conversationRef.current, …)` lu par le sélecteur ; aucune autre refonte du
   composant dans ce lot.

Hors périmètre : tout changement de règle de parole (S3), la mémoire des appels longs (S5), les réglages des
environnements (S2 lot 2), une réécriture d'`IndexPRD4.tsx`.

## Limites

- Aucun réglage, aucune migration, aucune Edge Function, aucune production ; publication Lovable seulement sur accord
  d'Ulrich (le lot touche l'appel).
- Un seul agent actif sur Ava : si Ulrich lance le lot 2 de la campagne, s'arrêter à un point propre (branche
  poussée, état décrit) et le dire.
- Base Caractères Notion en lecture seule ; écriture Notion limitée à la tâche S4 (point daté, relu), workspace
  Gamilab vérifié par son ID (`7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu.

## Validations et livraison

- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (le lot touche `src/`).
- `--inputs-only` avant / après sur l'appel `176f605c` et le banc : entrées identiques, sinon arrêter et expliquer.
  Banc payant 1 passage seulement si le coût reste sous 1 $ (lot 1 : 0,47 $).
- Livraison selon AGENTS : branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`, nettoyage de notre branche ; `docs/etat_courant.md`,
  CHANGELOG, STORY et plans à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main. Puis le prompt de reprise du lot suivant (S3 lot 1, ou le
reste de S4 si le report du Game Master en demande un), précédé de son explication (ce qu'il fait, pourquoi et enjeu,
quand, avant de le lancer, comment), avec cette même obligation ; ou dire qu'il n'en reste pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent ni la campagne lot 2 n'est en cours, puis relever
les entrées avant changement : `npm run eval:replay:call -- --env sandbox-ulrich --session 176f605c --inputs-only`.

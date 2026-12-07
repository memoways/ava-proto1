# Prompt de reprise — S4 lot 3 : le report du Game Master dans un réducteur pur (aucun changement de comportement)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_etat_appel.md` (inventaire, lots 1 et 2, « Décision — report du Game Master et seconde
copie des reçus ») et `docs/plan_chantiers_structurels.md` (ligne S4).

## Objectif

Dernier lot de S4. Les valeurs que le Game Master laisse d'un tour au suivant vivent dans sept refs de
`src/pages/IndexPRD4.tsx` (`pendingGmGuidanceRef`, `pendingSpeechStateRef`, `pendingEmotionalStateRef`,
`gmTopicsCoveredRef`, `characterStateRef` ; `pendingPostVideoContextRef` et `watchedVideosRef` restent hors du
périmètre, ce sont des faits de lecture vidéo). Les sortir dans un réducteur pur à côté de `src/services/callState.ts`
(événements, état, sélecteurs), avec un test par site d'écriture actuel, puis faire passer le composant par lui.
Aucun changement de comportement, y compris les asymétries relevées dans le plan (la nouvelle session ne vide pas
l'état de parole proposé ; la remise à zéro de fin ne vide ni l'état de parole, ni les sujets, ni l'état du
personnage) : les reproduire, les nommer dans les tests, et les soumettre à Ulrich sans les corriger.

Seconde partie, mesure seulement : la seconde copie des reçus (`conversation_memory.deliveryByCharacter`, lue par
`formatPrivateDeliveryContext` dans `maxAgent.ts`). Mesurer, sur les historiques du banc et l'appel `176f605c`, si les
deux derniers reçus du personnage lus dans l'état d'appel donnent exactement le même bloc « CONTINUITÉ PRIVÉE ».
Brancher seulement si c'est identique partout ; sinon documenter l'écart et garder la copie.

## État vérifié (7 décembre 2026, à revérifier contre origin/main)

- S4 lot 2 livré (voir `docs/etat_courant.md` et la PR du lot) : l'état d'appel est la seule source des lecteurs de
  `processPRD4Turn` et du raccrochage ; anciennes boucles figées dans `src/services/callState.legacyOracle.ts` pour les
  seuls tests d'égalité.
- Preuve d'identité gratuite : `npm run eval:replay:call -- --env sandbox-ulrich --session 176f605c --inputs-only` et
  `npm run eval:bench -- --env sandbox-ulrich --inputs-only` (lot 2 : 8/8 et 22/22 identiques). Le report du Game
  Master y entre comme une donnée : ces rejeux prouvent que le prompt ne change pas, pas le cycle de vie des refs ;
  ce cycle se prouve par les tests du réducteur (un par site d'écriture) et les tests e2e existants.
- Campagne de tests du 11 au 26 décembre sur sandbox-benoit ; son lot 2
  (`docs/prompt_reprise_campagne_tests_decembre_lot_2.md`) passe avant si Ulrich le lance. S2 lot 2 attend la décision
  commune ; S3 lot 1 attend la décision « où vivent les principes ». PR ouvertes à préserver : #24, #235, #263.

## Périmètre

1. Relever dans `IndexPRD4.tsx` chaque écriture et lecture des cinq refs (post-tour, reprise de session, nouvelle
   session, changement de personnage, transfert, fin de session, lecture au tour suivant) ; les consigner dans le plan.
2. Réducteur pur (par exemple `src/services/gmCarryOver.ts`) : un événement par site, un sélecteur par lecture ;
   tests qui rejouent chaque site tel qu'il est aujourd'hui (garde « tour courant », version « guidance off », cumul des
   24 derniers sujets, état par personnage, reprise depuis `gm_post_turn_log`).
3. `IndexPRD4.tsx` : remplacer les cinq refs par une ref unique sur cet état, sans autre refonte du composant.
4. Mesure de la seconde copie des reçus (ci-dessus), décision écrite dans le plan.

Hors périmètre : toute correction des asymétries (décision d'Ulrich), les règles de parole (S3), la mémoire des
appels longs (S5), les réglages des environnements (S2 lot 2), une réécriture d'`IndexPRD4.tsx`.

## Limites

- Aucun réglage, aucune migration, aucune Edge Function, aucune production ; publication Lovable seulement sur accord
  d'Ulrich (le lot touche la page d'appel).
- Un seul agent actif sur Ava : si Ulrich lance le lot 2 de la campagne, s'arrêter à un point propre (branche poussée,
  état décrit) et le dire.
- Base Caractères Notion en lecture seule ; écriture Notion limitée à la tâche S4 (point daté, relu), workspace
  Gamilab vérifié par son ID (`7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu.

## Validations et livraison

- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (le lot touche `src/`).
- `--inputs-only` avant / après sur l'appel `176f605c` et le banc : identiques, sinon arrêter et expliquer. Banc payant
  seulement si le prompt peut changer (ce lot ne le devrait pas).
- Livraison selon AGENTS : branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`, nettoyage de notre branche ; `docs/etat_courant.md`,
  CHANGELOG, STORY et plans à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main. Puis le prompt de reprise du lot suivant (S3 lot 1 si la
décision « où vivent les principes » est prise, sinon S5 lot 1 ou S2 lot 2), précédé de son explication (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation ; ou dire qu'il n'en reste
pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent ni la campagne lot 2 n'est en cours, puis relever
les entrées avant changement : `npm run eval:replay:call -- --env sandbox-ulrich --session 176f605c --inputs-only`.

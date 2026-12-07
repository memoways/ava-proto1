# Prompt de reprise — S4 lot 1 : état d'appel unique (aucun changement de comportement)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_chantiers_structurels.md` (diagnostic, point 3, et ligne S4) et
`docs/plan_banc_conversation.md` (rejeu `eval:replay:call` et banc `eval:bench`).

## Objectif

Premier lot de S4 : un module pur `src/services/callState.ts` (réducteur) qui tient en un seul objet ce que
plusieurs parcours de l'historique recalculent aujourd'hui chacun de leur côté : répliques dites et entendues
(reçus), échanges entendus par personnage (`crescendoExchange`), récit en cours (`accountState`), souvenirs déjà
donnés (`souvenirsToSetAside`), déjà dit (`buildAlreadySaidBlock`), phrase non entendue (`joinUnheardPlayerTurn`),
rappel et adieu (`callFarewell.ts`). Lot 1 : le réducteur, ses tests, et **un premier consommateur branché** (le plus
simple et le mieux couvert), le reste lisant encore l'ancien chemin. **Aucun changement de comportement** : le
rejeu S1 d'un appel et le banc doivent donner les mêmes entrées de prompt.

## État vérifié (7 décembre 2026, à revérifier contre origin/main)

- S1 terminé (rejeu `npm run eval:replay:call`, banc `npm run eval:bench`). S2 lot 1 livré : écran Admin
  « Comparer les environnements » en lecture seule, rapport `docs/rapport_environnements_20261207.md`. S2 lot 2
  (aligner les sandbox) attend la décision Ulrich / Benoît / Romed et la fin de la campagne (26 décembre).
- Campagne de tests du 11 au 26 décembre sur sandbox-benoit ; son lot 2
  (`docs/prompt_reprise_campagne_tests_decembre_lot_2.md`) passe avant si Ulrich le lance.
- Les reçus existent deux fois ; le report du Game Master vit dans les `useRef` de `src/pages/IndexPRD4.tsx`
  (environ 4 000 lignes). Les invariants d'AGENTS.md sur `speechPace.ts`, `HandoffCoordinator`, `alreadySaid`,
  cinématiques et extraits s'appliquent tels quels.
- PR ouvertes à préserver : #24, #235, #263.

## Périmètre

1. Inventaire écrit (dans `docs/plan_etat_appel.md`) de chaque parcours de l'historique : fichier, fonction, ce qu'il
   calcule, qui le lit (prompt du personnage, Game Master, journal). Ne rien inventer : partir du code.
2. `callState.ts` : type d'état, événements (réplique produite, réplique entendue ou coupée, tour du joueur, décision
   du Game Master reçue…), réducteur pur, sélecteurs qui rendent exactement les valeurs des anciennes fonctions.
   Tests unitaires, dont l'égalité ancien chemin / sélecteur sur des historiques réels (fixtures du banc).
3. Brancher un seul consommateur sur le sélecteur, avec preuve d'identité : rejeu d'un appel enregistré
   (`eval:replay:call`) avant / après, entrées de prompt identiques.

Hors périmètre : retirer l'ancien chemin partout (lot 2), tout changement de règle de parole (S3), la mémoire des
appels longs (S5), les réglages des environnements (S2 lot 2).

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
- Rejeu S1 d'un appel réel avant / après : entrées de prompt identiques ; `eval:bench` sur 1 passage si le coût
  reste sous 1 $ (sinon le dire).
- Livraison selon AGENTS : branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`, nettoyage de notre branche ; `docs/etat_courant.md`,
  CHANGELOG, STORY et plans à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main. Puis le prompt de reprise du lot suivant (S4 lot 2),
précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même
obligation ; ou dire qu'il n'en reste pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent ni la campagne lot 2 n'est en cours, puis
chercher les parcours de l'historique (`crescendoExchange`, `accountState`, `souvenirsToSetAside`,
`buildAlreadySaidBlock`, `joinUnheardPlayerTurn`, `callFarewell`) et leurs appelants.

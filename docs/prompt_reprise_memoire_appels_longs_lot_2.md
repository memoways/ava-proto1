# Prompt de reprise — S5 lot 2 : mémoire des appels longs, faits établis jamais coupés (code)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

À lancer seulement si la décision « où vivent les principes » (Ulrich + Romed) n'est pas prise : sinon S3 lot 1 passe
devant. Si Ulrich lance le lot 2 de la campagne de tests (`docs/prompt_reprise_campagne_tests_decembre_lot_2.md`), il
passe avant.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_memoire_appels_longs.md` (lot 1 : constat, causes, proposition), `docs/plan_etat_appel.md`
(`callState.ts`) et `docs/plan_banc_conversation.md` (outils S1).

## Décision d'Ulrich à lire dans sa demande

Résumé de session en `optimized_v3` : **l'envoyer** (place fixe, environ 800 caractères, après les faits établis) ou
**cesser de le calculer**. Si la demande ne tranche pas, faire les points 1, 2, 4 et 5 et laisser le résumé tel quel
(calculé, non envoyé), en le disant.

## Objectif

Que le personnage garde jusqu'à la fin d'un appel long le prénom, le statut, les promesses et les faits confiés par le
joueur, mesuré avant / après sur les trois appels du lot 1.

1. **Prénom protégé** (`mergeConversationMemory`, `conversationMemoryV1.ts`) : un prénom d'interlocuteur égal au nom
   d'un personnage de l'histoire n'est jamais pris ; un prénom posé n'est remplacé que sur correction explicite du
   joueur (à définir et tester). Cas réel : `e019831f`, « Romed » remplacé par « Max » au tour 6.
2. **Faits établis jamais coupés** : prénom, statut, promesses et faits confiés dans un bloc court placé en tête de la
   mémoire envoyée, hors de la limite de 1 200 caractères (`formatConversationMemory`, `maxOptimizedPromptCompiler.ts`),
   lu dans l'état d'appel S4 si c'est le bon endroit ; promesses avant les fils ouverts. Budget du bloc borné et testé.
3. **Résumé** selon la décision ci-dessus (`maxAgent.ts` : la branche `optimized_v3` ne reçoit pas `sessionSummary`).
4. **Mémoire nettoyée** : écarter les éléments dont le texte est un identifiant (« max_thread_ycrgkl »,
   « maxDisclosures.emma_transformation_fear »).
5. **Avant le point 3, en lecture seule** : pourquoi `bbfbf228` (1er décembre) et `e019831f` (2 décembre),
   sandbox-romed, n'ont aucun résumé (et `bbfbf228` aucune mémoire du Game Master) ; journaux de session et
   `voice_error_events` ; dire si la cause est établie ou non.

## État vérifié (8 décembre 2026, à revérifier contre origin/main)

- S5 lot 1 livré (mesure, aucun changement du jeu) ; fin d'appel : 5 faits présents sur 15, 1 déformé, 9 perdus.
  Outil `npm run eval:measure:long-calls` ; faits dans `docs/eval/long_calls/facts_*.json`.
- S4 et S1 terminés ; trois asymétries du report du Game Master attendent Ulrich (ne pas les corriger). Campagne de
  tests du 11 au 26 décembre sur sandbox-benoit. PR ouvertes à préserver : #24, #235, #263.

## Mesures avant / après

- Gratuit : `npm run eval:measure:long-calls -- --env sandbox-romed --session e019831f --facts
  docs/eval/long_calls/facts_e019831f.json` (de même `5215c870`, et `0f3aef0c` sur sandbox-benoit) ; tableau présents /
  déformés / perdus aux rangs 10, 20, 25 avant et après. Adapter l'outil pour mesurer le nouveau bloc s'il le faut.
- `npm run eval:replay:call -- --inputs-only` sur ces appels : seuls la mémoire (et le résumé si décidé) changent.
- Payant, plafonné et annoncé : quelques tours tardifs rejoués (`--turns`, `--confirm-cost --max-cost-usd 0.10`) et le
  banc S1 (`npm run eval:bench`, un passage) pour vérifier longueur, tics et redites.

## Limites

- Aucun réglage, aucune migration, aucune Edge Function, aucune production, aucune publication. Code client seulement.
- Un seul agent actif sur Ava. Base Caractères Notion en lecture seule ; écriture Notion limitée à la tâche S5 (point
  daté, relu), workspace Gamilab vérifié par son ID (`7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md (`gh` et la garde via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`) ; Gami DigiDouble exclu.

## Validations et livraison

- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (code dans `src/`), tests unitaires des
  points 1, 2 et 4.
- Livraison selon AGENTS : branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`, nettoyage de notre branche ;
  `docs/etat_courant.md`, CHANGELOG, STORY et `docs/plan_memoire_appels_longs.md` à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main, publication non faite. Puis le prompt de reprise suivant
(S3 lot 1 si la décision est prise, sinon dire ce qui reste de S5, dont le protocole C par Ulrich), précédé de son
explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation ; ou dire
qu'il n'en reste pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent ni la campagne lot 2 n'est en cours, relancer la
mesure gratuite sur les trois appels (référence « avant »), puis le point 5.

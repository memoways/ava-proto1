# Prompt de reprise — S5 lot 1 : mémoire des appels longs, mesure d'abord (aucun changement de comportement)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

À lancer seulement si la décision « où vivent les principes » (Ulrich + Romed) n'est pas prise : sinon S3 lot 1 passe
devant. Si Ulrich lance le lot 2 de la campagne de tests (`docs/prompt_reprise_campagne_tests_decembre_lot_2.md`), il
passe avant.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_chantiers_structurels.md` (ligne S5), `docs/feuille_de_route_decembre_2026.md`
(« Protocole C — mémoire des appels longs »), `docs/plan_banc_conversation.md` (outils S1) et
`docs/plan_etat_appel.md` (S4 terminé : `callState.ts`, `gmCarryOver.ts`).

## Objectif

Savoir, chiffres à l'appui, ce que Max et Emma retiennent d'un appel long, avant d'écrire du code. Le seul compactage
aujourd'hui est le résumé `summarize-session` tous les 4 tours (`RAG_SUMMARY_EVERY_N_TURNS`, `prd4Orchestrator.ts`,
`sessionMemoryService.ts`), par personnage, plus la fenêtre des derniers messages du prompt.

1. Trouver dans les sandbox (lecture seule) les appels enregistrés les plus longs (au moins 25 échanges entendus), par
   personnage ; s'il n'y en a pas assez (deux avec Max, un avec Emma), le dire et s'arrêter sur la mesure de ce qui
   existe : les appels du protocole C sont à faire par Ulrich, pas par un agent.
2. Sur ces appels, relever avec les outils S1 (`npm run eval:replay:call -- --inputs-only`, gratuit) ce que le
   personnage reçoit aux tours 10, 20, 25 et plus : résumé injecté, fenêtre de messages, souvenirs, taille du prompt.
3. Choisir dans chaque appel 5 faits établis au début (prénom, détail donné, promesse) et vérifier, tour par tour,
   s'ils sont encore présents dans ce que reçoit le personnage (résumé ou fenêtre), déformés ou perdus. Compter.
4. Écrire le constat et une proposition (résumé plus fréquent, faits établis gardés à part dans l'état d'appel S4,
   autre) dans un plan `docs/plan_memoire_appels_longs.md`, avec ce qu'il faudrait mesurer au banc avant / après.
   Aucun changement de code du jeu dans ce lot.

## État vérifié (7 décembre 2026, à revérifier contre origin/main)

- S4 terminé (lot 3 : report du Game Master dans `gmCarryOver.ts`) ; S1 terminé (rejeu et banc). Trois asymétries du
  report attendent la décision d'Ulrich (`docs/plan_etat_appel.md`, lot 3) : ne pas les corriger ici.
- Campagne de tests du 11 au 26 décembre sur sandbox-benoit. S2 lot 2 attend la décision commune ; S3 lot 1 la
  décision « où vivent les principes ». PR ouvertes à préserver : #24, #235, #263.

## Limites

- Lecture seule des sessions ; aucun réglage, aucune migration, aucune Edge Function, aucune production, aucune
  publication. Rejeux gratuits (`--inputs-only`) ; un rejeu payant seulement s'il est indispensable, plafonné
  (`--max-cost-usd`), et annoncé dans le compte rendu.
- Un seul agent actif sur Ava. Base Caractères Notion en lecture seule ; écriture Notion limitée à la tâche S5
  (point daté, relu), workspace Gamilab vérifié par son ID (`7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md (`gh` et la garde via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`) ; Gami DigiDouble exclu.

## Validations et livraison

- Lot de documentation (et d'outillage de mesure s'il en faut) : `npm run test:delivery` ; `npm run test:quality` si
  un script change ; `npm run test:e2e:prepush` seulement si `src/` change.
- Livraison selon AGENTS : branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`, nettoyage de notre branche ;
  `docs/etat_courant.md`, CHANGELOG, STORY et plans à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main. Puis le prompt de reprise du lot suivant (S5 lot 2 si la
mesure justifie du code, ou S3 lot 1 si la décision est prise), précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), avec cette même obligation ; ou dire qu'il n'en reste pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent ni la campagne lot 2 n'est en cours, puis lister
les sessions sandbox les plus longues par personnage (lecture seule).

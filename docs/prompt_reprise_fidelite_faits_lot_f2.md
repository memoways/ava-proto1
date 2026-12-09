# Prompt de reprise — F2 : confirmer le gain, puis couper l'auto-copie (mesure, puis code)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_fidelite_faits.md` (plan et « Exécution lot F1 ») et
`docs/eval/fidelite_faits_f1_20261209.md`.

## État vérifié (9 décembre 2026, à revérifier contre origin/main)

- F1 livré : `npm run eval:facts`, registre `docs/eval/faits_romed_20261208.json`, overrides d'évaluation sans
  session `alreadySaid: false` et `ragQueryPlayerOnly: true`. Appel rejoué : `6fed1959` (sandbox-romed, Max).
- Répliques contredites, 3 passages : (a) tel quel 19/33, (b) 0,7 seule 19/33, (c) sans auto-copie seule 20/33,
  (d) les deux 13/33. Hors tours 9, 14, 15 (faux partout) : a 10/24, d 4/24, p ≈ 0,11 : **non prouvé**.
- Décision d'Ulrich (9 décembre) : F2 et F3 passent avant le 11 décembre **seulement si le banc prouve un gain** ;
  sinon après la campagne.

## Objectif

1. **Confirmation (payante, avant tout code)** : `npm run eval:facts -- --turns 2,4,6,7,8,17,18,25 --variants a,d
   --repeats 6` en simulation, annoncer l'estimation (≈ 0,9 $), puis `--confirm-cost --max-cost-usd 1`. Cumuler
   avec les 3 passages de F1 (sorties `output/eval-judge/facts-6fed1959-*.json`, ou les chiffres du rapport F1).
   **Règle fixée d'avance** : F2 continue si, sur 9 passages, d a au plus la moitié des répliques contredites de a
   **et** p < 0,05 (test exact de Fisher). Sinon : rapport court, aucune ligne de code, arrêt, F2 reporté après la
   campagne.
2. **Si confirmé, code F2** (simplification, aucun ajout) :
   - ne plus injecter `maxDisclosures` (« Déjà révélé ») ni `lastExchange` comme vérité ; garder les sujets abordés
     sans contenu factuel (`src/services/conversationMemoryV1.ts`, `src/agents/maxOptimizedPromptCompiler.ts`) ;
   - « Déjà dit » devient une liste de sujets à ne pas répéter, pas de phrases citées (`src/services/alreadySaid.ts`) ;
   - recherche de souvenirs sur la question du joueur seule (`src/services/prd4Orchestrator.ts`) ;
   - résumé de session : ce qu'a dit le joueur et les sujets, jamais les récits du personnage
     (`supabase/functions/summarize-session/index.ts`) — **redéploiement via Lovable seulement avec l'accord
     d'Ulrich** ; à défaut, ne pas envoyer le résumé au personnage et le dire.
3. Preuves : `npm run eval:facts` (variantes a et b sur le code F2, 3 passages) au niveau de d ou mieux ; banc S1
   `npm run eval:bench` stable sur tics, répétitions et longueur (coût annoncé, plafond) ; tests unitaires : aucune
   affirmation du personnage dans les blocs mémoire.
4. Température (F3) : **ne pas changer le réglage** ; proposer 0,7 pour les cinq environnements, décision d'Ulrich
   puis écoute de Romed.

## Limites

- Budget des appels payants : 2 $ au plus pour le lot, estimation annoncée avant chaque lancement.
- Aucun réglage changé, aucune migration, aucune production, aucune publication. Edge Function : accord d'Ulrich.
- Base Caractères Notion en lecture seule ; seule la tâche « Debugs suite tests Romed »
  (`43062322e595806f90e8e3802b9e670e`, Gamilab vérifié par `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) reçoit un compte
  rendu. Les tours 9, 14, 15 relèvent de F4 (registre), hors de ce lot.
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md (`gh` et la garde via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`) ; Gami DigiDouble exclu ; un seul agent actif sur Ava.

## Validations et livraison

- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` si `src/` change.
- Branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`, nettoyage de notre
  branche ; `docs/etat_courant.md`, CHANGELOG et `docs/plan_fidelite_faits.md` à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, coût réel, SHA final de main, publication non faite. Puis le prompt de reprise
suivant (F3 ou F4), précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), avec cette même obligation ; ou dire qu'il n'en reste pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent n'est en cours, puis lancer la confirmation en
simulation pour annoncer son coût.

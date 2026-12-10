# Prompt de reprise — Latence, audit du 10 décembre, lot 2 (écriture de l'état de passage en parallèle)

À copier dans un nouveau chat Ava. Constat et chiffres : [audit_latence_2026-12-10.md](audit_latence_2026-12-10.md),
candidat A2 et « Résultat du lot 1 ». Lot précédent : [prompt_reprise_latence_audit_lot_1.md](prompt_reprise_latence_audit_lot_1.md).

**Objectif** : au début d'un tour, ne plus attendre l'écriture de l'état de passage avant de lancer la recherche de
souvenirs et le modèle. L'écriture part en parallèle et reste attendue avant toute livraison de la réponse. Gain
visé : 0,11 s en médiane sur le premier son (0,22 s sur `sandbox-benoit`). Ce lot seulement : ne pas commencer le
lot 3.

**Règle de démarrage** : lire d'abord la mesure du lot 1 (ci-dessous), diagnostiquer, expliquer le mécanisme à
Ulrich en langage simple avec un exemple, puis coder après son accord.

## État vérifié (10 décembre 2026)

- Lot 1 fusionné sur `origin/main` : `src/services/souvenirPrefetch.ts`, `buildSouvenirSearch` et
  `buildLiveSouvenirSearch` dans `src/services/prd4Orchestrator.ts`. Vérifier : `git log origin/main --oneline -6`.
- **Le gain du lot 1 n'était pas mesuré à sa clôture.** Première tâche de ce lot : le lire dans
  `voice_turn_events` (MCP Lovable Ava, lecture seule), tours `sandbox-ulrich`, mains libres, voix seule, depuis la
  publication de la preview du lot 1 : part des segments `souvenir_prefetch_used`, `_redone`, `_absent`
  (`metadata_json->'server'`), médiane de `llm_request - transcript_final` (départ : 1 019 ms) et du premier son
  (départ : 2,80 s). Moins de 10 tours : le dire et ne rien conclure. Écrire le résultat dans l'audit, section
  « Résultat du lot 1 ». Si `used` est rare (texte final différent du dernier provisoire), le signaler à Ulrich
  avant de continuer : c'est une décision à part, pas un correctif à glisser dans ce lot.
- Mesure de départ du lot 2 : `pre_turn_handoff_own_write` 108 ms en médiane (p90 168 ms), 221 ms sur
  `sandbox-benoit` (p90 367 ms).
- Aujourd'hui, `processTurn` attend dans l'ordre : l'écriture précédente, la lecture de l'état, puis sa propre
  écriture, et seulement ensuite appelle l'orchestrateur : `src/pages/IndexPRD4.tsx`, bloc `if (sid) { … }` qui
  commence à `const handoffWaitStartedAt` (vers la ligne 1930) et finit à la télémétrie `pre_turn_handoff_*`.
- La recherche anticipée du lot 1 continue pendant cette attente : le gain du lot 2 s'ajoute au sien.

## Sources à lire

- L'audit, sections « Découpage d'un tour », « Candidats, classés » (A2) et « Résultat du lot 1 ».
- `src/pages/IndexPRD4.tsx` : début de `processTurn` jusqu'à l'appel de `streamPRD4Turn` / `processPRD4Turn`,
  `persistReceipt`, `persistTurnConversation`, `handoffWriteRef`, `handoffSnapshotRef`.
- Le coordinateur de passage (`HandoffCoordinator`, `advanceHandoffTurn`, `writeHandoffSnapshot`,
  `HandoffConflictError`) et leurs tests.
- `docs/analyse_latence_tavus_20261119.md` (attente du post-tour précédent) et invariants de passage en fin
  d'`AGENTS.md`.

## Périmètre

1. Lancer l'écriture de l'état de passage du tour sans l'attendre, puis appeler l'orchestrateur tout de suite.
2. Attendre cette écriture avant toute livraison : premier son, premier texte à l'avatar, reçu de livraison,
   transfert vers un autre personnage. Un conflit (`HandoffConflictError`) arrête le tour avant qu'il soit entendu,
   comme aujourd'hui.
3. Garder l'ordre des écritures : une écriture ne part jamais avant la fin de la précédente.
4. Télémétrie : les segments `pre_turn_handoff_*` restent, mesurés hors du chemin du modèle.

**Hors périmètre** : recherche anticipée (lot 1, sauf lecture de sa mesure), Edge Functions (lot 3), durée du
silence (lot 4), contenu de l'état de passage, post-tour du Game Master, production.

## Invariants et limites d'autorisation

- Le verrou de passage reste exact : jamais deux personnages actifs, jamais une réponse entendue pour un tour dont
  l'écriture a échoué ou a été refusée.
- Le post-tour du Game Master n'est jamais annulé. La décision de fin de tour reste dans
  `src/services/handsFreeVoice.ts`.
- Le contenu du prompt et les souvenirs ne changent pas.
- Sandbox uniquement ; aucune publication en production ; aucune migration ; aucune Edge Function modifiée.
- Base Caractères Notion en lecture seule. Gami DigiDouble exclu. Aucun appel payant ajouté.

## Validations

- Tests de passage existants verts ; un test nouveau : l'orchestrateur est appelé avant la fin de l'écriture, et
  rien n'est livré tant qu'elle n'a pas réussi ; un conflit n'émet aucun son.
- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (le lot touche `src/`).
- Mesure réelle par Ulrich sur `sandbox-ulrich` après publication de la preview : ≥ 10 tours en mains libres, voix
  seule ; `pre_turn_handoff_wait` ne précède plus `llm_request` ; médiane de `llm_request - transcript_final`
  comparée à la mesure du lot 1.
- Recette humaine distincte de la livraison technique : un changement de personnage (Max vers Emma) joué en réel.

## Livraison

Branche du lot depuis main à jour, même nom en local que la tête de la PR. Résultat écrit dans
`docs/audit_latence_2026-12-10.md`, `docs/etat_courant.md`, `CHANGELOG.md`. Commit, push, PR, CI complète
(`regression-gates` vert), fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`.
Vérifier `origin/main`, la synchronisation Lovable, nettoyer la branche du lot. Publication : autorisation
distincte d'Ulrich.

## Clôture

Un lot, puis stop. Livrer dans le compte rendu le prompt de reprise du lot 3 (contrôle de quota en parallèle et
recherche côté serveur, candidats A3 et A4, redéploiement des fonctions via Lovable), dans
`docs/prompt_reprise_latence_audit_lot_3.md`, précédé de son explication en langage simple (ce qu'il fait,
pourquoi, quand, avant de le lancer, comment), avec cette même obligation.

**Première action** : `git fetch --prune && git status`, lire l'audit, puis lire la mesure du lot 1 dans
`voice_turn_events`.

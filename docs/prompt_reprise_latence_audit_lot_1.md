# Prompt de reprise — Latence, audit du 10 décembre, lot 1 (recherche de souvenirs pendant le silence)

À copier dans un nouveau chat Ava. Constat et chiffres : [audit_latence_2026-12-10.md](audit_latence_2026-12-10.md),
candidat A1. Historique : [plan_latence_conversationnelle_llm_tts.md](plan_latence_conversationnelle_llm_tts.md).

**Objectif** : en mains libres, lancer la recherche de souvenirs pendant le silence de fin de parole, pour que le
modèle soit appelé plus tôt. Gain visé : 0,6 à 0,8 s sur le premier son. Les souvenirs donnés au personnage
doivent être exactement les mêmes qu'aujourd'hui. Ce lot seulement : ne pas commencer le lot 2.

**Règle de démarrage** : diagnostiquer d'abord (lire le code cité, confirmer la faisabilité), expliquer le
mécanisme à Ulrich en langage simple avec un exemple, puis coder après son accord.

## État vérifié (10 décembre 2026)

- `origin/main` contient l'audit (branche `docs/audit-latence-2026-12-10`, fusionnée par la garde). Vérifier :
  `git log origin/main --oneline -6` et la présence de `docs/audit_latence_2026-12-10.md`.
- Mesure de départ, `sandbox-ulrich`, voix seule, 219 tours du 19 novembre au 10 décembre : premier son 2,80 s
  en médiane après la décision de tour (p90 3,72 s). Préparation avant le modèle : 1 019 ms, dont recherche de
  souvenirs 833 ms (p90 1 260 ms) et écriture de l'état de passage 108 ms.
- Réglages identiques dans les cinq environnements : silence 850 ms, hésitation +650 ms, double recherche
  (fusion) activée, 30 candidats, 4 retenus, reclassement `rerank-3`, parole pendant la génération activée
  (voix seule et Tavus).
- La recherche est attendue avant l'appel au modèle : `src/services/prd4Orchestrator.ts:383`
  (`searchSouvenirs`, `src/services/ragQueryFusion.ts:48`). Sa question est le texte du joueur ; son contexte est
  fait des deux derniers messages, déjà connus pendant le silence.
- Le minuteur de fin de parole est relancé à chaque changement de mots : `src/pages/IndexPRD4.tsx:3362`
  (`endOfSpeechDelayMs`, `src/services/handsFreeVoice.ts`). La décision passe par `finalizeHandsFreeUtterance`
  (`IndexPRD4.tsx:3280`), puis `stt.flush()` (0,21 s en médiane), puis `processTurn`.
- Quota serveur de la recherche : 120 appels par minute (`query-rag`). Avec la fusion, une recherche fait
  2 appels.

## Sources à lire

- L'audit, sections « Découpage d'un tour » et « Candidats, classés ».
- `src/services/prd4Orchestrator.ts` lignes 359 à 430 (recherche, souvenirs mis de côté, fusion, délai de 3,5 s).
- `src/services/ragQueryFusion.ts`, `src/services/ragService.ts` (`queryRAGDetailed`).
- `src/pages/IndexPRD4.tsx` : minuteur mains libres (3280-3365) et début de `processTurn` (1758-1950).
- Invariants mains libres en fin d'`AGENTS.md` et `docs/plan_optimisation_latence_voice_to_voice.md` section 3.

## Périmètre

1. Une recherche anticipée, lancée quand le texte provisoire est resté stable un court moment (durée à fixer au
   diagnostic), avec exactement les mêmes paramètres que la recherche du tour (mêmes fonctions de calcul, pas de
   copie de logique).
2. Au tour : si la question et les paramètres sont identiques, réutiliser le résultat ou la requête en cours ;
   sinon, lancer la recherche normale. Une recherche anticipée en échec ne compte pas : le tour refait la sienne.
3. Annuler la recherche anticipée si le joueur reprend la parole avec d'autres mots, si le tour est annulé ou si
   la session change. Une seule recherche anticipée à la fois.
4. Télémétrie dans `voice_turn_events` (JSON, sans migration) : recherche anticipée utilisée, refaite ou absente,
   et avance gagnée en ms.

**Hors périmètre** : écriture de l'état de passage (lot 2), Edge Functions (lot 3), durée du silence (lot 4),
reclassement, nombre de candidats, prompt, voix, avatar, appuyer pour parler, production.

## Invariants et limites d'autorisation

- La décision de fin de tour reste dans `src/services/handsFreeVoice.ts`. La recherche anticipée ne décide rien
  et ne change ni le moment de la décision ni l'interruption.
- Le contenu du prompt ne change pas : mêmes souvenirs, même ordre, à texte final égal.
- Sandbox uniquement ; aucune publication en production ; aucune migration ; aucune Edge Function modifiée.
- Base Caractères Notion en lecture seule. Gami DigiDouble exclu.
- Appels payants bornés et annoncés (Voyage : un à deux appels de plus par tour au maximum).

## Validations

- Test unitaire : à question et paramètres égaux, le tour reçoit le résultat anticipé sans second appel ; à
  question différente, il refait la recherche ; un abandon n'émet rien.
- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (le lot touche `src/`).
- Mesure réelle par Ulrich sur `sandbox-ulrich` après publication de la preview : ≥ 10 tours en mains libres,
  voix seule ; comparer la médiane de `llm_request - transcript_final` et du premier son à la mesure de départ.
  Critère : au moins 0,4 s de moins sur le premier son, sans tour en erreur de plus.
- Recette humaine distincte de la livraison technique : Ulrich écoute et confirme que rien ne change dans les
  réponses.

## Livraison

Branche du lot depuis main à jour. Plan mis à jour dans `docs/audit_latence_2026-12-10.md` (résultat du lot) et
`docs/etat_courant.md`, `CHANGELOG.md`. Commit, push, PR, CI complète (`regression-gates` vert), fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`.
Vérifier `origin/main`, la synchronisation Lovable, nettoyer la branche du lot. Publication : autorisation
distincte d'Ulrich.

## Clôture

Un lot, puis stop. Livrer dans le compte rendu le prompt de reprise du lot 2 (écriture de l'état de passage en
parallèle, candidat A2), dans `docs/prompt_reprise_latence_audit_lot_2.md`, précédé de son explication en langage
simple (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette même obligation.

**Première action** : `git fetch --prune && git status`, lire l'audit, puis lire
`src/services/prd4Orchestrator.ts` lignes 359 à 430.

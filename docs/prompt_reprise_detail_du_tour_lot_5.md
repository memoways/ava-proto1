# Prompt de reprise — « Détail du tour », lot 5 (télémétrie vocale écrite au bon tour)

À coller dans une nouvelle conversation, dépôt `memoways/ava-proto1`, checkout canonique, branche de lot depuis `main` à jour.

---

**Objectif.** Que le `voice_turn_finished` d'une réponse soit **écrit** avec le
`turn_index` de sa `voice_turn_completed`, pour que toutes les lectures par tour
de `voice_turn_events` (pas seulement « Détail du tour ») soient justes. Lot
facultatif : à lancer seulement si Ulrich le demande.

**État vérifié (1er décembre).** Lot 4 livré (voir le CHANGELOG, entrée
« Détail du tour, lot 4 ») : l'admin rattache à la lecture chaque
`voice_turn_finished` à la `voice_turn_completed` du même personnage écrite à
moins d'une seconde (`alignFinishedTurns`, `src/services/turnDetailReading.ts`).
Le résumé `pipeline.prompt` est désormais toujours écrit (ids des souvenirs).
Cause encore ouverte : sur 14 jours, 92 réponses sur 499 (24 sessions) ont leur
`voice_turn_finished` « completed » au `turn_index` + 1, souvent après une
première tentative interrompue du même tour. Exemple : session
`ab76a0c9-9d18-4786-a5e8-de5e9ddbafd1`, Max : finished « interrupted » au tour
11 (18:31:55), completed au tour 11 (18:32:07.934), finished « completed » au
tour 12 (18:32:07.945). Requête de mesure dans `docs/plan_detail_du_tour.md`
(section lot 3, « Décalage de tour »).

**Périmètre.**
1. Trouver où l'index du tour avance avant l'écriture du `voice_turn_finished`
   d'une réponse reprise (`src/services/voiceTurnTelemetryV2.ts` et son
   appelant dans `src/pages/IndexPRD4.tsx`) ; écrire le finished avec l'index du
   tour qu'il clôt. Lire les invariants parole / mains libres d'AGENTS avant.
2. Garder `alignFinishedTurns` (anciennes sessions) ; le noter dans le plan.
3. Vérifier que les tableaux qui lisent `voice_turn_events`
   (`AlertsTab.tsx`, `LatencyTelemetryTab.tsx`, `src/lib/mcp/voiceTurnQuery.ts`)
   ne dépendent pas de l'ancien décalage.

**Limites.** Pas de production. Pas de Base Caractères Notion (lecture seule).
Aucun champ de télémétrie supprimé ou renommé. Un seul lot, puis s'arrêter.

**Validations.** `npm run typecheck`, `npm run lint`, tests de la télémétrie
vocale et de `turnDetailReading.test.ts`, `npm run test:quality`,
`npm run test:delivery`. En local (micro simulé, recette mémoire « Ava local
video recipe ») : provoquer une interruption puis une réponse complète au même
tour, et vérifier en base (MCP Lovable, lecture seule) que finished et completed
portent le même `turn_index`. Recette humaine distincte d'Ulrich.

**Livraison.** Contrat du dépôt : commit, push, PR, CI verte sur le HEAD exact,
`node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge`, `gh`
via `~/CodeProjects/_shared/scripts/github-delivery-exec`. Mettre à jour
`docs/plan_detail_du_tour.md`, `docs/etat_courant.md`, `CHANGELOG.md`. Fin de
lot : si du travail reste, écrire le prompt de reprise suivant avec cette même
obligation ; sinon dire qu'aucun lot ne suit.

**Première action.** Relire en base les lignes `voice_turn_events` de
`ab76a0c9…` tours 10 à 14 avec `created_at`, puis lire dans
`voiceTurnTelemetryV2.ts` d'où vient le `turn_index` du `voice_turn_finished`.

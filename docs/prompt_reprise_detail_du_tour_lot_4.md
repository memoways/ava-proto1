# Prompt de reprise — Admin › Sessions › « Détail du tour », lot 4 (bon tour pour la télémétrie, souvenirs enregistrés)

À coller dans une nouvelle conversation, dépôt `memoways/ava-proto1`, checkout canonique, branche de lot depuis `main` à jour.

---

**Objectif.** Que chaque tour de « Détail du tour » montre la télémétrie de sa propre réponse, et que les souvenirs envoyés puissent être nommés. (1) Lecture admin : rattacher chaque `voice_turn_finished` au bon tour. (2) Si Ulrich l'accepte, enregistrer le résumé `pipeline.prompt` même sans trace de diagnostic. (3) Recette d'Ulrich sur une session récente.

**État vérifié (30 novembre).** Lot 3 livré ([plan](plan_detail_du_tour.md#lot-3-30-novembre-2026--souvenirs-durées-deux-personnages)) : un détail par personnage quand Max et Emma répondent au même tour (`voiceForCharacter`, strict) ; « Étapes » avec transcription, voix (1er son) et vidéo ; titres des souvenirs lus dans `embeddings` (lecture publique ; id d'un souvenir = `embeddings.id`).
Deux constats non corrigés :
- **Décalage de tour** : sur 14 jours, 92 `voice_turn_completed` sur 499 (24 sessions) ont leur `voice_turn_finished` « completed » du même personnage, écrit dans les 3 secondes, au `turn_index` + 1. Le `turn_index` de `voice_turn_completed` est le bon (il coïncide avec « Tour N » de l'admin). Exemple : session `ab76a0c9-9d18-4786-a5e8-de5e9ddbafd1`, tour 11 (Max affiché « interrompu », sa ligne « terminé » est au tour 12). Requête de mesure dans le plan.
- **Ids des souvenirs jamais enregistrés** : `src/agents/maxAgent.ts` renvoie `promptTrace: opts?.diagnosticTrace ? promptTrace : undefined`, donc `prd4Orchestrator` ne construit `promptSections` (et `IndexPRD4.tsx` n'écrit `pipeline.prompt`) que pour les sessions tracées ; aucune session des 30 derniers jours n'en a.

**Périmètre.**
1. Côté admin seulement (`src/services/turnDetailReading.ts`, `SessionsTab.tsx`) : ré-associer un `voice_turn_finished` au tour de la `voice_turn_completed` du même personnage écrite dans la même seconde ; sinon garder son `turn_index`. Ajouter `created_at` aux deux lectures étroites. Tests sur le cas `ab76a0c9…`.
2. Plus petit ajout de trace, **seulement après accord explicite d'Ulrich** (lui exposer d'abord la justification) : faire renvoyer par `maxAgent` le seul résumé du budget (ou `buildPromptSectionsDigest` déjà calculé) hors trace de diagnostic, sans texte de prompt. Justification : seule source des souvenirs et sections envoyés, voulue « toujours écrite » par le lot Souvenirs 1, quelques centaines d'octets par réponse, aucun texte joueur. Ne change pas ce que le personnage reçoit. Sans accord : ne pas le faire et le noter.
3. Recette d'Ulrich : lui donner une session récente et le tour à relire.

**Limites.** Pas de Base Caractères Notion (lecture seule, aucune écriture). Pas de production. Ne pas modifier l'écriture de la télémétrie vocale dans ce lot (la cause du décalage peut être notée pour plus tard). Un seul lot, puis s'arrêter avec le prompt du suivant.

**Validations.** `npm run typecheck`, `npm run lint`, `SessionsTab.*.test.tsx`, `sessionTurnReading.test.ts`, `turnDetailReading.test.ts`, `npm run test:quality`, `npm run test:delivery`, capture avant/après en local (serveur de dev, compte admin sandbox, session `ab76a0c9…` tour 11). Si le point 2 est fait : une session sandbox locale doit montrer des titres de souvenirs. Recette humaine distincte : Ulrich relit l'écran.

**Livraison.** Contrat du dépôt : commit, push, PR, CI verte sur le HEAD exact, `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge`, `gh` via `~/CodeProjects/_shared/scripts/github-delivery-exec`. Mettre à jour `docs/plan_detail_du_tour.md`, `docs/etat_courant.md`, `CHANGELOG.md`. Fin de lot : si du travail reste, écrire `docs/prompt_reprise_detail_du_tour_lot_5.md` avec cette même obligation ; sinon dire qu'aucun lot ne suit.

**Première action.** Lire `indexVoiceTurns` dans `src/services/turnDetailReading.ts`, puis relire en base (MCP Lovable, lecture seule) les lignes `voice_turn_events` des tours 11 et 12 de `ab76a0c9…` avec `created_at`.

# Prompt de reprise — cadre bénévole en sandbox et souvenirs, lot 3

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md (invariants expérience, cadre partagé, parole), docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis l'ancien prompt [souvenirs absents lot 2](prompt_reprise_souvenirs_absents_lot_2.md) (points 1, 2 et 5), `docs/eval/souvenirs_lot1_mesures_20261124.md` et `docs/guide_romed_test_souvenirs_lot1.md`.

## État vérifié (3 décembre 2026, à revérifier)

- Sur main (lot « ouverture avec le bénévole et rappel dans la même session ») :
  - `RECALL_CONTEXT` et `isRecallOfCharacter` (`src/services/callFarewell.ts`) : ligne envoyée à chaque tour d'un rappel du même personnage dans la session. La ligne de départ sans au revoir est désormais obligatoire à la première réponse.
  - `OPENING_PHASE_CONTEXT` (`src/services/volunteerBriefing.ts`) : ligne envoyée pendant les 4 premiers échanges avec un personnage (`OPENING_PHASE_EXCHANGES`).
  - Ces deux lignes sont des faits toujours envoyés, même cadre éditorial éteint (`buildExperienceFrame`).
  - « Déjà dit » couvre toute la session.
  - Plafond `frameChars` = 2 500.
  - Directive relationnelle réordonnée, sujets bornés (`TOPIC_LINE_MAX_CHARS`), « coupé » juste.
- Le cadre éditorial (`frame.enabled`) reste éteint dans la version d'orchestration sandbox publiée. Son texte par défaut (`DEFAULT_EXPERIENCE_FRAME_CONFIG.frameText`) ne parle pas encore de l'attente de la cellule de soutien ni du recadrage : `OPENING_PHASE_CONTEXT` le fait.
- Retour de Romed sur les souvenirs : non reçu le 3 décembre.
- Recette d'appel réel du lot du 3 décembre : à faire par Ulrich. Scénario : sur sandbox après publication, appeler Max, raccrocher sans au revoir, rappeler, donner un autre prénom, puis vérifier qu'il relève la coupure et ne se répète pas.

## Objectif

1. **D'abord, demander à Ulrich** :
   - le retour de sa recette d'appel réel ;
   - celui de Romed.

   Si Max se répète encore ou ignore la coupure : diagnostiquer sur la session réelle avant toute autre chose. Lire `conversation_log` en lecture seule via Lovable `query_database`, puis Admin › Sessions › « Détail du tour », section « Cadre de l'appel ».
2. **Cadre éditorial en sandbox** (ancien point 2) :
   - proposer à Ulrich le texte affiché (frameText, exposition, posture), cohérent avec `OPENING_PHASE_CONTEXT` et sans doublon avec lui ;
   - après son accord explicite sur le texte, publier une **nouvelle** version d'orchestration sandbox avec `frame.enabled = true`, jamais en éditant une version publiée ;
   - vérifier que le personnage et le GM reçoivent le même cadre et que le pire cas tient dans `frameChars`.
3. **Souvenirs** : points 1 et 5 de l'ancien prompt.
   - Point 1 (ligne d'usage des souvenirs) : formulation validée par Ulrich, une phrase. Ne le faire que si le retour de Romed est arrivé.
   - Point 5 : mesures avec bruit (rejeu souvenirs, juge factualité 2 passages, tokens, latence).

## Limites d'autorisation

- Code et tests ; sandbox seulement, production non publiée.
- Aucune migration sans accord d'Ulrich.
- Edge Functions touchées : à annoncer pour redéploiement par Lovable.
- Base Caractères et prompts éditoriaux Notion en lecture seule. Toute phrase fixe changée est signalée dans la tâche Bible des réponses.
- Gami DigiDouble exclu.
- Appels payants d'évaluation : annoncer le coût avant.

## Validations

- `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates`.
- Test : cadre activé, rappel et ouverture ensemble tiennent dans `frameChars`.
- Mesures de l'ancien point 5.

## Livraison

- Branche de lot depuis main à jour, puis PR.
- CI complète une fois sur le HEAD exact.
- Fusion par `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA_COMPLET --merge`. La branche locale porte le même nom que la tête de PR.
- Vérifier l'arbre et le parent, nettoyer notre branche, synchroniser main local.
- Mettre à jour STORY, CHANGELOG, docs/etat_courant.md et la feuille de route dans la branche.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire explicitement.

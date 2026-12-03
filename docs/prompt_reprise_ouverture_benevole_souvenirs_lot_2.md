# Prompt de reprise — rang 1.2 : ouverture avec le bénévole et souvenirs absents, lot 2

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Ce prompt remplace [prompt_reprise_souvenirs_absents_lot_2.md](prompt_reprise_souvenirs_absents_lot_2.md) (24 novembre), qu'il élargit au « Complément A3 » de la [feuille de route de décembre](feuille_de_route_decembre_2026.md).

Lire CLAUDE.md, AGENTS.md (invariants expérience, cadre partagé, parole), docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis : la feuille de route (rang 1.2 et section « Complément A3 — ouverture avec le bénévole »), l'ancien prompt souvenirs absents lot 2 en entier (périmètre 1 à 5), `docs/eval/souvenirs_lot1_mesures_20261124.md`, `docs/audit_souvenirs_absents_20261124.md` (sections 3, 5 et « Lot 2 »), `docs/guide_romed_test_souvenirs_lot1.md`.

## État vérifié (3 décembre 2026, à revérifier)

- main contient l'appel par boutons lots 1 et 2 (au revoir, `callClose.abrupt`, `src/services/callFarewell.ts`). Le SHA de fusion du lot 2 est dans son compte rendu ; vérifier `git log origin/main`.
- Depuis le 24 novembre : la « Fiche entière » est le défaut (28 novembre) ; le passage entre personnages a disparu (lot 1, #374). Ce qui, dans l'ancien prompt, parle de transfert ou de passage ne s'applique plus.
- Cadre partagé : `src/services/experienceFrame.ts` (`enabled: false` par défaut, lu depuis la version d'orchestration publiée). Il porte déjà des faits toujours envoyés (présent de l'appel, choix du film, et depuis le lot 2 la ligne « CONTINUITÉ DE L'APPEL » d'un départ sans au revoir). Plafond de la section dans optimized_v3 : `OPTIMIZED_V3_LIMITS.frameChars` = 1 650 (`src/agents/maxOptimizedPromptCompiler.ts`).
- Écran de briefing bénévole : `src/services/volunteerBriefing.ts`, `src/components/prd4/VolunteerBriefingScreen.tsx`.
- Ouverture : `initialGreetingLines` / `characterRecallGreeting` (`src/services/characterConversationContinuity.ts`, ce dernier modifié au lot 2 : salut neutre après un départ sans au revoir), `openingLine` du profil (`src/services/experienceOrchestration.ts`).
- Consigne des souvenirs : `RAG_USAGE_LINE` (`maxOptimizedPromptCompiler.ts`) ; directive relationnelle plafonnée à `relationshipChars` = 1 400.
- Recette d'appel réel du lot 2 (raccrocher sans au revoir, rappeler) : à faire par Ulrich ; demander son retour avant de toucher à l'ouverture.

## Objectif

1. **Ouverture avec le bénévole (A3, tâche Notion [Cadrer l'ouverture de l'appel avec le bénévole](https://app.notion.com/p/c1662322e5958327b33881f7a23b0013))** : le personnage situe son interlocuteur sans mot de passe ; si ce n'est toujours pas clair après environ deux échanges, il demande naturellement si la personne fait partie des bénévoles, puis continue. Aucune phrase imposée, aucune étape bloquante, rien de privé révélé gratuitement, ne pas supposer que l'appelant a vu le film. Proposer d'abord à Ulrich le mécanisme concret (consigne dans le cadre partagé ou directive du tour, à partir de quel échange, ce qui est éditable et ce qui est fixe), avec un exemple, et attendre son accord avant de coder.
2. **Souvenirs absents lot 2**, points 1 à 5 de l'ancien prompt : ligne d'usage des souvenirs (formulation validée par Ulrich), cadre bénévole activé en sandbox par une nouvelle version publiée après accord sur le texte, directive relationnelle entière et propre, « coupé » juste, mesures avec bruit. Si le retour de Romed n'est pas arrivé, faire seulement les points 3 et 4 et le dire.
3. Les phrases fixes d'ouverture font partie de la Bible des réponses : toute phrase changée est signalée dans la tâche Notion Bible (sans modifier les prompts éditoriaux Notion).

## Limites d'autorisation

Code et tests ; sandbox seulement, production non publiée. Activation du cadre : nouvelle version d'orchestration sandbox, jamais l'édition d'une version publiée, après accord explicite d'Ulrich. Aucune migration sans accord d'Ulrich. Edge Functions touchées : à annoncer pour redéploiement par Lovable. Base Caractères Notion en lecture seule ; prompts éditoriaux Notion non modifiés (signaler). Gami DigiDouble exclu.

## Validations

Tests : identité claire dès le départ, réponse vague, question inattendue, suite normale ; même cadre chez le personnage et le GM ; le cadre tient dans `frameChars` avec la ligne de continuité du lot 2 ; les quatre consignes de fin de la directive relationnelle présentes sur un tour long (fixture `src/agents/__fixtures__/souvenirsSandboxRomed20261123.json`) ; « coupé » seulement si du contenu est retiré. `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates`. Mesures de l'ancien point 5 (rejeu souvenirs, juge factualité avec bruit, tokens, latence). Recette humaine distincte : écoute de Romed, appel réel d'Ulrich.

## Livraison

Branche de lot depuis main à jour, tout commiter, push, PR, CI complète une fois sur le HEAD exact, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA_COMPLET --merge` (la branche locale porte le même nom que la tête de PR), arbre et parent vérifiés, notre branche nettoyée, main local synchronisé, synchronisation Lovable vérifiée. Mettre à jour STORY, CHANGELOG, docs/etat_courant.md et la feuille de route dans la branche ; tâche Notion (Gamilab, `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) à « Terminé » seulement une fois fusionné et vérifié sur main.

## Première action

`git fetch --prune` et main à jour ; relire `experienceFrame.ts`, `characterConversationContinuity.ts` et la section « Complément A3 » ; demander à Ulrich son retour de la recette du lot 2 et celui de Romed ; puis présenter le mécanisme d'ouverture (exemple concret, éditable / fixe) avant toute ligne de code.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire explicitement.

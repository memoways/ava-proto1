# Prompt de reprise — Lot 1 : appel par boutons, ancienne mécanique de passage retirée

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Lire CLAUDE.md, AGENTS.md (invariants expérience, parole, mains libres), docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis [plan_appel_par_boutons.md](plan_appel_par_boutons.md) en entier.

## État vérifié (2 décembre 2026, à revérifier)

- main `46e3c5eb` puis la PR de ce plan. Décisions d'Ulrich dans le plan (section « Décisions »).
- Grille, raccrochage → grille, rappel et chrono partagé existent déjà (`IndexPRD4.tsx` : `handleHangUp`, `answerGridCallRef`, `handleSelectCharacter` ; `callCycle.ts` ; `characterConversationContinuity.ts`).
- L'ancienne mécanique de passage touche environ 80 fichiers (`grep -rli handoff src supabase/functions`). Attention : `sessionHandoff.ts` / `writeHandoffSnapshot` servent aussi à l'écriture concurrente de la session et à la reprise ; ne pas confondre avec le passage de personnage.
- Valeur par défaut de X : 6, à confirmer avec Ulrich (7 évoqué à l'oral) au début du lot si sa réponse n'est pas dans la conversation.

## Objectif

1. Écran d'appel : le bouton « Terminer » devient « Terminer l'appel » (toujours actif, même comportement que `handleHangUp`). Aucun « Terminer l'expérience » dans l'appel ; il reste sur la grille.
2. En haut à gauche de l'appel, à la place de la capsule de passage : après X échanges complets dans l'appel en cours (`completedCallExchanges`), un bouton par personnage actif, prêt, pas encore appelé dans la session et différent du personnage en ligne. Avant le seuil, rien (ou atténué non cliquable : proposer à Ulrich d'après capture). Clic = fermeture normale de l'appel (comme « Terminer l'appel ») puis écran d'appel du personnage choisi, puis décroché comme depuis la grille.
3. Réglage X dans Expérience › préférences globales (nom proposé : « Échanges avant le raccourci d'appel », 1 à 20, défaut 6), lu au démarrage de session comme les autres réglages d'expérience.
4. Retirer l'ancienne mécanique et ses réglages (liste dans le plan) : GM sans évaluation de passage ni consigne de passage, plus de réplique retenue, plus d'appel transféré, plus de capsule, plus de réglages de passage dans Game Master. Consigne fixe au personnage : ne jamais proposer de transférer l'appel.
5. Anciennes sessions toujours lisibles (Admin › Sessions, reprise, export Markdown) ; aucune colonne supprimée, aucune migration.

Hors lot : souvenir du départ sans au revoir (lot 2).

## Limites d'autorisation

Code et tests seulement ; sandbox ; production non publiée. Aucune migration, aucune suppression de colonne. Edge Functions : annoncer celles à faire redéployer par Lovable si le prompt GM côté serveur change. Base Caractères Notion en lecture seule. Prompts éditoriaux Notion : ne pas modifier ; signaler à Ulrich toute mention de transfert d'appel trouvée dans les fiches. Gami DigiDouble exclu.

## Validations

- Tests : seuil (avant, au seuil, après), personnages proposés (actifs, prêts, jamais appelés, pas Ava/Léo), clic raccourci → fermeture puis appel, « Terminer l'appel » avant le seuil, retour GM tardif sans effet sur le nouvel appel, interruption pendant une réponse, chrono conservé, reprise d'une ancienne session avec `callTransfer`.
- Supprimer ou réécrire les tests de l'ancienne mécanique, sans perdre ceux de cycle d'appel, mémoire isolée et arrêt audio.
- Rejeu navigateur local (micro simulé, recette locale en mémoire) : Max 6 échanges → Emma par le raccourci → grille → Max ; captures téléphone et bureau.
- `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates`.

## Livraison

Branche de lot depuis main à jour, STORY/CHANGELOG/HANDOFF et docs/etat_courant.md dans la branche, commit, push, PR, CI verte sur le HEAD exact, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` (branche locale du même nom que la tête de PR), vérification de l'arbre, nettoyage de la seule branche du lot, synchronisation Lovable. Tâche Notion « Remplacer le passage direct entre personnages » mise à jour (Gamilab).

## Clôture obligatoire

Un seul lot, puis stop. Écrire `docs/prompt_reprise_appel_par_boutons_lot_2.md` (souvenir du départ sans au revoir, décisions 5 et 6 du plan) avec cette même obligation.

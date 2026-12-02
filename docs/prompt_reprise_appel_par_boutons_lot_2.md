# Prompt de reprise — Lot 2 : souvenir d'un départ sans au revoir

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Lire CLAUDE.md, AGENTS.md (invariants expérience, parole, mains libres), docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis [plan_appel_par_boutons.md](plan_appel_par_boutons.md) (décisions 5 et 6) en entier.

## État vérifié (2 décembre 2026, à revérifier)

- Lot 1 livré : appel par boutons, « Terminer l'appel » toujours actif, raccourci d'appel après X échanges (défaut 6), ancienne mécanique de passage retirée (voir CHANGELOG, entrée « Appel par boutons, lot 1 »). Le SHA de fusion est dans le compte rendu du lot 1 ; vérifier `git log main` avant de partir.
- Fermeture d'un appel : `handleHangUp` dans `src/pages/IndexPRD4.tsx` écrit une marque `callClose` (raison `user_hangup`) dans `conversation_log` (type dans `src/services/callCycle.ts`). Le raccourci d'appel passe par la même fermeture. Rappel d'un personnage depuis la grille : `answerGridCallRef`, salut `characterRecallGreeting` (`src/services/characterConversationContinuity.ts`).
- Chrono épuisé, rechargement, coupure réseau : ce ne sont pas des départs abrupts (décision 5).
- Rejeu d'un appel complet avec micro simulé non fait au lot 1 : l'écran du raccourci a été vu seulement sur écran émulé. À faire si Ulrich le demande.

## Objectif

1. **Détection de l'au revoir** : le code cherche une formule d'adieu du joueur (au revoir, salut, à plus, bye, ciao, bonne soirée, je te laisse, je dois y aller…) dans sa dernière phrase de l'appel. Liste modifiable dans le back-office (emplacement à proposer, cohérent avec les autres listes modifiables d'Expérience).
2. **Drapeau sur la fermeture** : sans adieu, quitter par « Terminer l'appel » ou par le raccourci = départ abrupt, noté sur `callClose` (session en cours, personnage concerné). Jamais partagé avec un autre personnage, jamais d'une session à l'autre. Chrono épuisé, rechargement, coupure réseau : jamais abrupt.
3. **Au rappel du même personnage** : salut court et neutre, puis une consigne dans son prompt (« la dernière fois, le joueur a quitté l'appel sans rien dire ») ; le personnage la relève avec ses propres mots, sans phrase imposée.
4. Anciennes sessions toujours lisibles ; aucune colonne supprimée ; migration seulement si elle est strictement nécessaire (la demander à Ulrich avant).

## Limites d'autorisation

Code et tests seulement ; sandbox ; production non publiée. Aucune migration sans accord d'Ulrich. Edge Functions : annoncer celles à faire redéployer par Lovable. Base Caractères Notion en lecture seule ; prompts éditoriaux Notion non modifiés (signaler, ne pas écrire). Gami DigiDouble exclu.

## Validations

Tests : détection d'adieu (avec et sans, majuscules, accents, adieu au milieu de la phrase), drapeau sur les trois sorties (bouton, raccourci, chrono), absence de drapeau après chrono épuisé / rechargement, consigne injectée seulement au rappel du même personnage et seulement dans la même session, absence de fuite vers l'autre personnage, ancienne session lisible. `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates`. Rejeu local (micro simulé) : un appel terminé sans adieu puis rappel du même personnage.

## Livraison

Branche de lot depuis main à jour, tout commiter, push, PR, CI complète une fois sur le HEAD exact, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA_COMPLET --merge` (la branche locale porte le même nom que la tête de PR), vérification de l'arbre et du parent après fusion, nettoyage de notre branche seulement, vérification de la synchronisation Lovable. Mettre à jour STORY, CHANGELOG et docs/etat_courant.md dans la branche, et la tâche Notion « Gérer l'au revoir et la mémoire d'un raccrochage » (Gamilab, `7e1a9a09-09cb-4deb-a306-83a29b831bc2`).

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

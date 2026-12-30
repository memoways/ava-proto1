# Reprise — Ava jouable, lot A1 : fondations à quatre personnages, rien de visible

Prompt autonome, à coller dans un nouveau chat sur `/Users/ulrich/CodeProjects/memoways/ava-proto1`.

## Lire d'abord
`AGENTS.md`, `docs/etat_courant.md`, [`docs/plan_ava_leo_jouables.md`](plan_ava_leo_jouables.md) (§3.3, §3.4, §5 lot A1), `git status`,
six derniers commits d'`origin/main`, début du CHANGELOG, PR ouvertes. Vérifier qu'aucun autre agent ne travaille sur Ava.

## État vérifié au 30 décembre 2026
- Inventaire fait sur main `6bac3573` (publié en ligne) ; partir du main à jour, qui contient ensuite le plan. Revérifier les lignes citées.
- Registre : `ava` et `leo` en `unavailable`. Cinq versions publiées du Game Master : `[max, emma]`. Aucun profil Ava ou Léo actif.
- La base refuse encore `ava` et `leo` pour les sessions (lot A2, hors de ce lot).

## Objectif
Qu'aucune partie du jeu ne traite Ava ou Léo comme Max, sans rien changer à ce que voit ou reçoit un joueur de Max et d'Emma.

## Périmètre
1. `RuntimeCharacter` = les quatre clés, dérivé du registre ; supprimer les unions `"max" | "emma"` recopiées.
2. Corriger les replis : `conversationMemoryV1` (mémoire héritée et effacement), `characterConversation`, `gameMasterPRD4` (étiquette
   des répliques), `callState`, portraits des écrans d'appel, `sessionHandoff`, `sessionConversationMemory`, et les autres lignes du §3.3 et §3.4.
3. Comparer les noms sans accent (`characterIdentityGuard`, `characterSheetCheck`) : « Léo » doit être accepté pour la clé `leo`.
4. Là où un texte manque pour Ava ou Léo (accueils, reprises, secours), échouer explicitement ou rester neutre, jamais prendre celui de Max.
   L'écriture de ces phrases est le lot A3.

## Hors périmètre
Registre `availability`, écran de choix, raccourci d'appel, SQL, Edge Functions, admin, contenus, toute écriture en base.
**Base Caractères Notion : lecture seule.** Aucune activation. Production inchangée, aucune publication.

## Validations
- Tests : attribution, mémoire isolée et contexte du GM pour `ava` et `leo`, aucune donnée de Max ; « Léo » accepté par le garde d'identité.
- Consignes envoyées pour Max et Emma identiques avant et après (comparaison sur une partie de test).
- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (lot touchant `src/`), tests et captures sans fenêtre visible.
- Relecture par un agent à contexte neuf avant fusion. Dire quels schémas deviennent faux.

## Livraison
Branche du lot, plan mis à jour, CHANGELOG, `etat_courant.md`, PR (quoi, pourquoi, comment vérifié), CI verte sur le HEAD exact, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, branche du lot supprimée.

**Obligation à transmettre** : terminer par le prompt autonome du lot suivant (A2 : migration des quatre contraintes et trois fonctions, qui
touche la base commune et demande l'accord d'Ulrich), dans `docs/`, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu,
quand, avant de le lancer, comment), et transmettre cette même obligation. Si aucun lot ne suit, le dire. Cette passation ne lance rien.

## Première action
`git pull --ff-only`, puis écrire le test d'attribution et de mémoire pour `ava` qui échoue aujourd'hui.

# Reprise — Ava jouable, lot A2 : la base et les fonctions acceptent les quatre personnages

Prompt autonome, à coller dans un nouveau chat sur `/Users/ulrich/CodeProjects/memoways/ava-proto1`.
**Il demande l'accord d'Ulrich avant la migration** : la base est commune aux sandbox et à la production.

## Lire d'abord
`AGENTS.md`, `docs/etat_courant.md`, [`docs/plan_ava_leo_jouables.md`](plan_ava_leo_jouables.md) (§3.1, §3.2, §5 lot A2), `git status`,
six derniers commits d'`origin/main`, début du CHANGELOG, PR ouvertes. Vérifier qu'aucun autre agent ne travaille sur Ava.

## État au 30 décembre 2026
- A1 est fusionné (code, non publié) : `RuntimeCharacter` couvre les quatre clés, aucun repli vers Max dans le jeu.
- Registre : `ava` et `leo` en `unavailable`. Cinq versions publiées du Game Master : `[max, emma]`. Aucun profil Ava ou Léo actif.
- La base refuse `ava` et `leo` dans `sessions.active_character`, `session_summaries.character_key`,
  `experience_events.character_key` et `character_reference_lines.character_key` (lu au plan, à revérifier par `SELECT`).

## Objectif
La base et les fonctions acceptent les quatre personnages, sans effet sur les parties de Max et d'Emma.

## Périmètre
1. Une migration additive élargit les quatre contraintes. Vérifier les noms réels (`supabase/migrations/` et `drizzle/migrations/`).
2. `summarize-session` (accepter les quatre et nommer juste), `sync-reference-lines` et `_shared/referenceLinesSync.ts` (une ligne « Ava »
   n'arrête plus la synchronisation), `sync-questionnaire` / `_shared/questionnaireNotionProps.ts` (Ava n'est plus retirée en silence).
3. Côté jeu, `characterReferenceLines.ts` à quatre.
4. Ordre : migration **avant** redéploiement des fonctions, par Lovable (projet `1265958d-b74e-40f2-917d-182fe05163fc`).

## Hors périmètre
Registre `availability`, écran de choix, admin, phrases d'Ava (A3), publication du site, profils, versions du Game Master.
**Base Caractères Notion : lecture seule.** Aucune option ni page Notion créée à la main.

## Autorisations à demander avant d'agir
Migration sur la base commune (production comprise), redéploiement des trois fonctions, et toute écriture Notion que la synchronisation
du questionnaire provoquerait. Montrer le SQL exact et le retour arrière avant de demander.

## Validations
- `SELECT` des quatre contraintes avant et après.
- Une partie Max réelle ou rejouée : résumé, événements, questionnaire inchangés.
- Options « Personnages appelés » vérifiées dans Notion (lecture).
- Tests des fonctions, `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` si `src/` change.
- Relecture par un agent à contexte neuf. Revoir les schémas `06_donnees` et `05_notion_app`.

## Livraison
Branche du lot, plan mis à jour, CHANGELOG, `etat_courant.md`, PR (quoi, pourquoi, comment vérifié), CI verte sur le HEAD exact, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, branche du lot supprimée.

**Obligation à transmettre** : terminer par le prompt autonome du lot suivant (A3 : phrases d'Ava en fr, en, de, et admin à quatre ;
relecture des phrases par Romed), dans `docs/`, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le
lancer, comment), et transmettre cette même obligation. Si aucun lot ne suit, le dire. Cette passation ne lance rien.

## Première action
`git pull --ff-only`, puis lire les quatre contraintes en base et préparer le SQL, sans l'appliquer.

# Prompt de reprise — Admin d'Ava, lot B2 : socle du système de design

**NE PAS LANCER. Remplacé le 23 décembre 2026** par [plan_admin_v2.md](plan_admin_v2.md) et
[prompt_reprise_admin_v2_lot_1.md](prompt_reprise_admin_v2_lot_1.md). Gardé pour l'historique.

**À lancer seulement après la validation de la maquette B1 par Ulrich.** Si ses choix ne sont pas écrits ci-dessous, les lui
demander avant de commencer.

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main à jour, contenant le
lot B1). Réalise ce lot, et seulement ce lot, puis stop. Répondre en français simple.

## Choix d'Ulrich (à remplir)

- Trois niveaux de texte, ou tout au même niveau : …
- Rouge gardé pour l'action et l'élément actif : …
- Corrections demandées sur la maquette : …

Les choix de menu (noms, regroupements, page d'arrivée) concernent B3 : les noter, ne pas les appliquer ici.

## À lire d'abord

`CLAUDE.md`, `AGENTS.md`, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG,
`docs/plan_audit_technique_et_design_system_admin.md` (B2), `docs/maquettes/admin_lot_b1.html` (jetons en tête du style),
`src/index.css`, `tailwind.config.ts`, `src/components/admin/layout/`, `src/components/ui/`.

## À faire

1. Cadrage d'environ 10 lignes ; main propre, branches, PR et chats vérifiés.
2. Jetons sombres et clairs repris de la maquette : page, carte, champ, contour de champ, trois niveaux de texte, tailles.
   **Limités à l'admin** : les écrans du joueur ne changent pas ; le prouver par captures avant/après.
3. Composants `input`, `textarea`, `select`, `card`, `tabs`, sans casser leurs usages hors admin.
4. Dans `src/components/admin/layout/` : `SettingRow`, `Stat`, un seul repli. Page catalogue sous `/__preview`.
5. Tests des nouveaux composants ; contrastes mesurés (4,5 pour le texte, 3 pour le contour d'un champ).

## Limites

Aucune page déplacée, aucun menu changé (B3), aucune clé ni valeur de réglage changée, aucune donnée, aucune publication
Lovable. Aucun lot d'interface risqué avant les tests de Benoît du 26 décembre 2026. Préserver la PR 24 et le travail étranger.
Base Caractères Notion en lecture seule. Gami DigiDouble exclu. Aucun animal affiché. Aucun accès au Trousseau.

## Validations et livraison

Essai dans un navigateur, clavier et souris, sombre et clair, ordinateur et tablette, avec captures. `npm run test:quality` et
`npm run test:delivery` sous Node 22 (`mise exec node@22 -- …`), `npm run test:e2e:prepush` car `src/` change. Relecture par un
sous-agent à contexte neuf. Sans redemander : commit, push, PR, CI verte avec `regression-gates`, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge`,
vérification sur origin/main, nettoyage de la branche du lot. Entrées dans `docs/etat_courant.md` et le CHANGELOG.

## Clôture obligatoire

Dire ce qui est fait, vérifié et restant. Donner le prompt B3 (navigation), expliqué juste au-dessus du bloc à copier : ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment. Puis s'arrêter. Ce prompt porte cette même obligation.

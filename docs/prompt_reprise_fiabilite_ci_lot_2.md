# Reprise — fiabilité de la CI d'Ava, lot 2 : voir les échecs e2e avant le push

À copier dans un nouveau chat, en français. Code et commits en anglais. **Un seul lot, puis stop.**

## État vérifié (6 décembre 2026)

Dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`. Lot 1 : PR #415 (vérifier sa fusion et le SHA de main). Constat : [constat_fiabilite_ci_ava_lot_1.md](constat_fiabilite_ci_ava_lot_1.md).

Sur les 100 runs relus, 8 des 20 échecs étaient des tests e2e dont l'attente était devenue fausse après un changement de la branche, découverts seulement en CI puis corrigés dans la même PR.

## Objectif

Qu'un agent voie ces échecs en local avant de pousser, sans retirer ni déplacer le contrôle de la CI.

1. Mesurer la durée locale de `npm run test:e2e` (complet, puis projet `chromium` seul, plusieurs workers) et sa stabilité sur 3 passages.
2. Proposer la règle la plus courte qui aurait attrapé les 8 cas (quels projets, quand : lot touchant `src/` hors tests), avec son coût en minutes ; la faire valider par Ulrich.
3. Après accord : l'écrire dans `AGENTS.md` et, si utile, un script npm.

## Hors périmètre

Workflow CI, script de finalisation partagé, autres dépôts, permissions de l'App GitHub, production, publication Lovable, bases. Le défaut « parler avant l'accueil » (bouton micro actif trop tôt, voir constat) est un lot produit distinct, à ne pas mêler.

## Lire avant d'agir

`AGENTS.md`, `docs/etat_courant.md`, `git status`, six derniers commits de main, début du CHANGELOG ; `14-ci-github-actions.md` si un workflow est touché. D'autres sessions travaillent sur Ava : vérifier branches et PR ouvertes. Aucun accès au Trousseau.

## Livraison

Branche de lot depuis main à jour, PR, CI verte sur le HEAD exact (lot documentaire : exception CI), garde `ship-pr.mjs` via `~/CodeProjects/_shared/scripts/github-delivery-exec`, arbre vérifié, `etat_courant` et CHANGELOG à jour. Terminer par le prompt du lot suivant s'il en reste un, avec cette même obligation ; sinon le dire.

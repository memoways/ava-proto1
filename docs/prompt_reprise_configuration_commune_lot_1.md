# Prompt de reprise — S2 lot 1 : comparer les environnements (lecture seule)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_chantiers_structurels.md` (S2), `docs/configuration_campagne_tests_decembre.md` (§ 2 et 3),
`docs/plan_socle_commun_reglages.md` (fusion production ← sandbox) et `docs/plan_banc_conversation.md` (lot 2).

## Objectif

Premier lot de S2 : un écran Admin **« Comparer les environnements »**, en lecture seule. Il met côte à côte, pour
prod et les sandbox (ulrich, romed, benoit, julien), les réglages qui changent ce que voit ou entend un joueur, et
signale les écarts. Il sert de base à la décision « ce qui est commun aux sandbox, ce qui reste individuel ».
Il ne change aucun réglage.

## État vérifié (7 décembre 2026, à revérifier contre origin/main)

- S1 terminé : `npm run eval:replay:call` (lot 1) et `npm run eval:bench` (lot 2 : 22 scénarios figés, mesures,
  juge non calibré, avant / après avec bruit). SHA du lot 2 dans le CHANGELOG et la tâche Notion S1.
- Écarts relevés le 7 décembre (lecture seule), notamment chez Benoît : cadre bénévole désactivé, avatar Tavus/Anam,
  extraits « Pendant la parole », recherche simple, un seul passage Max ↔ Emma
  ([configuration de la campagne](configuration_campagne_tests_decembre.md)).
- La résolution des réglages est `resolveSettingRows` : défauts codés ← production ← sandbox, champ par champ.
- Campagne de tests en visio du 11 au 26 décembre sur sandbox-benoit. Son lot 2
  (`prompt_reprise_campagne_tests_decembre_lot_2.md`) attend les décisions d'Ulrich, Romed et Benoît.
- PR ouvertes à préserver : #24, #235, #263.

## Périmètre

1. Inventaire écrit (dans `docs/plan_configuration_commune.md`) des réglages « vus ou entendus par le joueur » :
   clé `admin_settings`, champ, défaut codé, effet. Partir de la § 2 de la configuration de la campagne ; ne pas
   inventer de réglage.
2. Module pur qui résout, pour chaque environnement, la valeur effective et sa provenance (défaut, production,
   sandbox), et classe chaque champ : identique partout, différent, propre à un environnement par nature (sortie voix
   ou avatar, appareil, langue, base d'évaluation). Tests unitaires.
3. Écran Admin en lecture seule (aucun bouton d'écriture) : tableau par champ, écarts en tête, provenance lisible.
   Lecture via les droits admin existants ; vérifier les RLS (un SELECT bloqué rend zéro ligne sans erreur).
4. Rapport daté de l'état réel des cinq environnements, en français simple, pour la discussion Ulrich / Benoît / Romed.

Hors périmètre : aligner ou copier un réglage (lot 2 de S2, après décision et après la campagne), le profil commun
lui-même, la campagne de tests.

## Limites

- Aucun réglage modifié, aucune migration, aucune Edge Function, aucune production ; publication Lovable seulement
  sur accord d'Ulrich (l'écran est réservé à l'Admin, mais une publication touche le site des testeurs).
- Un seul agent actif sur Ava : si Ulrich lance le lot 2 de la campagne, s'arrêter à un point propre (branche
  poussée, état décrit) et le dire.
- Base Caractères Notion en lecture seule ; écriture Notion limitée à la tâche S2 (point daté, relu), workspace
  Gamilab vérifié par son ID.
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu.

## Validations et livraison

- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (le lot touche `src/`).
- Un contrôle de l'écran en local sur les données réelles des cinq environnements (capture ou lecture de la page).
- Livraison selon AGENTS : branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `~/CodeProjects/_shared/scripts/github-delivery-exec`,
  nettoyage de notre branche, `docs/etat_courant.md`, CHANGELOG, STORY et plans à jour dans la branche.
- Le banc S1 ne s'applique pas (aucun changement de parole) ; le dire.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main. Puis le prompt de reprise du lot suivant (S2 lot 2 si la
décision est prise, sinon S4 lot 1 « état d'appel unique » selon `plan_chantiers_structurels.md`), précédé de son
explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation ; ou
dire qu'il n'en reste pas.

Première action : `git fetch --prune`, vérifier qu'aucun autre agent ni la campagne lot 2 n'est en cours, puis lire
`src/services/environmentContext.ts` (`resolveSettingRows`) et la § 2 de la configuration de la campagne.

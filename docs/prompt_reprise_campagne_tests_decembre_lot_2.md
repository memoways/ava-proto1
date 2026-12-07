# Prompt de reprise — campagne de tests de décembre, lot 2 : appliquer la configuration validée

Ava — lot « Campagne de tests, lot 2 : configuration et rôle du joueur » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md,
git status, les six derniers commits de main, le début du CHANGELOG.

## État vérifié au 7 décembre 2026 (lot 1)

- Lot 1 livré par la PR « campagne de tests, lot 1 » (SHA de main dans le compte rendu et dans la tâche Notion
  « Mettre en place un protocole de tests utilisateurs AVA »). Site publié avant ce lot : `51e01868` ; relire
  `data-commit-sha`.
- Panne d'invitation du 4 décembre : cause prouvée, correctif codé et testé, **migration non appliquée** au moment
  de la clôture : [constat](constat_invitation_refusee_20261204.md). Vérifier d'abord en lecture seule (MCP
  Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc`) : colonne `code_ciphertext` présente ? corps de
  `public.redeem_external_test_invitation` sans `g.invitation_id <> v_invitation.id` ?
- Écarts de réglages sandbox-benoit / sandbox-ulrich et propositions : [configuration](configuration_campagne_tests_decembre.md),
  sections 2 et 3. Options pour le rôle du joueur : section 4. **Relire les réglages en base**, ne pas croire le
  document s'ils ont bougé.
- PR ouvertes à préserver : #24, #235, #263.

## Objectif (selon les décisions d'Ulrich dans le chat qui précède ou au début de ce lot)

1. Si la migration n'est pas appliquée et qu'Ulrich l'a accordée : lui donner le prompt Lovable de la
   configuration (une action), puis vérifier en base. Prouver par un vrai essai en sandbox : un navigateur ouvre
   une invitation A, puis le bon mot de passe d'une invitation B l'accepte.
2. Appliquer sur sandbox-benoit **seulement** les réglages validés par Ulrich (tableau 3), par l'admin ou les
   services de réglage, jamais en production ; relire chaque valeur en base après coup et consigner avant/après.
3. Rôle du joueur : réaliser l'option choisie par Ulrich (section 4). Une option de texte attend le texte
   d'Ulrich ; ne pas l'inventer. Les fiches de la base Caractères Notion restent en lecture seule.
4. Écoute d'un appel complet sur sandbox-benoit avant le 11 décembre (Ulrich ou Benoît) ; consigner ce qui est
   écouté et ce qui ne l'est pas.

## Limites

Aucune production. Aucun réglage changé sans accord explicite d'Ulrich dans le chat. Base Caractères Notion en
lecture seule ; écriture Notion limitée à la tâche « Mettre en place un protocole de tests utilisateurs AVA »
(point daté, relu). Aucune Edge Function redéployée sans accord ; si une fonction change, le dire, redéployer via
Lovable après accord, preuve par un vrai appel. Publication Lovable sur accord distinct.

## Validations et livraison

Si du code change : `npm run test:quality`, `npm run test:delivery`, puis `npm run test:e2e:prepush` avant push.
Livraison selon AGENTS : branche du lot, commit, push, PR, CI verte, garde
`node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`, nettoyage, état courant et
CHANGELOG à jour dans la branche. Lot sans code : relecture du diff, CI personnelle « lot documentaire ».

## Clôture

Compte rendu (fait, vérifié, restant), puis le prompt de reprise du lot suivant
(`docs/prompt_reprise_campagne_tests_decembre_lot_3.md` s'il y en a un), précédé de son explication (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation. Si rien ne suit, le dire.

Première action : `git status`, `git fetch --prune`, puis la lecture en base de la fonction d'invitation.

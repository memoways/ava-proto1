# Prompt de reprise — Audit technique d'Ava, lot A3c : quotas anonymes et surface HTTP (I6 + I10/I11)

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main à jour, contenant le
lot A3b « sécurité restante » : garde active par défaut, limite d'essais du mot de passe public, `EXECUTE` retiré à `anon`).
Réalise ce lot, et seulement ce lot : **plafonds par IP et globaux sur les fonctions payantes, inscriptions anonymes
limitées (I6), en-têtes, CORS restreint, erreurs génériques et entrées bornées (I10/I11)**, sans changer le jeu.

Ce lot suit la liste « Lots de correction » du rapport A1 (`docs/audit_technique_20261222.md`). Si Ulrich a coché autre
chose (S1 une seule table d'admin, A4 tenue en charge, A6 ménage, ou B1 maquette de l'admin), fais celui-là à la place,
avec le même cadre et la même clôture.

## À lire d'abord

`CLAUDE.md`, `AGENTS.md`, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG, puis
dans le rapport A1 : I6, I10, I11, S1 et « Lots de correction » ; `docs/plan_securite_restante_lot_a3b.md`.

## État au 22 décembre 2026 (fin du lot A3b, à revérifier en ligne au début)

- Fait (A3b) : I5, G2 (limite d'essais, PBKDF2 salé), S3. Détails, ordre de mise en ligne et retour arrière :
  `docs/plan_securite_restante_lot_a3b.md`. La preuve en ligne d'A3b (migration appliquée, fonctions redéployées, 429
  après essais faux, `anon` sans EXECUTE) est dans l'entrée A3b de `docs/etat_courant.md` et le compte rendu du lot :
  relire ce qui est **non vérifié** avant de commencer.
- Reste de G2 : jeton signé par le serveur et vérifié par les fonctions payantes (non fait ; les admins et les invitations
  n'ont pas ce jeton). À trancher dans ce lot ou à reporter, avec raison.
- I6 : quotas par identité anonyme (`consume_game_rate_limit`, clé `(user_id, bucket)`) ; une identité se crée à volonté.
  Le plafond de connexions anonymes Supabase n'est pas lisible depuis le dépôt.
- Adresse du client dans les Edge Functions : `_shared/publicAccessPassword.ts` (`clientAddress`) lit
  `cf-connecting-ip`, `x-real-ip`, puis la dernière entrée de `x-forwarded-for`. Réutiliser cette fonction, et le constat
  A3b sur l'en-tête réellement transmis par Supabase.
- Site non publié depuis A3a. Restes pour Ulrich : changer la clé Gamilab, essai de charge d'un joueur (≈ 1 $), publication.

## À faire

1. Cadrage d'environ 10 lignes ; main propre, branches et PR ouvertes vérifiées ; relire en ligne (SELECT seulement) les
   quotas en place et leurs compteurs.
2. I6 (M) : plafond par adresse et global par fonction payante, en plus du quota par identité (table et RPC sur le modèle
   de `public_access_attempt`, réservées à `service_role`, adresse hachée) ; limite d'inscriptions anonymes (réglage
   Supabase via Lovable si disponible, sinon plafond par adresse sur la première session) ; alerte de volume.
3. I10/I11 (S à M) : en-têtes de sécurité, CORS restreint aux origines publiques connues (`_shared/publicOrigins.ts`),
   erreurs génériques au client (détail seulement au journal), tailles d'entrée bornées.
4. Tests unitaires et PGlite selon l'existant, redéploiement des fonctions touchées par le chat Lovable (migration
   d'abord), puis preuve en ligne : dépassement de plafond refusé, CORS refusé pour une origine inconnue, erreur générique.

Lots suivants à garder en tête (ne pas faire ici) : S1 (une seule table d'admin) ; A4 tenue en charge (I1, I2, I3, I8/I9,
I7, alertes hors insertion) ; A6 ménage (S7, S4, S6, restes Gamilab des tests E2E).

## Limites

Aucune action en production ni publication Lovable sans accord explicite d'Ulrich ; migrations et Edge Functions via la
chaîne Lovable seulement (MCP Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc`), aucun Supabase direct ; aucune lecture
ni écriture de secret ; base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; un seul agent sur Ava. Pas
d'autres correctifs de l'audit dans ce lot.

## Validations et livraison

Branche du lot, `npm run test:quality` et `npm run test:delivery` (sous Node 22 comme la CI : `mise exec node@22 -- …` ;
sous Node 26, `latencyServiceMetadata.test.ts` échoue déjà sur main), E2E avant push si `src/` change
(`npm run test:e2e:prepush`), relecture par un sous-agent à contexte neuf, PR, CI verte, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`,
vérification sur origin/main, nettoyage de la branche du lot. Entrée dans `docs/etat_courant.md` et le CHANGELOG.
Distinguer local, GitHub, Edge Functions redéployées par Lovable et production (non publiée).

## Clôture obligatoire

Compte rendu (fait, vérifié, non vérifié). Écrire le prompt du lot suivant (le prochain lot coché par Ulrich, sinon le plus
grave restant), l'expliquer juste au-dessus du bloc à copier (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), puis s'arrêter : le lot suivant démarre dans un nouveau chat. Ce prompt porte cette même obligation.

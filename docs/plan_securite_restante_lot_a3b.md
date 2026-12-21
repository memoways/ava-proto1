# Audit technique, lot A3b : sécurité restante (I5, G2, S3) — 22 décembre 2026

Source : [rapport A1](audit_technique_20261222.md), constats I5, G2, S3. Rien en production, site non publié.

## Cadrage

1. **Lu en base le 22 décembre (SELECT seulement)** : l'empreinte du mot de passe public existe, `admin_settings`
   `public_access.password` / `prod`, au format `{ "sha256": … }` (SHA-256 sans sel). Le rapport A1 ne l'avait pas vue.
   Sept fonctions `SECURITY DEFINER` exécutables par `anon` : les cinq publiques du rapport, `private.has_role`,
   `private.seed_new_sandbox_environment` (déclencheur, droit `PUBLIC` par défaut). `has_role` ne sert que dans des
   politiques réservées à `authenticated`.
2. **I5** : la garde des 14 fonctions payantes est active si `GAME_SECURITY_ENFORCED` manque ou vaut autre chose ; seule la
   valeur `false` l'éteint, et chaque requête servie ainsi est écrite dans le journal de la fonction. Runbook mis à jour.
3. **G2** : `verify-public-access` limite les essais (RPC SQL `public_access_attempt`, réservée à `service_role`, table
   `private.public_access_attempts`, adresse hachée, jamais l'IP en clair). Par client : 5 échecs gratuits, puis attente de
   30 s doublée jusqu'à 15 min ; oubli 1 h après le dernier échec ; un succès efface le client. Global : au-delà de
   100 échecs en 15 min, un client est bloqué dès son premier échec mais un nouveau client entre (une rafale ne ferme pas la
   porte aux joueurs) ; chaque tranche de 500 échecs en 15 min fait attendre tout le monde 1 min. Hachage PBKDF2-SHA256
   salé (310 000 tours) écrit par l'admin ; l'ancienne empreinte reste acceptée et est remplacée au premier bon mot de passe.
4. **G2, reste** : jeton signé par le serveur et vérifié par les fonctions payantes **non fait** (taille au-delà de M :
   les admins et les invitations n'ont pas ce jeton, 14 fonctions à toucher). Le drapeau `sessionStorage` reste forgeable ;
   il ne protège que l'écran, la garde I5 protège le coût par compte anonyme (I6 au lot A3c).
5. **S3** : `REVOKE EXECUTE … FROM PUBLIC, anon` ; les joueurs (connexion anonyme = rôle `authenticated`) gardent leur droit.

## Ordre de mise en ligne (Lovable)

Migration `20261222120000_public_access_attempts_and_anon_execute.sql` **avant** le redéploiement de `verify-public-access`.
Si la fonction part avant : la RPC manque, le mot de passe est vérifié **sans limite** (journal
`public_access_attempt missing`) plutôt que de bloquer tout le monde ; toute autre panne de la limite répond 503.
Redéployer aussi les 14 fonctions qui importent `_shared/gameRequestGuard.ts` (I5).

## Retour arrière

- I5 : `GAME_SECURITY_ENFORCED=false` le temps d'un incident (journal à chaque requête), puis le retirer.
- G2 : redéployer l'ancienne `verify-public-access` ; la table et la RPC peuvent rester. L'empreinte salée n'est pas lue par
  l'ancien code : ressaisir le mot de passe avec l'ancien admin, ou remettre `{ "sha256": … }`.
- S3 : `GRANT EXECUTE ON FUNCTION … TO anon` sur la fonction concernée.

## Limites connues

- L'adresse du client vient de `cf-connecting-ip`, puis `x-real-ip`, puis la dernière entrée de `x-forwarded-for`. Laquelle
  Supabase transmet, et si elle est forgeable, se vérifie en ligne (journal `client from …`, essais avec un en-tête forgé).
- Le code de la fonction Edge n'a pas de test automatique (pas de Deno dans le dépôt) : la logique est dans
  `_shared/publicAccessPassword.ts` (testée) et dans la RPC (PGlite) ; le reste se prouve en ligne.

# Prompt de reprise — Audit technique d'Ava, lot A3b : sécurité restante (I5 + G2 + S3)

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main à jour, contenant le
lot A3a « coûts et tables de mesure » et le décâblage de Gamilab). Réalise ce lot, et seulement ce lot : **protection des
fonctions payantes active par défaut (I5), porte du mot de passe public qui protège vraiment le coût (G2), droits d'exécution
anonymes retirés (S3)**, sans changer le jeu.

Ce lot suit la liste « Lots de correction » du [rapport A1](audit_technique_20261222.md). Si Ulrich a coché autre chose (A4 tenue
en charge, A6 ménage, ou B1 maquette de l'admin), fais celui-là à la place, avec le même cadre et la même clôture.

## À lire d'abord
CLAUDE.md, AGENTS.md, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG, puis dans le
rapport A1 : G2, I5, I6, S1, S3 et « Lots de correction » ; [historique Gamilab](gamilab_stt_historique.md).

## État vérifié le 22 décembre 2026
- **Fait** : G3 et F1 (lot A3a, PR #588, migration `0049`) ; **G1 réglé autrement** : Gamilab est décâblé, `proxy-stt-config`
  ne renvoie plus aucune clé (voir l'historique). Restent pour Ulrich ou Nicolas Goy : changer la clé Gamilab exposée et la
  retirer des secrets Lovable si ce n'est pas déjà fait.
- **I5** : `supabase/functions/_shared/gameRequestGuard.ts:40` ouvre 14 fonctions si `GAME_SECURITY_ENFORCED !== 'true'` ;
  `docs/lovable_phase1_activation_runbook.md:44` prévoit de remettre `false` en incident. Garde active aujourd'hui (401 sans jeton).
- **G2** : `verify-public-access` accepte des essais illimités (12 essais faux → 12 réponses 200), empreinte SHA-256 sans sel ;
  le déverrouillage est un drapeau `sessionStorage` forgeable dont aucune fonction payante ne dépend. Emplacement de
  l'empreinte non confirmé (aucune ligne `public_access%` dans `admin_settings`).
- **S3** : cinq fonctions `SECURITY DEFINER` encore exécutables par `anon` (liste dans le rapport), sans fuite attendue.
- Site **non publié** depuis A3a. Non vus : une vraie partie anonyme et `usage.cost` dans la réponse d'OpenRouter
  (`npm run load:run -- --paliers 1`, ≈ 1 $, à lancer par Ulrich).

## À faire
1. Cadrage d'environ 10 lignes ; main propre, branches et PR ouvertes vérifiées ; relire en ligne (SELECT seulement) où vit
   l'empreinte du mot de passe public et les droits `EXECUTE` d'`anon`.
2. I5 (S) : la garde est active quand la variable est absente ou inconnue ; seule la valeur explicite `'false'` l'éteint, et
   chaque réponse servie sans garde le signale dans le journal de la fonction. Mettre à jour le runbook.
3. G2 (M) : limite d'essais par IP et globale avec délai croissant, hachage salé et lent ; si la taille reste M, jeton signé
   par le serveur après un bon mot de passe, vérifié par les fonctions payantes. Sinon, livrer la limite d'essais et noter le
   jeton signé comme reste.
4. S3 (S) : migration additive `REVOKE EXECUTE … FROM anon` sur les fonctions listées, via Lovable ; vérifier qu'aucun parcours
   joueur ne les appelle sans connexion.
5. Tests unitaires et PGlite selon l'existant, redéploiement des fonctions touchées par le chat Lovable, puis preuve en ligne :
   appel sans jeton refusé, essais répétés freinés, `anon` sans `EXECUTE`.

Lots suivants à garder en tête (ne pas faire ici) : A3c I6 (plafonds par IP et global, inscriptions anonymes) et I10/I11
(en-têtes, CORS, erreurs génériques, entrées bornées), S1 (une seule table d'admin) ; A4 tenue en charge (I1, I2, I3, I8/I9,
I7, alertes hors insertion) ; A6 ménage (S7, S4, S6).

## Limites
Aucune action en production ni publication Lovable sans accord explicite d'Ulrich ; migrations et Edge Functions via la chaîne
Lovable seulement (MCP Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc`), aucun Supabase direct ; aucune lecture ni écriture de
secret ; base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; un seul agent sur Ava. Pas d'autres correctifs de
l'audit dans ce lot.

## Validations et livraison
Branche du lot, `npm run test:quality`, `npm run test:delivery`, E2E avant push si `src/` change (`npm run test:e2e:prepush`),
relecture par un sous-agent à contexte neuf, PR, CI verte, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, vérification sur
origin/main, nettoyage de la branche du lot. Entrée dans `docs/etat_courant.md` et le CHANGELOG. Distinguer local, GitHub,
Edge Functions redéployées par Lovable et production (non publiée).

## Clôture obligatoire
Compte rendu (fait, vérifié, non vérifié). Écrire le prompt du lot suivant (le prochain lot coché par Ulrich, sinon le plus grave
restant), l'expliquer juste au-dessus du bloc à copier (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), puis
**s'arrêter** : le lot suivant démarre dans un nouveau chat. Ce prompt porte cette même obligation.

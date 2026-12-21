# Prompt de reprise — Audit technique d'Ava, lot A3b : la clé Gamilab ne part plus au navigateur, protection active par défaut (G1 + I5)

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main à jour, contenant le lot
A3a « coûts et tables de mesure »). Réalise ce lot, et seulement ce lot : **ne plus jamais renvoyer la clé Gamilab permanente à un
visiteur (G1) et rendre la protection des fonctions payantes active par défaut (I5)**, sans changer le jeu.

Ce lot est proposé par défaut : la liste « Lots de correction » du [rapport A1](audit_technique_20261222.md) n'a encore rien de
coché. Si Ulrich a coché un autre lot (A4 tenue en charge, ou B1 maquette de l'admin), fais celui-là à la place, avec le même
cadre de travail et la même clôture.

## À lire d'abord
CLAUDE.md, AGENTS.md, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG, puis dans
[le rapport A1](audit_technique_20261222.md) G1, I5 et « Lots de correction », et [le plan A3a](plan_couts_et_tables_de_mesure_lot_a3a.md)
(ce qui a été reporté).

## État vérifié le 22 décembre 2026
- **G1** : `supabase/functions/proxy-stt-config/index.ts:17-27` renvoie `GAMILAB_API_KEY` sous le nom `gamilabPortalToken` à tout
  appelant qui a un jeton, y compris anonyme. Lue par `src/services/stt/runtimeConfig.ts` et `src/services/stt/providers/gamilabSTT.ts`.
  Gamilab STT n'est pas activé en production (validation de Nicolas Goy attendue) ; la clé part quand même.
- **I5** : `supabase/functions/_shared/gameRequestGuard.ts:40` ouvre 14 fonctions si `GAME_SECURITY_ENFORCED !== 'true'` ;
  `docs/lovable_phase1_activation_runbook.md:44` prévoit de remettre `false` en incident. Active aujourd'hui (401 sans jeton).
- **A3a (fait)** : tables de mesure réservées à la session du joueur, coût des joueurs anonymes écrit, migration `0049` appliquée.
  Site **non publié** depuis A3a. Restent non vus : une vraie partie anonyme et `usage.cost` dans la réponse d'OpenRouter
  (`npm run load:run -- --paliers 1`, à lancer par Ulrich, ≈ 1 $).

## À faire
1. Cadrage d'environ 10 lignes ; main propre, branches et PR ouvertes vérifiées. Lire la documentation Gamilab disponible dans le
   dépôt et chercher si un jeton éphémère existe ; ne pas appeler `proxy-stt-config` avec un jeton (pas de lecture de secret).
2. G1, version courte (S) : `proxy-stt-config` ne renvoie plus `gamilabPortalToken` quand Gamilab STT n'est pas le moteur choisi
   pour l'environnement de l'appelant, ni à un joueur anonyme hors station déclarée ; la façade `src/services/stt` reste la seule
   entrée STT et retombe proprement sur Deepgram. Si un jeton éphémère Gamilab existe, le proposer (taille M) sans l'activer.
3. Après livraison et redéploiement par Lovable : préparer pour Ulrich le changement de la clé Gamilab (l'ancienne a été
   exposée) ; c'est lui ou Nicolas Goy qui la change, jamais l'agent.
4. I5 : la protection est active quand la variable est absente ; seule une valeur explicite (`'false'`) l'éteint, et chaque
   réponse ouverte le signale dans le journal de la fonction. Mettre à jour le runbook.
5. Tests unitaires (Deno ou Vitest selon l'existant), redéploiement de `proxy-stt-config` et des fonctions qui importent
   `gameRequestGuard.ts` par le chat Lovable, puis preuve : appel sans jeton refusé, appel anonyme sans clé dans la réponse.

## Limites
Aucune action en production ni publication Lovable sans accord explicite d'Ulrich ; migrations et Edge Functions via la chaîne
Lovable seulement (MCP Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc`), aucun Supabase direct ; aucune lecture ni écriture de
secret ; base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; un seul agent sur Ava. Pas d'autres correctifs de l'audit
(G2, I1 à I12, alertes hors insertion) dans ce lot.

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

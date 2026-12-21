# Prompt de reprise — Audit technique d'Ava, lot A3a : coûts des joueurs anonymes et tables de mesure (F1 + G3)

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main à jour, contenant le lot
A2 « essai de charge »). Réalise ce lot, et seulement ce lot : **rendre le suivi des coûts juste pour les joueurs anonymes (F1)
et fermer les tables de mesure (G3)**, sans changer le jeu.

## À lire d'abord
CLAUDE.md, AGENTS.md, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG, puis
[le constat A2](constat_essai_de_charge_lot_a2.md) (F1, G3, I4) et, dans [le rapport A1](audit_technique_20261222.md), G3, I4 et
la liste « Lots de correction ».

## État vérifié le 21 décembre 2026
- **F1** : `src/services/llmUsageTracker.ts:145` insère dans `llm_usage` puis relit l'id (`.select("id").single()`). La lecture est
  réservée aux admins (`pg_policies` : « Admin read llm_usage »), donc chaque insertion d'un joueur anonyme répond 403 et rien n'est
  écrit. En base, sur 8 semaines, 0 ligne de coût pour toutes les parties anonymes. Effets : budget festival
  (`private.festival_days`) sous-évalué, coûts différés (I4) jamais demandés pour eux.
- **G3** : `INSERT … WITH CHECK (true)` pour `anon`/`authenticated` sur `audio_latencies`, `llm_usage`, `turn_latencies`,
  `openrouter_cost_error_logs` ; `UPDATE` anonyme de toute ligne de moins de 2 h sur `llm_usage` et `openrouter_cost_error_logs` ;
  déclencheurs `incident_alert_on_event` à chaque insertion (calcul sous verrou). Sous 10 joueurs sans panne : pas de ralentissement
  mesuré, aucune alerte envoyée. Le cas à risque, une panne fournisseur, n'a pas été testé.
- Production non touchée par A2 ; places simultanées éteintes partout (sandbox-ulrich : `voiceMax` 6, stations « Tablette test »
  et « Station 2 » gardées).

## À faire
1. Cadrage d'environ 10 lignes, vérifier main propre, branches et PR ouvertes ; relire en ligne (SELECT) les politiques des quatre
   tables avant de rien écrire.
2. F1 : écrire la ligne de coût sans relecture (id généré côté client, ou fonction serveur qui renvoie l'id), et le rattacher à la
   session du joueur. Le coût différé (I4) ne doit partir que pour les sessions admin/test, ou être remplacé par un coût calculé côté
   serveur ; une seule demande au plus par appel.
3. G3 : modèle de `voice_turn_events` (propriétaire de la session, moins de 4 h) sur les quatre tables, UPDATE anonyme retiré,
   champs libres bornés ; calcul d'alertes hors de l'insertion (une fois par minute et par environnement) si le changement reste S à M,
   sinon le noter pour un lot suivant.
4. Migrations additives pour Lovable (rien de destructif), tests unitaires, et preuve sur sandbox-ulrich après application par
   Lovable : une partie anonyme réelle via une invitation de test laisse ses lignes `llm_usage` ; un joueur ne peut ni lire ni
   modifier la ligne d'un autre. Si l'id de la ligne n'est plus relu, garder `trackLlmUsage` de `scripts/load/player.ts`
   juste (il compte chaque appel au modèle par `generation_id`). Le script `npm run load:run -- --paliers 1` peut servir de preuve (environ 1 $, avec l'accord d'Ulrich).

## Limites
Aucune action en production ni publication Lovable sans accord explicite d'Ulrich ; migrations et Edge Functions via la chaîne
Lovable seulement (MCP Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc`), aucun Supabase direct ; base Caractères Notion en
lecture seule ; Gami DigiDouble exclu ; aucun secret écrit dans un fichier ; un seul agent sur Ava. Pas d'autres correctifs de
l'audit (G1, G2, I1 à I12) dans ce lot.

## Validations et livraison
Branche du lot, `npm run test:quality`, `npm run test:delivery`, E2E avant push si `src/` change (`npm run test:e2e:prepush`),
relecture par un sous-agent à contexte neuf, PR, CI verte, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, vérification sur
origin/main, nettoyage de la branche du lot. Entrée dans `docs/etat_courant.md` et le CHANGELOG. Distinguer local, GitHub,
sandbox (migrations appliquées par Lovable) et production (non publiée).

## Clôture obligatoire
Compte rendu (fait, vérifié, non vérifié). Écrire le prompt du lot suivant (le prochain lot coché par Ulrich parmi A3, A4, ou B1
maquette de l'admin), l'expliquer juste au-dessus du bloc à copier (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), puis **s'arrêter** : le lot suivant démarre dans un nouveau chat. Ce prompt porte cette même obligation.

# Prompt de reprise — Audit technique d'Ava, lot A1 : rapport d'audit

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`). Réalise le lot A1
du [plan d'audit technique et de système de design](plan_audit_technique_et_design_system_admin.md), et seulement ce
lot : un **rapport d'audit en lecture seule**. Aucun correctif, aucune migration, aucun réglage changé.

## À lire d'abord

CLAUDE.md, AGENTS.md, le début de `docs/etat_courant.md`, `git status`, les six derniers commits de main, le début du
CHANGELOG, puis le plan ci-dessus en entier (sections Contexte, Méthode de travail, Lot A1). Travaux antérieurs à ne
pas refaire, seulement à recontrôler : `docs/audit_public_readiness_2026-07-12.md`,
`docs/phase1_security_hardening_report.md`, `docs/phase2_fluidity_endurance_report.md`,
`docs/audit_latence_2026-12-10.md`, `docs/plan_capacite_soleure_migration_coolify.md`,
`docs/plan_soleure_places_stations.md`.

## État au 21 décembre 2026, à revérifier

- Plan validé par Ulrich le 21 décembre, enregistré au lot 0 (main après `6b8223b3`). Rien n'est audité ni corrigé.
- But concret de l'audit : Ava doit tenir **20 conversations en même temps, 2 vidéo + 18 voix**.
- Suspects relevés par une première lecture du dépôt (pas de l'état en ligne), à confirmer ou écarter avec preuve :
  - `supabase/functions/_shared/gameRequestGuard.ts` : la garde ne s'applique que si `GAME_SECURITY_ENFORCED` vaut
    `true` ; valeur en ligne non vérifiée.
  - `supabase/functions/proxy-stt-config/index.ts` renvoie la clé Gamilab permanente au navigateur.
  - `src/components/PublicAccessGate.tsx` : mot de passe public contrôlé dans le navigateur seulement ;
    `verify-public-access` sans limite d'essais.
  - Admin lue dans deux tables : `admin_users` (RLS, `private.is_admin_member`) et `user_roles`
    (`_shared/adminAuth.ts`).
  - `public.embeddings` lisible par tous ; tables de mesure (`llm_usage`, `turn_latencies`, `audio_latencies`,
    `session_summaries`, `openrouter_cost_error_logs`) ouvertes en écriture.
  - Délai maximum sur les appels sortants : seulement `proxy-llm` et `query-rag`.
  - Places simultanées (`acquire_conversation_seat`) éteintes par défaut ; forfaits Tavus et Anam à 3 vidéos.
  - Aucun essai de charge dans le dépôt.
  - Écouteurs jamais retirés : `src/services/conversationTraceOutbox.ts`, `src/services/screenWakeLock.ts`.
  - Dette : `src/pages/IndexPRD4.tsx` (≈ 4 976 lignes), `strict: false`, écrans et services morts, `drizzle/`.

## À faire, dans cet ordre

1. Cadrage d'environ 10 lignes, puis vérifier main propre, branches et PR ouvertes (AGENTS).
2. Lire l'état réel en ligne, **en lecture seule**, par le MCP Lovable du projet Ava
   (`1265958d-b74e-40f2-917d-182fe05163fc`, workspace Memoways) : politiques RLS appliquées, droits des tables,
   `admin_settings.concurrency_limits` par environnement, cohérence `admin_users` / `user_roles`, index, conseils de
   sécurité si l'outil les donne. Pour les secrets, ne jamais lire ni écrire leur valeur : prouver l'effet (un appel
   sans jeton à une fonction gardée, sur une sandbox, doit être refusé). En-têtes HTTP servis : une requête GET.
3. Auditer le dépôt par domaine, avec des sous-agents en parallèle et les skills `security-review`,
   `engineering:tech-debt`, `engineering:code-review` : fonctions Edge et `_shared` ; base et migrations ; client du
   tour de parole (`src/services/prd4Orchestrator.ts`, STT, TTS, avatar, `IndexPRD4.tsx`) ; accès admin et invitations ;
   dépendances (`npm audit`).
4. Capacité pour 2 + 18 : compter les appels par tour et par minute, les comparer aux quotas en base
   (`consume_game_rate_limit`) et aux plafonds connus des forfaits (Deepgram, OpenRouter, ElevenLabs, Voyage, Tavus,
   Anam). Écrire « inconnu » quand le plafond n'est pas vérifiable et dire à qui le demander.
5. Latence : partir des mesures du 10 décembre ; dire ce qui se dégraderait à 20 (à mesurer au lot A2, pas ici).
6. Écrire `docs/audit_technique_20261222.md` : résumé d'une page, puis constats classés **grave / important / à
   surveiller**. Chaque constat : preuve (fichier:ligne ou requête rejouable), effet concret pour 20 joueurs,
   correction proposée, taille. Séparer « lu dans le code » et « vérifié en ligne ». Finir par la **liste de lots de
   correction à cocher par Ulrich** (base : A3 sécurité, A4 tenue en charge, A5 latence, A6 ménage).

## Limites

- Lecture seule : aucune écriture en base, aucun déploiement, aucune fonction déclenchée qui écrit (Notion compris),
  aucune action en production, aucune publication Lovable.
- Base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; un seul agent sur Ava ; Lovable seule chaîne.
- Ne jamais écrire la valeur d'une clé ou d'un secret dans le rapport.
- Si le MCP Lovable ne répond pas : le dire, livrer l'audit du dépôt, marquer « non vérifié en ligne » chaque point
  concerné, sans reconnexion ni contournement.

## Validations et livraison

- Chaque constat grave a une preuve rejouable ; relire le rapport contre le code avant de livrer.
- Lot documentaire : branche du lot, entrée dans `docs/etat_courant.md` et le CHANGELOG, PR, fusion par
  `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`,
  vérification sur origin/main, nettoyage de la branche du lot.
- Compte rendu : fait, vérifié, non vérifié, et la liste à cocher.

## Clôture obligatoire

Dans le même tour : écrire `docs/prompt_reprise_essai_de_charge_lot_a2.md` (lot A2 du plan), donner son lien, et
l'expliquer juste au-dessus du bloc à copier (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment).
Puis **s'arrêter** : le lot A2 démarre dans un nouveau chat, jamais dans celui-ci. Le prompt A2 porte cette même
obligation.

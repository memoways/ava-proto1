# Reprise : comparatif des modèles pour la parole de Max et Emma, lot 1

Pour le projet Ava : lot 1 du comparatif de modèles et de réglages (point de départ chiffré et outils de mesure).
Tâche Notion `43b62322e595818fa94cec14ae463da5` (workspace Gamilab).

À lire d'abord : [plan](plan_comparatif_modeles_personnages.md) (section « Lot 1 »),
[banc de novembre](eval/banc_llm_latence_20261126.md), `src/services/replyTics.ts`,
`src/services/evalJudgeFactuality.ts`, `scripts/eval-judge/tics.ts`, `supabase/functions/proxy-llm/payload.ts`.

État vérifié le 19 décembre 2026 : lot 0 fusionné sur main (documentation seule). Aucune mesure faite, aucun code
écrit. Dépense du chantier : 0 $ sur 30 $. Catalogue OpenRouter lu le 19 décembre : candidats listés dans le plan ;
le relire avant d'ajouter les candidats (`npm run check:openrouter-models`).

Décisions d'Ulrich (19 décembre) : première phrase en 1,3 s au plus ; plafond 30 $ pour tout le chantier ; point de
départ sur toutes les sandbox ; lecture à l'aveugle puis appel réel pour départager.

À faire, dans cet ordre :

1. `src/services/conversationVariety.ts` et son test, module pur à côté de `replyTics.ts` : débuts de réplique
   identiques dans un appel ; suites de mots redites dans l'appel et d'un appel à l'autre ; ressemblance entre les
   répliques de Max et celles d'Emma ; formules « IA » de `docs/bible_reponses_matiere.md`.
2. `scripts/eval-judge/tics.ts`, mode « appels » : ces mesures sur les appels de toutes les sandbox depuis le
   1er décembre (lecture seule, production refusée). Rapport `docs/eval/variete_<date>_appels.md`.
3. Juge du naturel, sur le modèle de `evalJudgeFactuality.ts` : quatre notes de 0 à 5 (sonne humain, surprend,
   point de vue propre au personnage, voix distincte de l'autre personnage), sur la conversation entière. Juge
   Claude Sonnet 5.5. Simulation d'abord, puis un passage payant sur quelques appels réels (plafond 2 $).
4. Dix répliques à faire noter par Ulrich (bon / mauvais) pour contrôler le juge : les lui présenter en une seule
   demande, à la fin du lot.
5. `proxy-llm` : transmettre `frequency_penalty` et `presence_penalty`, filtrés et bornés ; pour `mistral-5-*`,
   retirer `temperature` sans retirer `top_p`. Test : le payload des appels d'Ava ne change pas. L'Edge Function
   doit être redéployée par Lovable : demander l'accord d'Ulrich, ne pas redéployer sans lui.
6. Ajouter les candidats à `BENCH_CANDIDATES` (`src/services/llmLatencyBench.ts`).

Limites d'autorisation : sandbox seulement ; rien en production ; aucun réglage d'Ava modifié ; Base Caractères en
lecture seule ; bancs payants hors des appels d'Ulrich (quota partagé). Le lot 1 est validé si le défaut ressenti
par Ulrich (phrases redites, Max et Emma trop proches) apparaît dans les chiffres des appels réels ; sinon le dire
et revoir les mesures avant le lot 2.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA
vérifié sur main. Mettre à jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion (case du lot 1,
dépense cumulée). Finir par le prompt de reprise du lot 2, précédé de son explication (ce qu'il fait, pourquoi,
quand, avant de le lancer, comment). Un seul lot, puis arrêt.

# Reprise : comparatif des modèles pour la parole de Max et Emma, lot 2

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 2 du comparatif (présélection des modèles), et seulement ce lot.
Tâche Notion `43b62322e595818fa94cec14ae463da5` (workspace Gamilab, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, [plan](plan_comparatif_modeles_personnages.md) (« Lot 1 », « Lot 2 »),
[variété](eval/variete_20261219_appels.md), [naturel](eval/naturel_20261219_appels.md).

État vérifié le 19 décembre 2026 : lot 1 réalisé. Dépense du chantier : 0,33 $ sur 30 $. Outils : `npm run eval:tics`
(`--envs all --since 2026-12-01`), `npm run eval:naturalness`, `npm run eval:llm-latency`, liste `SPEECH_COMPARISON_CANDIDATE_IDS`.
Le verdict du juge sur les dix répliques est dans `docs/eval/controle_juge_naturel_20261219.json` (champ `ulrich` à remplir).

Préconditions, à vérifier avant tout appel payant :

1. Les dix verdicts d'Ulrich (bon / mauvais). Absents : les lui demander en une fois, avec la feuille
   `docs/eval/controle_juge_naturel_20261219.md`, sans montrer le verdict du juge.
2. `proxy-llm` redéployé par Lovable, sur accord d'Ulrich. Preuve : un vrai appel à `mistral-5-flash` et un à `muse-glimmer-15`
   répondent 200, un appel à Mistral 5 avec `frequency_penalty` aussi, et un appel Luna ordinaire marche comme avant. Sans accord :
   faire le lot sans ces trois modèles et le dire.

À faire, dans cet ordre :

1. Contrôler le juge : accord avec Ulrich sur les dix répliques (8 sur 10 au moins). Étalonner : il doit noter nettement plus haut un
   dialogue écrit par un humain que les appels réels. Au lot 1 il donne presque toujours 2 ; corriger sa consigne
   (`src/services/evalJudgeNaturalness.ts`, changer la version) et rejouer les mêmes 8 appels. S'il ne sépare toujours pas, comparer
   les réponses deux par deux au lieu de les noter.
2. Vitesse et format : `eval:llm-latency` sur 10 vrais prompts (5 Max, 5 Emma) × 3, sans autre programme en cours. Sortent : première
   phrase médiane au-delà de 1,3 s, en-tête privé valide sous 97 %, réponses vides. Mistral Large 4 est proposé à l'élimination : muet
   deux fois sur deux, 7,5 s de réflexion.
3. Qualité sur les restants : scénarios figés (`eval:bench`), mesures de variété et juge, réglages par défaut, mêmes questions pour
   tous. Garder 3 finalistes au plus, et Luna comme témoin.
4. Rapport `docs/eval/preselection_modeles_<date>.md` : tableau qualité / vitesse / prix, éliminés et motif.

Limites d'autorisation : plafond payant du lot 10 $, simulation d'abord ; sandbox seulement, rien en production ; aucun réglage d'Ava
modifié ; Base Caractères en lecture seule ; bancs payants hors des appels d'Ulrich (quota partagé) ; aucun redéploiement sans son accord.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main. Mettre à
jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion (case du lot 2, dépense cumulée). Finir par le prompt de reprise du
lot 3, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment). Un seul lot, puis arrêt.

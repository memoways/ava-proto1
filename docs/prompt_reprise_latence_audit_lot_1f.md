# Prompt de reprise : latence, lot 1f (départager le ralentissement du 11 décembre)

À lancer quand l'ordinateur d'Ulrich est au repos : aucun banc `eval:*`, aucun téléchargement ni dépôt de vidéo en
cours. Constat : [audit](audit_latence_2026-12-10.md), section « Mesure du lot 1d (lot 1e) ».

```
Lis docs/prompt_reprise_latence_audit_lot_1f.md et docs/audit_latence_2026-12-10.md (« Mesure du lot 1d (lot 1e) »),
puis réalise ce lot et seulement ce lot.

Objectif : trouver pourquoi tous les allers-retours du navigateur ont ralenti depuis le 11 décembre après-midi
(environ +0,3 à +0,5 s par tour), puis le corriger si c'est le code. Ne commence pas le lot 2.

État au 14 décembre 2026 : lot 1e fusionné (docs). Le lot 1d marche : la recherche anticipée sert 15 fois sur 19
(critère > 50 % atteint) et retire environ 0,7 s de préparation. Mais le premier son médian reste à 2,99 s
(critère 2,45 s) : depuis le 11 décembre 16:36 UTC, accusé Deepgram 206 → 298 ms, écriture de l'état de passage
112 → 318 ms, temps hors fournisseur du modèle 120-240 → 400-580 ms, voix 302 → 454 ms. Le serveur n'a pas ralenti.
Dernier appel normal : sandbox-benoit, 11 décembre 14:22 UTC. Seules fusions entre les deux : lot 1d (#490) et
#491 (neutre dans l'app). Deux hypothèses : (1) un effet du lot 1d dans la page ; (2) la machine ou la connexion
d'Ulrich chargée pendant les appels (bancs eval en parallèle, travaux vidéo des 12-13 décembre).

Dépôt : ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1, branche neuve depuis
origin/main à jour. Un seul agent actif sur Ava. Vérifie d'abord le data-commit-sha de proto1.parle-a-ava.com et
qu'aucun banc ni transfert lourd ne tourne (ps, activité réseau).

Étapes :
(1) Machine au repos : appel local en voix seule, mains libres, Max, sandbox-ulrich, version de origin/main
(npm run dev dans le panneau navigateur, micro simulé, phrases de synthèse « say » sur bruit léger), au moins
8 tours. Lire dans voice_turn_events les mêmes allers-retours que l'audit (requêtes en fin d'audit). S'ils
reviennent aux valeurs d'avant : cause = machine chargée ; l'écrire dans l'audit, ne rien coder, conseiller de ne
pas lancer de banc pendant un appel de mesure.
(2) Sinon, même machine et même quart d'heure : même essai sur origin/main sans le lot 1d (retrait local seulement,
jamais poussé). Si l'écart disparaît : trouver la cause dans le code du lot 1d, la corriger en gardant la reprise de
la recherche (> 50 %), tests, puis livrer. Si l'écart reste : chercher ailleurs (fil principal, connexions), noter.
Marquer ces appels locaux « à écarter des mesures » dans l'audit.

Invariants : décision de fin de tour dans handsFreeVoice.ts seulement ; façade src/services/stt ; un Finalize de
recherche ne crée aucun tour ; lire la fin d'AGENTS.md. Limites : aucune Edge Function, migration ni réglage ;
rien en production ; Base Caractères Notion en lecture seule.
Mesure après publication (si code corrigé) : au moins 15 tours, voix seule, sandbox-ulrich, mode test cinématiques
éteint, aucun banc en parallèle ; succès : allers-retours revenus aux valeurs d'avant, reprise > 50 %, premier son
médian <= 2,45 s.
Livraison : commit, push, PR, CI, fusion par la garde, sans demander. Mettre à jour la tâche Notion latence (Gamilab).
Clôture : un lot puis stop ; donner le prompt de reprise du lot suivant, précédé de son explication simple (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation.
```

**Fait le 14 décembre 2026** : le code est hors de cause (audit, « Lot 1f »). Suite : [lot 2](prompt_reprise_latence_audit_lot_2.md).

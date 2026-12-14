# Prompt de reprise : latence, lot 1e (mesurer le lot 1d en réel)

**Fait le 14 décembre 2026.** Ne pas relancer : suite au [lot 1f](prompt_reprise_latence_audit_lot_1f.md).

À lancer après publication dans Lovable et au moins 15 tours en mains libres, voix seule, sur `sandbox-ulrich`,
« Mode test cinématiques » éteint.

```
Lis docs/prompt_reprise_latence_audit_lot_1e.md et docs/audit_latence_2026-12-10.md (« Lot 1d »), puis réalise ce
lot et seulement ce lot : mesurer, sans coder.

Dépôt : ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1, branche neuve depuis
origin/main à jour. Un seul agent actif sur Ava. Vérifie d'abord le data-commit-sha de proto1.parle-a-ava.com.

Appel d'Ulrich à mesurer : session e978faa1-01dd-4ba1-835e-b4d62c3940f0 (12 décembre, 11:10 UTC, Max, voix seule,
mains libres, 15 tours terminés, dont deux répliques coupées exprès et un raccrochage suivi d'un rappel).
Lecture seule de voice_turn_events (voice_turn_finished) via Lovable, projet 1265958d-b74e-40f2-917d-182fe05163fc.
Écarte l'appel local à micro simulé du 11 décembre (Emma, vers 16:35-16:40 UTC).
À établir : part des tours used et raisons des autres ; avance ; premier son médian (critères : used > 50 %,
<= 2,45 s ; référence 2,85 s) ; silence réel entre voice_end et turn_decided (comparer aux 850 ms) et tours décidés
sans 200 ms de silence ; tours coupés ou en échec.
Écrire la mesure et une proposition dans l'audit, sans la coder (levier connu : seconde recherche après une pause).
Livraison : commit, push, PR, CI, fusion par la garde, sans demander. Mettre à jour la tâche Notion latence (Gamilab).
Clôture : un lot puis stop ; donner le prompt de reprise du lot suivant, précédé de son explication simple (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation.
```

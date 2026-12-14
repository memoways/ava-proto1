# Prompt de reprise : latence, lot 1d (phrase complète dès l'arrêt de la voix)

**Fait le 11 décembre 2026 (PR 490).** Ne pas relancer : suite au [lot 1f](prompt_reprise_latence_audit_lot_1f.md).

À lancer seulement après accord d'Ulrich sur la proposition de l'audit (« Mesure du lot 1b »).

```
Lis docs/prompt_reprise_latence_audit_lot_1d.md et docs/audit_latence_2026-12-10.md (« Mesure du lot 1b »), puis
réalise ce lot et seulement ce lot. J'approuve l'essai : demander à Deepgram la phrase complète dès l'arrêt de la
voix, pour la recherche de souvenirs seulement.

État au 11 décembre 2026 : lot 1c fait (docs). Recherche anticipée reprise 9 fois sur 98 ; mismatch_words 40,
text_changed 25, voice_active 22. Premier son médian 2,92 s (référence 2,85 s). Aucun code depuis le lot 1b.

Dépôt : ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1, branche neuve depuis
origin/main à jour. Un seul agent actif sur Ava.

Étapes : (1) essai local avec phrases de synthèse : Finalize à ~200 ms de silence, délai de réponse, phrase complète,
avance restant avant la décision ; si l'avance est sous ~300 ms, s'arrêter, l'écrire dans l'audit et ne rien coder.
(2) Sinon coder : recherche lancée sur ce texte (plus sur le provisoire), segment mesurant la fin de voix, tests.

Invariants : décision de fin de tour dans handsFreeVoice.ts seulement ; façade src/services/stt ; un Finalize de
recherche ne crée aucun tour et ne dégrade pas la suite de la phrase si le joueur reprend ; lire la fin d'AGENTS.md.
Limites : aucune Edge Function, migration ni réglage ; Base Caractères Notion en lecture seule.
Mesure après publication : au moins 15 tours, voix seule, sandbox-ulrich, mode test cinématiques éteint ;
succès : used > 50 % et premier son médian <= 2,45 s.
Livraison : commit, push, PR, CI, fusion par la garde, sans demander. Mettre à jour la tâche Notion latence (Gamilab).
Clôture : un lot puis stop ; donner le prompt de reprise du lot suivant, précédé de son explication simple (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation.
```

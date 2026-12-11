# Prompt de reprise : latence, lot 1c (mesurer la recherche anticipée)

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1, après publication Lovable et un appel d'au moins
15 tours en mains libres (voix seule, `sandbox-ulrich`, « Mode test cinématiques » éteint).

```
Lis docs/prompt_reprise_latence_audit_lot_1c.md et docs/audit_latence_2026-12-10.md (« Lot 1b : diagnostic »), puis
réalise ce lot, et seulement ce lot : mesurer l'effet du lot 1b sur mon dernier appel et l'écrire dans l'audit.

État au 11 décembre 2026 : lot 1b codé (recherche lancée voix arrêtée, gardée pendant la finalisation, raison
enregistrée par tour). Aucune mesure réelle. Référence avant : premier son médian 2,85 s ; recherche reprise 3 tours
sur 29.

Dépôt : ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1, branche neuve depuis
origin/main à jour. Vérifier d'abord data-commit-sha de https://proto1.parle-a-ava.com : il doit contenir le lot 1b.

Mesure (lecture seule, connecteur Lovable, table voice_turn_events, événement voice_turn_finished) : segments
metadata_json->server souvenir_prefetch_used|redone|absent et souvenir_prefetch_why_*, premier son
(output_estimated - turn_decided), au moins 15 tours. Succès : used > 50 % et médiane <= 2,45 s.

Si manqué : donner la répartition des raisons avec un exemple en langage simple et proposer la suite (demander la fin
de phrase à Deepgram dès l'arrêt de la voix ; tolérance de ponctuation) ; rien sans mon accord. Ne pas coder avant.

Limites : aucune Edge Function, migration, réglage ; Base Caractères Notion en lecture seule.
Livraison : commit, push, PR, fusion par la garde (lot documentaire), sans demander.
Clôture : un lot puis stop ; donner le prompt de reprise suivant (lot 2, écriture de l'état de passage en parallèle)
précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette
même obligation.
```

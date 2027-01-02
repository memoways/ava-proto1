# Prompt de reprise — mémoire des longs appels, lot 1

> Fait le 2 janvier 2027 : [constat](constat_memoire_longs_appels_20270102.md). Aucune perte, aucune correction.

**Ce qu'il fait** : vérifier puis corriger le résumé qui sert de mémoire au personnage pendant un long appel.
**Pourquoi** : le serveur accepte 5 résumés par 10 minutes. Après un refus, l'app redemande à chaque réponse. Sans correction, le
personnage risque d'oublier le milieu d'un long appel.
**Quand** : maintenant ; les appels de 30 à 48 échanges sont devenus courants.
**Avant** : rien à faire. **Comment** : le coller dans un nouveau chat.

```text
Ava Proto 1, /Users/ulrich/CodeProjects/memoways/ava-proto1, partir de main à jour. Lis AGENTS.md, CLAUDE.md et docs/etat_courant.md.

Objectif : que le personnage garde la mémoire des longs appels.
État lu le 2 janvier 2027 : consume_game_rate_limit limite summarize-session à 5 appels par 600 s et par identité (valeur lue en base).
src/services/prd4Orchestrator.ts lance un résumé dès que turnIndex - lastSummarizedTurn >= RAG_SUMMARY_EVERY_N_TURNS (4 par défaut). Après
un échec, last_turn n'avance pas : la condition reste vraie et l'appel repart à chaque tour (src/services/sessionMemoryService.ts,
summarizeSessionAsync : aucune pause après un refus, délai de 5 s). Le journal l'écrit : summarize_session_failed.

À faire :
1. Mesurer sur les vrais appels de plus de 20 échanges : refus de quota, délais dépassés, tours vécus avec un résumé en retard, et ce que le
   personnage a réellement perdu (les derniers échanges et la mémoire structurée du Game Master compensent-ils ?). Ne pas supposer la perte.
2. Si la perte est confirmée, comparer : attendre après un refus avant de réessayer ; espacer les résumés ; relever le quota. Choisir la plus
   petite correction qui suffit. Un résumé en retard ne doit jamais bloquer une réplique.
3. Tests, dont un appel simulé de 48 échanges, puis rejeu de vrais appels dont une partie réservée.

Limites : backend par MCP Lovable seulement ; une migration de quota ou un redéploiement s'annonce avant ; réglages en base et base
Caractères Notion inchangés ; préserver PR #24 et les branches étrangères ; aucune donnée de testeur dans le dépôt ; aucun accès au Trousseau.
Validation : tests sous Node 22 (mise exec node@22 --), sans fenêtre visible, relecture par un sous-agent neuf.
Livraison : branche, PR, CI regression-gates verte, garde ship-pr.mjs, main vérifiée et synchronisée. Publication seulement sur accord d'Ulrich.
Clôture : bilan simple, et s'il reste un lot, son prompt précédé de son explication (ce qu'il fait, pourquoi, quand, avant, comment), avec
cette même obligation.
```

# Prompt de reprise — résumé en double, lot 2 : publier et vérifier

**Ce qu'il fait** : publier le jeu depuis Lovable, puis vérifier sur un vrai appel que le résumé n'est plus demandé.
**Pourquoi** : le changement est dans le code, pas encore en ligne. Sans ce lot, rien ne casse : le jeu en ligne continue de demander un résumé inutile.
**Quand** : à la prochaine publication, sans urgence. Elle mettra aussi en ligne tout ce qui attend dans main.
**Avant** : rien à préparer ; coller ce prompt vaut accord de publication. **Comment** : le coller dans un nouveau chat, ou ne rien faire.

```text
Ava Proto 1, /Users/ulrich/CodeProjects/memoways/ava-proto1, partir de main à jour. Lis AGENTS.md, CLAUDE.md, docs/etat_courant.md et
docs/constat_resume_en_double_20270102.md.

Objectif : publier main depuis Lovable (accord d'Ulrich donné par ce message), puis vérifier que le résumé de session n'est plus demandé.

À faire :
1. Par MCP Lovable, projet Ava 1265958d-b74e-40f2-917d-182fe05163fc : lire le commit en ligne et le dernier de main. Dire en clair ce que la
   publication met en ligne, puis publier. Attendre la fin de l'opération et vérifier que le commit en ligne est celui de main.
2. Après un appel réel de plus de 8 échanges, joué par Ulrich ou un testeur depuis la publication, lire en base, en lecture seule : aucune ligne
   session_summaries ni erreur summarize_session_failed pour cette partie, aucune section session_summary dans les prompts, aucune réplique
   de secours. Si aucun appel n'existe encore, le dire et s'arrêter là, sans simuler.
3. Mettre à jour docs/etat_courant.md et la tâche Notion Gamilab.

Limites : backend par MCP Lovable seulement ; aucune migration ni redéploiement de fonction ; réglages en base et base Caractères Notion
inchangés ; préserver PR #24 et les branches étrangères ; aucune donnée de testeur dans le dépôt ; aucun accès au Trousseau.
Livraison de la documentation : branche, PR, garde ship-pr.mjs, main vérifiée et synchronisée.
Clôture : bilan simple, et s'il reste un lot, son prompt précédé de son explication (ce qu'il fait, pourquoi, quand, avant, comment), avec
cette même obligation.
```

# Prompt de reprise — résumé en double, lot 2 : vérifier sur un vrai appel

**Publié le 2 janvier 2027** (`a44a5ef5`). Reste la vérification.

**Ce qu'il fait** : lit un vrai appel joué depuis la publication et confirme que le résumé n'est plus demandé.
**Pourquoi** : les tests et le rejeu sont bons, mais aucun vrai appel n'est passé par le nouveau code. Sans ce lot, rien ne casse ; il manque la preuve.
**Quand** : après un appel de plus de 8 échanges. **Avant** : cet appel, par Ulrich ou un testeur, page rechargée.
**Comment** : le coller dans un nouveau chat.

```text
Ava Proto 1, /Users/ulrich/CodeProjects/memoways/ava-proto1, partir de main à jour. Lis AGENTS.md, CLAUDE.md, docs/etat_courant.md et
docs/constat_resume_en_double_20270102.md.

État : le retrait du résumé (PR 652) est en ligne depuis le 2 janvier 2027, vers 11:48 UTC, commit a44a5ef5.

Objectif : vérifier sur un vrai appel que le résumé de session n'est plus demandé.

À faire :
1. Par MCP Lovable, projet Ava 1265958d-b74e-40f2-917d-182fe05163fc, en lecture seule : trouver les appels de plus de 8 échanges joués après la
   publication avec une page rechargée. S'il n'y en a aucun, le dire et s'arrêter là, sans simuler.
2. Pour ces appels : aucune ligne session_summaries, aucune erreur summarize_session_failed, aucune section session_summary dans les prompts,
   aucune réplique de secours. Une page ouverte avant la publication peut encore demander un résumé : l'écarter et le dire.
3. Mettre à jour docs/etat_courant.md et la tâche Notion Gamilab « faire chacun un long appel ».

Limites : aucune écriture en base, migration, redéploiement ni réglage ; base Caractères Notion en lecture seule ; préserver PR #24 et les
branches étrangères ; aucune donnée de testeur dans le dépôt ; aucun accès au Trousseau.
Livraison de la documentation : branche, PR, CI regression-gates verte, garde ship-pr.mjs, main vérifiée et synchronisée.
Clôture : bilan simple, et s'il reste un lot, son prompt précédé de son explication (ce qu'il fait, pourquoi, quand, avant, comment), avec
cette même obligation.
```

# Prompt de reprise — résumé en double, lot 1

**Fait le 2 janvier 2027** : [constat](constat_resume_en_double_20270102.md). Ne pas relancer.

**Ce qu'il fait** : ne plus demander ni envoyer le résumé de session tant que le personnage reçoit déjà tout l'appel mot pour mot.
**Pourquoi** : ce résumé répète des paroles déjà envoyées. Sans ce lot, rien ne casse : on garde des appels de modèle inutiles et des refus
dans le journal.
**Quand** : facultatif, sans urgence. **Avant** : décider qu'on veut l'enlever. **Comment** : le coller dans un nouveau chat, ou ne rien faire.

```text
Ava Proto 1, /Users/ulrich/CodeProjects/memoways/ava-proto1, partir de main à jour. Lis AGENTS.md, CLAUDE.md, docs/etat_courant.md et
docs/constat_memoire_longs_appels_20270102.md.

Objectif : ne plus demander ni envoyer le résumé de session quand l'historique envoyé au personnage est complet.
État vérifié le 2 janvier 2027 : sur 34 appels de plus de 20 échanges (1 037 répliques), aucune parole n'est absente de l'historique envoyé
(borne 24 000 caractères, plus long historique 11 963). Le résumé (~700 caractères) est tiré des mêmes paroles. Il se fige en plus
quand le joueur change de personnage (tour compté sur tout l'appel, paroles comptées par personnage).

À faire :
1. Dans src/services/prd4Orchestrator.ts : en optimized_v3, ni demande ni envoi du résumé tant que selectOptimizedConversation garde tout
   l'historique. S'il le coupe, le résumé revient, et il doit alors couvrir les paroles coupées, aussi pour un second personnage.
2. Comparer sur de vrais appels rejoués, dont une partie réservée : réponses sur un fait du début et du milieu, longueur, répétitions. Critère
   fixé avant : aucune baisse du rappel. Sinon, garder le résumé et le dire. Annoncer le coût du rejeu avant de le lancer.
3. Tests : appel court, appel de 48 échanges, historique au-delà de 24 000 caractères, deux personnages.

Limites : backend par MCP Lovable seulement ; aucune migration ni redéploiement ; réglages en base et base Caractères Notion inchangés ;
préserver PR #24 et les branches étrangères ; aucune donnée de testeur dans le dépôt ; aucun accès au Trousseau.
Validation : tests sous Node 22 (mise exec node@22 --), sans fenêtre visible, relecture par un sous-agent neuf.
Livraison : branche, PR, CI regression-gates verte, garde ship-pr.mjs, main vérifiée et synchronisée. Publication seulement sur accord d'Ulrich.
Clôture : bilan simple, et s'il reste un lot, son prompt précédé de son explication (ce qu'il fait, pourquoi, quand, avant, comment), avec
cette même obligation.
```

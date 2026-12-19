# Étalonnage du juge du naturel

- Date : 2026-12-19 · juge `anthropic/claude-sonnet-5.5` · consigne `2026-12-19.2` · 2 passages · coût 0.27 $.
- Seuils fixés avant la mesure : aucun accord perdu, au moins un écart corrigé, film au moins 1 point au-dessus de la moyenne des appels et au-dessus du meilleur.
- Témoin humain : dialogues du film dits par Max et par Emma, transcriptions vérifiées lues en base, texte non recopié ici (dépôt public).

**Juge pas encore fiable** : 9 accords sur 10, gagnés : 10 ; film 2,5, appels 2,5 (meilleur 3,2) ; séparation insuffisante.

| Réplique | Ulrich | Juge | Passages « bon » | Motif du juge |
|---|---|---|---|---|
| 1 | bon | bon | 2/2 | Brève méfiance naturelle, question de vrai parent |
| 2 | mauvais | mauvais | 0/2 | Réflexion écrite, analyse de soi, ton de machine |
| 3 | bon | bon | 2/2 | Court, hésitant, dit à propos. |
| 4 | mauvais | mauvais | 0/2 | Tout énuméré sans accroc, trop complet et ordonné. |
| 5 | bon | mauvais | 0/2 | Trop ordonné et littéraire, mais bute à la fin |
| 6 | mauvais | mauvais | 0/2 | Introspection travaillée, « Je sais pas » contredit par le style |
| 7 | bon | bon | 2/2 | Réponse simple, nuancée, naturelle à une question directe |
| 8 | bon | bon | 2/2 | Se défend, hésite, finit sur une question naturelle |
| 9 | bon | bon | 2/2 | Bref, concret, détail du fusil pris par Léo. |
| 10 | bon | bon | 2/2 | Hésitation à propos, détail concret : Emma dans la cuisine. |

| Texte | Personnage | Répliques | Sonne humain | Surprend | Point de vue | Moyenne |
|---|---|---|---|---|---|---|
| `c65b7710` | Max | 8 | 3,0 | 1,5 | 2,0 | 2,2 |
| `c65b7710` | Emma | 14 | 2,5 | 2,0 | 2,8 | 2,4 |
| `c53cee99` | Max | 13 | 3,0 | 2,5 | 2,5 | 2,7 |
| `c53cee99` | Emma | 17 | 3,0 | 2,5 | 3,5 | 3,0 |
| `a09519cf` | Max | 5 | 2,5 | 2,5 | 2,5 | 2,5 |
| `a09519cf` | Emma | 9 | 2,5 | 2,8 | 2,8 | 2,7 |
| `3146f3d3` | Max | 5 | 3,0 | 3,0 | 3,0 | 3,0 |
| `3146f3d3` | Emma | 5 | 3,5 | 3,0 | 3,0 | 3,2 |
| `8ce352f4` | Max | 6 | 3,0 | 2,5 | 2,8 | 2,8 |
| `8ce352f4` | Emma | 2 | 2,5 | 2,0 | 1,5 | 2,0 |
| `dc977f76` | Max | 7 | 2,5 | 2,0 | 2,5 | 2,3 |
| `dc977f76` | Emma | 1 | 2,5 | 1,5 | 1,5 | 1,8 |
| `bbfbf228` | Max | 18 | 2,5 | 2,5 | 2,5 | 2,5 |
| `bbfbf228` | Emma | 8 | 2,0 | 2,0 | 2,5 | 2,2 |
| `cbc35fb1` | Max | 26 | 2,5 | 2,3 | 2,8 | 2,5 |
| **film** | Max | 19 | 2,8 | 2,3 | 2,3 | 2,4 |
| **film** | Emma | 14 | 2,5 | 2,5 | 2,8 | 2,6 |

Limite : la consigne a été corrigée d'après ces dix répliques ; les accords montrent qu'elle les respecte, pas qu'elle tiendra sur d'autres.

# Étalonnage du juge du naturel, deux par deux

- Date : 2026-12-19 · juge `anthropic/claude-sonnet-5.5` · consigne `2026-12-19.1` (src/services/naturalnessPairs.ts) · coût 0.16 $.
- Chaque paire est lue deux fois, côtés échangés ; une préférence qui suit le côté compte pour une égalité. Seuils fixés avant la mesure.
- Film : dialogues dits par Max et Emma, lus en base, texte non recopié ici (dépôt public) ; face à des répliques d'Ava de longueur voisine (3,2 mot d'écart moyen).

**Juge pas encore fiable**.

| Épreuve | Paires | Gagnées / égales / perdues | Taux | Intervalle à 95 % | Seuil |
|---|---|---|---|---|---|
| Répliques « bon » d'Ulrich contre ses « mauvais » | 21 | 19 / 0 / 2 | **90 %** | 71 % à 97 % | 80 % |
| Film contre vrais appels, même longueur | 22 | 13 / 4 / 5 | **68 %** | 47 % à 84 % | 70 % |

Préférence qui suivait le côté : 4 paires sur 43.

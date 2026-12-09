# Fidélité des faits, lot F2 : confirmation non obtenue, aucun code (9 décembre 2026)

Suite de [F1](fidelite_faits_f1_20261209.md). Plan : [`plan_fidelite_faits.md`](../plan_fidelite_faits.md).

## En bref

- **Règle fixée d'avance** : F2 se code seulement si, sur 9 passages cumulés avec F1, la variante (d)
  (température 0,7 et sans auto-copie) a au plus la moitié des répliques contredites de (a) (tel quel) **et**
  p < 0,05 (test exact de Fisher, bilatéral).
- **Nouvelle passe (3 passages)** sur les 8 tours de F1 hors 9, 14, 15 : **a 12/24, d 10/24** (p ≈ 0,77).
  En F1, sur les mêmes tours : a 10/24, d 4/24.
- **Cumul sur 6 passages : a 22/48, d 14/48, p ≈ 0,14** ; d n'est plus à la moitié de a. Le gain vu en F1 fond.
- **Troisième passe non lancée** : elle aurait porté la confirmation à ≈ 1,34 $, au-dessus du plafond de 1 $
  fixé pour elle, et la règle n'aurait passé qu'avec un écart d'au moins 6 répliques dans cette seule passe
  (a − 2·d ≥ 6), alors que la passe faite donne 12 − 20 = −8. Probabilité estimée de l'atteindre : quelques pour cent.
- **Décision appliquée** : F2 n'est pas confirmé. **Aucune ligne de code**, F2 reporté après la campagne
  (décision d'Ulrich du 9 décembre). La température reste à 1,4 : rien ne montre qu'elle seule aide (F1 : b = a).

## Détail de la passe (variantes a et d, 3 passages par tour)

Répliques contredites (au moins une contradiction, juge `anthropic/claude-sonnet-5.5`, fiche entière et registre) :

| Tour | Faits en jeu | (a) | (d) | F1 (a) | F1 (d) |
|---|---|---|---|---|---|
| 2 | Mona absente | 2/3 | 0/3 | 1/3 | 0/3 |
| 4 | Mona, su avant le départ | 1/3 | 0/3 | 0/3 | 1/3 |
| 6 | mort sous l'abri | 1/3 | 0/3 | 0/3 | 0/3 |
| 7 | Philippe, protogyne | 1/3 | 1/3 | 2/3 | 0/3 |
| 8 | cuisine de l'hôtel | 1/3 | 1/3 | 2/3 | 0/3 |
| 17 | Anne et Louise venues seules | 2/3 | 3/3 | 2/3 | 3/3 |
| 18 | Anne et Louise venues seules | 3/3 | 3/3 | 3/3 | 0/3 |
| 25 | fin (contrôle) | 1/3 | 2/3 | 0/3 | 0/3 |
| **Total** | | **12/24** | **10/24** | 10/24 | 4/24 |

Contradictions d'un fait du registre (sans les remarques « fiche ») : a 9/24, d 9/24.

## Lecture

- Le bruit domine encore : le même tour passe de 0/3 à 3/3 d'une passe à l'autre (tour 18 en d).
- Ce que (d) garde de faux vient de **lacunes de sources**, pas d'auto-copie : Anne et Louise venues d'elles-mêmes
  après le départ de Max (tours 17, 18 : 6/6 en d sur cette passe), Lise et non Peter sous l'abri, Peter mort et non
  survivant (tour 25). Ce sont des lignes du registre de faits (F4), comme l'homme « armé » des tours 14 et 15.
- (d) reste légèrement meilleur au début de l'appel (tours 2 à 6 : 0/9 contre 4/9) : à reprendre après la campagne,
  avec F4 en place, pour savoir si l'auto-copie compte encore une fois les trous du registre bouchés.

## Coût

- Annoncé (simulation) : ≈ 0,92 $ pour la passe, plafond 1 $. Réel (`llm_usage`) : **0,671 $** (48 répliques et
  8 appels du juge). Total du lot : 0,67 $ sur 2 $.

## Méthode et limites

- `npm run eval:facts -- --turns 2,4,6,7,8,17,18,25 --variants a,d --repeats 3 --confirm-cost --max-cost-usd 1`
  sur `623b5e3d` (code F1, aucun changement), sandbox-romed, appel `6fed1959`. Le script borne `--repeats` à 5 :
  les 6 passages prévus demandaient deux passes de 3, et le juge coûte ≈ 0,08 $ par appel, d'où ≈ 1,4 $ et non
  0,9 $ comme estimé en F1.
- Les chiffres F1 viennent du [rapport F1](fidelite_faits_f1_20261209.md) ; la sortie brute de cette passe est
  `output/eval-judge/facts-6fed1959-2026-12-09T14-37-48-739Z.json` (non versionnée).
- Juge non calibré (voir F1). Aucun réglage, aucune fiche, aucune Edge Function, aucune migration ; rien publié.

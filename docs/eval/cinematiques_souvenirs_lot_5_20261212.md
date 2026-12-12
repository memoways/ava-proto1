# Cinématiques-souvenirs, lot 5 : départ avant le délai, écart pendant un récit (12 décembre 2026)

## Appel d'Ulrich (sandbox-ulrich, MEMORY_LINK et PRELOAD allumés, session 3e99cccb, Max, 12 tours)

| Tour | Choix | Préparée ? | Résultat |
|---|---|---|---|
| 1 | — | — | avant le premier tour permis |
| 2 | Max avec son fusil | non | montrée, 2 319 ms, note 5 |
| 3, 4 | — | — | écart de 3 tours |
| 5 | Max regarde le mort | non | **perdue : pas prête en 2,5 s** |
| 6 | Max s'effondre fin du film (souvenir J-1.15) | oui, 91 s avant | **perdue** |
| 7 | Max, Emma et Leo suspendus, tension | en cours | **perdue** |
| 8 | Max pense avec Emma | non | **perdue** |
| 9 | Max et Emma lueur de bougie | oui, 29 s avant | **perdue** ; « il en manque une » d'Ulrich |
| 10 | Max regarde le mort | (chargée au tour 5) | montrée en 544 ms, note 5 |
| 11, 12 | — | — | écart de 3 tours |

Cause : après la première cinématique, le lecteur attend 4 s d'image en réserve (jusqu'à 4 s) ; la présentation
« pendant la réponse » abandonne à 2,5 s. Correction : le lecteur part 0,7 s avant le délai avec ce qu'il a.
Non mesurée en appel réel (non publiée).

## Banc de rejeu (corpus reconstruit : 103 tours, 8 sessions, 27 retours ; 2 passages ; gpt-5.6-luna)

| Mesure (chaîne complète) | `--rules souvenirs` | `--rules souvenirs,recit` |
|---|---|---|
| Cinématiques montrées | 91 / 204 (45 %) | **103 / 204 (50 %)** |
| Tours bloqués par l'écart | 88 | **70** |
| Tours où le récit continue (écart raccourci) | — | 29 |
| « Il en manque une » couverts (n'importe quelle vidéo) | 6 / 14 | **10 / 14** |
| « Il en manque une » nommés couverts | 6 / 8 | 6 / 8 |
| Justesse sur les tours notés | 13 / 18 | 13 / 18 |
| Souvenirs couverts | 26 / 106 | 27 / 106 |
| Lien faible (refusé) | 7 | 13 |
| Vidéos distinctes · part des 3 plus vues | 18 · 45 % | 20 · 43 % |
| Coût | 0,090 $ | 0,090 $ |

Lecture : l'écart raccourci libère 18 tours, dont 12 donnent une cinématique, sans perte de justesse ; les 6 autres
n'ont pas de vidéo assez liée (lien faible). Il ne règle pas l'essentiel de l'appel : 5 pertes sur 7 venaient du
lecteur, que le banc ne simule pas.

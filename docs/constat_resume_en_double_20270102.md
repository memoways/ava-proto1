# Constat — le résumé de session, seulement si l'appel est coupé (2 janvier 2027)

**Décision** : tant que le personnage relit tout l'appel, le résumé n'est plus lu, envoyé ni demandé. Il revient quand l'historique
dépasse 24 000 caractères. Suite du [constat sur les longs appels](constat_memoire_longs_appels_20270102.md).

**En ligne depuis le 2 janvier 2027** (`a44a5ef5`, nouveau code retrouvé dans le site servi). Pas encore vérifié sur un vrai appel.

## Ce qui change dans le jeu (`optimized_v3` seulement)

- **Appel entier envoyé** (tous les appels mesurés) : plus aucun résumé, donc jusqu'à 10 appels de modèle de moins par appel joué.
- **Appel coupé** : à la fin du tour, si le suivant perd des paroles, le résumé est demandé sur les échanges **les plus anciens** non
  résumés, 12 au plus par demande. La suite est demandée 4 échanges avant d'en avoir besoin.
- **Deux personnages** : les tours sont comptés dans la conversation du personnage. Le second n'est plus bloqué après son premier résumé.
- Le réglage « Résumer la conversation tous les » ne sert plus que d'interrupteur (0 = jamais) ; son aide le dit. Valeur en base inchangée.
  Les autres variantes de prompt ne changent pas.

**Limite connue** : la première demande part au moment de la coupe, car rien n'est demandé avant. Si elle est refusée ou si le joueur coupe
la réplique, le plus ancien échange manque jusqu'à la demande suivante, en général un tour. Jamais atteint à ce jour : le plus long
historique fait 11 963 caractères.

## Comparaison sur de vrais appels

`npm run eval:replay:summary-duplicate` : les 14 appels longs les plus récents qui s'y prêtent, sans choix à la main (10 d'étude, 4 réservés depuis
le 29 décembre), Max et Emma. On ajoute à la fin une question sur un fait du début, puis une sur un fait du milieu, et on rejoue un tour
ordinaire. Trois passages avec le résumé gardé en base, trois sans. Un juge note sans savoir lequel est lequel.

**Règle fixée avant** : pas un fait rappelé de moins sans résumé, dans chacun des deux groupes. Un fait est rappelé à la majorité des passages.

| | Étude, avec | Étude, sans | Réservés, avec | Réservés, sans |
| --- | ---: | ---: | ---: | ---: |
| Faits du début | 7/10 | 8/10 | 3/3 | 3/3 |
| Faits du milieu | 7/10 | 8/10 | 4/4 | 4/4 |
| **Faits rappelés** | **14/20** | **16/20** | **7/7** | **7/7** |
| Répliques qui donnent le fait | 45/60 | 47/60 | 21/21 | 20/21 |
| Mots, tour ordinaire (médiane) | 51 | 47 | 30 | 37 |
| Répliques avec une phrase déjà dite, questions de rappel | 0/60 | 4/60 | 3/21 | 2/21 |
| Répliques avec une phrase déjà dite, tour ordinaire | 0/21 | 0/21 | 0/9 | 0/9 |

**Règle respectée : le résumé est retiré.** À lire avec prudence :

- Petit nombre : l'écart de 2 faits vient d'un seul appel et ne prouve pas un gain. La réplique en moins chez les réservés donne le
  fait avec un mot inexact.
- Répétitions : 6 contre 3, toutes sur les questions de rappel ; 7 des 9 sont « Je m'en souviens ». Aucune sur les tours ordinaires.
- Longueur : pas de sens commun (plus court dans l'étude, plus long chez les réservés, sur 9 répliques).
- Un fait sur 28 écarté : sa citation n'était pas mot pour mot dans l'appel. Ava et Léo ne sont pas dans la mesure, ni la production.

Coût réel : 0,21 $ pour trouver les faits et 0,57 $ pour le rejeu, pour 2,45 $ annoncés. Aucune parole de testeur dans le dépôt.

## Tests

Appel court, 48 échanges, plus de 24 000 caractères (avec et sans refus du quota), deux personnages, voix en flux entendue ou coupée, résumé
arrivé pendant le tour. Trois pannes introduites exprès font échouer ces tests.

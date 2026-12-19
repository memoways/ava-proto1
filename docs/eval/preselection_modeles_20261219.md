# Présélection des modèles pour la parole de Max et Emma (lot 2)

19 décembre 2026 · `sandbox-ulrich` · aucun réglage d'Ava modifié · [plan](../plan_comparatif_modeles_personnages.md)

**Deux finalistes : DeepSeek V4.1 Flash et GPT-6.2 Sol, face à Luna (témoin).** Haiku 5.5 plaît autant, mais laisse parfois passer des
données techniques dans la parole : éliminé en l'état, à revérifier au début du lot 3. Aucun modèle n'est encore « meilleur que
Luna » : le juge n'a pas passé tout son contrôle. La lecture d'Ulrich tranchera.

## Les modèles restants

| | Luna (témoin) | DeepSeek V4.1 Flash | GPT-6.2 Sol | Haiku 5.5 (éliminé) |
|---|---|---|---|---|
| **Qualité** (44 réponses) | | | | |
| Préféré à Luna par le juge | – | 68 % | 67 % | 71 % |
| Répond à la question (sur 2) | 1,91 | 1,68 | 1,80 | 1,74 |
| Réponses avec un fait signalé par le juge | 8 sur 44 | 12 sur 44 | 15 sur 44 | 8 sur 42 |
| Réponses avec une formule « IA » | 27 sur 44 | 26 sur 44 | 25 sur 44 | 28 sur 42 |
| Se répète d'une question à l'autre | 6 sur 44 | 5 sur 44 | **13 sur 44** | 6 sur 42 |
| **Vitesse** (30 réponses) | | | | |
| Première phrase, médiane | 1,08 s | 1,07 s | 1,26 s | 1,23 s |
| Première phrase, 9 fois sur 10 sous | 1,20 s | **1,83 s** | 1,44 s | 1,62 s |
| **Format** : réponses propres, les deux mesures | 74 sur 74 | 74 sur 74 | 74 sur 74 | **71 sur 74 (95,9 %)** |
| **Prix** d'une réponse | 0,0016 $ | 0,0006 $ | **0,0144 $ (9 fois Luna)** | 0,0030 $ |

- **DeepSeek** : aussi rapide que Luna en médiane et le moins cher, mais irrégulier : 1,58 s, 1,15 s puis 0,87 s de médiane aux trois
  passages, sept hébergeurs différents. Il répond un peu moins bien à la question posée.
- **GPT-6.2 Sol** : phrases plus simples, vitesse stable. Points faibles : prix, redites d'une question à l'autre, et il enchaîne sur un
  récit quand la phrase du joueur est incompréhensible (« Poklopa »), au lieu de faire répéter.
- **Formules « IA »** : aucun modèle n'en a nettement moins que Luna. C'est un indice que les consignes y sont pour beaucoup (lot 5).

## Éliminés

Règle fixée avant la mesure : première phrase médiane au-delà de 1,3 s, moins de 97 % de réponses au bon format, ou réponses vides.

| Modèle | 1re phrase, médiane | Réponses vides | Motif |
|---|---|---|---|
| Haiku 5.5 | 1,23 s | 0 sur 30 | Format : 29 sur 30 puis 42 sur 44 ; en jeu, ces réponses sont remplacées par une phrase de secours |
| Gemini Helium | 1,42 s | 0 sur 30 | Trop lent, de peu |
| Muse Glimmer 1.5 | 1,57 s | 0 sur 30 | Trop lent |
| Mistral 5 Nano | 2,53 s | 11 sur 30 | Lent, et muet une fois sur trois : sa réflexion mange les 700 jetons |
| Gemini 3.7 Flash | 3,25 s | 0 sur 30 | Trop lent |
| Mistral 5 Flash | 4,22 s | 3 sur 30 | Lent, parfois muet |
| Mistral Large 4 | 9,44 s (1 réponse) | 29 sur 30 | Muet |

Mistral est mesuré avec notre plafond de 700 jetons, réflexion comprise, et sans aucun réglage de tirage. Un plafond plus haut lui rendrait
la parole, pas la vitesse.

## Ce que vaut le juge

- **Notes sur 5 : abandonnées.** La nouvelle consigne est d'accord avec Ulrich sur 9 répliques sur 10 (les 8 accords gardés, la 10
  gagnée), mais elle donne 2,5 au film et 2,5 aux vrais appels. [Détail](etalonnage_juge_naturel_20261219.md)
- **Deux par deux : proche du but, pas atteint.** Il retrouve les choix d'Ulrich dans 90 % des paires (seuil 80 %), mais ne préfère le
  film que dans 68 % (seuil 70 %). Seuil non déplacé. [Détail](etalonnage_juge_naturel_paires_20261219.md)
- Ses préférences sont donc un **indice** : elles n'ont éliminé personne.

## Limites

- La consigne a été corrigée d'après les dix mêmes répliques qui la contrôlent : ce n'est pas une confirmation indépendante.
- 22 questions jouées deux fois : 44 paires, pas 44 cas indépendants. 68, 67 et 71 % ne se départagent pas.
- Les débuts d'appel rejoués ont été écrits par Luna, ce qui peut jouer pour ou contre elle.
- « Fait signalé » n'est pas « fait faux » : ce juge ne voit que les souvenirs envoyés, pas la fiche. Il signale par exemple que Léo a tiré
  sur Karine. Seul l'écart avec Luna compte ; le vrai contrôle des faits vient au lot 3.
- Une réponse à la fois : la répétition sur une conversation entière n'est pas mesurée ici.
- Vitesse mesurée sans autre banc, mais sur un ordinateur chargé par ses applications ouvertes.
- Un premier passage de qualité (1,22 $) a été jeté : l'attente sous notre limite de débit comptait dans le temps du personnage. Corrigé
  dans le banc (`bookCharacterTurn`), refait en entier, aucun délai dépassé.

Dépense du lot : environ 6,15 $ sur 10 $ ; chantier : environ 6,60 $ sur 30 $.

## Refaire

`npm run eval:llm-latency -- --prompts @F --candidates …` · `npm run eval:bench -- --candidate ID --repeats 2` ·
`npm run eval:speech-quality -- --reference LUNA.json --runs A.json,B.json`. Sorties brutes dans `output/eval-judge/` (hors git).

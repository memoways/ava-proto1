# Comparatif des modèles pour la parole de Max et Emma (lot 3)

19 décembre 2026 · `sandbox-ulrich` · aucun réglage d'Ava modifié · [plan](../plan_comparatif_modeles_personnages.md) · suite de la
[présélection](preselection_modeles_20261219.md)

## Recommandation

**Garder Luna pour l'instant et travailler les consignes avant de changer de modèle.** À l'aveugle, Ulrich ne départage pas les trois :
sur 39 réponses, 7 sont bien dites, 18 moyennes, 14 mauvaises, et les totaux par modèle sont presque égaux. Changer de modèle ne
réglerait donc pas le défaut ressenti.

- **DeepSeek V4.1 Flash, température 1,0** : le remplaçant à garder sous la main. Même qualité à la lecture, plus rapide, deux fois et
  demie moins cher, presque aucune redite. À ne pas activer avant d'avoir réglé l'en-tête manquant (plus bas).
- **GPT-6.2 Sol** : pas retenu. Il a le plus de réponses bien dites (4) et le plus de mauvaises (6), il est le plus lent, se répète le
  plus et coûte sept fois Luna.

## Tableau

| | Luna (en place) | DeepSeek 1,0 (Fireworks) | GPT-6.2 Sol |
|---|---|---|---|
| **Lecture à l'aveugle d'Ulrich** (13 réponses) | | | |
| Bien dites / moyennes / mauvaises | 1 / 8 / 4 | 2 / 7 / 4 | 4 / 3 / 6 |
| Face à Luna : mieux / moins bien / pareil | – | 4 / 3 / 6 | 5 / 6 / 2 |
| **Faits**, après relecture (108 répliques) | | | |
| Répliques qui contredisent l'histoire | 7 | 7 | 4 |
| Répliques qui ajoutent un fait | 1 | 4 | 0 |
| **Variété en conversation** (108 répliques) | | | |
| Redit cinq mots de suite | 3 sur 102 | 1 sur 102 | **12 sur 102** |
| Même début que la réplique d'avant | 6 sur 102 | 0 sur 102 | 3 sur 102 |
| Réplique avec une formule « IA » | 63 % | 52 % | 44 % |
| Mots différents d'un passage à l'autre | 66 % | 68 % | 64 % |
| **Vitesse en conversation**, réponse entière | | | |
| Médiane / 9 fois sur 10 sous | 1,37 / 2,04 s | **1,01 / 1,30 s** | 1,92 / 2,49 s |
| **Prix** d'un tour, Game Master compris | 0,0067 $ | **0,0027 $** | 0,0459 $ |
| En-tête privé présent | 63 sur 108 | **7 sur 108** | 108 sur 108 |
| Indice : préféré à Luna par le juge | – | 79 % (68 à 87) | 69 % (58 à 79) |

Conversations : deux appels de 18 tours (Max, film non vu ; Emma, film vu), trois passages par modèle. Le temps est celui de la réponse
entière ; la première phrase a été mesurée à la présélection.

## Ce que dit la lecture

- **Égalité.** Les écarts de 4 contre 3 et 5 contre 6 ne séparent rien avec 13 questions. Un petit avantage resterait invisible.
- **Le juge automatique s'est trompé d'ampleur** : il préférait nettement DeepSeek et Sol à Luna, Ulrich non. Il reste un indice.
- Sol est inégal : 3 bien dites sur 7 pour Max, 4 mauvaises sur 6 pour Emma.
- Hypothèse à vérifier au lot 4, d'après la lecture des textes : les réponses bien dites sont concrètes et répondent à la question ; les
  mauvaises expliquent le sentiment, tournent autour ou ramènent à la porte d'Ava.
- Les 39 réponses et leurs notes : [lecture à l'aveugle](lecture_aveugle_20261219.json).

## Faits : personne ne sort

Règle fixée avant la mesure : dehors si les contradictions dépassent celles de Luna de plus de 5 points, ou les inventions de plus de
10 points. Le premier contrôle, qui ne lisait que la fiche, a signalé 130 phrases. Relues sans le nom du modèle avec tous les souvenirs,
**106 étaient justes**. Cette relecture est faite par un agent, pas par Ulrich.

Fautes restantes les plus fréquentes : Emma dite devant la porte d'Ava alors qu'elle est dans la cuisine (quatre fois chez Sol, deux chez
DeepSeek) ; Peter retrouvé « deux jours plus tard » au lieu du lendemain (Luna et DeepSeek) ; Mona restée chez son grand-père (Luna).

## Réglages de DeepSeek

Même question posée cinq fois, huit questions, réglages joués en alternance :

| | Luna | Sol | DeepSeek 0,7 | DeepSeek 1,0 | DeepSeek 1,3 |
|---|---|---|---|---|---|
| Mots différents entre deux réponses | 60 % | 48 % | 53 % | **65 %** | 66 % |
| Même début (sur 80 comparaisons) | 40 | 33 | 44 | **22** | 23 |

1,0 et 1,3 font jeu égal ; règle fixée d'avance : la plus basse. Pénalités de répétition non essayées, la température suffisait.
Hébergeur : Fireworks, le plus rapide des six mesurés (0,87 s de médiane sur 12 réponses).

## L'en-tête manquant

Chaque réponse doit commencer par un court en-tête privé qui donne l'état de la voix. En conversation, DeepSeek l'oublie presque
toujours, et **Luna, en place aujourd'hui, dans 45 répliques sur 108**. Les réponses isolées de la présélection ne le montraient pas. Le
texte parlé reste intact, mais la voix doit attendre la réponse entière et l'état est perdu. Cause probable, non prouvée : le modèle
imite ses répliques précédentes, qui n'ont plus d'en-tête. Non vérifié sur de vrais appels.

Le seuil de 97 % de réponses propres n'a pas été appliqué à ce défaut : il aurait éliminé Luna aussi.

## Haiku 5.5

110 réponses sans couper sa réflexion : 73 acceptées (66 %) pour 97 % demandés. La réflexion mange le plafond de 700 jetons et porte la
réponse à 3,6 s environ. Éliminé définitivement.

## Limites

- 13 questions, un lecteur, des textes lus et non entendus. Le premier écran demandait « la plus vraie » ; corrigé après un clic,
  la lecture a été refaite depuis le début.
- Trois passages des deux mêmes appels : 108 répliques, pas 108 cas indépendants.
- Les répliques du joueur sont écrites d'avance : elles ne réagissent pas à ce que dit le personnage.

Dépense du lot : environ 11,7 $ sur 13 $ ; chantier : environ 18,3 $ sur 30 $.

## Refaire

`npm run eval:finalists -- --mode replies|calls|facts|verify|pairs|report|blind` (simulation par défaut). Scripts du joueur :
[conversations](conversations_finalistes_v1.json). Sorties brutes dans `output/eval-judge/` (hors git).

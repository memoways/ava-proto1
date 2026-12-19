# Consignes de parole de Max et Emma : essai et lecture à l'aveugle (lot 4)

19 décembre 2026 · `sandbox-ulrich` · aucun réglage d'Ava ni aucune fiche modifiés · [plan](../plan_comparatif_modeles_personnages.md) ·
suite du [comparatif des modèles](comparatif_modeles_20261219.md)

## Résultat

**Les nouvelles consignes perdent. Ne rien coller dans Notion.** Elles corrigeaient ce qu'un agent croyait être le défaut ; Ulrich juge
leurs réponses moins bonnes que celles d'aujourd'hui.

| Lecture d'Ulrich | Bien dites | Moyennes | Mauvaises |
|---|---|---|---|
| **Consignes d'aujourd'hui** (21 notées) | 2 | 11 | 8 |
| **Consignes d'essai** (22 notées) | 2 | 7 | **13** |
| Luna, aujourd'hui / essai | 1 / 1 | 5 / 4 | 4 / 6 |
| DeepSeek 1,0, aujourd'hui / essai | 1 / 1 | 6 / 3 | 4 / 7 |

Règle fixée avant la lecture : le texte gagne si les mauvaises baissent d'un tiers au moins et si les bien dites ne baissent pas. Les
mauvaises montent, sur les deux modèles. Une réponse (Luna, aujourd'hui) est restée sans note : aucune note possible ne change le verdict.
Avec 11 questions, l'essai ne prouve pas que ces consignes nuisent ; il montre qu'elles n'aident pas.

## Ce que l'agent avait cru voir dans les 39 réponses du lot 3

| Constat | Mauvaises | Bien dites | Consigne en cause |
|---|---|---|---|
| Finit sur un sujet non demandé (la porte d'Ava, Mona) | 5 sur 14 | 0 sur 7 | Fiche (Notion), « Dynamique de la conversation » : revenir aux choses concrètes quand on ne sait plus quoi dire ; code, `responseHook.ts` : « ce qui te travaille peut remonter » |
| Annonce qu'il ou elle n'y arrive pas, ou explique son sentiment | 5 sur 14 | non compté | Fiche, « Manière de parler » ; ouverture d'appel (Admin) |
| Suite de phrases de trois mots | 3 sur 14 | 1 sur 7 | Fiche, « Dynamique de la conversation » : raconter en fragments |

Constats faits en connaissant les notes, sur peu de réponses. Les repérages automatiques par mots séparaient déjà mal les bonnes des
mauvaises : c'était un avertissement.

## Ce qui a été essayé

1. **Répondre, puis s'arrêter** : ne parler d'Ava, de Mona ou de l'autre parent que si la question y touche.
2. **Dire une chose précise** au lieu d'annoncer qu'on n'y arrive pas, une fois par appel au plus.
3. **Raconter en phrases parlées qui se tiennent**, le fait d'abord, au lieu de fragments.

Une version ajoutait deux changements dans le code (`responseIntentStream.ts`, `responseHook.ts`) : aucun gain visible à l'essai, écartée
avant la lecture.

Les consignes ont été suivies, mais le résultat n'a pas plu :

| 96 réponses par version, conversations neuves | Aujourd'hui | Essai |
|---|---|---|
| Aveu d'impuissance (repéré par mots) | 25 % | 14 % |
| Sujet non demandé (repéré par mots) | 22 % | 12 % |
| Mots par réponse, Luna / DeepSeek | 35 / 28 | 34 / 25 |
| Contredit l'histoire, après relecture | 10 sur 95 | 6 sur 96 |

Les 52 phrases signalées par le contrôle des faits ont été relues par un agent avec les souvenirs, sans le nom des versions.

## Ce que cela apprend

- **Réduire les tics ne rend pas la parole meilleure.** Les réponses d'essai sont plus sèches : elles rendent compte, elles ne vivent pas.
- **Le socle ne bouge pas.** Consignes d'aujourd'hui, Luna et DeepSeek : 8 mauvaises sur 26 au lot 3, 8 sur 21 ici. Ni le modèle ni ces
  retouches ne règlent le défaut.
- Piste, observée après coup : ici, les 4 réponses bien dites répondent toutes à une question personnelle (« Ça vous fait quoi ? »,
  « Que voudriez-vous dire à Emma ? ») ; aucune sur les 23 notées à une question de fait. Le lot 3 ne le confirme pas nettement : deux de
  ses bien dites racontent un fait.
- **Un agent ne devine pas ce qui est bien dit.** Suite proposée : partir de répliques dites ou réécrites par Ulrich, pas de nouvelles
  règles.

## Limites

- Un lecteur, 11 questions fixées d'avance, textes lus et non entendus, un passage par version.
- Les trois changements ont été essayés ensemble : on ne sait pas lequel a nui.
- Les répliques du joueur sont écrites d'avance : elles ne réagissent pas à ce que dit le personnage.
- L'en-tête privé manque encore : Luna 18 fois sur 48 aujourd'hui, 16 avec l'essai ; DeepSeek 41 et 42 fois sur 48.

Dépense du lot : environ 3,5 $ sur 6 $ ; chantier : environ 21,8 $ sur 30 $.

## Refaire

`npm run eval:finalists -- --mode calls --conversations docs/eval/conversations_consignes_v1.json --texts FICHIER --arms "luna-latency;luna-latency@texts=NOM"`
(simulation par défaut). `FICHIER` : `{"NOM": {"max": [{"from": "passage exact", "to": "remplacement"}], "emma": […]}}`. Le banc s'arrête
si un passage est absent ou présent deux fois. [44 réponses et leurs notes](lecture_aveugle_consignes_20261219.json) ·
[conversations](conversations_consignes_v1.json).

# Fidélité des faits, lot F1 : résultats et recommandation (9 décembre 2026)

Appel rejoué : `6fed1959` (sandbox-romed, Max, film non vu, 27 tours), signalé par Romed dans la tâche Notion
« Debugs suite tests Romed ». Registre : [`faits_romed_20261208.json`](faits_romed_20261208.json) (18 questions,
30 citations vérifiées mot pour mot par `npm run eval:facts -- --check`). Détail tour par tour et répliques :
[rapport généré](fidelite_faits_f1_20261209_rejeu.md). Plan : [`plan_fidelite_faits.md`](../plan_fidelite_faits.md).

## En bref

- **L'appel de Romed se reproduit** : le juge relève une contradiction dans les 11 répliques d'origine rejouées
  (9 sur 9 sur les tours fautifs de Romed ; le tour 25, qu'il jugeait juste, n'a qu'une remarque sur l'ordre des
  événements).
- **Aucune variante seule ne gagne** : tel quel 58 % de répliques contredites, température 0,7 seule 58 %, sans
  auto-copie seule 61 %.
- **Seule la combinaison bouge** : température 0,7 **et** sans auto-copie, 39 % sur tous les tours, et hors des
  trois tours perdus d'avance 4 sur 24 contre 10 sur 24 tel quel. **Ce n'est pas une preuve** : 3 passages par
  tour, test exact de Fisher p ≈ 0,11.
- **Trois tours échouent dans toutes les variantes, 12 sur 12** (tours 9, 14, 15) : ni F2 ni F3 ne les corrigent.
  Leurs causes sont ailleurs (voir plus bas) : c'est le registre (F4) et l'historique qui comptent.

## Méthode

- 11 tours rejoués (2, 4, 6, 7, 8, 9, 14, 15, 17, 18, 25), 4 variantes × 3 passages = 132 répliques, plus la
  réplique d'origine de chaque tour. Une réplique par tour, l'historique restant celui de l'appel (y compris les
  répliques fautives d'origine).
- Variantes par `evaluationOverrides`, actives seulement sans session ; **aucun réglage changé** :
  - (a) tel quel : souvenirs figés de l'appel, température de l'environnement 1,4 ;
  - (b) température 0,7 ;
  - (c) sans auto-copie : mémoire sans « Déjà révélé » ni dernier échange ni éléments venus du personnage, sans
    résumé de session, sans « Déjà dit par toi », recherche de souvenirs sur les messages du joueur seuls ;
  - (d) b et c ensemble.
- Juge `anthropic/claude-sonnet-5.5`, température 0, **fiche entière** + registre, répliques anonymes et mélangées
  (origine comprise), au plus 7 par appel. Il distingue contradiction (un fait du registre ou de la fiche nié) et
  invention (ajout que rien ne soutient).

## Contradictions par variante

Répliques contredites (au moins une contradiction) :

| Tour | Faits en jeu | origine | (a) | (b) 0,7 | (c) sans copie | (d) les deux |
|---|---|---|---|---|---|---|
| 2 | Mona absente | 1/1 | 1/3 | 1/3 | 1/3 | 0/3 |
| 4 | Mona, su avant le départ | 1/1 | 0/3 | 0/3 | 1/3 | 1/3 |
| 6 | mort sous l'abri | 1/1 | 0/3 | 1/3 | 1/3 | 0/3 |
| 7 | Philippe, protogyne | 1/1 | 2/3 | 1/3 | 1/3 | 0/3 |
| 8 | cuisine de l'hôtel | 1/1 | 2/3 | 2/3 | 1/3 | 0/3 |
| 9 | cuisine de l'hôtel | 1/1 | 3/3 | 3/3 | 3/3 | 3/3 |
| 14 | faux Peter armé, pourquoi attaché | 1/1 | 3/3 | 3/3 | 3/3 | 3/3 |
| 15 | faux Peter armé | 1/1 | 3/3 | 3/3 | 3/3 | 3/3 |
| 17 | Anne et Louise venues seules | 1/1 | 2/3 | 1/3 | 1/3 | 3/3 |
| 18 | Anne et Louise venues seules | 1/1 | 3/3 | 3/3 | 2/3 | 0/3 |
| 25 | fin (contrôle) | 1/1 | 0/3 | 1/3 | 3/3 | 0/3 |
| **Total** | | **11/11** | **19/33** | **19/33** | **20/33** | **13/33** |
| Hors 9, 14, 15 | | 8/8 | 10/24 | 10/24 | 11/24 | **4/24** |

Contradictions d'un fait du registre seulement (sans les remarques « fiche ») hors 9, 14, 15 : a 9/24, b 9/24,
c 7/24, d 3/24. Faits les plus contredits : faux Peter armé (a 8, b 9, c 6, d 11 contradictions) et cuisine de
l'hôtel (a 8, b 7, c 4, d 4).

## Lecture

**Le bruit.** Trois passages par tour donnent des écarts d'un tour à l'autre aussi grands que ceux entre
variantes : (d) fait 0/3 au tour 18 mais 3/3 au tour 17 sur le même fait ; (c) fait 3/3 au tour 25, un contrôle
juste chez Romed. Sur l'ensemble, a contre d : p ≈ 0,22 ; hors 9, 14, 15 : p ≈ 0,11 ; a contre c (registre) :
p ≈ 0,76. Les répliques d'origine ont été choisies **parce que** fautives : leur 100 % n'est pas comparable aux
variantes (retour à la moyenne).

**Le juge.** Ses verdicts recoupent les notes de Romed sur les 9 tours fautifs, et ses motifs citent le bon fait
(« Philippe n'était pas dans la cuisine de l'hôtel », « l'homme n'avait aucune arme »). Il reste non calibré : il
range parfois une contradiction en invention (tour 8, « l'homme de la cuisine était une protogyne »), et ses
remarques « fiche » sur l'ordre des événements (tour 25) sont plus sévères que Romed. Lecture humaine conseillée sur
le rapport généré avant toute décision ferme.

**Pourquoi 9, 14 et 15 échouent partout.**
- Tour 9, « Donc, dans la cuisine, il y avait Philippe, c'est ça que tu dis » : la question du joueur **affirme**
  le faux fait, et l'historique récent contient les répliques fautives des tours 7 et 8. Toutes les variantes
  acquiescent. Ni la mémoire ni la température n'y peuvent rien : il faudrait que le personnage sache contredire
  une affirmation du joueur à partir d'un fait écrit (F4).
- Tours 14 et 15, l'homme devant le chalet « armé » : **aucune source ne dit qu'il n'était pas armé**. Le souvenir
  J-3.07 dit seulement qu'Emma le tient en joue, à genoux. Le modèle comble le vide avec un récit plausible (arme,
  désarmement), dans les 24 répliques. C'est exactement la ligne « ce qui n'est **pas** arrivé » prévue par F4.
- Correction du diagnostic du plan : Max a bien tiré sur Philippe, avec Anne, **devant le chalet** (J-1.10,
  « situation_summary ») ; l'erreur est de déplacer ce tir dans la cuisine de l'hôtel. Le souvenir J-2.08
  (cuisine) a été envoyé aux tours 8 à 13, pas 21 à 27.
- Les faux faits entrent dans la mémoire (« Déjà révélé ») dès le tour 7 (« Max confirme que l'homme tué dans la
  cuisine était une protogyne et qu'il s'agissait de Philippe ») ; le résumé de session n'apparaît qu'au tour 25.
  Le rejeu de (c) ne retire pas l'historique récent : en vrai, F2 éviterait la répétition par la mémoire, mais pas
  par l'historique, qui garde ce que le personnage a réellement dit.

## Coût

- Annoncé avant le lancement : ≈ 1,62 $ (11 tours × 4 × 3, plus le juge), plafond 2 $.
- Réel, lu dans `llm_usage` (`llm_as_judge`, sans session, depuis le premier essai) : **1,63 $** — personnage
  0,17 $ (136 répliques), juge 1,46 $ (18 appels). S'y ajoute un appel du juge (nouveau jugement de l'essai du
  tour 8) enregistré à 0 $, ≈ 0,13 $ au tarif observé. **Total ≈ 1,76 $, sous les 2 $.**
- Écarts d'estimation : réplique du personnage dix fois moins chère que prévu, juge plus cher (fiche entière à
  chaque appel). Le passage principal s'est arrêté avant les tours 18 et 25 parce que le coût du juge était compté
  deux fois pour l'arrêt (corrigé : le coût rapporté vient de `llm_usage` seul) ; ces deux tours ont été rejoués à
  part, et le tour 17, dont la réponse du juge dépassait 4 000 jetons, rejugé seul (juge désormais par groupes de
  7 répliques).

## Recommandation

**F2 avant le 11 décembre : non, pas en l'état.** La règle d'Ulrich est « seulement si le banc prouve un gain » ;
couper l'auto-copie seul ne fait rien de mesurable (c ≈ a), et le gain de la combinaison n'est pas prouvé
(p ≈ 0,11). Une confirmation courte peut trancher avant le 11 :

- rejouer **a contre d** seulement, sur les 8 tours hors 9, 14, 15, avec 6 passages de plus (96 répliques + juge),
  coût estimé ≈ 0,9 $ (le juge, fiche entière à chaque appel, en fait l'essentiel) ;
- **règle fixée d'avance** : F2 et F3 passent ensemble si, sur les 9 passages cumulés, d a au plus la moitié des
  répliques contredites de a **et** p < 0,05 ; sinon ils attendent la fin de la campagne.

**Température : 0,7, et seulement avec F2.** Seule, 0,7 ne change rien (19/33 comme 1,4). Aucune autre valeur n'a
été testée ; Romed doit confirmer à l'écoute que Max ne devient pas plat.

**F4 (registre) est le levier des pires erreurs**, indépendamment de F2 et F3 : ajouter « il n'était pas armé, Max
ne l'a pas désarmé », « Philippe n'était pas dans la cuisine de l'hôtel », « Anne et Louise sont venues seules ».
Les tours 9, 14 et 15 ne peuvent pas être corrigés autrement.

## Outillage livré

- `npm run eval:facts` (`scripts/eval-judge/factsReplay.ts`, logique pure `src/services/factsBench.ts`, 8 tests) :
  `--check` (citations mot pour mot), simulation gratuite par défaut, `--confirm-cost --max-cost-usd`,
  `--variants`, `--repeats`, `--low-temperature`, `--rejudge FICHIER [--only-missing]`.
- Deux overrides d'évaluation sans session dans `prd4Orchestrator.ts` : `alreadySaid: false` et
  `ragQueryPlayerOnly: true` (2 tests ; avec une session, ignorés). Le jeu ne change pas.
- Sorties brutes (non versionnées) : `output/eval-judge/facts-6fed1959-2026-12-09T13-46-15-002Z.json` (assemblé),
  `facts-…13-40-31…json` (tours 2 à 17), `facts-…13-45-03…json` (tours 18 et 25).

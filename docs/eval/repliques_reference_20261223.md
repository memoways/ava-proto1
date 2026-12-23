# Répliques de référence : ce que Romed a dit, et l'essai préparé (lot 3)

23 décembre 2026 · aucun réglage d'Ava, aucune fiche ni aucune réplique modifiés · [plan](../plan_repliques_de_reference.md)

**L'essai n'a pas été lancé : aucune réponse produite, aucune dépense.** Le banc demande `.env.eval.local`, absent de ce Mac. Ce document
dit ce que montrent les répliques à la lecture, fixe la règle avant l'essai et donne les commandes. Dépôt public : aucune réplique n'est
citée ici.

## Les répliques

15 questions prêtes sur 15 (9 Max, 6 Emma), soit 31 textes : une cellule contient souvent plusieurs versions numérotées.

| | Max | Emma |
|---|---|---|
| Textes | 11 | 20 |
| Mots, médiane (du plus court au plus long) | 75 (26 à 95) | 38,5 (6 à 87) |
| Réponses de Luna aujourd'hui, médiane | environ 35 | environ 35 |

- **Faits** : aucune contradiction qui bloque avec les fiches et les souvenirs. Quatre détails et quelques erreurs de dictée sont à
  revoir par Romed ; ils sont dans la tâche Notion.
- **Romed ne parle pas comme ses fiches le demandent.** Elles veulent des fragments, une à trois phrases, pas d'émotion nommée et des peurs
  jamais dites. Ses répliques sont plus liées, plus longues chez Max, nomment ce que le personnage ressent et approchent ces peurs. Les
  exemples et la fiche se contrediront donc dans la même demande : c'est la première chose que l'essai dira.
- **Le format suffit pour essayer.** Emma, avec ses versions courtes et longues, montre mieux une façon de parler que Max, qui n'a presque
  qu'une version longue par question.
- **Ce qui manque** : une réaction à la personne au bout du fil, un refus de répondre, un agacement, une réponse de trois mots.

## L'essai

Trois versions en alternance avec Luna, en mémoire : **sans exemple** ; **exemples fixes** (une réplique par question, toujours les
mêmes) ; **exemples choisis** (toutes les versions de la question la plus proche, rien si aucune n'est proche). Les exemples se placent
juste après la fiche, avec la consigne de s'inspirer de la manière, sans reprendre ni phrases ni faits.

26 questions neuves ([conversations](conversations_repliques_v1.json)), dont 12 sans question proche, deux passages : 156 réponses.
La question la plus proche est choisie à la main : c'est le meilleur cas, pas ce que ferait une reconnaissance automatique.

## Règle fixée avant l'essai

Une version gagne contre « sans exemple » si **tout** est vrai :

1. à la lecture à l'aveugle, les mauvaises baissent d'un tiers au moins et les bien dites montent ;
2. les contradictions avec l'histoire ne dépassent pas celles du témoin de plus de 5 points, après relecture des phrases signalées ;
3. la part de réponses qui reprennent 5 mots de suite d'une réplique ne dépasse pas celle du témoin de plus de 5 points, comptée sur les
   seules questions qui ont une réplique proche ;
4. la première phrase arrive en 1,3 s au plus, en médiane.

Si les deux gagnent, on garde celle qui a le moins de mauvaises ; à égalité, les exemples fixes, plus simples à brancher. Si aucune ne
gagne, on ne branche rien.

Lecture par Ulrich et Romed, chacun de son côté, 21 réponses : 7 questions × 3 versions, premier passage, choisies maintenant. Cinq ont
une réplique proche, deux n'en ont pas. **Les notes des deux lecteurs sont additionnées pour le point 1.** Les exemples fixes se jugent sur
les 7 questions. Les exemples choisis se jugent sur les 5 qui ont une réplique proche : sur les autres, ils reçoivent la même demande que
le témoin. Le résultat donne une direction, pas une preuve.

## Lancer

Exporter d'abord les répliques depuis Notion dans `output/eval-judge/repliques.json` (ignoré par git) : une liste de
`{"character": "Max"|"Emma", "question", "reply", "alternative"}`, textes tels quels.

```bash
npm run eval:finalists -- --mode calls --stream --label repliques --conversations docs/eval/conversations_repliques_v1.json --examples output/eval-judge/repliques.json --arms "luna-latency;luna-latency@examples=fixed;luna-latency@examples=chosen" --passes 2
```

Sans `--confirm-cost --max-cost-usd 2`, c'est une simulation gratuite (156 réponses, environ 1,26 $ annoncé). Ensuite, avec
`J=output/eval-judge/finalists-repliques.jsonl` :

- faits : `--mode facts --journal $J --label repliques` (environ 1,9 $, à confirmer de la même façon), puis
  `--mode verify --facts output/eval-judge/finalists-facts-repliques.json --label repliques`, qui écrit les phrases à relire, et la même
  commande avec `--answers FICHIER` (`{"results": [{"id", "status": "soutenu"|"absent"|"contredit", "proof"}]}`). **Sans ce second appel, le
  rapport compte les signalements bruts du juge** ;
- mesures : `--mode report --journal $J --conversations docs/eval/conversations_repliques_v1.json --examples output/eval-judge/repliques.json --facts output/eval-judge/finalists-facts-repliques.json` ;
- lecture : `--mode blind --journal $J --conversations docs/eval/conversations_repliques_v1.json --label repliques --arms "luna-latency;luna-latency@examples=fixed;luna-latency@examples=chosen" --items repliques-max:4,repliques-max:9,repliques-max:12,repliques-emma:4,repliques-emma:9,repliques-emma:10,repliques-emma:11`.

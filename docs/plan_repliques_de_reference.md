# Répliques de référence : Romed et Ulrich disent comment Max et Emma parlent

Statut : **lots 1 à 3 faits (25 décembre 2026). L'essai est gagné par les exemples fixes** : une réplique de Romed par question, toujours
les mêmes. [Résultat](eval/repliques_reference_20261223.md). Prochain : lot 4, les brancher en sandbox
([reprise](prompt_reprise_repliques_de_reference_lot_4.md)).
Tâche Notion Gamilab [`43c62322e595812db8afd738de987d7b`](https://app.notion.com/p/43c62322e595812db8afd738de987d7b).
Suite du [comparatif des modèles](plan_comparatif_modeles_personnages.md), dont ce chantier remplace le lot 6.

## Pourquoi

Changer de modèle (lot 3 du comparatif) puis de consignes (lot 4) n'a pas rendu la parole plus crédible. Noter des réponses dit ce qui est
mauvais, pas ce qu'il faut viser. Romed dit donc des réponses crédibles aux questions que les joueurs posent souvent. Les personnages
s'en **inspirent**, sans les réciter.

## Décisions d'Ulrich (20 décembre 2026, revues le 22)

- **Une seule base** au lieu de deux : une question du joueur par ligne, une quinzaine en tout. La base « Répliques » est à la
  corbeille ; elle ne contenait aucun texte.
- Romed dit la réplique à voix haute et la dicte. Une réplique alternative est possible, pas obligatoire.
- Romed ou Ulrich coche « À synchroniser » quand la réplique est prête. Plus de statuts ni de validation croisée.
- Budget : 10 $, dont 5 $ pour l'essai au banc.

**À décider :** reprendre ou non les « Bonnes réponses » déjà écrites dans la page « Matière » de la
[Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061) (environ 17 cas). Rien n'en a été importé.

## Où vivent les répliques

Dans une base Notion, sous la tâche : « Questions et répliques de référence (Ava) », source de données
`43c62322-e595-8183-a6bd-000b5b7b7562`. Ni dans la Base Caractères (ce que le personnage est et sait), ni dans les prompts, **ni dans
ce dépôt, qui est public**.

| Colonne | Contenu |
|---|---|
| Question du joueur | Une question, synthèse des formulations proches |
| Personnage | Max ou Emma |
| Nombre d'appels | Fréquence approximative |
| Ce qui se joue | Contexte dramaturgique |
| Ce que l'IA répond aujourd'hui | Extraits de vrais appels, pour situer ; pas un modèle |
| Réplique de Romed | Texte dicté, gardé tel quel |
| Réplique alternative | Facultatif : une autre réaction |
| À synchroniser | Cochée quand la réplique est prête |

**Une ligne sert si « À synchroniser » est cochée et « Réplique de Romed » remplie.** Cocher ne change rien dans l'app : aucune
synchronisation n'existe avant le lot 4. Un agent n'écrit, ne complète et ne réécrit jamais une réplique.

## Questions et fréquence

Vrais appels des sandbox en français, du 19 novembre au 22 décembre : 132 avec Max, 34 avec Emma. Repérage par mots, approximatif.
9 questions pour Max, 6 pour Emma ; le compte de chacune est dans la base.

Laissés de côté pour rester à 15 : pour Max, les morts en général (environ 22 appels, proche du chalet), l'hôtel (environ 20), le
quotidien (environ 11) ; pour Emma, « raconte-moi ce qui s'est passé » (environ 12, trop ouvert) et « comment t'aider » (environ 7).

## Ce que l'app en fera

À chaque tour, montrer au personnage la première version de chacune de ses répliques prêtes, toujours les mêmes, juste après sa fiche,
comme exemples de sa façon de parler : ni les mots ni les faits ne sont à reprendre. **Pas de reconnaissance de la question** : l'essai a
écarté cette première hypothèse. Les alternatives et les autres versions numérotées restent dans Notion, sans servir pour l'instant.

Risques suivis : copie mot à mot (`src/services/conversationVariety.ts`), fait faux dans une réplique, demande alourdie. Français
seulement pour commencer. Place à réserver aux exemples (environ 4100 caractères) pour ne perdre aucun souvenir.

## Lots

1. **Mise en place.** Fait le 20 décembre.
2. **Romed dit les répliques** et coche celles qui sont prêtes. Fait : 15 sur 15.
3. **Essai au banc, sans toucher à l'app.** Fait le 25 décembre : exemples fixes gagnants, 2,62 $ sur 5 $. Trois versions en alternance avec Luna : sans exemple, quelques exemples fixes, exemples choisis
   selon la question. Puis une lecture à l'aveugle courte par Ulrich et Romed. Gagné si les mauvaises baissent d'un tiers au moins et si
   les bien dites montent.
4. **Brancher les exemples fixes.** Synchronisation Notion, place réservée dans la demande, réglage par environnement éteint par défaut,
   sandbox d'abord. [Reprise](prompt_reprise_repliques_de_reference_lot_4.md).
   Migration, redéploiement et production : accord d'Ulrich à chaque fois.
5. **Élargir** : autres questions, Ava et Léo, autres langues.

## À réutiliser

- `scripts/eval-judge/characterModelOverride.ts`, `speechFinalists.ts` : versions en alternance, textes d'essai en mémoire, lecture à l'aveugle.
- `src/agents/maxOptimizedPromptCompiler.ts` : nouvelle section, sur le modèle de `already_said`.
- `supabase/functions/sync-eval-items/` : petite synchronisation Notion vers une table.
- `scripts/eval-judge/referenceLines.ts` : texte et place des exemples tels qu'ils ont gagné l'essai.

## Reporté du comparatif : réglé

L'en-tête privé, mesuré sur les vrais appels du 19 décembre (22:16 UTC) au 22 : **0 réponse sans en-tête sur 466**, contre 267 sur 1079
avant. [Détail](eval/entete_prive_20261219.md).

# Répliques de référence : Romed et Ulrich disent comment Max et Emma parlent

Statut : **lot 1 fait (20 décembre 2026) : tâche, tables et situations en place dans Notion. Au tour de Romed et Ulrich (lot 2).**
Tâche Notion Gamilab [`43c62322e595812db8afd738de987d7b`](https://app.notion.com/p/43c62322e595812db8afd738de987d7b).
Suite du [comparatif des modèles](plan_comparatif_modeles_personnages.md), dont ce chantier remplace le lot 6.

## Pourquoi

Changer de modèle (lot 3 du comparatif) puis de consignes (lot 4) n'a pas rendu la parole plus crédible. Noter des réponses dit ce qui est
mauvais, pas ce qu'il faut viser. Romed et Ulrich disent donc plusieurs réponses crédibles à des situations fréquentes. Les personnages
s'en **inspirent**, sans les réciter.

## Décisions d'Ulrich (20 décembre 2026)

- Répliques dites à voix haute, puis relues.
- Première série : 12 situations, 3 variantes, environ 36 répliques.
- L'un dit, l'autre valide. Seules les répliques « Validé » servent.
- Budget : 10 $, dont 5 $ pour l'essai au banc.

**À décider :**

- Reprendre ou non les « Bonnes réponses » déjà écrites dans la page « Matière » de la
  [Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061) (environ 17 cas). Rien n'en a été importé.
- Échanger ou non des situations rares contre les deux situations en réserve.

## Où vivent les répliques

Dans deux tables Notion, sous la tâche. Ni dans la Base Caractères (ce que le personnage est et sait), ni dans les prompts, **ni dans ce
dépôt, qui est public**.

| Table | ID de la source de données |
|---|---|
| Situations | `43c62322-e595-8183-a6bd-000b5b7b7562` |
| Répliques | `43c62322-e595-813f-8119-000b05ccda17` |

Un agent n'écrit, ne complète et ne réécrit jamais une réplique. Il peut remplir « Doute sur un fait ».

## Situations et fréquence

Vrais appels des sandbox en français, du 19 novembre au 19 décembre : 123 avec Max, 29 avec Emma. Repérage par mots dans les phrases du
joueur de 12 à 170 caractères : approximatif.

| Max | Appels | Emma | Appels |
|---|---|---|---|
| Comment il va | 39 | Sa transformation | 11 |
| Le fusil | 34 | Mona | 9 |
| Proposer de l'aide | 15 | Comment elle va | 7 |
| Question du quotidien | 14 | Max et son geste | 4 |
| L'accuser | 8 | La juger confuse | 2 |
| Relever une contradiction | 1 | La rassurer, la conseiller | 2 |
| *En réserve : lui demander de raconter* | *73* | *En réserve : parler d'Ava* | *13* |

## Ce que l'app en ferait (hypothèse)

À chaque tour, reconnaître la situation la plus proche et montrer 2 ou 3 variantes au personnage, comme exemples de sa façon de parler :
ni les mots ni les faits ne sont à reprendre. Pas de situation proche, pas d'exemple. Les variantes tournent. **À essayer au banc avant de
construire quoi que ce soit.**

Risques suivis : copie mot à mot (`src/services/conversationVariety.ts`), fait faux dans une réplique, demande alourdie. Français
seulement pour commencer.

## Lots

1. **Mise en place.** Fait le 20 décembre.
2. **Romed et Ulrich disent et valident.** Une situation d'abord, pour régler l'enregistrement et la transcription, puis les onze autres.
3. **Essai au banc, sans toucher à l'app.** Trois versions en alternance avec Luna : sans exemple, quelques exemples fixes, exemples choisis
   selon la situation. Puis une lecture à l'aveugle courte par Ulrich et Romed. Gagné si les mauvaises baissent d'un tiers au moins et si
   les bien dites montent. [Reprise](prompt_reprise_repliques_de_reference_lot_3.md).
4. **Brancher l'app, seulement si l'essai gagne.** Synchronisation Notion, choix des exemples, réglage par environnement, sandbox d'abord.
   Migration, redéploiement et production : accord d'Ulrich à chaque fois.
5. **Élargir** : autres situations, Ava et Léo, autres langues.

## À réutiliser

- `scripts/eval-judge/characterModelOverride.ts`, `speechFinalists.ts` : versions en alternance, textes d'essai en mémoire, lecture à l'aveugle.
- `src/agents/maxOptimizedPromptCompiler.ts` : nouvelle section, sur le modèle de `already_said`.
- `supabase/functions/sync-eval-items/` : petite synchronisation Notion vers une table.
- `supabase/functions/query-rag/` : recherche par sens déjà faite à chaque tour, piste pour reconnaître la situation.

## Reporté du comparatif

Mesurer l'effet de l'en-tête privé (en ligne depuis le 19 décembre, 22:16 UTC) sur de vrais appels :
[requête](eval/entete_prive_20261219.md#refaire), à lancer depuis cette date. Avant : 267 réponses sur 1079 sans en-tête.

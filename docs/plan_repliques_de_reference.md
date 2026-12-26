# Répliques de référence : Romed et Ulrich disent comment Max et Emma parlent

Statut : **lots 1 à 3 faits (25 décembre 2026). L'essai est gagné par les exemples fixes** : une réplique de Romed par question, toujours
les mêmes. [Résultat](eval/repliques_reference_20261223.md). **Lot 4 : code écrit, éteint partout**, à publier et
à écouter avec l'accord d'Ulrich ([ci-dessous](#lot-4--ce-qui-est-construit)). Ensuite : [lot 5](prompt_reprise_repliques_de_reference_lot_5.md).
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

Dans une base Notion, rangée depuis le 25 décembre dans « Bases éditoriales AVA » : « Questions et répliques de référence (Ava) », source de données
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

**Une ligne sert si « À synchroniser » est cochée et « Réplique de Romed » remplie.** Cocher ne suffit pas : il faut
cliquer « Synchroniser les répliques » dans l'admin, environnement par environnement. Un agent n'écrit, ne complète et ne réécrit jamais une réplique.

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
5. **Corriger ce que l'écoute demande, ou élargir** : autres questions, Ava et Léo, autres langues.
   [Reprise](prompt_reprise_repliques_de_reference_lot_5.md).

## Lot 4 : ce qui est construit

But : les exemples fixes de l'essai dans un vrai appel, sur la sandbox d'Ulrich, sans rien changer tant que le réglage est éteint.

- **Table** `character_reference_lines` (migration `20261225120000`) : une copie par environnement, sans repli d'une sandbox vers la
  production. Mêmes lecteurs que `character_prompts`. Depuis un navigateur, seul le texte se corrige (voir « Onglet Répliques »).
- **Fonction** `sync-reference-lines` : admin seulement, ne fait que lire Notion, écrit dans l'environnement demandé seulement. Lignes
  cochées et remplies, texte tel quel. Décochée, vidée ou disparue : retirée. Lecture ratée ou colonne manquante : rien ne change.
- **Réplique retenue** : celle de Max « Qu'est-ce que tu aurais pu faire autrement ? » est cochée mais sa dernière phrase reste
  incompréhensible (relu le 25 décembre). La fonction la garde de côté tant que son texte ne change pas, et l'admin le dit. Seule une
  empreinte du texte est dans le dépôt. Une fois corrigée par Romed, elle sert à la synchronisation suivante.
- **Demande** : section « répliques de référence » entre la fiche et le cadre de l'appel, par le code de l'essai. La place est ajoutée au
  plafond : fiche, mémoire et souvenirs restent identiques, prouvé sur des appels courts et longs. Hors du retrait des doublons.
- **Réglage** `ava_reference_lines` : un interrupteur par environnement pour Max et Emma, éteint par défaut ; admin classique
  (Game Master) et nouvel admin (Personnages › Répliques), avec le bouton de synchronisation.
- **Pendant l'appel** : lecture une fois, à la préparation, sans attente. Français seulement. Table vide ou lecture ratée : la demande
  d'aujourd'hui, à l'identique, et la trace `reference_lines_unavailable`.
- **Contrôlé dans un vrai appel** (Max puis Emma, sandbox-ulrich, 25 décembre, `conversation_log[].pipeline`) : section présente aux 25 réponses
  tracées (16 de Max, 9 d'Emma), 2,88 souvenirs par réponse contre 2,90 sur 31 réponses le 22 décembre.

**Limite** : l'ordre des répliques suit leur création dans Notion ; l'ordre exact de l'essai n'a pas été gardé.

**Pour éteindre** : même interrupteur, puis Enregistrer. Effet au prochain appel, sans publication.

## Première écoute

Ulrich, 25 décembre, un appel avec Max puis Emma : **pas de gros changement ni d'amélioration notable**.
Romed, 26 décembre : il préfère nettement la version **sans** les répliques. Son avis prime : elles sont éteintes dans sa sandbox.

Les mesures de cet appel vont dans le même sens. Elles sont comparées aux appels vocaux des 19 au 22 décembre, sans exemple :

| | Avec exemples (25 décembre) | Sans exemple |
|---|---|---|
| Max, mots par réponse | 42 | 23 à 47 |
| Max, réponses où il dit ne pas savoir | 24 % | 14 à 53 % |
| Emma, mots par réponse | 39 | 37 à 45 |
| Emma, réponses où elle dit ne pas savoir | 50 % | 38 à 50 % |
| Réponses avec points de suspension | 88 % (Max), 100 % (Emma) | 71 à 93 % |

- **Les exemples arrivent bien** : ce n'est pas une panne. Un seul appel de chaque côté : une direction, pas une preuve.
- **Piste 1, le poids** (hypothèse) : à chaque réponse, la fiche de Max fait 55 736 caractères et ses exemples 4133 ; celle d'Emma 53 976 et ses
  exemples 1708. La fiche pèse 13 fois plus pour Max, 32 fois plus pour Emma.
- **Piste 2, la contradiction** (hypothèse) : la fiche demande des fragments et pas d'émotion nommée ; les répliques font l'inverse. À poids
  inégal, la fiche l'emporterait.
- **L'essai l'annonçait en partie** : même longueur et autant de formules « IA » avec et sans exemples. Il avait surtout ôté les mauvaises réponses,
  ce qui s'entend peu dans un appel.
- **À part** : dans cet appel, Max a prononcé un mot allemand sans rapport au milieu d'une phrase française. Une fois ; à surveiller.

## Game Master moins retenu : essayé, écarté

26 décembre, au banc et sans réplique : une ouverture « rapide », avec ou sans le principe « révéler par petites marches », n'apporte aucun gain
visible. L'actuel était déjà presque au maximum de la grille (56 réponses précises sur 60). « Rapide » semble faire plus d'erreurs sur les faits (10
contre 3 sur 60 : signal, pas preuve). **Rien à changer au Game Master.** Le défaut entendu par Romed n'apparaît pas au banc : soit l'appel réel est
différent, soit la grille ne mesure pas ce qu'il entend. La suite est de lire les vrais appels. [Résultat](eval/ouverture_game_master_20261226.md) ·
[lot suivant](prompt_reprise_consistance_vrais_appels_lot_1.md).

## Onglet Répliques

Demande d'Ulrich, 25 décembre : voir et modifier cette base comme les fiches. Nouvel admin, Personnages › Répliques.

- **Notion reste la source.** L'admin n'y écrit jamais. Une correction dans l'admin vaut pour un environnement et disparaît à la synchronisation
  suivante, comme pour les fiches ; la page le dit. Pour la garder : corriger la ligne dans Notion (lien sur chaque question).
- **Ce qu'on peut faire** : corriger un texte. Ajouter, retirer ou changer une question se fait dans Notion. Un texte vide est refusé.
- **Droit** : migration `20261225220000`, mêmes personnes que pour `character_prompts`, seule la colonne `reply`. Posée le
  25 décembre par Lovable (0056, SQL identique), vérifiée en base.
- **« Voir ce que Max reçoit »** : le texte exact des exemples, par le même code que l'appel (première version numérotée seulement).
- **La base doit rester partagée avec la connexion Notion de l'app** (« AVA prototype 1 Lovable »). Déplacée sans elle, la synchronisation répond
  « Lecture Notion refusée (404) » et ne change rien.

## À réutiliser

- `scripts/eval-judge/characterModelOverride.ts`, `speechFinalists.ts` : versions en alternance, textes d'essai en mémoire, lecture à l'aveugle.
- `src/agents/maxOptimizedPromptCompiler.ts` : nouvelle section, sur le modèle de `already_said`.
- `supabase/functions/sync-eval-items/` : petite synchronisation Notion vers une table.
- `src/agents/referenceLines.ts` : texte et place des exemples tels qu'ils ont gagné l'essai, partagés par le banc et l'app.

## Reporté du comparatif : réglé

L'en-tête privé, mesuré sur les vrais appels du 19 décembre (22:16 UTC) au 22 : **0 réponse sans en-tête sur 466**, contre 267 sur 1079
avant. [Détail](eval/entete_prive_20261219.md).

# Tics des répliques — appels réels (corpus du lot 1)

- Date : 2026-11-28 · mode : appels · règles `2026-11-28.1` (src/services/replyTics.ts).
- **Repérage par mots, approximatif** : il compte des formules, pas un ton ; il peut compter à tort (« je ne peux pas » dit avec justesse) et manquer une variante.
- Appels : `sandbox-ulrich`, `sandbox-romed`, `sandbox-benoit`, du 2026-11-19 au 2026-11-28T23:59 (started_at, UTC) ; 63 sessions lues. Production non lue.
- Texte réellement entendu (la partie coupée d'une réplique interrompue est retirée) ; une ouverture (ligne sans question avant, ou début d'appel) est comptée à part.
- Sortie brute : `output/eval-judge/tics-2026-11-28T22-18-03-933Z-appels.json` (non versionnée).
- Niveau de fiche : Max Actuel : 352 répliques (dont 15 incertaines) ; Emma Actuel : 68 répliques ; Max Fiche entière : 13 répliques.
- Coût : aucun appel au modèle.

## Répliques (Max 365, Emma 68, 49 appels)

| Tic | Max | Emma |
|---|---|---|
| Aveu d'impuissance en fin | 154 (42 %) | 29 (43 %) |
| Gabarit d'accroche « Et… je ne sais pas » | 69 (19 %) | 13 (19 %) |
| Points de suspension | 313 (86 %) | 57 (84 %) |
| Récitation du canon | 44 (12 %) | 14 (21 %) |
| Approbation en tête | 65 (18 %) | 25 (37 %) |
| Répétition dans l'appel | 50 (14 %) | 7 (10 %) |
| Émotion nommée | 44 (12 %) | 11 (16 %) |
| Reformulation | 23 (6 %) | 5 (7 %) |
| Accusé de réception | 14 (4 %) | 5 (7 %) |
| Prudence affichée | 7 (2 %) | 7 (10 %) |
| Méta | 3 (1 %) | 0 (0 %) |
| Relance réflexe | 3 (1 %) | 0 (0 %) |

Répétition dans l'appel, deux personnages réunis : 57 (13 %). Longueur médiane : 52 mots (Max), 55 (Emma).

### Selon le moment de l'appel

| Tic | Tours 1-2 (72) | Tours 3-6 (135) | Tours 7+ (226) |
|---|---|---|---|
| Aveu d'impuissance en fin | 49 % | 43 % | 40 % |
| Approbation en tête | 17 % | 16 % | 25 % |
| Récitation du canon | 10 % | 15 % | 14 % |
| Accusé de réception | 1 % | 1 % | 7 % |
| Reformulation | 7 % | 5 % | 7 % |

### Selon le type de question (classement approximatif)

| Type | Répliques | Aveu en fin | Approbation | Émotion | Récitation |
|---|---|---|---|---|---|
| Question ouverte | 257 | 40 % | 12 % | 12 % | 17 % |
| Simple remarque ou relance | 85 | 45 % | 33 % | 7 % | 6 % |
| État intérieur | 30 | 50 % | 10 % | 37 % | 17 % |
| Question fermée | 32 | 53 % | 38 % | 9 % | 16 % |
| Demande de passage | 19 | 32 % | 63 % | 11 % | 0 % |
| Vérification ou contradiction | 10 | 30 % | 40 % | 10 % | 0 % |

## Ouvertures, à part (Max 50, Emma 12)

Tirées des listes fixes du code (`characterConversationContinuity.ts`), pas du modèle.

| Tic | Max | Emma |
|---|---|---|
| Points de suspension | 0 (0 %) | 12 (100 %) |
| Approbation en tête | 19 (38 %) | 4 (33 %) |
| Relance réflexe | 28 (56 %) | 1 (8 %) |

## Notes

- Niveau de fiche incertain : `ffe45068` (Max, 2026-11-28T18:07) : réglage modifié après l'appel (2026-11-28T18:15) : valeur d'alors inconnue, défaut supposé.

## Écarts avec les chiffres de référence de la matière (ajouté à la main)

Même corpus que [la matière](../bible_reponses_matiere.md) : 433 répliques (365 / 68), 62 ouvertures (50 / 12), 49 appels, tours 72 / 135 / 226 : **identiques**. Les chiffres de la matière venaient d'un script jetable, non versionné ; les règles de l'outil sont celles de sa section « Méthode de comptage ».

| Tic | Référence Max / Emma | Outil | Explication |
|---|---|---|---|
| Aveu en fin | 155 / 30 | 154 / 29 | Bord de phrase (doubles « …… », guillemets). Règle stricte : « je ne sais (toujours / même) pas / plus » ; « je ne sais déjà plus » n'est pas compté. |
| Gabarit | 67 / 14 | 69 / 13 | Même cause. |
| Suspension | 313 / 57 | 313 / 57 | Identique. |
| Approbation | 65 / 25 | 65 / 25 | Identique. |
| Accusé, méta, relance | 14 / 5, 3 / 0, 3 / 0 | identiques | |
| Récitation | 75 / 20 | 44 / 14 | **Erreur de l'ancien comptage.** Il cherchait les repères en début de mot : « Ava » comptait « avant », « avait », « camp » comptait « campagne ». La citation du cas 8 n'a que deux repères (contaminée, transformation) : son troisième était « avant ». En début de mot, l'outil trouve 63 / 20 ; il compte désormais des mots entiers. |
| Répétition | 67 sur 433 | 57 sur 433 | Découpage des mots inconnu. L'outil coupe sur les espaces (« j'ai » = un mot) et retire les formules d'aveu avant de chercher 5 mots à la suite. S'il ne retirait que les suites contenant une formule entière : 72. |
| Émotion | 47 / 11 | 44 / 11 | « me ronge », « me déchire » sont comptés quel que soit le sujet (cas 6.2, 6.3). |
| Reformulation | 21 / 3 | 23 / 5 | En plus des formules de tête et des 60 % de mots pleins, une première phrase courte (12 mots au plus) qui reprend 3 mots à la suite de la question (cas 3.1 : « … depuis le retour »). |
| Prudence | 7 / 8 | 7 / 7 | « je ne peux pas l'affirmer » (Emma) n'est pas dans la règle (« je ne veux pas »). |
| Moment de l'appel (aveu en fin) | 50 / 43 / 40 % | 49 / 43 / 40 % | Approbation et accusé identiques ; récitation et reformulation suivent les écarts ci-dessus. Le tour compte les paroles du joueur, comme `turnReplay`. |
| Type de question | 199 / 171 / 20 / 18 / 16 / 9 | 257 / 85 / 30 / 32 / 19 / 10 | Classement de l'ancien script perdu. L'outil range en « ouverte » toute question en comment, quoi, quel, quand, qu'est-ce ; d'où moins de « simples remarques ». À ne comparer qu'entre deux mesures de l'outil. |

Appels joués depuis la fusion de la PR #327 (« Fiche entière » par défaut, 28 novembre 20 h 57 UTC) : **aucun** au moment de la mesure. Pas encore de relevé réel en « Fiche entière » hors l'appel `9d8b42a5`.

# Tics des répliques — appels réels

- Date : 2026-11-30 · mode : appels · règles `2026-11-28.1` (src/services/replyTics.ts).
- **Repérage par mots, approximatif** : il compte des formules, pas un ton ; il peut compter à tort (« je ne peux pas » dit avec justesse) et manquer une variante.
- Appels : `sandbox-ulrich`, du 2026-11-29T12:04:38+01:00 au dernier appel (started_at, UTC) ; 19 sessions lues. Production non lue.
- Texte réellement entendu (la partie coupée d'une réplique interrompue est retirée) ; une ouverture (ligne sans question avant, ou début d'appel) est comptée à part.
- Sortie brute : `output/eval-judge/tics-2026-11-30T20-17-04-700Z-appels.json` (non versionnée).
- Niveau de fiche : Max Fiche entière : 28 répliques ; Emma Fiche entière : 5 répliques (dont 5 incertaines).
- Coût : aucun appel au modèle.

## Répliques (Max 28, Emma 5, 5 appels)

| Tic | Max | Emma |
|---|---|---|
| Aveu d'impuissance en fin | 13 (46 %) | 3 (60 %) |
| Gabarit d'accroche « Et… je ne sais pas » | 3 (11 %) | 1 (20 %) |
| Points de suspension | 24 (86 %) | 2 (40 %) |
| Récitation du canon | 8 (29 %) | 0 (0 %) |
| Approbation en tête | 4 (14 %) | 1 (20 %) |
| Répétition dans l'appel | 2 (7 %) | 1 (20 %) |
| Émotion nommée | 2 (7 %) | 1 (20 %) |
| Reformulation | 1 (4 %) | 0 (0 %) |
| Accusé de réception | 0 (0 %) | 0 (0 %) |
| Prudence affichée | 1 (4 %) | 0 (0 %) |
| Méta | 0 (0 %) | 0 (0 %) |
| Relance réflexe | 1 (4 %) | 0 (0 %) |

Répétition dans l'appel, deux personnages réunis : 3 (9 %). Longueur médiane : 52 mots (Max), 59 (Emma).

### Selon le moment de l'appel

| Tic | Tours 1-2 (8) | Tours 3-6 (12) | Tours 7+ (13) |
|---|---|---|---|
| Aveu d'impuissance en fin | 63 % | 50 % | 38 % |
| Approbation en tête | 25 % | 17 % | 8 % |
| Récitation du canon | 25 % | 25 % | 23 % |
| Accusé de réception | 0 % | 0 % | 0 % |
| Reformulation | 13 % | 0 % | 0 % |

### Selon le type de question (classement approximatif)

| Type | Répliques | Aveu en fin | Approbation | Émotion | Récitation |
|---|---|---|---|---|---|
| Question ouverte | 17 | 41 % | 6 % | 0 % | 29 % |
| Simple remarque ou relance | 9 | 56 % | 33 % | 22 % | 22 % |
| État intérieur | 3 | 33 % | 0 % | 33 % | 33 % |
| Question fermée | 3 | 100 % | 33 % | 0 % | 0 % |
| Demande de passage | 1 | 0 % | 0 % | 0 % | 0 % |
| Vérification ou contradiction | 0 | – | – | – | – |

## Ouvertures, à part (Max 12, Emma 1)

Tirées des listes fixes du code (`characterConversationContinuity.ts`), pas du modèle.

| Tic | Max | Emma |
|---|---|---|
| Approbation en tête | 7 (58 %) | 1 (100 %) |

## Notes

- Niveau de fiche incertain : `9485bfe1` (Emma, 2026-11-29T18:35) : défaut « Fiche entière » (#327), selon la synchronisation Lovable.

## Lecture du lot 2 des correctifs structurels (ajouté à la main)

Corpus : 19 sessions sur `sandbox-ulrich` depuis la fusion du lot 1 (#332, 29 novembre 12 h 04), dont **5 appels avec répliques** : deux appels longs de Max (`a8dd3b1f`, 10 répliques ; `88fe2efd`, 11 répliques), un passage Max → Emma (`9485bfe1`, 5 + 5), deux appels d'une réplique. Les 7 autres sessions s'arrêtent à l'ouverture (essais, rien à en tirer). **Petit corpus** : 28 répliques de Max, 5 d'Emma ; écarts sous 3 répliques = bruit.

Variante de prompt, lue en base (lecture seule, `admin_settings.ava_gameplay_settings`) : `optimized_v3` sur `sandbox-ulrich` depuis le 27 novembre 08 h 57, donc le bloc « déjà dit » était actif pour ces appels (sauf surcharge locale du navigateur, non visible en base). `sandbox-romed` et `sandbox-benoit` aussi en `optimized_v3`, sans appel depuis le lot 1.

Attention à la comparaison : la référence du 28 novembre est presque toute en niveau de fiche « Actuel » ; ces appels sont tous en « Fiche entière ».

| Correctif | Mesure sur appels réels | Référence appels | Lecture |
|---|---|---|---|
| 3. Phrases fixes | Ouvertures de Max terminées par une question : **0 sur 12** ; Emma : 1 ouverture (passage), sans suspension | 28 sur 50 ; Emma 12 sur 12 en suspension | Effet confirmé |
| 2. Déjà dit | Répétition de Max : 2 sur 28 (7 %) ; Emma 1 sur 5 | 50 sur 365 (14 %) | Dans le bruit, aucun effet néfaste |
| 1. Accroche sans modèle | Aveu en fin de Max : 13 sur 28 (46 %) ; tours 7+ : 38 % | 154 sur 365 (42 %) ; tours 7+ : 40 % | Hausse du contrôle (10 → 19 sur 36) **non retrouvée** |

Lecture des textes :

- **Ouvertures** : seules les deux phrases du code sortent, « Oui, c'est Max. » (7) et « Allô. Max à l'appareil. Je vous écoute. » (5). Aucune formule figée nouvelle. Le « Oui » de « Oui, c'est Max. » est compté en approbation (7 sur 12) : artefact du repérage, c'est un décroché. Les sessions arrêtées à l'ouverture se répartissent entre les deux phrases : aucun silence gênant attribuable à l'une d'elles.
- **Vouvoiement** (préexistant, pas du lot 1) : après « Je vous écoute. », Max vouvoie tout l'appel `88fe2efd` alors que l'appelant le tutoie ; après « Oui, c'est Max. », il tutoie. La phrase « Allô… Je vous écoute. » existait avant le lot 1.
- **Répétitions trouvées** : « je voudrais lui dire que », « je n'ai pas empêché la » (Max), « l'ai prise dans mes bras » (Emma, deux tours plus tôt, donc dans les messages récents qu'elle voit déjà ; le bloc « déjà dit » ne la concerne pas). Le fusil revient quatre fois dans `88fe2efd`, chaque fois appelé par la question (ce qui s'est passé, ce qu'il aurait pu faire) : reprise de thème, pas recopie. Aucune recopie de la liste « déjà dit ».
- **Formule de première réplique** : 6 premières réponses sur 7 reprennent « [où est chacun] … et je ne sais (toujours / plus) pas comment lui / leur parler », y compris après une question incompréhensible (« Nextumental. »). Elle ne vient pas du code (responseHook.ts n'en contient plus) mais de la situation de la fiche : tic de langage, lot 2a. C'est elle qui pousse l'aveu en fin des tours 1-2 à 63 %.
- **Récitation** de Max 8 sur 28 (29 %) contre 12 % : cohérent avec le niveau « Fiche entière » (contrôle « avant », même niveau : 11 sur 36) et avec des questions qui demandent les faits (« combien de personnes t'as tuées », « nomme-les »). Pas imputable aux correctifs.
- Aucun texte parasite en fin de réplique (cas « JSONObject… » du contrôle non revu).

Recommandation à Ulrich : **garder les trois correctifs tels quels**, aucun ajustement de code. Réglable sans code : rien dans ce lot (les phrases fixes et le bloc « déjà dit » sont codés en dur ; la variante de prompt et le niveau de fiche sont des réglages enregistrés, non modifiés). À surveiller sur les prochains appels : aveu en fin de Max par moment de l'appel.

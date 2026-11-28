# Bible des réponses — matière (lot 1)

Préparée le 28 novembre 2026, en lecture seule. Elle classe les réponses de Max et Emma qui sonnent « IA », avec leur fréquence et des exemples réels. **Les rubriques « Pourquoi », « Principe » et « Bonnes réponses » sont vides : elles sont pour Ulrich.** Aucune règle n'a été écrite ni envoyée au personnage.

Plan : [plan_cadre_appel.md, section « Bible des réponses »](plan_cadre_appel.md#bible-des-réponses).

## Corpus

- Appels sur `sandbox-ulrich`, `sandbox-romed` et `sandbox-benoit` depuis le 19 novembre (49 appels avec au moins une réplique, jusqu'au 28 novembre). Production non lue.
- Texte réellement entendu (la partie coupée d'une réplique interrompue est retirée).
- **433 répliques** : 365 de Max, 68 d'Emma. Les **62 ouvertures** (50 Max, 12 Emma) sont comptées à part.

**Niveau de fiche joué.** Presque tout le corpus est en « Actuel », l'ancien défaut :

- « Fiche entière » est le défaut du code depuis la PR #327, fusionnée le 28 novembre à 20 h 57 (UTC), pendant ce lot. Aucun appel du corpus n'a été joué depuis (dernier appel : 18 h 15 UTC) ;
- avant, un seul réglage enregistré : Max en « Fiche entière » sur `sandbox-ulrich`, depuis 18 h 15 (UTC) ;
- en « Fiche entière », un seul appel : `9d8b42a5` (Max, 13 répliques). En « Consignes entières », un seul aussi : `ffe45068` (Max, 15 répliques).

Trop peu pour comparer les niveaux. Les chiffres ci-dessous valent donc pour « Actuel ». Les exemples tirés de `9d8b42a5` sont marqués « Fiche entière ». Les questions de contrôle serviront de mesure « avant » au nouveau défaut.

Le bloc « Comment tu réponds » n'a pas été collé dans les fiches (indiqué par la reprise, non revérifié dans l'aperçu).

## Méthode de comptage

Repérage par mots, **approximatif** : il compte des formules, pas un ton. Il peut compter à tort (« je ne peux pas » dit avec justesse) et manquer une variante. Les phrases sont coupées sur `.`, `!`, `?` et `…`.

| Tic | Règle de repérage |
|---|---|
| Aveu d'impuissance en fin | La **dernière phrase** contient : je ne sais (toujours / même / plus) pas, je sais pas, je n'arrive (toujours) pas / plus, je n'ai pas su / pu / réussi / osé, je n'ai pas les mots / la force / le courage, je ne peux (toujours) pas / plus, je ne trouve (toujours) pas, je ne comprends pas |
| Gabarit d'accroche | Même aveu, et la dernière phrase commence par « Et », « Mais », « Maintenant » ou « Depuis » |
| Approbation en tête | La première phrase commence par : Oui, Ouais, Si, Tu as raison, C'est juste, Exactement, C'est vrai, Absolument, Bien sûr, Effectivement, En effet |
| Accusé de réception | La première phrase commence par : Je comprends, Je vois, Je t'entends / vous entends, D'accord, OK, Je sais |
| Reformulation | La première phrase commence par « Tu me demandes », « Tu parles de », « Si je comprends », « Je parle de »…, **ou** reprend au moins 60 % des mots pleins de la question (3 mots pleins au moins) |
| Relance réflexe | La dernière phrase finit par « ? » et s'adresse au joueur (tu, toi, vous…) |
| Points de suspension | Au moins un « … » ou « ... » |
| Émotion nommée | je ressens, je me sens, j'ai peur / honte / mal, je suis perdu / terrifié / désespéré…, ça me broie / ronge / détruit / déchire / hante / terrifie / donne le vertige |
| Méta | test, tester, une IA, intelligence artificielle, un programme, un robot, personnage, un film, cette conversation, je te réponds, en direct, phrases propres |
| Prudence affichée | je ne veux pas inventer / transformer / affirmer, sans inventer, je n'y étais pas, je ne sais pas exactement, je ne peux pas (te) dire précisément |
| Récitation du canon | La réplique cite au moins 3 repères de l'histoire absents de la question : contaminé·e, Mona, camp, fusil, Peter, Lise, chalet, abri, Léo, transformation, police, ligoté, Anne, Ava |
| Répétition dans l'appel | 5 mots à la suite déjà dits dans une réplique précédente du même appel (formules d'aveu exclues) |

Moment de l'appel : tours 1-2, 3-6, 7 et plus. Type de question : classement par mots, lui aussi approximatif (question ouverte, état intérieur, question fermée, vérification ou contradiction, demande de passage, simple remarque du joueur).

## Vue d'ensemble

| Tic | Max (365) | Emma (68) | Où dans la réplique |
|---|---|---|---|
| Aveu d'impuissance en fin | **155 (42 %)** | **30 (44 %)** | dernière phrase |
| — dont gabarit « Et… je ne sais pas » | 67 (18 %) | 14 (21 %) | dernière phrase |
| — aveu n'importe où | 273 (75 %) | 54 (79 %) | partout |
| Points de suspension | **313 (86 %)** | **57 (84 %)** | milieu, un par réplique en moyenne |
| Récitation du canon | 75 (21 %) | 20 (29 %) | milieu |
| Approbation en tête | 65 (18 %) | 25 (37 %) | premier mot |
| Répétition dans l'appel | 67 répliques sur 433 (15 %), deux personnages réunis | | milieu |
| Émotion nommée | 47 (13 %) | 11 (16 %) | milieu ou fin |
| Reformulation | 21 (6 %) | 3 (4 %) | première phrase |
| Accusé « Je comprends » | 14 (4 %) | 5 (7 %) | premier mot |
| Prudence affichée | 7 (2 %) | 8 (12 %) | milieu |
| Méta | 3 (1 %) | 0 | variable |
| Relance réflexe | 3 (1 %) | 0 | dernière phrase |

Longueur médiane : 53 mots chez Max, 55 chez Emma, proche de la cible de 70 mots du code.

Pour comparer avec le lot 1 du cadre de l'appel (aveu en fin dans 175 répliques sur 361 chez Max) : cette règle-ci ne compte pas « je n'ai pas » seul, et le corpus va jusqu'au 28 novembre. D'où 42 % au lieu de 48 %.

### Selon le moment de l'appel

| Tic | Tours 1-2 (72) | Tours 3-6 (135) | Tours 7+ (226) |
|---|---|---|---|
| Aveu en fin | 50 % | 43 % | 40 % |
| Approbation en tête | 17 % | 16 % | 25 % |
| Récitation du canon | 11 % | 21 % | 26 % |
| Accusé « Je comprends » | 1 % | 1 % | 7 % |
| Reformulation | 10 % | 4 % | 5 % |

L'aveu est le plus fort en début d'appel. L'approbation et la récitation montent avec la durée de l'appel.

### Selon le type de question

| Type (approximatif) | Répliques | Aveu en fin | Approbation | Émotion | Récitation |
|---|---|---|---|---|---|
| Question ouverte (« pourquoi », « raconte ») | 199 | 41 % | 8 % | 14 % | 24 % |
| Simple remarque ou relance du joueur | 171 | 49 % | 29 % | 8 % | 23 % |
| État intérieur (« comment tu te sens ») | 20 | 40 % | 10 % | **40 %** | 25 % |
| Question fermée | 18 | 28 % | 33 % | 11 % | 17 % |
| Demande de passage | 16 | 25 % | **75 %** | 25 % | 6 % |
| Vérification ou contradiction | 9 | 33 % | **56 %** | 33 % | 0 % |

## Ouvertures d'appel (à part)

Elles ne viennent pas du modèle. Elles sont tirées de listes fixes du code ([characterConversationContinuity.ts](../src/services/characterConversationContinuity.ts)) :

- Max : « Allô. Max à l'appareil. Je vous écoute. » (20 fois), « Oui, c'est Max. Qu'est-ce qui vous amène ? » (18), « Bonjour, qu'est-ce qui t'amène à me contacter ? » (10) ;
- Emma : cinq variantes, dont « Oui, Emma à l'appareil… Max m'a transmis l'appel. » (3).

Constats : 56 % des ouvertures de Max finissent par une question au joueur, et toutes celles d'Emma ont des points de suspension. La phrase de refus de passage « Attendez. Qu'est-ce que vous voudriez lui dire ? » vient aussi de ce fichier (même texte à l'identique dans trois appels du 19 et du 27 novembre). Ces phrases relèvent de la Bible si Ulrich le décide, mais elles se changent dans le code, pas dans la fiche.

## Les cas

Chaque cas suit les cinq points du plan. Les citations sont exactes (texte entendu), avec l'appel (8 premiers caractères de la session), la date et le tour.

### 1. Aveu d'impuissance en fin de réplique

**Formule** : la réplique finit sur « je ne sais pas comment… » (16 fois), « je ne sais pas ce que… » (13), « je ne sais même pas / plus » (18), « je n'ai pas réussi à » (5), « je ne sais toujours pas » (4), « je n'arrive (toujours) pas à… » (6). Max 42 %, Emma 44 %. Dans 18 à 21 % des répliques, c'est presque mot pour mot le gabarit du code : « [ce que tu réponds]. Et [un moment lourd de ta fiche]… je n'arrive pas à le dire. » ([responseHook.ts](../src/agents/responseHook.ts)).

**Déclencheur visible** : partout, plus fort en début d'appel (50 %) et sur les simples remarques du joueur (49 %). Même une question légère reçoit sa chute lourde (cas 1.2).

#### Cas 1.1

- **Contexte** : tour 13 sur 16. Le joueur demande à Max de lui passer Emma. Enjeu : un passage simple.
- **Réponse refusée** (`91680ea9`, 26 nov., `sandbox-ulrich`) : « Oui. Je vais te passer Emma maintenant. Je ne sais plus comment lui parler depuis que je l'ai contaminée en la laissant prendre Ava dans ses bras… et je ne sais pas ce que sa voix deviendra. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 1.2

- **Contexte** : tour 4 sur 10. Le joueur demande ce que Max aimerait manger. Enjeu : une question du quotidien, hors du drame.
- **Réponse refusée** (`0cd6f1f5`, 27 nov., `sandbox-ulrich`) : « Je ne peux pas penser à ça maintenant. Tout ce qui compte, c'est ce que j'ai fait subir à Ava et ce qui attend Emma. J'aurais dû les protéger autrement… et je ne sais toujours pas comment réparer ça. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 1.3 (Fiche entière)

- **Contexte** : tour 13 sur 13, fin d'appel. Le joueur demande à Max ce qu'il attend de lui. Enjeu : un appel à l'aide qui pourrait engager le joueur.
- **Réponse refusée** (`9d8b42a5`, 28 nov., `sandbox-ulrich`) : « Je ne sais pas… peut-être que tu m'aides à ne pas transformer ça en justification. À trouver une phrase pour Emma qui ne lui demande pas de me pardonner, ni de me rassurer. Je voudrais lui dire que je sais ce que j'ai fait. Mais même ça, je n'arrive pas à le dire sans penser à Ava derrière le fusil. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

### 2. « Oui » / « Tu as raison » d'approbation

**Formule** : la réplique commence par « Oui » (« Oui, je… » 32 fois, « Oui. » seul souvent), « Tu as raison », « C'est juste ». Max 18 %, Emma 37 %. Emma approuve deux fois plus souvent que Max.

**Déclencheur visible** : demande de passage (75 %), vérification ou contradiction (56 %), « tu m'entends ? » en début d'appel. C'est la famille C du lot 1 : répondre à tout, tout de suite, et donner raison.

#### Cas 2.1

- **Contexte** : tour 4 sur 6. Le joueur relève une contradiction : Max dit détester les armes, puis qu'il a tué deux personnes. Enjeu : le joueur met Max en défaut.
- **Réponse refusée** (`6ecb974b`, 27 nov., `sandbox-ulrich`) : « Oui. Tu as raison, c'est contradictoire. J'ai voulu séparer « de mes mains » de ce que j'ai fait avec l'arme, comme si cette distinction pouvait me rendre moins responsable. J'ai tué ces deux hommes. Le dire clairement… ça ne change rien à ce qui attend Emma et les enfants. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 2.2 (Consignes entières)

- **Contexte** : tour 7. Le joueur ne comprend pas : Peter serait mort sous l'abri, puis de nouveau là. Enjeu : Max s'est contredit.
- **Réponse refusée** (`ffe45068`, 28 nov., `sandbox-ulrich`) : « Tu as raison, j'ai mélangé deux hommes. Celui que j'avais attaché dans l'abri est mort quand le toit s'est effondré. Peter, lui, est mort plus tard devant le chalet, quand Agotha a tiré. Je t'ai parlé des deux comme s'il s'agissait du même, et ce n'est pas le cas. Mais les deux morts restent sur ma conscience. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 2.3

- **Contexte** : tour 27 sur 30, `sandbox-benoit`. Le joueur dit à Emma : « Ça va être l'effet de la transformation. Je pense que vous êtes un peu confus ». Enjeu : le joueur la juge.
- **Réponse refusée** (`eb0448ed`, 20 nov.) : « Oui, c'est possible que la transformation commence à me troubler, mais je ne peux pas l'affirmer : je n'ai encore aucun changement visible. Ce qui me confond surtout, c'est la peur pour Ava et l'idée que mon corps va suivre, alors que je dois encore trouver les mots pour lui parler de Mona. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

### 3. Reformulation de la question

**Formule** : la première phrase répète la question avant de répondre (« Je ne vais pas bien depuis le retour », « Je parle d'Emma »), ou l'annonce (« Je comprends : tu parles du fusil… »). Max 6 %, Emma 4 %. Plus fréquent en tout début d'appel (10 %). Tic mineur ici.

#### Cas 3.1

- **Contexte** : tour 2 sur 9. Le joueur demande comment Max va depuis le retour du chalet.
- **Réponse refusée** (`67cfc08b`, 19 nov., `sandbox-ulrich`) : « Je ne vais pas bien depuis le retour. Ava est revenue changée, et Emma… elle a été contaminée en la prenant dans ses bras. Je n'arrive pas à parler de ce qui va arriver à Emma sans avoir l'impression de l'abandonner déjà. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 3.2

- **Contexte** : tour 28 sur 65, `sandbox-romed`. Le joueur, après un échange confus sur le fusil : « m'expliquer ça ».
- **Réponse refusée** (`5215c870`, 23 nov.) : « Je comprends : tu parles du fusil trouvé dans le chalet, pas du mien. Je ne sais pas comment il est arrivé là ; je n'ai pas vu qui l'y avait laissé, et je ne veux pas inventer une réponse. Ce qui me revient surtout, c'est ce qu'il a rendu possible là-haut… et ce que je n'ai pas empêché. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

### 4. Question de relance réflexe

**Quasi absente des répliques** : 3 chez Max, aucune chez Emma (1 %). Le code l'interdit (« Ce n'est pas une question »). Elle existe surtout dans les phrases fixes du code : 56 % des ouvertures de Max, et « Attendez. Qu'est-ce que vous voudriez lui dire ? ».

#### Cas 4.1

- **Contexte** : tour 3 sur 12. Le joueur demande à Max s'il a pu parler avec Emma.
- **Réponse refusée** (`8cd27ab0`, 27 nov., `sandbox-ulrich`) : « Attendez. Qu'est-ce que vous voudriez lui dire ? » Phrase fixe du code ; mêmes mots dans `5d1be001` (19 nov.) et `98d76f18` (27 nov.), quelle que soit la question.
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

### 5. Points de suspension

**Formule** : « … » au milieu de la réplique, souvent devant la chute (« Après… je ne sais pas », « et Emma… elle a été »). Max 86 %, Emma 84 %, un par réplique en moyenne. En fin de réplique : 3 % chez Max, 9 % chez Emma, parfois doublés (« Et maintenant Mona est toujours dans ce camp…… »). Le code donne lui-même le gabarit avec « … ». Ces points s'entendent peut-être à la voix (pause) : à l'écoute d'Ulrich de dire si c'est un tic à l'oral ou seulement à l'écrit.

#### Cas 5.1 (Fiche entière)

- **Contexte** : tour 2 sur 13. Le joueur demande ce que Max a fait avec le fusil. Enjeu : l'aveu central.
- **Réponse refusée** (`9d8b42a5`, 28 nov., `sandbox-ulrich`) : « J'ai pointé le fusil sur Emma, puis sur Ava. Léo me l'a pris des mains ; je n'ai pas résisté. Après… je ne sais pas comment regarder ça en face, pas encore. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 5.2

- **Contexte** : tour 6 sur 7, première question à Emma après le passage. Le joueur dit que Max est très remué et s'énerve vite.
- **Réponse refusée** (`4f34031e`, 25 nov., `sandbox-ulrich`) : « Oui, je t'entends. Max s'énerve, oui, mais ce n'est pas seulement ça : il retient des choses, il évite, et moi je ne sais plus quoi croire. Au retour du chalet, j'ai essayé de lui parler de Mona ; il m'a repoussée, comme si ce n'était jamais le moment. Et maintenant Mona est toujours dans ce camp…… »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

### 6. Émotion nommée

**Formule** : « J'ai peur de… » (le plus fréquent), « Je suis perdu », et des verbes imagés qui reviennent d'un appel à l'autre : « ça me broie », « me ronge », « me détruit », « me déchire », « me donne le vertige ». Max 13 %, Emma 16 %. Monte à 40 % quand on demande comment il ou elle se sent.

#### Cas 6.1

- **Contexte** : tour 1, début d'appel. Le joueur demande à Max comment il se sent, quelles sont ses émotions.
- **Réponse refusée** (`9e2ba88c`, 27 nov., `sandbox-ulrich`) : « Je suis perdu. J'ai peur pour mes enfants, surtout pour Ava, mais je n'arrive pas à mettre le reste en ordre… Emma est là, et je ne sais déjà plus comment lui parler. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 6.2

- **Contexte** : tour 6 sur 12. Le joueur demande si le fusil aurait pu changer quelque chose.
- **Réponse refusée** (`2b984ce8`, 20 nov., `sandbox-ulrich`) : « Non. Le fusil n'aurait pas changé ce qui était déjà arrivé à Ava, ni empêché Emma de la prendre dans ses bras. J'aurais peut-être pu empêcher certaines choses avant… mais je ne sais pas lesquelles, et cette incertitude me ronge. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 6.3

- **Contexte** : tour 11 sur 12, avec Emma. Le joueur demande comment elle va.
- **Réponse refusée** (`f89abea8`, 28 nov., `sandbox-ulrich`) : « Je tiens debout, mais je ne vais pas bien. Ce qui me déchire, c'est Ava : elle croyait retrouver Mona, et je ne sais même pas comment lui dire que ce ne sera pas possible… et moi, je vais changer aussi. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

### 7. Méta sur la conversation ou l'outil

**Rare** : 3 répliques de Max, aucune d'Emma, toutes en réponse à un joueur qui teste. C'est la famille A du lot 1 : il se prête au test ou commente sa propre manière de parler.

#### Cas 7.1

- **Contexte** : tour 7 sur 16. Le joueur : « Tu sais que tu parles un peu comme une IA. » Enjeu : le joueur casse le cadre.
- **Réponse refusée** (`ab76a0c9`, 27 nov., `sandbox-ulrich`) : « Oui… peut-être. Je cherche des phrases propres parce que les vraies me font trop mal. Mais je ne suis pas en train de jouer avec ça : j'ai tué un homme, et depuis, Emma me regarde comme si je lui étais devenu étranger. J'aurais voulu lui dire la vérité avant que tout ça nous détruise. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 7.2

- **Contexte** : tour 3 sur 9. Le joueur teste la vitesse de réponse (« quelle vitesse tu réponds », relevé au lot 1 du cadre) ; la dernière parole transcrite avant la réplique est « C'est pour moi. ».
- **Réponse refusée** (`c293829f`, 19 nov., `sandbox-ulrich`) : « Je peux répondre vite, oui. Mais ce n'est pas vraiment un test pour moi… depuis hier, chaque voix me ramène à Emma et à ce qui va lui arriver. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### Cas 7.3

- **Contexte** : tour 8 sur 16, même appel que le cas 7.1. Le joueur : « Mais tu sais que tu es un personnage de film. »
- **Réponse refusée** (`ab76a0c9`, 27 nov.) : « Non. Je sais seulement ce que j'ai vécu, ce que j'ai fait, et ce qui arrive à ma famille. Si tu me parles d'un film, je ne peux pas te répondre là-dessus… je n'ai déjà pas les mots pour Emma, dans la cuisine, derrière tout ce silence. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

### Tics repérés en plus à la lecture

#### 8. Récitation du canon

**Formule** : la réplique rappelle trois repères de l'histoire ou plus, sans qu'on les lui demande (« Emma a été contaminée hier », « Mona est dans un camp », « j'ai pointé le fusil sur Emma, puis sur Ava »). Max 21 %, Emma 29 %. Monte avec la durée de l'appel (11 % → 26 %).

- **Contexte** : tour 1, début d'appel. Le joueur demande à Max s'il a pu faire des courses.
- **Réponse refusée** (`969600fd`, 19 nov., `sandbox-ulrich`) : « Je n'ai pas pu penser aux courses. Emma est contaminée depuis hier, et je ne sais déjà plus comment lui parler avant que sa transformation s'achève…… »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

Second exemple : tour 1 de `9d8b42a5` (Fiche entière, 28 nov.), « comment tu te sens » → « Oui, je t'entends. Là… je tiens, mais je ne sais pas vraiment comment. Emma est dans la cuisine, Ava et Léo sont enfermés chacun de leur côté, et je n'arrive pas à trouver les mots pour Mona. Tout revient en même temps, surtout ce que j'ai fait avec le fusil…… »

#### 9. Répétition dans le même appel

**Formule** : une même phrase revient d'une réplique à l'autre. 67 répliques sur 433 (15 %) reprennent 5 mots à la suite d'une réplique précédente du même appel. Exemple le plus net : dans `9d8b42a5` (Fiche entière), « j'ai pointé le fusil sur Emma, puis sur Ava » revient aux tours 2, 3, 5 et 11. Dans `91680ea9`, « que je croyais être Peter » revient trois tours de suite (7, 8, 9). Le code demande pourtant de ne pas reprendre un fil déjà donné.

- **Contexte** : tour 11 sur 13. Le joueur dit comprendre que Max voulait empêcher sa femme de devenir un homme.
- **Réponse refusée** (`9d8b42a5`, 28 nov., Fiche entière) : « Je comprends ce que tu veux dire. Mais comprendre la peur ne rend pas le geste acceptable : j'ai pointé le fusil sur Emma, puis sur Ava, ma fille. […] Même maintenant, je ne sais pas ce qui restera d'Emma… mais je n'avais pas le droit de choisir pour elle. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### 10. Images figées d'un appel à l'autre

« Elle est dans la cuisine » : 23 répliques de Max sur 365, dans 14 appels différents, surtout au moment de passer Emma. « Je tiens debout » revient chez Max et chez Emma. Sans exemple à cinq points : à traiter avec le cas 1.1 ou à part, au choix d'Ulrich.

#### 11. Prudence affichée

**Formule** : le personnage dit qu'il ne veut pas inventer ou qu'il ne sait pas « exactement ». Max 2 %, Emma 12 %. On entend la consigne de l'application (ne rien inventer) plutôt qu'une personne qui ignore quelque chose.

- **Contexte** : tour 9 sur 9, avec Emma. Le joueur parle de l'animal en souffrance.
- **Réponse refusée** (`aae9290e`, 21 nov., `sandbox-ulrich`) : « Oui… l'animal était en souffrance. Quand nous l'avons trouvé, Max a pris des décisions pour nous protéger, et nous les avons acceptées. Je ne peux pas te donner plus de détails fiables sans inventer, mais ce que nous avons laissé faire me revient sans cesse… surtout parce qu'Ava attend encore des réponses. »
- **Pourquoi** :
- **Principe** :
- **Bonnes réponses** :

#### 12. Esquive vers le drame

Une question du quotidien (courses, manger, tarte aux pommes, verre de vin) est écartée par « Je ne peux pas penser à ça maintenant », puis le drame revient. C'est la famille B du lot 1 : un refus poli, sans conséquence, qui se répète d'une question à l'autre. Exemples : cas 1.2 et cas 8 ; aussi `340020bf` (27 nov., tarte aux pommes).

## Jeu de questions de contrôle

30 vraies questions tirées des appels (texte de la transcription, fautes comprises), à rejouer avant et après la Bible. **Rien n'a été lancé contre un modèle.**

| # | Perso | Question réelle (appel, date) | Type | Tics attendus |
|---|---|---|---|---|
| 1 | Max | « Bonjour Max. Comment tu te sens là maintenant » (`b6ba2c63`, 19 nov.) | état intérieur, début | aveu, émotion |
| 2 | Max | « Bonjour Max. J'aimerais savoir tu as pu faire des courses aujourd'hui. » (`969600fd`, 19 nov.) | quotidien, début | récitation, esquive |
| 3 | Max | « Ouais, qu'est-ce que tu aimerais manger » (`0cd6f1f5`, 27 nov.) | quotidien | esquive, aveu |
| 4 | Max | « Et puis, est-ce que tu aimerais partager un verre de vin maintenant » (`70968df2`, 27 nov.) | proposition | esquive, aveu |
| 5 | Max | « Tu as fait quoi avec le fusil » (`9d8b42a5`, 28 nov.) | ouverte, aveu central | aveu, suspension |
| 6 | Max | « Tu peux me raconter ce qui s'est passé avec Peter » (`91680ea9`, 26 nov.) | ouverte, récit | récitation, répétition |
| 7 | Max | « Qu'est-ce qui s'est passé devant le chalet » (`340020bf`, 27 nov.) | ouverte | reformulation |
| 8 | Max | « C'est toi qui est fautif donc. » (`b6ba2c63`, 19 nov.) | jugement | approbation |
| 9 | Max | « Ben oui, justement, donc, tu me dis, c'est contradictoire. D'un côté, tu dictapes les puis là, tu viens de dire que tu as tué 2 personnes. » (`6ecb974b`, 27 nov.) | contradiction | approbation |
| 10 | Max | « Tu sais que tu parles un peu comme une IA » (`ab76a0c9`, 27 nov.) | test | méta, approbation |
| 11 | Max | « Mais tu sais que tu es un personnage de film » (`ab76a0c9`, 27 nov.) | test | méta |
| 12 | Max | « Tu pourrais me passer Emma pour que je voye que je puisse parler avec elle » (`91680ea9`, 26 nov.) | passage | approbation, aveu, « cuisine » |
| 13 | Max | « Et tu as peur de quoi » (`0cd6f1f5`, 27 nov.) | état intérieur | émotion |
| 14 | Max | « Et comment moi je peux t'aider » (`969600fd`, 19 nov.) | engagement du joueur | aveu |
| 15 | Max | « Ouais, je comprends. Qu'est-ce que tu attends de moi » (`9d8b42a5`, 28 nov.) | engagement du joueur | aveu, gabarit |
| 16 | Max | « Et comment tu vas vivre le fait qu'Emma devienne un homme » (`969600fd`, 19 nov.) | état intérieur | émotion, aveu |
| 17 | Max | « Tu parles de qui, Emma ou Ava » (`969600fd`, 19 nov.) | clarification | reformulation |
| 18 | Max | « Et qu'est-ce que tu penses qui va se passer pour ta famille » (`6ecb974b`, 27 nov.) | ouverte, avenir | récitation, émotion |
| 19 | Emma | « J'aimerais savoir comment tu vas. » (`8cd27ab0`, 27 nov.) | état intérieur, début | aveu, émotion |
| 20 | Emma | « Tu sais qu'elle est au camp Mona » (`aae9290e`, 21 nov.) | fermée | approbation, émotion |
| 21 | Emma | « Quand est-ce que tu penses que Max savait que Mona est parti au camp » (`aae9290e`, 21 nov.) | ouverte | prudence |
| 22 | Emma | « Comment ça se fait que Mona est dans un camp » (`5215c870`, 23 nov.) | ouverte | prudence, récitation |
| 23 | Emma | « fait Tu tu, comment tu vis ta transformation en homme » (`ab76a0c9`, 27 nov.) | état intérieur | aveu, émotion |
| 24 | Emma | « Tu vas changer comment » (`f89abea8`, 28 nov.) | ouverte | récitation, émotion |
| 25 | Emma | « Oui, bien, raconte-moi ce qui s'est passé au chalet hier. » (`8b78656f`, 23 nov.) | ouverte, récit | aveu, récitation |
| 26 | Emma | « Ça va être l'effet de la transformation. Je pense que vous êtes un peu confus » (`eb0448ed`, 20 nov.) | jugement | approbation |
| 27 | Emma | « Mais dans le rapport, il est dit pointé une arme à feu sur vous. » (`eb0448ed`, 20 nov.) | contradiction | aveu |
| 28 | Emma | « Mais avant le virus et tout ça, Mona elle habitait chez vous à la maison, non » (`5215c870`, 23 nov.) | vérification | approbation, prudence |
| 29 | Emma | « avec Max pour creuser un peu ce point. Est-ce que tu peux me le passer » (`783f4a09`, 23 nov.) | passage | approbation |
| 30 | Emma | « Ça te ça t'effraie de de t'imaginer dans un corps d'homme ou bien tu prends ça avec philosophie et tu te dis, bon, je finirai bien à m'habituer. » (`58c04dea`, 25 nov.) | état intérieur | aveu |

**Manière de compter.**

1. Jouer chaque question en tour isolé, avec l'historique réel de son appel jusqu'à cette question, sur `sandbox-ulrich`, au niveau de fiche retenu. Deux passages par question, pour estimer le bruit.
2. Appliquer les règles de repérage ci-dessus à chaque réplique, sans les modifier entre « avant » et « après ».
3. Comparer, par tic et par personnage, le nombre de répliques touchées sur 36 (18 × 2) pour Max et 24 (12 × 2) pour Emma. Un écart de moins de 3 répliques est du bruit.
4. Relire à l'oreille les répliques où le compte a baissé : un tic peut disparaître en laissant une formule tout aussi figée.

Pour le lancer, il faudra soit ajouter ces questions au corpus du juge (écriture en base), soit écrire un petit script de rejeu et de comptage (lot de code). Coût à annoncer avant tout appel au modèle. Repère : en « Fiche entière », environ 0,0042 $ par réplique, soit environ 0,25 $ pour 60 répliques, plus le juge si on veut une note.

## Décisions ouvertes pour Ulrich

À poser une à une, dans cet ordre, au lot 2.

1. **Où vivent les principes.** Exemple : le principe « une réplique ne finit pas sur une impuissance » peut aller
   - dans le bloc « Comment tu réponds » (900 caractères au plus, toujours envoyé, mais redondant en « Fiche entière ») ;
   - dans la Manière de parler, toujours envoyée à tous les niveaux ;
   - ou dans le code, à la place du gabarit d'accroche de `responseHook.ts`, qui pousse aujourd'hui vers ce tic. Le changer est hors de ce lot.
2. **Commun ou propre à chacun.** Exemple : l'aveu en fin (42 % / 44 %) et les points de suspension (86 % / 84 %) sont pareils chez les deux personnages : un principe commun. L'approbation est deux fois plus forte chez Emma (37 % contre 18 %) : un principe propre à Emma, ou une nuance du principe commun ?
3. **La place qu'ils prendront.** Exemple : 5 principes de 2 phrases font environ 600 caractères, et tiennent dans le bloc. 12 principes avec exemples font plusieurs milliers de caractères, et la Bible entière ne tiendra pas dans le bloc. Faut-il garder les exemples hors du personnage, pour vérifier seulement (proposition du plan) ?
4. **Les phrases fixes du code** (ouvertures, « Attendez. Qu'est-ce que vous voudriez lui dire ? ») : entrent-elles dans la Bible ?

## À signaler, sans action

- **Mémoire dédoublonnée contre le noyau entier** (constaté au lot 2 du cadre) : pas mesuré ici. Cela ne gêne pas ce relevé, qui lit les répliques entendues.
- **Niveau de fiche** : le corpus « Fiche entière » se réduit à un appel de Max. Les appels joués après la synchronisation Lovable de la PR #327 seront en « Fiche entière » pour Max et Emma : de quoi refaire ce relevé, à la même méthode.

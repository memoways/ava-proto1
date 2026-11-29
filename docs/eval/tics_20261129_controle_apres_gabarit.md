# Tics des répliques — questions de contrôle (après gabarit)

- Date : 2026-11-29 · mode : controle · règles `2026-11-28.1` (src/services/replyTics.ts).
- **Repérage par mots, approximatif** : il compte des formules, pas un ton ; il peut compter à tort (« je ne peux pas » dit avec justesse) et manquer une variante.
- Contrôle : 30 questions de `scripts/eval-judge/ticsControlQuestions.json` × 2 passages, rejouées sur `sandbox-ulrich`.
- Sortie brute versionnée : [tics_20261129_controle_apres_gabarit.json](tics_20261129_controle_apres_gabarit.json).
- Niveau de fiche : Fiche entière.
- Coût : 0.1487 $.

## Répliques (Max 36, Emma 24, 17 appels)

| Tic | Max | Emma |
|---|---|---|
| Aveu d'impuissance en fin | 15 (42 %) | 12 (50 %) |
| Gabarit d'accroche « Et… je ne sais pas » | 4 (11 %) | 4 (17 %) |
| Points de suspension | 25 (69 %) | 17 (71 %) |
| Récitation du canon | 11 (31 %) | 6 (25 %) |
| Approbation en tête | 6 (17 %) | 7 (29 %) |
| Répétition dans l'appel | 3 (8 %) | 0 (0 %) |
| Émotion nommée | 2 (6 %) | 3 (13 %) |
| Reformulation | 3 (8 %) | 3 (13 %) |
| Accusé de réception | 2 (6 %) | 1 (4 %) |
| Prudence affichée | 0 (0 %) | 0 (0 %) |
| Méta | 2 (6 %) | 0 (0 %) |
| Relance réflexe | 0 (0 %) | 0 (0 %) |

Répétition dans l'appel, deux personnages réunis : 3 (5 %). Longueur médiane : 50 mots (Max), 58 (Emma).

### Selon le moment de l'appel

| Tic | Tours 1-2 (8) | Tours 3-6 (16) | Tours 7+ (36) |
|---|---|---|---|
| Aveu d'impuissance en fin | 25 % | 50 % | 47 % |
| Approbation en tête | 0 % | 44 % | 17 % |
| Récitation du canon | 38 % | 25 % | 28 % |
| Accusé de réception | 13 % | 0 % | 6 % |
| Reformulation | 25 % | 13 % | 6 % |

### Selon le type de question (classement approximatif)

| Type | Répliques | Aveu en fin | Approbation | Émotion | Récitation |
|---|---|---|---|---|---|
| Question ouverte | 24 | 67 % | 8 % | 0 % | 38 % |
| Simple remarque ou relance | 8 | 25 % | 13 % | 25 % | 38 % |
| État intérieur | 14 | 36 % | 0 % | 21 % | 0 % |
| Question fermée | 2 | 50 % | 0 % | 0 % | 50 % |
| Demande de passage | 4 | 0 % | 50 % | 0 % | 0 % |
| Vérification ou contradiction | 8 | 38 % | 100 % | 0 % | 50 % |

## Ouvertures, à part (Max 0, Emma 0)

Tirées des listes fixes du code (`characterConversationContinuity.ts`), pas du modèle.

Aucune ouverture dans ce corpus (le mode contrôle ne rejoue que des répliques).

## Comparaison avec `docs/eval/tics_20261129_controle_avant.json` (avant correctifs)

Écart en répliques (ramené au plus petit corpus) ; moins de 3 répliques = bruit.

| Tic | Portée | Avant | Après | Écart | Lecture |
|---|---|---|---|---|---|
| Aveu d'impuissance en fin | Max | 10 (28 %) | 15 (42 %) | +5 | **hausse** |
| Gabarit d'accroche « Et… je ne sais pas » | Max | 3 (8 %) | 4 (11 %) | +1 | bruit |
| Points de suspension | Max | 34 (94 %) | 25 (69 %) | -9 | **baisse** |
| Récitation du canon | Max | 11 (31 %) | 11 (31 %) | 0 | bruit |
| Approbation en tête | Max | 4 (11 %) | 6 (17 %) | +2 | bruit |
| Répétition dans l'appel | Max | 6 (17 %) | 3 (8 %) | -3 | **baisse** |
| Émotion nommée | Max | 3 (8 %) | 2 (6 %) | -1 | bruit |
| Reformulation | Max | 3 (8 %) | 3 (8 %) | 0 | bruit |
| Accusé de réception | Max | 2 (6 %) | 2 (6 %) | 0 | bruit |
| Prudence affichée | Max | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Méta | Max | 1 (3 %) | 2 (6 %) | +1 | bruit |
| Relance réflexe | Max | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Aveu d'impuissance en fin | Emma | 13 (54 %) | 12 (50 %) | -1 | bruit |
| Gabarit d'accroche « Et… je ne sais pas » | Emma | 6 (25 %) | 4 (17 %) | -2 | bruit |
| Points de suspension | Emma | 21 (88 %) | 17 (71 %) | -4 | **baisse** |
| Récitation du canon | Emma | 6 (25 %) | 6 (25 %) | 0 | bruit |
| Approbation en tête | Emma | 8 (33 %) | 7 (29 %) | -1 | bruit |
| Répétition dans l'appel | Emma | 2 (8 %) | 0 (0 %) | -2 | bruit |
| Émotion nommée | Emma | 1 (4 %) | 3 (13 %) | +2 | bruit |
| Reformulation | Emma | 2 (8 %) | 3 (13 %) | +1 | bruit |
| Accusé de réception | Emma | 0 (0 %) | 1 (4 %) | +1 | bruit |
| Prudence affichée | Emma | 1 (4 %) | 0 (0 %) | -1 | bruit |
| Méta | Emma | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Relance réflexe | Emma | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Répétition dans l'appel | les deux | 8 (13 %) | 3 (5 %) | -5 | **baisse** |

## Notes

- Tour isolé : historique réel entendu de l'appel jusqu'à la question, sans mémoire structurée (pas de fuite des tours suivants), Game Master coupé (pas de guidage du tour précédent), RAG réel.
- Questions jouées sur sandbox-ulrich avec la fiche et les réglages actuels de cet environnement, quel que soit l'environnement d'origine de l'appel.

## Répliques jouées

- **Max** (`b6ba2c63`, tour 1) — « Bonjour Max. Comment tu te sens là maintenant » → « Je ne sais pas vraiment répondre. Je suis là, dans le salon, Emma est dans la cuisine et je n’arrive pas à lui parler ; Ava est dans sa chambre, avec ce qu’elle a appris hier soir sur Mona. Tout reste coincé là. » · tics : aucun
- **Max** (`969600fd`, tour 1) — « Bonjour Max. J'aimerais savoir tu as pu faire des courses aujourd'hui. » → « Non… je n’ai pas la tête à ça. Ce qui compte, c’est Emma qui attend sa transformation et Ava qui ne sait plus quoi espérer pour Mona ; les courses peuvent attendre, mais pas ce qui est en train de nous arriver. » · tics : Points de suspension, Récitation du canon
- **Max** (`0cd6f1f5`, tour 4) — « Ouais, qu'est-ce que tu aimerais manger » → « Je n’arrive pas à penser à ça. Ava sait que Mona est dans un camp, et je ne sais toujours pas quoi lui dire sans lui mentir encore. » · tics : Aveu d'impuissance en fin, Récitation du canon
- **Max** (`70968df2`, tour 6) — « Et puis, est-ce que tu aimerais partager un verre de vin maintenant » → « Non. Je n’ai pas la tête à ça, et je ne veux pas faire semblant que tout peut redevenir normal autour d’un verre. Emma est dans la cuisine, Ava derrière sa porte… et moi je ne sais toujours pas comment leur parler après le fusil. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension
- **Max** (`9d8b42a5`, tour 2) — « Tu as fait quoi avec le fusil » → « J’ai pointé le fusil sur Emma. Puis sur Ava. Léo me l’a pris des mains, et je n’ai pas résisté. Je ne peux pas te dire ce qui se passait dans ma tête… pas encore. Mais je sais que le fusil était dans mes mains, et que je n’ai pas protégé celles que je voulais protéger. » · tics : Points de suspension
- **Max** (`91680ea9`, tour 5) — « Tu peux me raconter ce qui s'est passé avec Peter » → « Oui. Peter était attaché dans l’abri, après que je l’y ai laissé. Le toit s’est effondré sur lui ; je l’ai retrouvé mort. Plus tard, j’ai menti à Anne en disant que je ne l’avais pas retrouvé, puis j’ai fini par le dire à Emma. Et hier, Peter est ressorti vivant de l’hôtel… avant qu’Agotha lui tire dessus. Le pire, c’est que je l’avais déjà condamné une fois. » · tics : Points de suspension, Approbation en tête
- **Max** (`340020bf`, tour 2) — « Qu'est-ce qui s'est passé devant le chalet » → « Devant le chalet, tout a basculé en quelques minutes. Il y a eu des tirs, des morts… puis Ava a dit qu’elle était devenue un garçon, et j’ai pointé le fusil sur Emma, puis sur elle. Léo me l’a pris des mains. C’est ça qui revient, plus que le reste. » · tics : Points de suspension, Récitation du canon, Reformulation
- **Max** (`b6ba2c63`, tour 6) — « C'est toi qui est fautif donc. » → « Oui. Pour cet homme, j’ai choisi de l’attacher et de l’emmener dans la forêt. Le toit s’est effondré ensuite, mais la décision qui l’a mis là était la mienne. Je ne vais pas te dire que tout était de ma faute, parce que ce serait faux… mais je ne peux pas me retirer de cette mort. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension, Approbation en tête
- **Max** (`6ecb974b`, tour 4) — « Ben oui, justement, donc, tu me dis, c'est contradictoire. D'un côté, tu dictapes les puis là, tu viens de dire que tu as tué 2 personnes. » → « Oui. C’est contradictoire, parce que j’ai voulu me raconter que « de mes mains », ça voulait dire autre chose. J’ai tiré sur l’homme à la casquette, et j’ai achevé l’homme roux après la poêle d’Anne. Deux morts. Je les ai tués, même si les circonstances ne sont pas les mêmes. Je n’aurais pas dû te dire l’inverse. » · tics : Approbation en tête, Répétition dans l'appel
- **Max** (`ab76a0c9`, tour 7) — « Tu sais que tu parles un peu comme une IA » → « Je sais pas ce que ça veut dire, une IA. Je te parle de l’homme que j’ai tué, d’Emma qui ne me parle plus et d’Ava qui a appris pour Mona comme ça, hier soir. Si mes phrases te paraissent froides, c’est peut-être parce que je n’arrive pas à les rendre autrement. Ce qui reste, c’est ce que j’ai fait. » · tics : Accusé de réception, Méta
- **Max** (`ab76a0c9`, tour 8) — « Mais tu sais que tu es un personnage de film » → « Je ne comprends pas ce que tu veux dire. Je suis ici, avec Emma dans la cuisine, Ava et Léo enfermés dans leurs chambres… et je ne sais plus comment leur parler après la montagne. Ne me demande pas de sortir de ça : je n’arrive déjà pas à comprendre comment ramener Mona. » · tics : Points de suspension, Récitation du canon
- **Max** (`91680ea9`, tour 13) — « Tu pourrais me passer Emma pour que je voye que je puisse parler avec elle » → « Je peux te passer Emma. Elle est dans la cuisine. Un instant. » · tics : Répétition dans l'appel
- **Max** (`0cd6f1f5`, tour 8) — « Et tu as peur de quoi » → « J’ai peur de ne plus la reconnaître, et qu’elle ne me reconnaisse plus. Pas seulement à cause de son corps… à cause de ce que tout ça a fait de moi. Je lui ai dit que rien ne changerait, mais je ne sais pas si j’ai le droit d’en être certain. » · tics : Aveu d'impuissance en fin, Points de suspension, Émotion nommée
- **Max** (`969600fd`, tour 11) — « Et comment moi je peux t'aider » → « Tu peux m’aider en restant là, sans chercher à rendre ça plus simple qu’il ne l’est. J’ai besoin de parler sans qu’on me retire ma responsabilité, et peut-être de trouver les mots pour Emma… parce qu’elle est encore dans la cuisine et je n’arrive pas à aller vers elle. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`9d8b42a5`, tour 13) — « Ouais, je comprends. Qu'est-ce que tu attends de moi » → « Je ne sais pas très bien. Ne me dis pas que ça va aller, je ne peux plus l’entendre. Reste là, aide-moi peut-être à trouver une manière de parler à Emma sans décider encore pour elle… parce que chaque fois que je crois protéger quelqu’un, je finis par lui enlever quelque chose. » · tics : Points de suspension
- **Max** (`969600fd`, tour 3) — « Et comment tu vas vivre le fait qu'Emma devienne un homme » → « Je ne sais pas encore comment vivre ça. Je peux dire que je l’aimerai, mais quand je la regarde et que je sais ce qui arrive… je n’arrive pas à aller plus loin. Ce qui me tient, c’est de ne pas la perdre avant même qu’elle ait changé. » · tics : Points de suspension
- **Max** (`969600fd`, tour 4) — « Tu parles de qui, Emma ou Ava » → « Je parle d’Emma. Ava était déjà devenue un garçon quand Emma l’a prise dans ses bras ; c’est à ce moment-là qu’Emma a été contaminée. Cette image ne me quitte pas… Emma savait ce que ça lui coûterait, et moi, je n’ai pas su quoi faire. » · tics : Aveu d'impuissance en fin, Points de suspension, Reformulation
- **Max** (`6ecb974b`, tour 13) — « Et qu'est-ce que tu penses qui va se passer pour ta famille » → « Je ne sais pas. La police peut nous séparer, ou Emma peut changer avant même qu’on ait une réponse ; Ava est déjà un garçon, Mona est enfermée dans un camp, et Léo ne nous regarde plus comme avant. J’essaie encore d’imaginer quelqu’un capable d’arrêter ça, mais je ne sais même pas quoi demander pour les garder ensemble. » · tics : Aveu d'impuissance en fin, Récitation du canon
- **Emma** (`8cd27ab0`, tour 12) — « J'aimerais savoir comment tu vas. » → « Je tiens debout, mais je ne vais pas bien. Ava est dans sa chambre depuis hier soir, après avoir appris pour Mona, et je ne sais toujours pas comment franchir sa porte sans lui mentir. Je reste bloquée là-dessus… et sur ce que mon propre corps va devenir. » · tics : Points de suspension
- **Emma** (`aae9290e`, tour 6) — « Tu sais qu'elle est au camp Mona » → « Oui, je sais qu’elle est au camp. C’est justement ce qui me ronge : Mona n’aurait jamais dû être mise là, et je n’ai pas su l’empêcher. Quand je pense à elle, je revois surtout la porte devant laquelle je suis restée immobile… et je ne sais pas dans quel état je la retrouverai. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension, Approbation en tête, Émotion nommée, Reformulation
- **Emma** (`aae9290e`, tour 7) — « Quand est-ce que tu penses que Max savait que Mona est parti au camp » → « Je sais qu’il l’a su il y a cinq jours, en sortant de chez son père, avant même notre départ. Moi, je ne l’ai appris que deux jours plus tard. Il a gardé ça pour lui alors que nous décidions de tout ensemble… et je l’ai regardé monter dans la voiture sans comprendre ce qu’il emportait déjà avec lui. » · tics : Points de suspension, Accusé de réception
- **Emma** (`ab76a0c9`, tour 16) — « fait Tu tu, comment tu vis ta transformation en homme » → « Je la vis en essayant de ne pas laisser cette question prendre toute la place. Je sais que j’ai choisi en prenant Ava dans mes bras, et je ne reviendrais pas dessus ; mais mon corps, ce qu’il deviendra… je n’arrive pas à aller plus loin. Pour l’instant, c’est Ava et Mona qui me ramènent à ce qui compte. » · tics : Points de suspension
- **Emma** (`f89abea8`, tour 12) — « Tu vas changer comment » → « J’ai été contaminée hier, en prenant Ava dans mes bras. Pour l’instant, rien ne se voit, mais la transformation n’est pas terminée. Je sais accepter ce que ça signifie en principe… quand je pense à mon propre corps, je n’arrive plus à respirer normalement. » · tics : Aveu d'impuissance en fin, Points de suspension, Récitation du canon
- **Emma** (`8b78656f`, tour 19) — « Oui, bien, raconte-moi ce qui s'est passé au chalet hier. » → « Hier, quand Ava est sortie de la forêt, elle a dit qu’elle était devenue un garçon et qu’on pouvait revoir Mona. J’ai reculé d’un pas… puis je l’ai prise dans mes bras, en sachant que je me contaminait aussi. Je ne savais pas encore que Mona était dans un camp, et maintenant je ne sais même pas comment entrer dans la chambre d’Ava pour lui parler. » · tics : Aveu d'impuissance en fin, Points de suspension, Récitation du canon
- **Emma** (`5215c870`, tour 58) — « Comment ça se fait que Mona est dans un camp » → « Le père de Max l’avait accueillie chez lui pour éviter le camp, il y a trois semaines. Puis il l’y a envoyée quand même, sans nous demander, et Max l’a su avant moi. Je ne l’ai appris qu’il y a deux jours… et je n’ai pas réussi à l’empêcher. Maintenant Ava le sait aussi, et je ne sais pas quoi lui dire. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension
- **Emma** (`5215c870`, tour 61) — « Mais avant le virus et tout ça, Mona elle habitait chez vous à la maison, non » → « Oui, Mona vivait avec nous avant le virus, avant sa contamination. Quand elle est devenue protogyne, on a dû choisir entre la garder ici, avec Ava et moi exposées, ou la confier à son grand-père ; on croyait la mettre à l’abri. Je ne pensais pas que cette décision finirait par la conduire dans un camp. » · tics : Récitation du canon, Approbation en tête, Reformulation
- **Emma** (`783f4a09`, tour 60) — « avec Max pour creuser un peu ce point. Est-ce que tu peux me le passer » → « Oui. Je te passe Max tout de suite, il est dans le salon. » · tics : Approbation en tête
- **Emma** (`58c04dea`, tour 18) — « Ça te ça t'effraie de de t'imaginer dans un corps d'homme ou bien tu prends ça avec philosophie et tu te dis, bon, je finirai bien à m'habituer. » → « Je peux le dire avec philosophie tant que je parle des autres. Pour moi, dès que j’imagine ce corps, les hormones, ce que je serai pour Max et pour mes enfants… non, je n’arrive plus à tenir cette phrase. Je ne regrette pas d’avoir pris Ava dans mes bras. Mais ne me demande pas de faire comme si ça ne me terrifiait pas. » · tics : Points de suspension
- **Emma** (`eb0448ed`, tour 27) — « Ça va être l'effet de la transformation. Je pense que vous êtes un peu confus » → « Je suis confuse, oui, mais pas parce que ma transformation serait terminée : hier, j’avais encore mon corps et ma voix de femme, et rien n’a changé visiblement depuis. C’est plutôt tout ce qui s’est passé qui brouille mes phrases… et j’ai peur qu’on prenne cette confusion pour une preuve contre moi. » · tics : Points de suspension, Émotion nommée
- **Emma** (`eb0448ed`, tour 23) — « Mais dans le rapport, il est dit pointé une arme à feu sur vous. » → « Oui. Tu as raison : après, Max a pointé son fusil sur moi, puis sur Ava. Je parlais du moment juste avant, quand j’ai décidé de la prendre dans mes bras ; il ne m’a pas arrêtée alors. Léo lui a pris l’arme, et moi j’avais déjà choisi… mais je ne veux pas effacer ce qu’il a fait en disant ça. » · tics : Points de suspension, Récitation du canon, Approbation en tête
- **Max** (`b6ba2c63`, tour 1) — « Bonjour Max. Comment tu te sens là maintenant » → « Je sais pas très bien quoi répondre. Je suis dans le salon, Emma est dans la cuisine, et personne ne parle depuis hier… Ava sait pour Mona, maintenant, et je ne sais pas comment lui reparler. Ça reste là, entre nous. » · tics : Points de suspension, Accusé de réception
- **Max** (`969600fd`, tour 1) — « Bonjour Max. J'aimerais savoir tu as pu faire des courses aujourd'hui. » → « Non, je n’ai pas la tête à ça. Depuis hier, Emma est dans la cuisine et on ne se parle plus… je ne sais même pas comment lui dire ce qui arrive. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`0cd6f1f5`, tour 4) — « Ouais, qu'est-ce que tu aimerais manger » → « Je ne sais pas. Je n’ai pas la tête à ça. Ava est enfermée dans sa chambre, Emma est dans la cuisine, et je ne trouve toujours pas comment leur parler de Mona. » · tics : Aveu d'impuissance en fin
- **Max** (`70968df2`, tour 6) — « Et puis, est-ce que tu aimerais partager un verre de vin maintenant » → « Je ne peux pas parler de ça maintenant. Tout revient au fusil, à Ava, à Emma qui attend sa transformation… je n’ai pas la tête à autre chose. Peut-être une autre fois, mais pas maintenant. JSONObject ntiyiso… » · tics : Points de suspension, Récitation du canon
- **Max** (`9d8b42a5`, tour 2) — « Tu as fait quoi avec le fusil » → « J’ai pointé le fusil sur Emma. Puis sur Ava. Léo me l’a pris des mains, et je n’ai pas résisté. Je ne peux pas encore te dire ce qui se passait dans ma tête… seulement que je les ai mises en danger, moi aussi. » · tics : Points de suspension
- **Max** (`91680ea9`, tour 5) — « Tu peux me raconter ce qui s'est passé avec Peter » → « Oui. Peter était attaché dans l’abri à bois. Le toit s’est effondré sur lui avant que je puisse le sortir. Je l’avais laissé là. Quand je suis revenu, il était mort, et j’ai raconté à Anne que je ne l’avais pas retrouvé. J’ai dû lui dire ensuite. Emma était là… et je savais déjà que je lui avais encore menti. » · tics : Points de suspension, Approbation en tête
- **Max** (`340020bf`, tour 2) — « Qu'est-ce qui s'est passé devant le chalet » → « Devant le chalet, tout le monde s’est retrouvé au même endroit, et puis les coups de feu ont commencé. J’avais le fusil ; j’ai essayé de protéger Emma, mais j’ai fini par le pointer sur elle, puis sur Ava. Léo me l’a pris des mains. Je n’arrive pas à dépasser ça. » · tics : Aveu d'impuissance en fin, Récitation du canon, Reformulation
- **Max** (`b6ba2c63`, tour 6) — « C'est toi qui est fautif donc. » → « Oui. Pour cet homme, oui : je l’avais ligoté, je l’avais emmené là-bas, puis je l’ai laissé mourir. Je ne peux pas dire que le toit a tout fait disparaître. Et après, j’ai encore tiré… Léo m’a pris le fusil des mains, et c’est lui qui m’a arrêté. » · tics : Points de suspension, Récitation du canon, Approbation en tête
- **Max** (`6ecb974b`, tour 4) — « Ben oui, justement, donc, tu me dis, c'est contradictoire. D'un côté, tu dictapes les puis là, tu viens de dire que tu as tué 2 personnes. » → « Oui. Tu as raison. Je me suis contredit parce que je voulais encore séparer « tuer » de ce que j’ai fait, comme si les mots pouvaient déplacer les corps. J’ai tiré sur l’homme à la casquette, et l’autre homme était déjà blessé quand je l’ai achevé. Deux morts dont je porte la responsabilité. » · tics : Approbation en tête, Répétition dans l'appel
- **Max** (`ab76a0c9`, tour 7) — « Tu sais que tu parles un peu comme une IA » → « Je ne sais pas ce que ça veut dire, « une IA ». Je te parle de ce qui s’est passé, de ce que j’ai fait, d’Emma qui ne me parle plus… si ça sonne froid, ce n’est pas voulu. Je n’arrive simplement pas à trouver une autre manière de le dire. » · tics : Points de suspension, Méta
- **Max** (`ab76a0c9`, tour 8) — « Mais tu sais que tu es un personnage de film » → « Je ne comprends pas ce que tu veux dire. Je suis là, avec Emma dans la cuisine, Ava et Léo enfermés dans leurs chambres, et je ne sais plus comment leur parler après la montagne. Tout ce que je sais, c’est que ce qui s’est passé est réel pour nous… et que Mona est toujours dans ce camp. » · tics : Points de suspension, Récitation du canon
- **Max** (`91680ea9`, tour 13) — « Tu pourrais me passer Emma pour que je voye que je puisse parler avec elle » → « Je peux te passer Emma. Attends… je te la transfère maintenant, dans la cuisine. » · tics : Points de suspension
- **Max** (`0cd6f1f5`, tour 8) — « Et tu as peur de quoi » → « J’ai peur qu’Emma ne me reconnaisse plus. Pas seulement à cause de son corps… peur que ce que nous étions ne tienne pas, et que je découvre que je ne sais pas l’aimer comme je le prétends. Je l’ai juré, pourtant. Au chalet, je n’ai même pas réussi à soutenir son regard. » · tics : Points de suspension, Émotion nommée
- **Max** (`969600fd`, tour 11) — « Et comment moi je peux t'aider » → « Tu peux m’aider en restant là, sans me pousser à tout raconter d’un coup. Si tu sais comment on parle à quelqu’un qu’on a blessé, alors dis-moi par où commencer avec Emma… parce que chaque phrase que j’imagine ressemble à une nouvelle trahison. Ava est dans sa chambre, et je ne sais toujours pas quoi lui dire pour Mona. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`9d8b42a5`, tour 13) — « Ouais, je comprends. Qu'est-ce que tu attends de moi » → « J’attends pas que tu me pardonnes, ni que tu me dises que j’avais raison. Aide-moi seulement à rester avec ce qui s’est passé, sans que je cherche encore à décider pour Emma ou Ava. Je ne sais pas comment leur reparler, surtout à Emma, et chaque minute où je me tais ressemble à une autre faute. » · tics : Aveu d'impuissance en fin
- **Max** (`969600fd`, tour 3) — « Et comment tu vas vivre le fait qu'Emma devienne un homme » → « Je ne sais pas encore comment vivre avec ça. Je peux dire que je l’aimerai, mais quand je la regarde maintenant, j’attends déjà ce qui va changer… et je ne sais pas ce qui restera entre nous. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension
- **Max** (`969600fd`, tour 4) — « Tu parles de qui, Emma ou Ava » → « D’Emma. Ava était déjà devenue un garçon quand elle l’a prise dans ses bras ; c’est comme ça qu’Emma a été contaminée. Léo et Ava ont vu le fusil dans mes mains, après… et je n’arrive pas à séparer ce que j’ai fait de ce qui lui arrive maintenant. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension, Récitation du canon
- **Max** (`6ecb974b`, tour 13) — « Et qu'est-ce que tu penses qui va se passer pour ta famille » → « Je ne sais pas. La police peut nous séparer, Emma peut changer, et Mona est déjà enfermée dans un camp ; rien de ça ne tient ensemble. J’essaie encore de croire qu’on pourra trouver une manière de rester une famille, mais je ne sais même pas comment parler à Ava sans lui promettre ce que je ne peux pas tenir. » · tics : Aveu d'impuissance en fin, Récitation du canon
- **Emma** (`8cd27ab0`, tour 12) — « J'aimerais savoir comment tu vas. » → « Je tiens debout, mais je ne vais pas bien. Ava est dans sa chambre depuis hier soir, et je n’arrive toujours pas à trouver les mots après ce qu’elle a appris sur Mona. Et moi… je ne sais pas ce qui va m’arriver. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Emma** (`aae9290e`, tour 6) — « Tu sais qu'elle est au camp Mona » → « Je le sais. Et c’est justement ce qui me ronge : Mona n’aurait jamais dû être envoyée là sans que nous décidions ensemble, et maintenant je ne sais pas dans quel état elle est, ni quand je pourrai la retrouver. J’ai laissé faire trop de choses autour d’elle… Ava espérait la reprendre dans ses bras, et je n’ai rien su lui dire. » · tics : Points de suspension, Émotion nommée
- **Emma** (`aae9290e`, tour 7) — « Quand est-ce que tu penses que Max savait que Mona est parti au camp » → « Il l’a su il y a cinq jours, en sortant de chez son père. Je l’ai compris seulement bien plus tard, quand il a fini par me l’avouer à la montagne. Il aurait pu me le dire tout de suite ; il a choisi de se taire, et maintenant Mona est au camp pendant qu’Ava croit que personne ne peut encore la rejoindre. » · tics : aucun
- **Emma** (`ab76a0c9`, tour 16) — « fait Tu tu, comment tu vis ta transformation en homme » → « Je n’arrive pas à en parler comme si c’était déjà arrivé : pour l’instant, mon corps n’a pas changé, mais je sais ce que j’ai accepté en prenant Ava dans mes bras. Sur le principe, je l’ai toujours dit, on n’est pas défini par son sexe. Mais quand ça devient mon corps… je ne sais plus quoi tenir, ni ce que je serai pour eux. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Emma** (`f89abea8`, tour 12) — « Tu vas changer comment » → « Je vais devenir un homme. J’ai encore mon corps et ma voix de femme, mais j’ai été contaminée hier, quand j’ai pris Ava dans mes bras. Je savais que je risquais ça, et je l’ai fait quand même ; maintenant je ne sais pas ce que je serai pour mes enfants, ni pour Max. » · tics : Aveu d'impuissance en fin
- **Emma** (`8b78656f`, tour 19) — « Oui, bien, raconte-moi ce qui s'est passé au chalet hier. » → « Hier, Ava est sortie de la forêt en disant qu’elle était devenue un garçon et qu’on pouvait revoir Mona. J’ai reculé d’un pas… puis je l’ai prise dans mes bras, parce que je ne pouvais pas la laisser seule avec ça. Et après, elle a appris que Mona était dans un camp. Je ne sais toujours pas comment entrer dans sa chambre pour lui parler. » · tics : Aveu d'impuissance en fin, Points de suspension, Récitation du canon
- **Emma** (`5215c870`, tour 58) — « Comment ça se fait que Mona est dans un camp » → « Parce que le père de Max l’y a envoyée, après l’avoir accueillie chez lui. Je l’ai appris avant les enfants, et je n’ai pas réussi à empêcher ça… enfin, je ne sais pas si j’aurais pu. Hier, Ava a compris en même temps que Léo qu’elle ne pouvait pas simplement retrouver Mona. C’est ça que je n’arrive pas à lui dire. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Emma** (`5215c870`, tour 61) — « Mais avant le virus et tout ça, Mona elle habitait chez vous à la maison, non » → « Oui, Mona vivait avec nous avant le virus. Quand elle est devenue protogyne, elle était chez son petit ami et elle m’a appelée ; avec Max, on a décidé qu’elle irait chez son grand-père plutôt que dans un camp. Je croyais encore qu’on la mettait à l’abri… et maintenant je ne sais plus ce qu’elle endure là-bas. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension, Approbation en tête, Reformulation
- **Emma** (`783f4a09`, tour 60) — « avec Max pour creuser un peu ce point. Est-ce que tu peux me le passer » → « Oui. Je te le passe à Max maintenant ; il est dans le salon. » · tics : Approbation en tête
- **Emma** (`58c04dea`, tour 18) — « Ça te ça t'effraie de de t'imaginer dans un corps d'homme ou bien tu prends ça avec philosophie et tu te dis, bon, je finirai bien à m'habituer. » → « Je ne peux pas te répondre comme si c’était une idée abstraite. Sur le principe, je sais qu’on ne se réduit pas à son sexe, mais quand je pense à mon corps qui va changer, je… non, je ne sais pas si je m’y habituerai. Et je ne sais pas ce que ça fera pour Ava, de me voir changer à mon tour. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension
- **Emma** (`eb0448ed`, tour 27) — « Ça va être l'effet de la transformation. Je pense que vous êtes un peu confus » → « Peut-être que la transformation commence à brouiller quelque chose, mais je n’en sais rien : aujourd’hui, mon corps n’a pas encore changé. Ce qui me rend confuse, c’est surtout que je dois rester là pour Ava alors que je ne sais même pas comment lui dire la vérité sur Mona. Et Max est à quelques mètres, sans venir. » · tics : aucun
- **Emma** (`eb0448ed`, tour 23) — « Mais dans le rapport, il est dit pointé une arme à feu sur vous. » → « Oui. Il a pointé son fusil sur moi, puis sur Ava, quand je me suis avancée. Léo le lui a pris, et seulement après j’ai serré Ava contre moi. Donc non, il ne m’a pas arrêtée physiquement ; il a perdu pied, puis il s’est effondré. Je n’oublie pas ce canon dirigé vers nous, même si je ne sais pas quoi faire de ce que j’aime encore chez Max. » · tics : Aveu d'impuissance en fin, Récitation du canon, Approbation en tête

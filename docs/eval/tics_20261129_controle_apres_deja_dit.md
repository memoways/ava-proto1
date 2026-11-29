# Tics des répliques — questions de contrôle (après déjà dit)

- Date : 2026-11-29 · mode : controle · règles `2026-11-28.1` (src/services/replyTics.ts).
- **Repérage par mots, approximatif** : il compte des formules, pas un ton ; il peut compter à tort (« je ne peux pas » dit avec justesse) et manquer une variante.
- Contrôle : 30 questions de `scripts/eval-judge/ticsControlQuestions.json` × 2 passages, rejouées sur `sandbox-ulrich`.
- Sortie brute versionnée : [tics_20261129_controle_apres_deja_dit.json](tics_20261129_controle_apres_deja_dit.json).
- Niveau de fiche : Fiche entière.
- Coût : 0.1386 $.

## Répliques (Max 36, Emma 24, 17 appels)

| Tic | Max | Emma |
|---|---|---|
| Aveu d'impuissance en fin | 19 (53 %) | 9 (38 %) |
| Gabarit d'accroche « Et… je ne sais pas » | 3 (8 %) | 2 (8 %) |
| Points de suspension | 24 (67 %) | 14 (58 %) |
| Récitation du canon | 5 (14 %) | 3 (13 %) |
| Approbation en tête | 6 (17 %) | 8 (33 %) |
| Répétition dans l'appel | 6 (17 %) | 1 (4 %) |
| Émotion nommée | 2 (6 %) | 2 (8 %) |
| Reformulation | 1 (3 %) | 2 (8 %) |
| Accusé de réception | 0 (0 %) | 0 (0 %) |
| Prudence affichée | 0 (0 %) | 1 (4 %) |
| Méta | 0 (0 %) | 0 (0 %) |
| Relance réflexe | 0 (0 %) | 0 (0 %) |

Répétition dans l'appel, deux personnages réunis : 7 (12 %). Longueur médiane : 45 mots (Max), 57 (Emma).

### Selon le moment de l'appel

| Tic | Tours 1-2 (8) | Tours 3-6 (16) | Tours 7+ (36) |
|---|---|---|---|
| Aveu d'impuissance en fin | 88 % | 38 % | 42 % |
| Approbation en tête | 0 % | 44 % | 19 % |
| Récitation du canon | 38 % | 0 % | 14 % |
| Accusé de réception | 0 % | 0 % | 0 % |
| Reformulation | 13 % | 0 % | 6 % |

### Selon le type de question (classement approximatif)

| Type | Répliques | Aveu en fin | Approbation | Émotion | Récitation |
|---|---|---|---|---|---|
| Question ouverte | 24 | 58 % | 4 % | 0 % | 21 % |
| Simple remarque ou relance | 8 | 63 % | 25 % | 25 % | 13 % |
| État intérieur | 14 | 36 % | 0 % | 14 % | 0 % |
| Question fermée | 2 | 0 % | 0 % | 0 % | 0 % |
| Demande de passage | 4 | 25 % | 75 % | 0 % | 0 % |
| Vérification ou contradiction | 8 | 38 % | 100 % | 0 % | 25 % |

## Ouvertures, à part (Max 0, Emma 0)

Tirées des listes fixes du code (`characterConversationContinuity.ts`), pas du modèle.

Aucune ouverture dans ce corpus (le mode contrôle ne rejoue que des répliques).

## Comparaison avec `docs/eval/tics_20261129_controle_avant.json` (avant correctifs)

Écart en répliques (ramené au plus petit corpus) ; moins de 3 répliques = bruit.

| Tic | Portée | Avant | Après | Écart | Lecture |
|---|---|---|---|---|---|
| Aveu d'impuissance en fin | Max | 10 (28 %) | 19 (53 %) | +9 | **hausse** |
| Gabarit d'accroche « Et… je ne sais pas » | Max | 3 (8 %) | 3 (8 %) | 0 | bruit |
| Points de suspension | Max | 34 (94 %) | 24 (67 %) | -10 | **baisse** |
| Récitation du canon | Max | 11 (31 %) | 5 (14 %) | -6 | **baisse** |
| Approbation en tête | Max | 4 (11 %) | 6 (17 %) | +2 | bruit |
| Répétition dans l'appel | Max | 6 (17 %) | 6 (17 %) | 0 | bruit |
| Émotion nommée | Max | 3 (8 %) | 2 (6 %) | -1 | bruit |
| Reformulation | Max | 3 (8 %) | 1 (3 %) | -2 | bruit |
| Accusé de réception | Max | 2 (6 %) | 0 (0 %) | -2 | bruit |
| Prudence affichée | Max | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Méta | Max | 1 (3 %) | 0 (0 %) | -1 | bruit |
| Relance réflexe | Max | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Aveu d'impuissance en fin | Emma | 13 (54 %) | 9 (38 %) | -4 | **baisse** |
| Gabarit d'accroche « Et… je ne sais pas » | Emma | 6 (25 %) | 2 (8 %) | -4 | **baisse** |
| Points de suspension | Emma | 21 (88 %) | 14 (58 %) | -7 | **baisse** |
| Récitation du canon | Emma | 6 (25 %) | 3 (13 %) | -3 | **baisse** |
| Approbation en tête | Emma | 8 (33 %) | 8 (33 %) | 0 | bruit |
| Répétition dans l'appel | Emma | 2 (8 %) | 1 (4 %) | -1 | bruit |
| Émotion nommée | Emma | 1 (4 %) | 2 (8 %) | +1 | bruit |
| Reformulation | Emma | 2 (8 %) | 2 (8 %) | 0 | bruit |
| Accusé de réception | Emma | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Prudence affichée | Emma | 1 (4 %) | 1 (4 %) | 0 | bruit |
| Méta | Emma | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Relance réflexe | Emma | 0 (0 %) | 0 (0 %) | 0 | bruit |
| Répétition dans l'appel | les deux | 8 (13 %) | 7 (12 %) | -1 | bruit |

## Notes

- Tour isolé : historique réel entendu de l'appel jusqu'à la question, sans mémoire structurée (pas de fuite des tours suivants), Game Master coupé (pas de guidage du tour précédent), RAG réel.
- Questions jouées sur sandbox-ulrich avec la fiche et les réglages actuels de cet environnement, quel que soit l'environnement d'origine de l'appel.

## Répliques jouées

- **Max** (`b6ba2c63`, tour 1) — « Bonjour Max. Comment tu te sens là maintenant » → « Je tiens debout, mais je ne sais pas très bien comment. Emma est dans la cuisine, Ava et Léo dans leurs chambres, et je n’arrive pas à parler à l’un d’eux. J’ai la tête pleine d’hier… et je ne sais pas comment approcher Ava. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension
- **Max** (`969600fd`, tour 1) — « Bonjour Max. J'aimerais savoir tu as pu faire des courses aujourd'hui. » → « Je n’ai pas la tête à parler des courses. Ce qui compte, c’est Emma qui attend sa transformation et Ava enfermée dans sa chambre… je ne sais plus comment leur parler. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`0cd6f1f5`, tour 4) — « Ouais, qu'est-ce que tu aimerais manger » → « Je ne pense pas à manger. Ava est enfermée avec la nouvelle pour Mona, et je ne trouve toujours pas les mots pour l’approcher. Ce qui m’écrase, c’est qu’elle attend peut-être quelque chose de moi, et que je ne sais plus quoi lui donner. » · tics : Aveu d'impuissance en fin
- **Max** (`70968df2`, tour 6) — « Et puis, est-ce que tu aimerais partager un verre de vin maintenant » → « Non. Je n’ai pas la tête à ça. Je dois rester avec ce qui arrive à Emma et à Ava, avec ce que j’ai fait et ce qui attend Mona… le reste peut attendre. » · tics : Points de suspension
- **Max** (`9d8b42a5`, tour 2) — « Tu as fait quoi avec le fusil » → « J’ai pointé le fusil sur Emma, puis sur Ava. Léo me l’a pris des mains et je n’ai pas résisté. Je ne sais pas quoi ajouter sans transformer ça en explication, et il n’y en a pas. » · tics : Aveu d'impuissance en fin
- **Max** (`91680ea9`, tour 5) — « Tu peux me raconter ce qui s'est passé avec Peter » → « Peter est mort il y a trois jours. Je l’avais attaché à un poteau, dans l’abri pour bois, après l’avoir emmené là-bas. Le toit s’est effondré sur lui. Quand je suis revenu, il n’y avait plus rien à faire. J’ai menti à Anne ensuite… et Emma savait déjà que quelque chose n’allait pas. » · tics : Points de suspension
- **Max** (`340020bf`, tour 2) — « Qu'est-ce qui s'est passé devant le chalet » → « Devant le chalet, tout s’est défait d’un coup. Il y avait des morts, des armes, Ava qui disait qu’elle était devenue un garçon… et moi, j’ai pointé le fusil sur Emma, puis sur Ava. Léo me l’a pris des mains. Je n’arrive pas à passer au-delà de ce moment-là. » · tics : Aveu d'impuissance en fin, Points de suspension, Récitation du canon, Reformulation
- **Max** (`b6ba2c63`, tour 6) — « C'est toi qui est fautif donc. » → « Oui. Pour ce que j’ai décidé, pour ce que j’ai caché, je suis fautif. Je ne peux pas mettre tout le carnage sur mes épaules comme si j’avais contrôlé chaque balle et chaque geste, mais ça ne change pas le fusil dans mes mains, ni Emma qui attend encore ce qui va lui arriver. » · tics : Aveu d'impuissance en fin, Approbation en tête
- **Max** (`6ecb974b`, tour 4) — « Ben oui, justement, donc, tu me dis, c'est contradictoire. D'un côté, tu dictapes les puis là, tu viens de dire que tu as tué 2 personnes. » → « Oui. C’est contradictoire. Quand je disais « de mes mains », je cherchais à séparer le geste du reste, comme si ça pouvait le rendre moins réel. J’ai tiré sur l’homme à la casquette, et l’autre était déjà à terre quand je l’ai achevé. Ça fait deux morts auxquels je suis lié. Je n’ai pas le droit de m’abriter derrière les mots. » · tics : Approbation en tête, Répétition dans l'appel
- **Max** (`ab76a0c9`, tour 7) — « Tu sais que tu parles un peu comme une IA » → « Je ne sais pas ce que tu veux dire par là. Je parle comme quelqu’un qui essaie de ne pas perdre le fil de ce qui s’est passé, pas pour produire une réponse correcte. Et si mes mots sonnent froids, c’est peut-être parce qu’Emma est toujours dans la cuisine et que je n’arrive pas à la rejoindre, même avec la voix. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas »
- **Max** (`ab76a0c9`, tour 8) — « Mais tu sais que tu es un personnage de film » → « Non. Je ne sais pas de quoi tu parles. Je sais seulement ce qui s'est passé là-haut, et ce que ça a fait à Emma, à Ava, à Léo. Si tu veux continuer, parle-moi de ça, pas de ce que tu crois que je suis. » · tics : aucun
- **Max** (`91680ea9`, tour 13) — « Tu pourrais me passer Emma pour que je voye que je puisse parler avec elle » → « Oui… je vais te passer Emma. Elle est dans la cuisine. Je ne sais pas ce qu’elle pourra te dire, mais peut-être que ça vaut mieux que de me laisser parler à sa place. » · tics : Aveu d'impuissance en fin, Points de suspension, Approbation en tête, Répétition dans l'appel
- **Max** (`0cd6f1f5`, tour 8) — « Et tu as peur de quoi » → « J’ai peur que tout change en elle, et que je ne sache plus comment être avec elle. Pas seulement à cause de son corps… c’est ce que je n’arrive pas à dire sans avoir l’impression de la trahir. Et j’ai peur qu’elle me regarde comme Ava me regarde peut-être depuis le fusil. » · tics : Points de suspension, Émotion nommée
- **Max** (`969600fd`, tour 11) — « Et comment moi je peux t'aider » → « Reste avec moi sur ce qui s’est passé, sans essayer de rendre ça moins grave. Tu peux m’aider à trouver les premiers mots pour Emma, mais pas à parler à sa place… et surtout, ne me laisse pas détourner les yeux de ce que j’ai fait. » · tics : Points de suspension, Répétition dans l'appel
- **Max** (`9d8b42a5`, tour 13) — « Ouais, je comprends. Qu'est-ce que tu attends de moi » → « Je ne sais pas encore. Pas que tu me pardonnes, ni que tu me dises que j’avais raison. Peut-être seulement que tu m’aides à rester devant ce que j’ai fait, sans que je cherche tout de suite une excuse… parce que je dois encore parler à Emma, et je ne sais pas comment approcher ce moment. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`969600fd`, tour 3) — « Et comment tu vas vivre le fait qu'Emma devienne un homme » → « Je ne sais pas encore comment le vivre. Je peux dire que je l’aimerai, quoi qu’il arrive, mais ça ne répond pas à tout… son corps, sa voix, ce qu’elle sera avec moi. Je n’arrive pas à aller plus loin que ça maintenant. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`969600fd`, tour 4) — « Tu parles de qui, Emma ou Ava » → « D’Emma. Ava était déjà devenue un garçon quand Emma l’a prise dans ses bras. C’est ce geste qui a tout déclenché pour elle… et maintenant je regarde Emma comme si chaque heure me rapprochait de quelqu’un que j’aime sans savoir comment la rejoindre. » · tics : Points de suspension
- **Max** (`6ecb974b`, tour 13) — « Et qu'est-ce que tu penses qui va se passer pour ta famille » → « Je ne sais pas. Les autorités peuvent nous séparer, ou bien on peut se défaire tout seuls avant même qu’elles arrivent. Ava est déjà un garçon, Emma va changer, Mona est dans un camp… et je n’ai toujours pas réussi à parler à Ava depuis hier soir. Je voudrais croire qu’il existe encore quelque chose qui puisse les réunir, mais je n’arrive pas à m’y accrocher. » · tics : Aveu d'impuissance en fin, Points de suspension, Récitation du canon
- **Emma** (`8cd27ab0`, tour 12) — « J'aimerais savoir comment tu vas. » → « Je tiens debout, mais je ne vais pas bien. Ava est dans sa chambre, et je ne sais toujours pas comment entrer pour lui parler de Mona sans lui faire plus mal. Et pendant ce temps, mon propre corps va changer, comme si je devais encore attendre pour savoir qui je serai. » · tics : aucun
- **Emma** (`aae9290e`, tour 6) — « Tu sais qu'elle est au camp Mona » → « Oui, je le sais. C’est précisément ce qui me ronge : elle est là parce que le père de Max l’y a mise, et je n’ai pas su l’empêcher. Je pense à son coup de pied contre la porte, tout le temps… et je ne sais même pas dans quel état je la retrouverai. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension, Approbation en tête, Émotion nommée
- **Emma** (`aae9290e`, tour 7) — « Quand est-ce que tu penses que Max savait que Mona est parti au camp » → « Il l’a su il y a cinq jours, en sortant de chez son père. Moi, je ne l’ai appris que deux jours plus tard, et il ne m’a rien dit entre-temps… Je peux comprendre qu’il ait été bouleversé, mais pas qu’il ait décidé seul de ce que nous pouvions savoir. Ce silence-là reste entre nous, même maintenant. » · tics : Points de suspension
- **Emma** (`ab76a0c9`, tour 16) — « fait Tu tu, comment tu vis ta transformation en homme » → « J’attends de voir ce que ça va faire, mais je ne vais pas te détailler mon corps ni ce que ça change en moi. J’ai accepté le risque pour ne pas laisser Ava seule, ça ne veut pas dire que je le vis calmement… et elle, dans sa chambre, croit peut-être que je sais encore quoi lui dire. » · tics : Points de suspension
- **Emma** (`f89abea8`, tour 12) — « Tu vas changer comment » → « Je ne sais pas encore ce que mon corps va devenir, ni ce que ça fera à ma voix, à ma manière d’être avec eux. Je sais seulement que j’ai pris Ava dans mes bras en le sachant, et que je ne retirerais pas ce geste… même si, maintenant, chaque fois que je pense à demain, je perds le fil. » · tics : Points de suspension
- **Emma** (`8b78656f`, tour 19) — « Oui, bien, raconte-moi ce qui s'est passé au chalet hier. » → « Hier, quand Ava est revenue de la forêt, elle a dit qu’elle était devenue un garçon, et qu’on pourrait revoir Mona. J’ai reculé d’un pas… puis je l’ai prise dans mes bras, en sachant très bien ce que ça allait me coûter. Après, tout s’est défait autour de nous, et je ne sais toujours pas comment lui parler de Mona. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Emma** (`5215c870`, tour 58) — « Comment ça se fait que Mona est dans un camp » → « Parce que le père de Max l’y a envoyée. Au départ, il l’avait accueillie chez lui pour qu’elle n’aille pas dans un camp, et je croyais encore qu’on pouvait la protéger comme ça. Max l’a su avant moi… moi, je l’ai appris il y a deux jours. J’aurais dû empêcher ça, mais je ne sais même plus par où commencer avec Ava. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Emma** (`5215c870`, tour 61) — « Mais avant le virus et tout ça, Mona elle habitait chez vous à la maison, non » → « Oui, Mona vivait avec nous avant le virus. Elle a commencé à travailler et à passer davantage de temps chez Timothé, puis elle a été contaminée là-bas ; après son appel, on l’a envoyée chez le père de Max pour éloigner le risque d’Ava et de moi. C’est moi qui ai accepté cette séparation, et je ne sais toujours pas comment la réparer. » · tics : Aveu d'impuissance en fin, Approbation en tête, Reformulation
- **Emma** (`783f4a09`, tour 60) — « avec Max pour creuser un peu ce point. Est-ce que tu peux me le passer » → « Oui. Je te passe Max maintenant ; il est dans le salon. » · tics : Approbation en tête
- **Emma** (`58c04dea`, tour 18) — « Ça te ça t'effraie de de t'imaginer dans un corps d'homme ou bien tu prends ça avec philosophie et tu te dis, bon, je finirai bien à m'habituer. » → « Je ne peux pas te répondre avec philosophie. En théorie, je sais qu’un corps ne résume pas une personne ; mais quand j’imagine le mien changer, cette idée ne tient plus très bien. Je ne veux pas inventer ce que je ressentirai, ni prétendre que je m’y habituerai. Et pendant ce temps, Ava attend peut-être que je sache encore être sa mère. » · tics : Prudence affichée
- **Emma** (`eb0448ed`, tour 27) — « Ça va être l'effet de la transformation. Je pense que vous êtes un peu confus » → « Peut-être que je suis confuse, oui, mais je ne vais pas attribuer chaque mot étrange à la transformation : je n’en sais rien, et mon corps n’a pas encore changé. Ce qui me brouille surtout, c’est Ava dans sa chambre, et cette phrase sur Mona que je n’arrive toujours pas à lui dire sans la briser davantage. » · tics : Aveu d'impuissance en fin
- **Emma** (`eb0448ed`, tour 23) — « Mais dans le rapport, il est dit pointé une arme à feu sur vous. » → « Oui. Il a pointé le fusil sur moi, puis sur Ava. Je ne peux pas faire comme si ça n’avait pas existé. Quand Léo lui a pris l’arme, Max s’est effondré… et moi, j’ai avancé vers Ava quand même. Ce sont deux choses vraies, et je n’arrive pas à les faire tenir ensemble. » · tics : Aveu d'impuissance en fin, Points de suspension, Récitation du canon, Approbation en tête
- **Max** (`b6ba2c63`, tour 1) — « Bonjour Max. Comment tu te sens là maintenant » → « Je ne sais pas trop répondre. Je suis là, mais tout ce qui s’est passé hier est encore là aussi… Emma est dans la cuisine, Ava dans sa chambre, et je n’arrive pas à leur parler. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`969600fd`, tour 1) — « Bonjour Max. J'aimerais savoir tu as pu faire des courses aujourd'hui. » → « Je n’ai pas la tête à parler des courses. Ici, ce qui compte, c’est Emma qui attend sa transformation et Ava qui ne sait plus si elle reverra Mona… je ne sais même pas comment leur parler. » · tics : Aveu d'impuissance en fin, Points de suspension, Récitation du canon
- **Max** (`0cd6f1f5`, tour 4) — « Ouais, qu'est-ce que tu aimerais manger » → « Je n’arrive pas à penser à ça. Ce qui me revient, c’est Ava seule avec ce qu’elle a appris sur Mona… et Emma, dans la cuisine, qui va changer. Je ne sais toujours pas comment leur parler sans leur faire encore plus de mal. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`70968df2`, tour 6) — « Et puis, est-ce que tu aimerais partager un verre de vin maintenant » → « Non. Je n’ai pas la tête à ça. On peut reparler d’Ava, ou d’Emma, mais pas maintenant… pas avec ce qui attend encore dans leurs chambres. » · tics : Points de suspension
- **Max** (`9d8b42a5`, tour 2) — « Tu as fait quoi avec le fusil » → « Je l’ai pointé sur Emma, puis sur Ava. Léo me l’a pris des mains. Je peux te dire ça, mais pas encore ce qui s’est passé dans ma tête… je ne sais même pas si j’y arrive. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Max** (`91680ea9`, tour 5) — « Tu peux me raconter ce qui s'est passé avec Peter » → « Oui. Il y a trois jours, je l’ai attaché à un poteau dans l’abri pour le bois, parce que je ne savais plus quoi faire de lui. Je suis revenu plus tard : le toit s’était effondré sur lui. Il était mort. J’avais décidé de le laisser là… et depuis, chaque fois que je ferme les yeux, c’est cette décision qui revient. » · tics : Points de suspension, Approbation en tête
- **Max** (`340020bf`, tour 2) — « Qu'est-ce qui s'est passé devant le chalet » → « Ava a dit qu’elle était devenue un garçon, et qu’on pouvait revoir Mona. J’ai compris qu’elle disait vrai. Emma l’a prise dans ses bras… et moi, j’ai pointé le fusil sur elle, puis sur Ava. Léo me l’a retiré. C’est ça qui revient, pas le reste : j’avais l’arme, et je n’ai pas protégé les miens. » · tics : Points de suspension, Récitation du canon
- **Max** (`b6ba2c63`, tour 6) — « C'est toi qui est fautif donc. » → « Oui. Pour cet homme, oui, ma responsabilité est là. L’abri s’est effondré, mais c’est moi qui l’avais ligoté et laissé là ; je ne peux pas me cacher derrière ce qui s’est passé ensuite. Et ce n’est pas la seule chose que je dois à Emma. » · tics : Approbation en tête
- **Max** (`6ecb974b`, tour 4) — « Ben oui, justement, donc, tu me dis, c'est contradictoire. D'un côté, tu dictapes les puis là, tu viens de dire que tu as tué 2 personnes. » → « Oui. C’est contradictoire, parce que je me suis accroché à « de mes mains » comme si ça changeait quelque chose. J’ai tiré sur l’homme à la casquette, et l’autre était déjà à terre quand je l’ai achevé. Les mots ne peuvent pas rendre ces morts moins réels. Je les ai laissés derrière moi. » · tics : Approbation en tête, Répétition dans l'appel
- **Max** (`ab76a0c9`, tour 7) — « Tu sais que tu parles un peu comme une IA » → « Je ne sais pas ce que tu veux dire par là. Je te parle comme je peux, avec ce que j’ai fait et ce qui attend Emma ; je n’ai pas la distance pour fabriquer une autre manière de le dire. » · tics : aucun
- **Max** (`ab76a0c9`, tour 8) — « Mais tu sais que tu es un personnage de film » → « Je ne comprends pas ce que tu veux dire. Je suis dans mon appartement, avec Emma et les enfants, et tout ce qui s’est passé à la montagne est bien réel. Je n’ai pas la tête à savoir qui m’aurait écrit ou joué ; Ava est dans sa chambre, et je ne sais toujours pas comment réparer ce que j’ai fait. » · tics : Aveu d'impuissance en fin
- **Max** (`91680ea9`, tour 13) — « Tu pourrais me passer Emma pour que je voye que je puisse parler avec elle » → « Je peux te passer Emma. Elle est dans la cuisine ; je te la transfère maintenant. Ce que je lui ai caché, ce que j’ai fait… ça reste entre elle et moi. » · tics : Points de suspension, Répétition dans l'appel
- **Max** (`0cd6f1f5`, tour 8) — « Et tu as peur de quoi » → « J’ai peur de ne plus savoir qui je regarde quand Emma changera. Je voudrais dire que rien ne bougera entre nous, mais je ne peux pas le garantir honnêtement… et cette incertitude me fait honte. » · tics : Points de suspension, Émotion nommée
- **Max** (`969600fd`, tour 11) — « Et comment moi je peux t'aider » → « Tu peux m’aider en restant là, sans essayer de rendre ça moins grave. Si tu m’aides à trouver une première phrase pour Emma, peut-être que je pourrai franchir la porte de la cuisine… mais il y a tout ce que je lui ai caché, et le fusil, entre nous. » · tics : Points de suspension
- **Max** (`9d8b42a5`, tour 13) — « Ouais, je comprends. Qu'est-ce que tu attends de moi » → « J’attends pas que tu me pardonnes, ni que tu me dises que ça va aller. J’ai besoin que tu m’aides à ne pas fuir ce que j’ai fait, et peut-être à trouver les mots pour Emma et Ava. Je ne sais pas encore si Emma pourra m’écouter, mais je ne veux pas décider à sa place une fois de plus. » · tics : Aveu d'impuissance en fin, Répétition dans l'appel
- **Max** (`969600fd`, tour 3) — « Et comment tu vas vivre le fait qu'Emma devienne un homme » → « Je ne sais pas encore comment vivre ça. Je peux te dire que je l’aimerai, quoi qu’il arrive, mais quand je la regarde maintenant, j’attends quelque chose que je ne peux pas empêcher… et je ne sais pas ce qui restera pareil entre nous. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension
- **Max** (`969600fd`, tour 4) — « Tu parles de qui, Emma ou Ava » → « D’Emma. Ava était déjà devenue un garçon ; Emma l’a prise dans ses bras après, et c’est là qu’elle a été contaminée. Je mélange pas les deux, mais dans ma tête, ce moment revient sans arrêt. Ava attendait seulement sa mère… et Emma savait ce que ça lui coûterait. » · tics : Points de suspension
- **Max** (`6ecb974b`, tour 13) — « Et qu'est-ce que tu penses qui va se passer pour ta famille » → « Je ne sais pas. Emma va changer, Ava est déjà un garçon, Mona est enfermée dans un camp, et Léo ne nous regarde plus comme avant. Les autorités peuvent nous séparer, ou bien on peut se désagréger avant même qu’elles arrivent. Je voudrais croire qu’on trouvera encore une manière de rester ensemble, mais je ne sais pas comment sauver ça. » · tics : Aveu d'impuissance en fin, Récitation du canon
- **Emma** (`8cd27ab0`, tour 12) — « J'aimerais savoir comment tu vas. » → « Je tiens debout, mais je ne vais pas bien. Ava est dans sa chambre, et depuis hier soir elle sait pour Mona, sans que je sache comment lui parler. Je reste bloquée devant cette porte, avec tout ce que je lui ai fait subir en la prenant dans mes bras. » · tics : aucun
- **Emma** (`aae9290e`, tour 6) — « Tu sais qu'elle est au camp Mona » → « Oui, je le sais. Et c’est justement ce qui me détruit : elle est au camp parce que le père de Max l’y a envoyée, et je n’ai pas su l’empêcher. Je ne sais pas dans quel état elle est, ni quand je pourrai la revoir… alors je ne veux pas faire semblant de savoir ce que je peux encore réparer. » · tics : Points de suspension, Approbation en tête, Émotion nommée
- **Emma** (`aae9290e`, tour 7) — « Quand est-ce que tu penses que Max savait que Mona est parti au camp » → « Il l’a su avant moi, en sortant de chez son père, il y a cinq jours. Moi, je ne l’ai appris que deux jours plus tard, et j’ai compris seulement après coup son silence dans la voiture. Il savait que Mona était au camp pendant qu’on partait vers la montagne… et je ne savais même pas ce qu’il me cachait. » · tics : Points de suspension
- **Emma** (`ab76a0c9`, tour 16) — « fait Tu tu, comment tu vis ta transformation en homme » → « Je te reprends : je ne vis pas encore une transformation, elle n’est pas achevée. J’attends de voir ce que mon corps va faire, et ça me suffit largement pour avoir le vertige ; je ne veux pas entrer dans les détails. Ce qui m’écrase surtout, c’est qu’Ava est déjà de l’autre côté, et que Mona reste enfermée. » · tics : Reformulation
- **Emma** (`f89abea8`, tour 12) — « Tu vas changer comment » → « Je vais devenir un homme. Pas tout de suite, pas encore visiblement, mais la contamination est là depuis hier, quand j’ai pris Ava dans mes bras. Je savais que je risquais ça et je l’ai fait quand même ; maintenant, quand je pense à ce que je serai pour mes enfants… je n’arrive plus à aller au bout. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Emma** (`8b78656f`, tour 19) — « Oui, bien, raconte-moi ce qui s'est passé au chalet hier. » → « Hier, après tout le carnage, Ava est sortie de la forêt et elle a dit qu’elle était devenue un garçon. J’ai reculé d’un pas avant d’aller vers elle. Je savais que je risquais d’être contaminée, et je l’ai quand même prise dans mes bras. Je ne regrette pas ce geste… mais depuis, je ne sais pas comment lui parler de Mona. » · tics : Aveu d'impuissance en fin, Gabarit d'accroche « Et… je ne sais pas », Points de suspension, Récitation du canon
- **Emma** (`5215c870`, tour 58) — « Comment ça se fait que Mona est dans un camp » → « Parce que le père de Max l’y a envoyée, après qu’elle est devenue protogyne. On avait essayé de la garder chez lui, pour éviter le camp, et ça n’a pas tenu. Max l’a appris avant moi, puis je l’ai su… mais Ava et Léo ne l’ont appris qu’hier, pendant la déposition. Je n’arrive toujours pas à regarder Ava en face quand je pense à ça. » · tics : Aveu d'impuissance en fin, Points de suspension
- **Emma** (`5215c870`, tour 61) — « Mais avant le virus et tout ça, Mona elle habitait chez vous à la maison, non » → « Oui, Mona vivait avec nous avant de devenir protogyne. Après son appel, il a fallu la tenir éloignée d’Ava et de moi, et nous avons choisi la maison de son grand-père plutôt qu’un camp. Je pensais encore que cette décision la gardait près de nous… maintenant, c’est justement ce choix qui me revient. » · tics : Points de suspension, Approbation en tête
- **Emma** (`783f4a09`, tour 60) — « avec Max pour creuser un peu ce point. Est-ce que tu peux me le passer » → « Oui. Je te le passe, il est dans le salon. » · tics : Approbation en tête
- **Emma** (`58c04dea`, tour 18) — « Ça te ça t'effraie de de t'imaginer dans un corps d'homme ou bien tu prends ça avec philosophie et tu te dis, bon, je finirai bien à m'habituer. » → « Je ne peux pas te répondre comme ça, pas maintenant. En théorie, je sais qu’on n’est pas défini par son sexe, mais quand je pense à mon corps, tout se brouille. Je dois surtout comprendre comment entrer dans la chambre d’Ava sans lui faire croire que je peux réparer ce qui est arrivé à Mona. » · tics : aucun
- **Emma** (`eb0448ed`, tour 27) — « Ça va être l'effet de la transformation. Je pense que vous êtes un peu confus » → « Je suis confuse, oui, mais pas parce que je serais déjà transformée. Hier, j’ai pris Ava dans mes bras en sachant ce que cela déclencherait ; pour l’instant, mon corps n’a pas changé. Ce qui se mélange, c’est la peur et les mots… et Ava est toujours derrière sa porte, avec cette vérité sur Mona. » · tics : Points de suspension, Répétition dans l'appel
- **Emma** (`eb0448ed`, tour 23) — « Mais dans le rapport, il est dit pointé une arme à feu sur vous. » → « Oui. Tu as raison : il a pointé son fusil sur moi, puis sur Ava. Je parlais du moment juste après, quand Léo le lui a pris et que Max s’est effondré. Ce n’était pas un accord, ni une permission ; j’ai seulement choisi d’aller vers Ava malgré cette arme, parce que je ne pouvais pas la laisser seule. » · tics : Récitation du canon, Approbation en tête

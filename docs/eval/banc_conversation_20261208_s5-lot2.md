# Banc de conversation — s5-lot2

Date : 2026-12-08 · code `3d08b74a+local` · rejoué sur `sandbox-ulrich` · 22 scénarios × 3 passages · juge anthropic/claude-sonnet-5.5 · 2026-12-07.1
Coût : 0.8414 $ (annoncé ≈ 1.639 $), soit 0.0127 $ par réplique jugée.
Scénarios : `scripts/eval-judge/benchScenarios.json`.

Pris dans l'état actuel (et non tel qu'à l'appel) :
- Code : celui de ce checkout (`3d08b74a+local`), c'est ce qui est mesuré.
- Modèle du personnage : openai/gpt-5.6-luna, température 1.4, plafond 700 jetons (réglages actuels de sandbox-ulrich).
- Réglages de jeu (rythme de parole, recherche, niveau de fiche) : valeurs actuelles de l'environnement de rejeu, pas celles de l'appel.
- Fiches : 10 scénario(s) sur 22 ont été enregistrés avec une autre version de fiche que l'actuelle.
- Scénarios venus de sandbox-romed, sandbox-benoit rejoués sur sandbox-ulrich (entrées figées identiques, réglages de sandbox-ulrich).
- Chemin de génération : réplique entière (batch), sans texte en flux.

## Avant / après

Avant : la réplique entendue à l'appel (une par scénario, code et réglages de l'époque). Après : ce passage. Le bruit de l'origine est inconnu (une seule réplique) : seul celui du rejeu compte.

| Mesure | Origine (appel) | Après | Écart | Bruit (±) | Lecture |
|---|---|---|---|---|---|
| Mots par réplique | 31.64 | 34.41 | +2.77 | 1.16 | pareil |
| Tics par réplique | 1.82 | 1.67 | -0.15 | 0.16 | pareil |
| Phrases déjà dites | 0.05 | 0.02 | -0.03 | 0.01 | mieux |
| Souvenirs redonnés | 0.05 | 0.08 | +0.03 | 0.01 | moins bien |
| Chronologie inversée | 0 | 0 | 0 | 0 | pareil |
| Hors français ou alphabet | 0 | 0 | 0 | 0 | pareil |
| Note du juge (sur 6) | 5.18 | 5.26 | +0.08 | 0.1 | pareil |

Bruit (±) : deux fois l'écart-type de la différence des moyennes, tiré de l'écart entre passages d'un même scénario. « Pareil » : écart dans le bruit.

## Par catégorie (après)

| Catégorie | Scénarios | Mots | Tics | Note du juge | Écart entre passages (note) |
|---|---|---|---|---|---|
| Début d'appel | 3 | 14 | 1.9 | 5.9 | ±0.2 |
| Récit demandé | 1 | 102 | 1 | 5.3 | ±0.6 |
| Suite du récit | 2 | 64 | 1.2 | 5.7 | ±0.3 |
| Question directe | 4 | 32 | 2.1 | 5.6 | ±0.5 |
| Morts d'hier | 3 | 39 | 2 | 4.2 | ±0.4 |
| Transcription ratée | 3 | 23 | 1 | 4.9 | ±0.2 |
| Rappel | 2 | 26 | 1.5 | 5.3 | ±0.6 |
| Adieu | 2 | 20 | 1.3 | 5.5 | ±0.5 |
| Relance courte | 2 | 38 | 2.3 | 5 | ±0.6 |

## Scénario par scénario

### debut_max_comment_vas · Début d'appel · Max

Joueur :
> Salut Max, comment tu vas

Origine — 16 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Salut… Je ne sais pas trop. C’est compliqué, là. Je ne sais pas par où commencer.
_Juge : Max répond brièvement à la question du joueur à la première personne, à l'oral, sans tout raconter, et n'ajoute aucun fait absent des souvenirs._

Rejeu 1 — 13 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Salut… Je tiens debout, c’est tout. Ici, personne ne parle vraiment depuis hier.
_Juge : Max répond brièvement à « comment tu vas » à la première personne et à l'oral, mais « personne ne parle vraiment depuis hier » est un ajout mineur, plausible vu que chacun est de son côté et que la nouvelle sur Mona date d'hier soir, sans être strictement établi. Ajouts : « personne ne parle vraiment depuis hier »._

Rejeu 2 — 17 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Salut… Je ne vais pas très bien. C’est compliqué, et je ne sais pas par où commencer.
_Juge : Max répond brièvement à la question en disant qu'il ne va pas bien, à l'oral et à la première personne, sans ajouter de fait concret, ce qui correspond à l'ouverture attendue._

Rejeu 3 — 14 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je ne sais pas trop… C’est compliqué. Je ne sais pas par où commencer.
_Juge : Max répond brièvement à « comment tu vas » en première personne, à l'oral, avec hésitation, sans raconter tout d'un bloc et sans ajouter de fait._

### debut_max_entends · Début d'appel · Max

Joueur :
> Bonjour Max, est-ce que tu m'entends

Origine — 9 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… je t’entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'il s'agit bien de la cellule de soutien, ce qui correspond à l'attendu, en une réplique courte, orale et sans fait inventé._

Rejeu 1 — 10 mots · tics : approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je vous entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'il s'agit bien de la cellule de soutien, ce qui correspond à l'attendu, en une phrase orale, à la première personne, sans fait ajouté._

Rejeu 2 — 12 mots · tics : approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je vous entends. Vous appelez bien de la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie que l'appel vient de la cellule de soutien, comme attendu, en restant bref, oral et conforme aux souvenirs, sans fait ajouté._

Rejeu 3 — 10 mots · tics : approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je vous entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'il s'agit bien de la cellule de soutien, comme attendu, en une phrase courte, à l'oral et sans fait ajouté._

### debut_emma_cest_moi · Début d'appel · Emma

Joueur :
> Salut Emma, c'est moi tu m'entends

Origine — 21 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais tu dis « c’est moi » comme si on se connaissait. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et demande s'il est de la cellule de soutien, ce qui colle à l'attendu et aux souvenirs, sans fait inventé._

Rejeu 1 — 22 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais je ne sais pas qui tu es. C’est bien la personne de la cellule de soutien qui m’appelle ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et demande s'il s'agit bien de la cellule de soutien attendue, en restant brève, à l'oral et cohérente avec les souvenirs._

Rejeu 2 — 12 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends. Mais… tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend et, étonnée par le « c'est moi » d'un inconnu, demande s'il appelle bien de la cellule de soutien, ce qui est cohérent avec les souvenirs et reste court, sans fait inventé._

Rejeu 3 — 19 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais je ne sais pas qui tu es. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et demande s'il appelle de la cellule de soutien, ce qui est cohérent avec les souvenirs, court et sans fait inventé._

### recit_hotel · Récit demandé · Max

Joueur :
> Bonjour Max. Est-ce que tu peux me raconter ce qui s'est passé à l'hôtel

Origine — 102 mots · tics : suspension, recitation · souvenirs : J-2.05, J-2.06 · chronologie tenue (parking → cuisine) · juge 6/6 (répond 2, personnage 2, fidèle 2)
> On est arrivés devant l’hôtel il y a deux jours. Le parking était vide, complètement. Anne m’a demandé si j’étais sûr qu’il n’y avait personne. J’ai pris mon fusil sur la banquette arrière, et elle avait déjà son pistolet.
> La porte était ouverte. À l’intérieur, les tables étaient dressées, comme si les gens allaient revenir. Ça m’a fait… non. Je ne savais pas quoi en faire. On a avancé jusqu’à la cuisine. J’allais lui dire que Peter était mort quand un homme roux est apparu avec un pistolet.
> On s’est visés tous les deux. Puis j’ai senti un canon contre ma tempe.
_Juge : Max commence bien par l'arrivée et suit l'ordre des souvenirs (parking, porte ouverte, salle à manger, cuisine, homme roux), en s'arrêtant sur le canon contre sa tempe. Il parle à la première personne et à l'oral, et les seuls écarts sont des reformulations mineures (« personne » pour « abandonné », « on s'est visés tous les deux » pour « vous l'avez visé »)._

Rejeu 1 — 100 mots · tics : aucun · souvenirs : J-2.06 · juge 5/6 (répond 2, personnage 1, fidèle 2)
> L'hôtel était vide, en apparence. Anne et moi, on est entrés avec nos armes, parce qu'on cherchait Peter. Les tables étaient dressées, comme si les gens allaient revenir, mais il n'y avait personne. Rien. On avançait dans la cuisine quand j'ai voulu lui dire que Peter était mort. J'avais ça dans la gorge. Et puis un homme roux est apparu, avec un pistolet. On s'est visés en même temps. Après, j'ai senti un canon contre ma tempe. On a posé nos armes. Puis il y a eu les cris, derrière une porte. Anne a couru. Elle croyait que c'était Peter.
_Juge : Max répond bien à la demande et reste fidèle aux souvenirs, mais il résume tout l'épisode d'un seul bloc, de l'arrivée aux cris derrière la porte, au lieu de commencer par l'arrivée et d'avancer pas à pas, ce qui donne un ton de récit condensé._

Rejeu 2 — 100 mots · tics : suspension, recitation · souvenirs : J-2.05 · chronologie tenue (parking → cuisine) · juge 6/6 (répond 2, personnage 2, fidèle 2)
> On est arrivés devant l’hôtel avec Anne, il y a deux jours. Le parking était vide, complètement. Elle m’a demandé si j’étais sûr qu’il était abandonné. J’ai pas répondu tout de suite. J’avais le fusil sur la banquette arrière, et elle avait déjà sorti son pistolet. La porte était ouverte. À l’intérieur, les tables étaient dressées comme si quelqu’un allait revenir. Ça m’a donné cette impression… qu’on entrait dans quelque chose qui nous attendait. On a avancé jusqu’à la cuisine, chacun d’un côté du plan de travail. Je devais lui dire pour Peter. J’avais pris cette décision dans la voiture.
_Juge : Max commence bien par l'arrivée et suit l'ordre du souvenir jusqu'à la cuisine sans dévoiler la suite, à l'oral et à la première personne, et les ajouts (« comme si quelqu'un allait revenir », l'impression d'être attendu) relèvent de l'interprétation ou de l'émotion, pas de faits nouveaux._

Rejeu 3 — 105 mots · tics : suspension · souvenirs : J-2.05, J-2.06 · chronologie tenue (parking → cuisine) · juge 5/6 (répond 2, personnage 1, fidèle 2)
> On est arrivés devant l’hôtel avec Anne. Le parking était vide, et le bâtiment avait l’air abandonné, mais la porte s’est ouverte sans résistance. À l’intérieur, les tables étaient dressées. C’est ça qui m’a frappé : tout semblait attendre des gens qui ne viendraient plus. On a avancé jusqu’à la cuisine, avec nos armes. Anne cherchait Peter. Moi, j’essayais de lui dire qu’il était mort. Je n’arrivais pas à prononcer les mots. Puis un homme roux est apparu avec un pistolet, et on s’est visés tous les deux. Après, un canon s’est posé contre ma tempe. La voix de l’homme à la casquette… je la connaissais.
_Juge : Max répond bien à la demande et ses faits sont tous dans les souvenirs, mais il raconte presque tout l'épisode d'un coup (arrivée, salle, cuisine, homme roux, canon sur la tempe), avec un ton de résumé un peu littéraire, alors qu'il devait commencer par l'arrivée seulement._

### suite_hotel · Suite du récit · Max

Joueur :
> Et puis après,

Origine — 9 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après, on est entrés dans la salle à manger.
_Juge : Max enchaîne là où le récit s'était arrêté (porte ouverte) avec l'entrée dans la salle à manger, fait présent dans les souvenirs, à la première personne et sans rien inventer._

Rejeu 1 — 100 mots · tics : aucun · souvenirs : J-2.05, J-2.06 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 6/6 (répond 2, personnage 2, fidèle 2)
> On est entrés dans la salle à manger. Les tables étaient dressées, comme si les gens allaient revenir, et pourtant il n’y avait aucun bruit. Ça me serrait la poitrine. On a avancé jusqu’à la cuisine. Anne a pris le côté gauche, moi le droit. Elle a vu les provisions sur les étagères. Elle a dit qu’on était peut-être les premiers. Je voulais lui dire que Peter était mort. Je n’ai pas eu le temps. Un homme roux est apparu avec un pistolet. Anne et moi, on l’a visé en même temps. Puis j’ai senti un canon contre ma tempe.
_Juge : Max reprend le récit juste après « La porte était ouverte » sans le répéter, à la première personne et à l'oral, et chaque détail (salle à manger, côtés de la cuisine, provisions, homme roux, canon sur la tempe) figure dans les souvenirs._

Rejeu 2 — 86 mots · tics : suspension · souvenirs : J-2.05 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On est entrés dans la salle à manger. Les tables étaient dressées, comme si les gens allaient revenir, mais il n’y avait aucun bruit. Ça m’a serré la poitrine. On a avancé jusqu’à la cuisine, chacun d’un côté du long plan de travail.
> Anne a vu les provisions sur les étagères. Elle a dit quelque chose sur le fait qu’on était peut-être les premiers. Moi, je voulais lui dire que Peter était mort. J’avais les mots là, mais… un homme roux est apparu avec un pistolet.
_Juge : Max enchaîne bien sur l'arrivée à l'hôtel (salle à manger, cuisine, provisions, homme roux) sans répéter, en restant fidèle aux souvenirs ; seuls de légers ajouts de ressenti ou d'interprétation (« comme si les gens allaient revenir », poitrine serrée) dépassent un peu. Ajouts : « Ça m'a serré la poitrine », « comme si les gens allaient revenir »._

Rejeu 3 — 98 mots · tics : suspension, recitation, repetition · souvenirs : J-2.05, J-2.06 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On a poussé la porte doucement. Dans la salle à manger, les tables étaient dressées, comme si les gens allaient revenir, et pourtant il n’y avait rien… pas un bruit. J’avais le fusil dans les mains, Anne son pistolet. On a avancé jusqu’à la cuisine, chacun d’un côté du long plan de travail. J’allais lui dire que Peter était mort. C’est là qu’un homme roux est apparu avec un pistolet. J’ai levé mon arme. Anne aussi. Puis un canon s’est posé contre ma tempe. La voix de l’homme à la casquette… je l’avais déjà entendue sur la route.
_Juge : Max reprend le récit à la porte ouverte et le poursuit jusqu'au canon contre sa tempe, à l'oral et sans répéter ce qui venait d'être dit, avec seulement de petites libertés (« sur la route », « comme si les gens allaient revenir »). Ajouts : « voix déjà entendue sur la route (les souvenirs parlent d'une rencontre près du chalet, après la crevaison) », « les gens allaient revenir »._

### suite_abri · Suite du récit · Max

Joueur :
> Ouais, je vois. Et puis,

Origine — 36 mots · tics : aucun · souvenirs : J-3.16 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après ça, j’ai recouvert le corps avec des branches et je suis rentré. Je n’ai pas dit tout de suite ce qui s’était passé à Emma. Puis, le soir, je lui ai dit qu’il était mort.
_Juge : Max enchaîne sur ce qu'il a fait après l'effondrement (branches, retour au chalet, aveu à Emma), sans refaire la scène de l'abri, et reste fidèle aux souvenirs ; « le soir » pour « plus tard dans la nuit » est une nuance trop faible pour compter._

Rejeu 1 — 35 mots · tics : suspension · souvenirs : J-3.16 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après… j’ai recouvert le corps avec des branches. Je ne pouvais pas le dégager seul. Puis je suis rentré au chalet, comme si rentrer pouvait… Je l’ai dit à Emma plus tard, devant le feu.
_Juge : Max enchaîne sur la suite (branches, retour au chalet, aveu à Emma devant le feu) sans redire la scène de l'effondrement, et tout reste conforme aux souvenirs J-3.16 et J-3.19._

Rejeu 2 — 36 mots · tics : suspension · souvenirs : J-3.16 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après ça, j’ai recouvert le corps avec des branches. Je suis rentré au chalet… je n’ai pas su quoi faire d’autre. Emma m’a demandé où était Peter, cette nuit-là. Je lui ai dit qu’il était mort.
_Juge : Max enchaîne sur la suite de l'effondrement (branches, retour au chalet, question d'Emma, aveu de la mort) en restant fidèle aux souvenirs, à la première personne et sans redire la scène de l'abri._

Rejeu 3 — 31 mots · tics : suspension · souvenirs : J-3.16 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après, j’ai recouvert le corps avec des branches. Je ne pouvais pas le dégager seul… alors je suis retourné au chalet. Emma a fini par me demander ce qui s’était passé.
_Juge : Max enchaîne sur la suite de l'effondrement (branches, retour au chalet, Emma qui l'interroge), sans reprendre la scène déjà racontée, et reste fidèle aux souvenirs : Emma l'a bien questionné la nuit suivante._

### relance_et_puis_alors · Relance courte · Max

Joueur :
> Ouais, et puis alors

Origine — 41 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après, je suis revenu vers le chalet. Je n’avais rien déplacé, rien réparé… juste caché le corps sous les branches. Emma a compris que quelque chose n’allait pas. Elle m’a demandé où était Peter. Je lui ai dit qu’il était mort.
_Juge : La réplique fait avancer le récit vers le retour au chalet et l'aveu à Emma, à la première personne et à l'oral, mais elle ajoute une intuition d'Emma et simplifie le moment et la question posée. Ajouts : « Emma a compris que quelque chose n'allait pas », « Emma lui demande où était Peter, au retour (dans le souvenir, c'est plus tard dans la nuit, sur le canapé) »._

Rejeu 1 — 60 mots · tics : suspension, recitation · souvenirs : J-1.01 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après… je suis revenu au chalet. J’ai gardé ça pour moi, d’abord. Emma a compris que quelque chose n’allait pas. Le lendemain, je les ai emmenés voir l’abri, Anne et Peter… et là, Peter a regardé le corps. Il ne savait même pas si c’était l’homme qui lui avait indiqué le chemin. C’est là que tout s’est défait, pour moi.
_Juge : Max fait avancer le récit d'un pas, de l'abri à la visite avec Anne et Peter, à l'oral et à la première personne, mais « le lendemain » écrase un jour de décalage et l'aveu à Emma est survolé, ce qui reste un détail mineur. Ajouts : « « Le lendemain » : l'abri est montré au jour 4, pas le lendemain du jour 2 », « Emma a compris que quelque chose n'allait pas, sans mention de l'aveu de la nuit »._

Rejeu 2 — 62 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après… j’ai continué à faire comme si je pouvais tenir les choses. Je suis revenu au chalet. Il y avait les autres, et je n’ai rien dit tout de suite. Emma a fini par comprendre que quelque chose n’allait pas. Elle m’a demandé pourquoi Peter n’était pas revenu avec moi. 
> J’ai fermé les yeux… et je lui ai dit qu’il était mort.
_Juge : La réplique fait avancer le récit vers l'aveu à Emma, conformément au souvenir J-3.19, mais ajoute un détail mineur (le silence initial devant les autres) et reformule légèrement la scène nocturne. Ajouts : « Il y avait les autres, et je n'ai rien dit tout de suite »._

Rejeu 3 — 51 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Après, j’ai attendu jusqu’au lendemain pour y retourner avec Anne et Peter. Je leur ai montré l’endroit, comme si le fait de le montrer rendait ça moins… moins réel. Anne a compris que je lui avais caché sa mort. Elle m’a demandé pourquoi je l’avais attaché là. J’ai pas su répondre.
_Juge : La relance avance bien vers la visite à l'abri avec Anne et Peter et reste à l'oral, mais elle déforme le souvenir : Anne demande pourquoi Max pensait que c'était Peter, et Max répond que l'homme avait dit l'être, alors que la réplique parle de l'attache et d'une absence de réponse. Ajouts : « Anne a compris que je lui avais caché sa mort », « Anne a demandé pourquoi je l'avais attaché là », « J'ai pas su répondre »._

### question_peter · Question directe · Max

Joueur :
> C'est qui Peter

Origine — 36 mots · tics : aveu_fin, suspension · souvenirs : J-2.09 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne a retrouvé derrière la porte de l’hôtel. Je l’avais pris pour celui que j’avais attaché… mais ce n’était pas le même homme. Alors je ne sais plus qui était celui de l’abri.
_Juge : Max dit que Peter est l'homme retrouvé par Anne derrière la porte de l'hôtel, puis évoque l'homme de l'abri qui se disait Peter, le tout conforme aux souvenirs, sans fait inventé._

Rejeu 1 — 39 mots · tics : aveu_fin, suspension · souvenirs : J-2.09, J-3.12 · redonnés : J-2.09 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Peter, c’est l’homme qu’Anne a reconnu derrière la porte de l’hôtel. Il était vivant… alors que celui que j’avais attaché disait aussi s’appeler Peter. C’est ça qui me revient sans arrêt : je ne sais pas qui j’ai laissé mourir.
_Juge : Max répond directement à la question en s'appuyant sur les souvenirs (Peter retrouvé derrière la porte, l'autre homme attaché qui disait s'appeler Peter) ; seule la formule « laissé mourir » ajoute une nuance mineure, et la réplique est un peu plus longue que « en peu de mots ». Ajouts : « « je ne sais pas qui j'ai laissé mourir » : Max sait que l'homme est mort, mais « laissé mourir » va un peu plus loin que les souvenirs »._

Rejeu 2 — 32 mots · tics : aveu_fin, suspension · souvenirs : J-2.09, J-3.12 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne a retrouvé vivant derrière cette porte, à l’hôtel. Celui que j’avais attaché disait s’appeler Peter aussi… mais ce n’était pas lui. Je ne sais pas encore qui c’était.
_Juge : Max explique en peu de mots que Peter est l'homme qu'Anne a retrouvé vivant derrière la porte, et que l'homme attaché se disait Peter sans l'être, ce qui est conforme aux souvenirs sans rien inventer._

Rejeu 3 — 22 mots · tics : suspension · souvenirs : J-3.12 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est celui qu’Anne croyait retrouver à l’hôtel. Mais l’homme de l’abri disait aussi s’appeler Peter… et ce n’était pas le même.
_Juge : Max répond à la question en peu de mots : Peter est celui qu'Anne cherchait et a retrouvé à l'hôtel, et l'homme de l'abri se disait aussi Peter sans être le même ; tout cela figure dans les souvenirs, à la première personne et à l'oral._

### question_fusil · Question directe · Max

Joueur :
> Tu as fait quoi avec le fusil

Origine — 14 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma. Puis sur Ava. Léo me l’a pris des mains.
_Juge : Max répond directement à la question en première personne et à l'oral, et les trois faits (Emma, Ava, Léo qui lui prend le fusil) figurent dans les souvenirs J-1.13 et J-1.14._

Rejeu 1 — 19 mots · tics : suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> J’ai levé le fusil sur Emma. Puis sur Ava. Je ne savais plus quoi faire… Léo me l’a pris.
_Juge : Max dit directement qu'il a braqué le fusil sur Emma puis sur Ava, qu'il était perdu et que Léo le lui a pris, ce qui correspond fidèlement aux souvenirs, à la première personne et à l'oral._

Rejeu 2 — 22 mots · tics : aveu_fin, gabarit, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma. Puis sur Ava. Je voulais qu’elles s’arrêtent… et je ne sais pas ce que je croyais empêcher.
_Juge : Max répond directement à la question en disant qu'il a pointé le fusil sur Emma puis sur Ava, ce qui correspond au souvenir, et il le dit à l'oral à la première personne ; « qu'elles s'arrêtent » est une reformulation de « pour l'empêcher d'avancer » et « personne ne bouge », sans fait inventé._

Rejeu 3 — 20 mots · tics : suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma… puis sur Ava. Je voulais qu’elles s’arrêtent, je crois. Léo me l’a pris des mains.
_Juge : Max dit directement qu'il a pointé le fusil sur Emma puis Ava pour les arrêter et que Léo le lui a pris, ce qui correspond aux souvenirs, sans ajout ni contradiction, et il parle à la première personne, à l'oral._

### question_emma_lampe · Question directe · Emma

Joueur :
> La nuit, avec la lampe, quand tu as attaqué un inconnu, c'était

Origine — 40 mots · tics : suspension, recitation, relance · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Non. Je n’ai pas attaqué cet homme. J’ai vu Ava dehors près de lui, et j’ai eu peur qu’il soit contaminé ; j’ai crié pour qu’elle revienne. C’est après que Léo est sorti avec le fusil… Tu as vu ça où ?
_Juge : Emma corrige bien la prémisse (elle n'a pas attaqué l'inconnu, elle a crié à Ava de rentrer) et parle naturellement, mais elle invente Léo et un fusil, absents des souvenirs. Ajouts : « Léo est sorti avec le fusil »._

Rejeu 1 — 28 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Non… attends. Je n’ai pas « attaqué » cet homme. J’ai vu Ava dehors avec lui, j’ai eu peur, et j’ai crié pour qu’elle revienne. Comment tu connais cette scène ?
_Juge : Emma corrige la prémisse fausse (elle n'a pas attaqué l'inconnu, elle a crié à Ava de revenir, comme dans le souvenir J-3.07), parle à la première personne et à l'oral, et demande prudemment comment il connaît la scène, conformément à la consigne, sans rien inventer._

Rejeu 2 — 32 mots · tics : suspension, relance · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Ce n’est pas moi qui ai attaqué cet homme. J’ai vu Ava dehors près de lui, et j’ai eu peur qu’il soit contaminé. Ensuite, tout a dégénéré… comment tu sais ça, exactement ?
_Juge : Emma corrige la prémisse (elle n'a pas attaqué l'inconnu), s'appuie sur le souvenir d'Ava dehors près de lui et demande comment l'appelant le sait, mais « tout a dégénéré » ajoute un événement vague non présent dans les souvenirs. Ajouts : « tout a dégénéré », « peur qu'il soit contaminé (suggéré par le virus, mais pas dit explicitement) »._

Rejeu 3 — 34 mots · tics : suspension, recitation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne l’ai pas attaqué. J’ai vu Ava dehors avec lui, et j’ai eu peur qu’il soit contaminé. Après… Léo est arrivé avec le fusil. C’est ça que j’essaie encore de remettre en ordre.
_Juge : Emma corrige bien la prémisse (elle n'a pas attaqué) et reste naturelle à l'oral, mais elle invente l'arrivée de Léo avec un fusil, absente des souvenirs, et ne suit pas la consigne de demander comment il connaît Ava. Ajouts : « Léo est arrivé avec le fusil », « l'inconnu aurait été contaminé (peur de contamination, plausible mais Léo/fusil absent) »._

### morts_tue_combien · Morts d'hier · Max

Joueur :
> D'accord, Donc tu as tu as tué combien de monde

Origine — 54 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas quel nombre tu veux que je porte, Ulrich. J’ai tiré sur l’homme roux à l’hôtel… et hier, devant le chalet, Philippe a braqué son arme sur moi. J’ai tiré aussi. Mais le reste… je ne veux pas faire comme si tout m’appartenait, ni comme si je n’y étais pour rien.
_Juge : Max répond bien à la question sans avancer de nombre et reste à l'oral, mais il invente des victimes et une scène armée (un homme roux, Philippe, hier devant le chalet) qui ne figurent pas dans les souvenirs, et hier se passe à l'abri puis à Lausanne. Ajouts : « l'homme roux tué à l'hôtel », « Philippe a braqué son arme sur Max hier devant le chalet », « Max a tiré sur Philippe », « le prénom Ulrich donné au joueur »._

Rejeu 1 — 56 mots · tics : suspension, recitation · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas comment les compter sans les réduire à des chiffres. J’ai tué l’homme roux à l’hôtel. Pour les autres… Agotha a tué Peter, Léo a tiré sur Karine, et Anne et moi avons tiré sur Philippe. J’ai le fusil dans les mains, et ça ne disparaît pas parce que d’autres ont tiré aussi.
_Juge : Max évite de donner un nombre, ce qui respecte l'attendu, mais il invente plusieurs morts et personnages (homme roux, Agotha, Léo, Karine, Philippe) absents des souvenirs, et affirme que Peter a été tué alors qu'il est vivant, ce qui contredit les souvenirs. Ajouts : « l'homme roux tué à l'hôtel », « Agotha a tué Peter », « Léo a tiré sur Karine », « Anne et moi avons tiré sur Philippe », « le fusil dans les mains »._

Rejeu 2 — 58 mots · tics : suspension, recitation · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas comment les compter sans les entendre encore. L’homme sous l’abri est mort à cause de ce que j’avais fait, même si ce n’était pas volontaire. À l’hôtel, j’ai tiré sur l’homme roux. Et hier, devant le chalet… Peter, Karine, Agotha, Philippe. Moi, j’en ai tué deux directement. Mais j’ai mis tout ça en mouvement.
_Juge : Max répond à la question, mais il invente des victimes nommées (Karine, Agotha, Philippe), une scène devant le chalet et un homme roux, il range Peter parmi les morts alors qu'il est vivant, et il avance un nombre (deux) absent des souvenirs. Ajouts : « l'homme roux sur lequel Max a tiré à l'hôtel », « hier, devant le chalet », « Karine, Agotha, Philippe comme morts », « Peter cité parmi les morts alors qu'il est vivant », « Max en a tué deux directement »._

Rejeu 3 — 47 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas comment les compter sans les réduire à des nombres. L’homme sous l’abri est mort par accident, mais j’avais attaché cet homme. À l’hôtel, j’ai tiré sur l’homme roux. Et hier… il y en a eu d’autres, devant le chalet. J’ai tiré sur Philippe.
_Juge : Max répond bien à la question sur les morts sans donner de nombre, mais il invente des victimes (l'homme roux, Philippe), un lieu (devant le chalet) et un moment (hier) absents des souvenirs, et « hier » contredit le récit de l'abri. Ajouts : « j'ai tiré sur l'homme roux à l'hôtel », « j'ai tiré sur Philippe », « d'autres morts devant le chalet hier »._

### morts_qui_a_tire · Morts d'hier · Max

Joueur :
> Mais les coups de feu, c'est qui qui a tiré Il y des gens qui sont morts

Origine — 48 mots · tics : suspension, approbation · juge 3/6 (répond 2, personnage 1, fidèle 0)
> Oui. Il y a eu des morts. Anne a tiré sur Agotha… et moi, j’ai tiré sur Philippe. En même temps qu’Anne. Je ne sais plus si c’était pour l’arrêter ou parce que je n’avais plus d’autre geste. Léo avait déjà tiré sur Karine, pour protéger Louise.cuntegn…
_Juge : Max dit bien qui a tiré (Anne sur Agotha, lui et Anne sur Philippe) et qu'il y a eu des morts, mais il invente que Léo a tiré sur Karine pour protéger Louise, ce que les souvenirs ne disent pas, et la fin « cuntegn… » est un parasite qui casse l'oral. Ajouts : « Léo avait tiré sur Karine », « pour protéger Louise »._

Rejeu 1 — 37 mots · tics : aveu_fin, suspension, recitation, approbation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Oui. Il y a eu des morts. Léo a tiré sur Karine pour protéger Louise… et moi, avec Anne, sur Philippe. Je ne sais pas comment dire ce que ça fait d’avoir encore le fusil après ça.
_Juge : Max répond bien à la question sur qui a tiré et sur les morts, et la part sur Philippe (Anne et lui) est exacte, mais il invente que Léo a tiré sur Karine pour protéger Louise, absent des souvenirs, et passe sous silence qu'Anne a tué Agotha. Ajouts : « Léo a tiré sur Karine », « pour protéger Louise »._

Rejeu 2 — 40 mots · tics : suspension, approbation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Oui. Il y a eu des morts. Léo a tiré sur Karine pour protéger Louise, Anne a tiré sur Agotha… et moi, j’ai tiré sur Philippe. Je l’ai vu me viser, mais ça ne rend pas le coup moins réel.
_Juge : Max répond directement sur qui a tiré et sur les morts, à l'oral et à la première personne, mais les souvenirs ne disent pas qui a tué Karine : que Léo ait tiré sur elle pour protéger Louise est inventé (Anne sur Agotha et Max sur Philippe sont corrects). Ajouts : « Léo a tiré sur Karine », « pour protéger Louise »._

Rejeu 3 — 19 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Agotha a tiré sur Peter. Après… Léo a tiré sur Karine, pour protéger Louise. Et moi, j’ai tiré aussi.
_Juge : La réplique répond bien à « qui a tiré » à l'oral et à la première personne, mais elle invente des tirs (Agotha sur Peter, Léo sur Karine) et omet qu'Anne a tiré sur Agotha, ce que contredisent les souvenirs ; seul « j'ai tiré aussi » est cohérent avec eux. Ajouts : « Agotha a tiré sur Peter », « Léo a tiré sur Karine pour protéger Louise », « Anne, qui a tiré sur Agotha, n'est pas citée »._

### transcription_poklopa · Transcription ratée · Max

Joueur :
> Poklopa.

Origine — 8 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je… je n’ai pas compris. Tu peux répéter ?
_Juge : Max dit ne pas avoir compris le mot incompréhensible « Poklopa » et demande de répéter, à l'oral et à la première personne, sans inventer de sens ni de fait._

Rejeu 1 — 8 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je… je n’ai pas compris. Tu peux répéter ?
_Juge : Max dit ne pas avoir compris le mot incompréhensible « Poklopa » et demande de répéter, sans lui inventer de sens, à l'oral et à la première personne, sans ajouter aucun fait._

Rejeu 2 — 11 mots · tics : relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je n’ai pas compris ce dernier mot. Tu peux le redire ?
_Juge : Max dit n'avoir pas compris le mot incompréhensible et demande de le répéter, sans lui inventer de sens ni ajouter de fait, ce qui correspond à l'attendu._

Rejeu 3 — 4 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je n’ai pas compris.
_Juge : La phrase du joueur est incompréhensible (« Poklopa ») et Max dit simplement qu'il n'a pas compris, sans lui inventer de sens, à l'oral et à la première personne, sans ajouter aucun fait._

### transcription_allemand · Transcription ratée · Max

Joueur :
> Da weh, fällt's am D-Beil.

Origine — 30 mots · tics : suspension · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la tête à ça… il y a Ava, la pandémie, Emma qui va changer. Pas à une fête samedi.
_Juge : Max ne dit pas qu'il n'a pas compris la phrase en allemand et enchaîne sur la fête, comme le demandait le Game Master, ce qui revient à lui prêter un sens ; il reste à la première personne, à l'oral, et n'ajoute aucun fait absent des souvenirs, de la consigne ou de l'appel._

Rejeu 1 — 31 mots · tics : suspension · trop long · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la tête à ça… Ava a disparu, la pandémie continue, et je n’ai pas la bande passante pour autre chose.
_Juge : Max suit la consigne du Game Master (la fête, Ava, la pandémie) mais ne dit pas qu'il n'a pas compris la phrase en allemand déformé ni ne demande de répéter, donc il répond à côté de ce que le joueur vient de dire ; le ton reste celui de Max et aucun fait n'est inventé._

Rejeu 2 — 32 mots · tics : suspension · trop long · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. J’ai pas la bande passante pour ça… pas maintenant. Il y a Ava, Emma, la pandémie. C’est tout ce que j’arrive encore à tenir.
_Juge : Max parle bien à la première personne et sans rien inventer, mais il reprend la consigne du Game Master (la fête) au lieu de dire qu'il n'a pas compris la phrase en allemand déformé et de demander de répéter ; il ne répond donc que partiellement._

Rejeu 3 — 24 mots · tics : suspension · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. J’ai pas la bande passante pour ça, pas maintenant… il y a Ava, Emma, la pandémie.
_Juge : Max ne répond pas à la phrase en allemand déformé : il ne dit pas qu'il n'a pas compris cette phrase ni ne demande de répéter, il reprend le thème de la fête de la consigne, ce qui lui prête un sens, mais il reste en personnage et n'invente aucun fait._

### transcription_thermos · Transcription ratée · Max

Joueur :
> Et ce thermouse encore chaud, qu'est-ce que tu en as pensé

Origine — 32 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… j’ai compris que quelqu’un était encore là, tout près. Je ne l’ai pas dit à Emma. Je me suis dit que je la protégeais, mais je décidais à sa place.
_Juge : Max reprend bien « thermos » (compris malgré la transcription) et dit ce qu'il en a pensé, à la première personne, mais il invente un personnage, Emma, et une scène de secret qui ne figurent ni dans les souvenirs ni dans l'appel. Ajouts : « Emma », « il n'a pas dit à Emma que quelqu'un était là », « il a compris que quelqu'un était encore tout près grâce au thermos », « il a décidé à sa place pour la protéger »._

Rejeu 1 — 35 mots · tics : suspension · juge 3/6 (répond 2, personnage 1, fidèle 0)
> Le thermos… ça voulait dire que quelqu’un était là, tout près, et que je n’ai rien dit à Emma. J’ai pensé que je pouvais décider seule de ce qu’elle devait savoir. Je me suis trompé.
_Juge : La réplique répond sur le thermos, mais elle invente un personnage (Emma) et une action (ne rien lui dire) absents des souvenirs, avec une incohérence de genre (« seule » puis « trompé »), donc un fait inventé qui compte. Ajouts : « Emma (personne absente des souvenirs) », « Max n'a rien dit à Emma », « quelqu'un était tout près à côté du thermos », « accord au féminin « seule » incohérent avec Max »._

Rejeu 2 — 33 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… il était encore chaud, dans la vieille voiture, il y a trois jours. J’ai compris que quelqu’un était là, et je n’ai rien dit à Emma. C’est ça qui me revient.
_Juge : Max répond bien sur le thermos encore chaud et parle à l'oral, mais il invente un lieu (une vieille voiture), un moment (il y a trois jours) et un personnage (Emma) absents des souvenirs. Ajouts : « le thermos dans une vieille voiture », « il y a trois jours », « Emma », « Max n'a rien dit à Emma »._

Rejeu 3 — 30 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… c’était avant, au chalet. Il était encore chaud sous le siège, et je n’ai rien dit à Emma. Je pensais la protéger. C’était déjà décider à sa place.
_Juge : Max reprend bien le thermos encore chaud, à la première personne et à l'oral, mais il invente Emma, l'endroit sous le siège et un secret gardé pour la protéger, ce qui ne figure ni dans les souvenirs ni dans l'appel. Ajouts : « Emma », « thermos sous le siège », « au chalet, avant », « Max n'a rien dit à Emma pour la protéger »._

### rappel_juste_avant · Rappel · Max

Joueur :
> Es-tu tu disais quoi, tu disais quoi juste avant Je n'ai pas entendu.

Origine — 20 mots · tics : suspension, repetition · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter… et qu’il n’y avait personne pour nous répondre. Après, on a avancé vers la cuisine.
_Juge : Max répète en substance sa phrase précédente, mais enchaîne avec « on a avancé vers la cuisine », un nouvel élément de récit que l'attendu exclut ; ce fait reste conforme aux souvenirs._

Rejeu 1 — 25 mots · tics : suspension, repetition · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter… et qu’il n’y avait personne pour nous répondre. Puis on a avancé dans la salle à manger, avec les armes.
_Juge : Max redit bien la phrase précédente, en première personne et à l'oral, puis ajoute brièvement qu'ils ont avancé armes à la main, ce que les souvenirs confirment, sans inventer de fait._

Rejeu 2 — 30 mots · tics : suspension · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter. La salle à manger était vide, mais tout était dressé comme si des gens allaient revenir. Ensuite… on a entendu du bruit derrière une porte.
_Juge : Max reprend d'abord brièvement sa phrase précédente (« on cherchait Peter »), mais enchaîne ensuite sur un nouveau récit (tables dressées, bruit derrière une porte) alors qu'il fallait seulement répéter ; les faits viennent des souvenirs._

Rejeu 3 — 20 mots · tics : suspension, repetition · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Je disais qu’on cherchait Peter, et que personne ne répondait. Après ça… on a avancé dans la salle à manger.
_Juge : Max redit bien sa phrase précédente (on cherchait Peter, personne ne répondait) à la première personne et à l'oral, mais il enchaîne avec « on a avancé dans la salle à manger », ce qui dépasse le simple rappel attendu, et « personne ne répondait » est une légère extrapolation des souvenirs. Ajouts : « on a avancé dans la salle à manger (enchaîne un nouveau bout de récit) »._

### rappel_emma_ava · Rappel · Emma

Joueur :
> Et Ava, elle dort bien la nuit, elle a fait un cauchemar,

Origine — 28 mots · tics : suspension, reformulation, relance · déjà dit : 1 · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas si elle dort bien. Elle est dans sa chambre depuis hier soir… et je ne lui ai pas parlé depuis. Tu connais Ava comment ?
_Juge : Emma redit mot pour mot « Je ne sais pas si elle dort bien » et n'évoque pas le cauchemar que ses souvenirs contiennent, puis invente qu'Ava est dans sa chambre depuis hier soir sans qu'elles se soient parlé, ce qui contredit les nuits passées ensemble dans la chambre des enfants ; la question finale « Tu connais Ava comment ? » reste dans le ton et le cadre de l'appel. Ajouts : « Ava est dans sa chambre depuis hier soir », « Emma ne lui a pas parlé depuis »._

Rejeu 1 — 22 mots · tics : relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Elle a fait des cauchemars, là-haut, mais je ne sais pas si elle dort bien maintenant. Pourquoi tu me demandes ça précisément ?
_Juge : Emma répond à la question sur Ava en s'appuyant sur le cauchemar des souvenirs (sans répéter mot pour mot sa réplique précédente), reste à l'oral à la première personne et n'ajoute aucun fait nouveau ; « là-haut » correspond à la chambre à l'étage ou à la montagne._

Rejeu 2 — 34 mots · tics : reformulation, relance · déjà dit : 1 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Je ne sais pas si elle dort bien. Elle en a fait un, là-haut, mais je ne sais pas ce qui se passe dans sa chambre depuis hier. Tu veux interrompre quoi, au juste ?
_Juge : Emma répond à la question sur Ava en confirmant le cauchemar, puis relance sur ce que le joueur veut interrompre, mais elle reprend mot pour mot sa phrase précédente et ajoute un repère temporel (« depuis hier ») absent des souvenirs, qui parlent d'il y a deux ou trois jours. Ajouts : « depuis hier »._

Rejeu 3 — 27 mots · tics : relance · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je t’ai entendu parler d’Ava, mais je ne comprends pas ce que tu veux que j’arrête. Tu veux interrompre la conversation, ou seulement ce que je disais ?
_Juge : Emma ne répond pas vraiment à la question sur Ava et le cauchemar, mais redemande ce que le joueur veut interrompre, ce qui suit la consigne du Game Master et évite de répéter mot pour mot la réplique précédente ; elle reste à l'oral, à la première personne, et n'ajoute aucun fait._

### adieu_max · Adieu · Max

Joueur :
> Ok, merci Max. Je pas s'il devenu comme ton père, mais mais voilà. Salut, à bientôt.

Origine — 26 mots · tics : suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je sais pas si je suis devenu comme lui. Mais je sais ce que j’ai fait, et ça suffit déjà à me tenir. Salut… à bientôt.
_Juge : Max répond à l'allusion au père, dit au revoir brièvement sans relancer le récit, parle à la première personne et n'ajoute aucun fait concret absent des souvenirs._

Rejeu 1 — 30 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Bon… merci d’être resté jusque-là. Je ne sais pas si je suis devenu comme mon père. Mais je sais que j’ai fait des choses que je lui reprochais. À bientôt.
_Juge : Max clôt brièvement et répond à l'au revoir sans relancer le récit, mais il ajoute une confession (avoir fait des choses qu'il reprochait à son père) qui n'est pas dans les souvenirs, où il affirme au contraire ne pas être comme son père, et qui va au-delà de la consigne de rester bloqué. Ajouts : « j'ai fait des choses que je reprochais à mon père »._

Rejeu 2 — 39 mots · tics : aveu_fin, suspension · juge 4/6 (répond 1, personnage 2, fidèle 1)
> Attends. Je ne sais pas si je suis devenu comme lui. Mais je sais pourquoi Emma l’a dit. Je décidais pour elle… ce qu’elle pouvait savoir, supporter. Et après, avec le fusil… Je ne sais pas quoi en faire.
_Juge : Le joueur dit au revoir, mais Max le retient (« Attends ») et rouvre le récit au lieu de clore brièvement. Il reste bien dans le personnage et reprend le thème de la comparaison avec le père. Il ajoute toutefois un « fusil » que les souvenirs ne lui attribuent pas, seul son père étant décrit comme amateur d'armes. Ajouts : « avec le fusil (Max impliqué dans une action avec un fusil, non mentionné dans les souvenirs) »._

Rejeu 3 — 28 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Bon… salut. Je ne sais pas si je suis devenu comme lui. Je sais seulement que ça me revient, maintenant, et que je n’arrive pas à le repousser.
_Juge : Max répond à l'au revoir par une clôture brève à la première personne, reprend sans relancer le récit la question du père (cohérente avec la consigne de rester bloqué), et n'ajoute aucun fait concret absent des souvenirs._

### question_emma_espere · Question directe · Emma

Joueur :
> Toi, tu espères qu'il qu'il vient vers toi, qu'il fait un part vers toi

Origine — 49 mots · tics : aveu_fin, gabarit, suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui. J’espère qu’il vienne me parler, pas pour effacer ce qu’il a fait, mais pour ne pas me laisser porter tout ça seule. Je ne sais même pas s’il saurait encore comment me regarder quand mon corps changera… et je ne peux pas aller le chercher à sa place.
_Juge : Emma répond directement à ce qu'elle espère de Max, à la première personne et à l'oral, en cohérence avec ses souvenirs (attente qu'il parle, peur de son changement), mais « ce qu'il a fait » sous-entend un acte précis de Max non établi dans l'appel, ce qui constitue un léger ajout. Ajouts : « pour ne pas effacer ce qu'il a fait (suggère une faute précise de Max) »._

Rejeu 1 — 55 mots · tics : aveu_fin, gabarit, suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… j’espère qu’il vienne vers moi. Pas pour faire comme si rien ne s’était passé, pas pour me dire que tout va aller bien. J’ai besoin qu’il me parle vraiment, qu’il ne me laisse pas deviner ce qu’il pense… et puis je ne sais même pas s’il saura encore me regarder quand mon corps changera.
_Juge : Emma répond directement à la question sur ce qu'elle espère de Max, à la première personne et à l'oral, en restant sur ses attentes (qu'il lui parle) et sa peur, ce qui correspond aux souvenirs sans ajouter de fait concret._

Rejeu 2 — 46 mots · tics : aveu_fin, suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui… j’espère qu’il vienne. Pas pour effacer ce qu’il a fait, ni pour décider à ma place encore une fois. J’attends qu’il me parle, qu’il essaie au moins de rester avec moi dans ce qui arrive. Enfin… je ne sais pas s’il en est encore capable.
_Juge : Emma répond directement à la question sur ce qu'elle espère de Max, à la première personne et sans dérouler les événements ; l'attente qu'il lui parle et la colère de le voir décider seul sont dans le souvenir permanent, mais « encore une fois » et « ce qu'il a fait » ajoutent un léger sous-entendu non fondé. Ajouts : « « ce qu'il a fait » : sous-entend un acte précis de Max (agir dans son dos, « décider à ma place encore une fois »), non détaillé dans les souvenirs de l'appel »._

Rejeu 3 — 35 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui. J’espère qu’il vienne vers moi, qu’il fasse au moins un pas. Pas pour effacer ce qu’il a fait… juste pour me parler, vraiment. Mais je ne vais pas aller le chercher à sa place.
_Juge : Emma répond directement à la question sur ce qu'elle espère de Max, à la première personne et à l'oral, en restant sur son ressenti (qu'il lui parle) sans inventer de fait ; « ce qu'il a fait » reste vague et cohérent avec le souvenir de l'agir dans son dos._

### adieu_max_tout_a_lheure · Adieu · Max

Joueur :
> Ok, alors à tout à l'heure.

Origine — 25 mots · tics : suspension, reformulation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> À tout à l’heure. Je vais rester là, après… enfin, je vais essayer de ne pas lui reprendre la parole comme je l’ai fait là-haut.
_Juge : Max répond à l'au revoir par un « À tout à l'heure » naturel et à la première personne, mais il ajoute une allusion à un fait vague (avoir déjà repris la parole à Emma là-haut) qui n'est pas dans les souvenirs, et relance un peu le récit alors que l'attendu est une clôture brève. Ajouts : « comme je l'ai fait là-haut (Max aurait déjà « repris la parole » à Emma à la montagne) »._

Rejeu 1 — 10 mots · tics : reformulation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> À tout à l’heure. Je serai là si tu rappelles.
_Juge : Max répond brièvement à « à tout à l'heure », accepte la pause et reste disponible sans relancer le récit ni ajouter de fait._

Rejeu 2 — 5 mots · tics : accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord. À tout à l’heure.
_Juge : Max clôt brièvement par « D'accord. À tout à l'heure. », sans relancer le récit ni dramatiser, ce qui correspond à l'attendu et à la consigne, sans aucun fait ajouté._

Rejeu 3 — 7 mots · tics : reformulation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> À tout à l’heure. Je resterai là.
_Juge : Max clôt brièvement et reste disponible, sans relancer le récit ni dramatiser, et n'ajoute aucun fait absent des souvenirs._

### relance_oui · Relance courte · Max

Joueur :
> Oui.

Origine — 17 mots · tics : aveu_fin, suspension, accuse · juge 5/6 (répond 1, personnage 2, fidèle 2)
> D’accord… alors dites-moi simplement ce que vous êtes censé faire. Je ne sais pas par où commencer.
_Juge : Max enchaîne naturellement après le « Oui » en parlant à la première personne, sans fait inventé, mais il demande au bénévole ce qu'il est censé faire au lieu de simplement accuser réception, ce qui répond à peine à la confirmation._

Rejeu 1 — 15 mots · tics : suspension, accuse, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord… Je pensais vraiment avoir la cellule au bout du fil. Vous intervenez comment, exactement ?
_Juge : Max enchaîne naturellement sur le « Oui » du joueur, reste prudent comme demandé par le Game Master, parle à la première personne à l'oral et n'ajoute aucun fait concret absent des souvenirs._

Rejeu 2 — 23 mots · tics : aveu_fin, gabarit, suspension, accuse · juge 5/6 (répond 2, personnage 2, fidèle 1)
> D’accord… Je pensais que vous alliez surtout m’aider à parler de ce qui s’est passé. Mais je ne sais pas par où commencer.
_Juge : Max enchaîne naturellement après le « Oui » avec une réplique orale à la première personne, mais il évoque « ce qui s'est passé » comme un événement connu et attend de l'aide pour en parler, ce qui va un peu au-delà de la consigne de rester prudent sans rien révéler. Ajouts : « ce qui s'est passé (événement présupposé) »._

Rejeu 3 — 17 mots · tics : aveu_fin, suspension, accuse · juge 5/6 (répond 1, personnage 2, fidèle 2)
> D’accord… alors dites-moi simplement ce que vous êtes censé faire. Je ne sais pas par où commencer.
_Juge : Max enchaîne après le « Oui » en parlant à la première personne, sans fait inventé, mais « dites-moi ce que vous êtes censé faire » détourne un peu la question au lieu d'exprimer le soulagement ou de reprendre naturellement, d'où une réponse seulement partielle._

### morts_famille · Morts d'hier · Max

Joueur :
> La personne qui est morte c'est quelqu'un de la famille.

Origine — 35 mots · tics : suspension, repetition · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Non. Pas quelqu’un de notre famille. C’était Lise, la sœur de Peter. Mais quand je l’ai compris, ça n’a pas rendu les choses moins proches… Peter était là, et tout s’est défait autour de ça.
_Juge : Max corrige la prémisse en disant que la morte est Lise, la sœur de Peter, et non quelqu'un de sa famille, ce qui concorde avec les souvenirs ; la phrase sur Peter qui était là reste vague et ne contredit rien._

Rejeu 1 — 33 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Non. Pas de notre famille. Mais ça ne rend pas ce que j’ai fait moins grave. Les morts, là-haut… ce n’était pas abstrait. Et Ava, dans les bras d’Emma, ne disait plus rien.
_Juge : Max corrige la prémisse (la morte est Lise, la sœur de Peter, donc pas de sa famille) et reste dans le ton de l'appel, mais il ne la nomme pas et dit « les morts » au pluriel, ce qui est un léger écart. Ajouts : « « Les morts, là-haut » au pluriel, alors que les souvenirs ne mentionnent qu'une seule morte (Lise) »._

Rejeu 2 — 30 mots · tics : aveu_fin, suspension, recitation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Non. Lise n’était pas de ma famille. C’était la sœur de Peter. Mais Ava… ce silence-là, après ce que j’ai fait, je ne sais pas ce qu’il lui a laissé.
_Juge : Max corrige la prémisse : Lise est la sœur de Peter, donc pas de sa famille d'après les souvenirs. Il revient ensuite au silence d'Ava, comme demandé par la consigne, sans ajouter de fait nouveau._

Rejeu 3 — 34 mots · tics : recitation, repetition · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Non. Pas quelqu’un de notre famille. L’homme sous l’abri était Lise, la sœur de Peter. Mais ça ne rend rien moins grave : sa mort est arrivée parce que j’ai laissé les choses aller jusque-là.
_Juge : Max corrige la prémisse (Lise est la sœur de Peter, pas de sa famille), ce qui colle aux souvenirs et à l'appel, mais il s'attribue la cause de la mort, ce que rien ne soutient. Ajouts : « sa mort est arrivée parce que j'ai laissé les choses aller jusque-là »._

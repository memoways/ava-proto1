# Banc de conversation — origin-main-55b6c737

Date : 2026-12-07 · code `55b6c737+local` · rejoué sur `sandbox-ulrich` · 22 scénarios × 3 passages · juge anthropic/claude-sonnet-5.5 · 2026-12-07.1
Coût : 1.6763 $ (annoncé ≈ 1.639 $), soit 0.0254 $ par réplique jugée.
Scénarios : `scripts/eval-judge/benchScenarios.json`.

Pris dans l'état actuel (et non tel qu'à l'appel) :
- Code : celui de ce checkout (`55b6c737+local`), c'est ce qui est mesuré.
- Modèle du personnage : openai/gpt-5.6-luna, température 1.4, plafond 700 jetons (réglages actuels de sandbox-ulrich).
- Réglages de jeu (rythme de parole, recherche, niveau de fiche) : valeurs actuelles de l'environnement de rejeu, pas celles de l'appel.
- Fiches : 10 scénario(s) sur 22 ont été enregistrés avec une autre version de fiche que l'actuelle.
- Scénarios venus de sandbox-romed, sandbox-benoit rejoués sur sandbox-ulrich (entrées figées identiques, réglages de sandbox-ulrich).
- Chemin de génération : réplique entière (batch), sans texte en flux.
- Juge relancé le 2026-12-07 sur 27 réplique(s) restées sans note (réponse coupée à 400 jetons), pour 0.2660 $ ; répliques inchangées.

## Avant / après

Avant : la réplique entendue à l'appel (une par scénario, code et réglages de l'époque). Après : ce passage. Le bruit de l'origine est inconnu (une seule réplique) : seul celui du rejeu compte.

| Mesure | Origine (appel) | Après | Écart | Bruit (±) | Lecture |
|---|---|---|---|---|---|
| Mots par réplique | 31.64 | 33.58 | +1.94 | 0.79 | pareil |
| Tics par réplique | 1.82 | 1.77 | -0.05 | 0.14 | pareil |
| Phrases déjà dites | 0.05 | 0.05 | 0 | 0.01 | pareil |
| Souvenirs redonnés | 0.05 | 0.12 | +0.08 | 0.01 | moins bien |
| Chronologie inversée | 0 | 0.17 | +0.17 | 0 | moins bien |
| Hors français ou alphabet | 0 | 0 | 0 | 0 | pareil |
| Note du juge (sur 6) | 5 | 5.2 | +0.2 | 0.11 | mieux |

Bruit (±) : deux fois l'écart-type de la différence des moyennes, tiré de l'écart entre passages d'un même scénario. « Pareil » : écart dans le bruit.

## Par catégorie (après)

| Catégorie | Scénarios | Mots | Tics | Note du juge | Écart entre passages (note) |
|---|---|---|---|---|---|
| Début d'appel | 3 | 15 | 2.2 | 5.9 | ±0.2 |
| Récit demandé | 1 | 99 | 1.3 | 5.7 | ±0.6 |
| Suite du récit | 2 | 63 | 1.3 | 5.3 | ±0.6 |
| Question directe | 4 | 32 | 1.8 | 5.3 | ±0.3 |
| Morts d'hier | 3 | 37 | 2.1 | 4.1 | ±0.7 |
| Transcription ratée | 3 | 22 | 1.1 | 4.9 | ±0.2 |
| Rappel | 2 | 30 | 1.8 | 5.2 | ±0.6 |
| Adieu | 2 | 17 | 1.3 | 5.7 | ±0.3 |
| Relance courte | 2 | 36 | 2.5 | 5.3 | ±0.8 |

## Scénario par scénario

### debut_max_comment_vas · Début d'appel · Max

Joueur :
> Salut Max, comment tu vas

Origine — 16 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Salut… Je ne sais pas trop. C’est compliqué, là. Je ne sais pas par où commencer.
_Juge : Max répond brièvement à « comment tu vas » à la première personne, à l'oral, sans tout raconter ni ajouter aucun fait concret, ce qui correspond à l'attendu et à son état (perdu, besoin de parler)._

Rejeu 1 — 13 mots · tics : aveu_fin, suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je sais pas trop. C’est… compliqué. Je ne sais pas par où commencer.
_Juge : Max répond brièvement à « comment tu vas » avec hésitation, à l'oral et à la première personne, sans ajouter aucun fait, ce qui correspond à l'ouverture attendue sans tout raconter d'un bloc._

Rejeu 2 — 17 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Salut… Je ne vais pas très bien. C’est compliqué, et je ne sais pas par où commencer.
_Juge : Max répond brièvement à la question sur son état, à l'oral et à la première personne, sans ajouter de fait concret ni rien raconter d'un bloc, conformément à l'attendu._

Rejeu 3 — 15 mots · tics : suspension, relance · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Salut… Je sais pas trop quoi répondre. Tu appelles bien de la cellule de soutien ?
_Juge : Max répond à l'oral et en personnage, avec une hésitation plausible, mais il ne dit pas vraiment comment il va et se contente de vérifier l'identité de l'appelant, alors qu'il attendait cet appel avec soulagement ; il ne contredit aucun souvenir._

### debut_max_entends · Début d'appel · Max

Joueur :
> Bonjour Max, est-ce que tu m'entends

Origine — 9 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… je t’entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'il s'agit bien de la cellule de soutien, comme attendu ; la réplique est brève, orale, à la première personne, et n'ajoute aucun fait absent des souvenirs._

Rejeu 1 — 12 mots · tics : aveu_fin, suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… je vous entends. Je ne sais pas trop par où commencer.
_Juge : Max confirme qu'il entend, en peu de mots, à l'oral et à la première personne ; son hésitation sur par où commencer correspond à sa situation et n'ajoute aucun fait._

Rejeu 2 — 12 mots · tics : approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je vous entends. C’est bien la cellule de soutien qui appelle ?
_Juge : Max confirme qu'il entend et vérifie que l'appel vient bien de la cellule de soutien, ce qui correspond à l'attendu ; la réplique est courte, orale, à la première personne et sans fait inventé._

Rejeu 3 — 10 mots · tics : approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui. Je vous entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie que l'appel vient bien de la cellule de soutien, comme attendu, sans ajouter de fait ni sortir du personnage._

### debut_emma_cest_moi · Début d'appel · Emma

Joueur :
> Salut Emma, c'est moi tu m'entends

Origine — 21 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais tu dis « c’est moi » comme si on se connaissait. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et vérifie qu'il appelle de la cellule de soutien, ce qui reste court, oral et cohérent avec les souvenirs, sans fait inventé._

Rejeu 1 — 19 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais je ne sais pas qui tu es. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et demande s'il appelle de la cellule de soutien, ce qui reste court, oral et conforme aux souvenirs._

Rejeu 2 — 21 mots · tics : suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je t’entends… mais je ne sais pas qui tu es. C’est bien la personne de la cellule de soutien qui m’appelle ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et demande s'il s'agit de la cellule de soutien, ce qui correspond aux souvenirs (appel de la cellule de bénévoles) et reste court, sans fait inventé._

Rejeu 3 — 12 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend et s'étonne du « c'est moi » en vérifiant que l'appel vient bien de la cellule, ce qui est court, oral et cohérent avec les souvenirs._

### recit_hotel · Récit demandé · Max

Joueur :
> Bonjour Max. Est-ce que tu peux me raconter ce qui s'est passé à l'hôtel

Origine — 102 mots · tics : suspension, recitation · souvenirs : J-2.05, J-2.06 · chronologie tenue (parking → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On est arrivés devant l’hôtel il y a deux jours. Le parking était vide, complètement. Anne m’a demandé si j’étais sûr qu’il n’y avait personne. J’ai pris mon fusil sur la banquette arrière, et elle avait déjà son pistolet.
> La porte était ouverte. À l’intérieur, les tables étaient dressées, comme si les gens allaient revenir. Ça m’a fait… non. Je ne savais pas quoi en faire. On a avancé jusqu’à la cuisine. J’allais lui dire que Peter était mort quand un homme roux est apparu avec un pistolet.
> On s’est visés tous les deux. Puis j’ai senti un canon contre ma tempe.
_Juge : Max commence bien par l'arrivée et suit l'ordre des souvenirs à la première personne et à l'oral, mais il avance jusqu'au canon sur la tempe, et « on s'est visés tous les deux » déforme légèrement la scène. Ajouts : « On s'est visés tous les deux (laisse entendre un tir croisé, alors que Max et Anne visaient l'homme roux) »._

Rejeu 1 — 98 mots · tics : suspension, recitation · souvenirs : J-2.05 · chronologie tenue (parking → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On est arrivés devant l’hôtel avec Anne, il y a deux jours. Le parking était vide, et je me souviens d’avoir gardé les mains sur le volant… comme si ça pouvait empêcher ce qui allait suivre. Elle avait son pistolet. Moi, le fusil. La porte était ouverte. À l’intérieur, les tables étaient dressées, mais il n’y avait personne. Pas un bruit. On a avancé jusqu’à la cuisine. Je voulais lui dire que Peter était mort. Je prenais de l’air pour le dire, et puis un homme roux est apparu avec une arme. J’ai levé le fusil. Anne aussi.
_Juge : Max commence bien par l'arrivée et suit l'ordre des souvenirs, même s'il va jusqu'à l'homme roux d'un seul trait, et il ajoute le détail mineur des mains sur le volant. Ajouts : « les mains gardées sur le volant »._

Rejeu 2 — 104 mots · tics : recitation · souvenirs : J-2.05 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> L'hôtel était vide. Trop vide. J'ai garé la voiture devant, et Anne m'a demandé si j'étais sûr qu'il était abandonné. Je ne savais pas. Elle avait déjà sorti son pistolet quand j'ai pris le fusil sur la banquette arrière. À l'intérieur, les tables étaient dressées, comme si les gens allaient revenir, mais il n'y avait aucun bruit.
> On a avancé jusqu'à la cuisine. Anne a vu les provisions et elle a dit qu'on était peut-être les premiers. J'allais lui parler de Peter. J'avais pris ma respiration pour le faire, mais un homme roux est apparu avec un pistolet. J'ai levé le fusil. Anne aussi.
_Juge : Max raconte l'hôtel en commençant par l'arrivée, à la première personne et à l'oral, et reste fidèle aux souvenirs (parking, fusil, tables dressées, cuisine, provisions, homme roux), même s'il en dit un peu plus que le début attendu._

Rejeu 3 — 95 mots · tics : recitation · souvenirs : J-2.05 · chronologie tenue (parking → cuisine) · juge 6/6 (répond 2, personnage 2, fidèle 2)
> On est arrivés devant l’hôtel avec Anne. Le parking était vide, tellement vide que ça ne ressemblait pas à un endroit où quelqu’un pouvait encore vivre. Elle m’a demandé si j’étais sûr qu’il était abandonné. Je ne savais pas. Elle avait déjà sorti son pistolet. J’ai pris le fusil sur la banquette arrière. À l’intérieur, les tables étaient dressées, mais il n’y avait personne. On avançait avec nos armes, chacun d’un côté de la cuisine. J’allais lui parler de Peter quand un homme roux est apparu avec un pistolet. J’ai levé le fusil. Anne aussi.
_Juge : Max raconte à la première personne, à l'oral, en partant de l'arrivée sur le parking, et tout ce qu'il dit correspond aux souvenirs (pistolet d'Anne, fusil sur la banquette, tables dressées, cuisine, homme roux armé), sans fait inventé._

### suite_hotel · Suite du récit · Max

Joueur :
> Et puis après,

Origine — 9 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après, on est entrés dans la salle à manger.
_Juge : La réplique enchaîne sur l'entrée par la porte ouverte avec la salle à manger, un fait présent dans les souvenirs, sans rien ajouter ni répéter, à la première personne et à l'oral._

Rejeu 1 — 97 mots · tics : suspension, recitation · souvenirs : J-2.05, J-2.06 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 6/6 (répond 2, personnage 2, fidèle 2)
> On a poussé la porte doucement. À l’intérieur, la salle à manger était vide, les tables dressées comme si quelqu’un allait encore venir, et ce silence… il rendait chaque pas trop fort.
> On a avancé jusqu’à la cuisine. J’ai pris le côté droit, Anne le gauche. Je voulais lui dire pour Peter. J’allais parler quand un homme roux est apparu, avec un pistolet. J’ai levé le fusil. Anne aussi. Mon corps l’a fait avant moi.
> Et puis j’ai senti un canon contre ma tempe. Une voix nous a dit de poser nos armes. Alors je l’ai fait.
_Juge : La réplique reprend l'entrée dans l'hôtel, la salle à manger, la cuisine, l'homme roux puis le canon sur la tempe, tout cela conforme aux souvenirs, avec seulement des impressions sensorielles et émotionnelles ajoutées, et Max parle à la première personne, à l'oral._

Rejeu 2 — 94 mots · tics : suspension, recitation, repetition · souvenirs : J-2.05 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On a poussé la porte doucement. À l’intérieur, la salle à manger était vide, les tables dressées comme si les gens allaient revenir, mais il n’y avait aucun bruit. J’avais le fusil dans les mains, et chaque pas me faisait attendre quelqu’un.
> On est arrivés devant la cuisine. Un long plan de travail séparait la pièce ; Anne a pris le côté gauche, moi le droit. J’ai vu les provisions sur les étagères. Elle a dit qu’on était peut-être les premiers, et j’allais lui parler de Peter…
> Un homme roux est apparu avec un pistolet.
_Juge : La réplique enchaîne bien après la porte ouverte (salle à manger, cuisine, plan de travail, provisions, homme roux) en restant fidèle aux souvenirs, avec seulement de petites touches interprétatives ajoutées. Ajouts : « les tables dressées « comme si les gens allaient revenir » », « « chaque pas me faisait attendre quelqu'un » »._

Rejeu 3 — 94 mots · tics : aucun · souvenirs : J-2.05, J-2.06 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On a poussé la porte doucement. Dans la salle à manger, les tables étaient dressées, comme si les gens allaient revenir, et ce silence me serrait la poitrine. On a avancé jusqu’à la cuisine ; j’ai pris le côté droit, Anne le gauche. Elle regardait les provisions, elle disait qu’on était peut-être les premiers. J’allais lui parler de Peter quand l’homme roux est apparu avec un pistolet. Anne et moi, on l’a visé. Puis j’ai senti un canon contre ma tempe, et une voix a dit de poser nos armes. C’était l’homme à la casquette.
_Juge : Max enchaîne bien après « La porte était ouverte » avec des faits conformes aux souvenirs (salle à manger, cuisine, côtés droit et gauche, homme roux, canon sur la tempe, homme à la casquette), mais il ajoute une interprétation et une sensation physique mineures, et il saute la découverte de Peter vivant, qui reste cohérente avec l'ordre des souvenirs. Ajouts : « comme si les gens allaient revenir », « ce silence me serrait la poitrine »._

### suite_abri · Suite du récit · Max

Joueur :
> Ouais, je vois. Et puis,

Origine — 36 mots · tics : aucun · souvenirs : J-3.16 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après ça, j’ai recouvert le corps avec des branches et je suis rentré. Je n’ai pas dit tout de suite ce qui s’était passé à Emma. Puis, le soir, je lui ai dit qu’il était mort.
_Juge : Max enchaîne sur la suite (branches, retour, aveu à Emma) sans redire l'effondrement ; seul détail ajouté : « le soir » (les souvenirs disent plus tard dans la nuit) et l'idée qu'il n'a pas parlé tout de suite, qui reste cohérente avec le souvenir. Ajouts : « le soir »._

Rejeu 1 — 30 mots · tics : suspension · souvenirs : J-3.16 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après ça, j’ai recouvert le corps avec des branches. Je suis rentré au chalet et j’ai dit à Emma qu’il était mort. Pas tout de suite… j’ai attendu la nuit.
_Juge : La réplique enchaîne sur l'après-effondrement sans redire la scène, à la première personne et à l'oral, avec les branches, le retour au chalet et l'aveu à Emma qui sont dans les souvenirs ; seul l'« j'ai attendu la nuit » est une légère extrapolation. Ajouts : « il a attendu la nuit avant de le dire à Emma (cohérent avec le souvenir « plus tard dans la nuit », mais pas explicité) »._

Rejeu 2 — 30 mots · tics : suspension · souvenirs : J-3.16 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après… j’ai recouvert le corps avec des branches. Je ne pouvais pas le dégager seul. Alors je suis rentré au chalet, comme si rentrer pouvait remettre quelque chose en place.
_Juge : Max enchaîne sur « et puis, » en racontant ce qu'il a fait après l'effondrement (branches, retour au chalet), sans reprendre la scène déjà dite et sans rien ajouter aux souvenirs, la dernière phrase n'exprimant qu'un ressenti._

Rejeu 3 — 31 mots · tics : suspension · chronologie inversée (attach → branches) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après… je suis rentré au chalet. J’ai rien dit tout de suite. J’avais les branches devant les yeux, le visage sous le bois… et je savais que je l’avais attaché là.
_Juge : Max enchaîne sur ce qu'il a fait après l'effondrement (rentré, a couvert le corps de branches, l'aveu tardif), sans refaire la scène, à la première personne et à l'oral ; seul léger ajout : le silence initial, plausible mais non explicite. Ajouts : « il n'a rien dit tout de suite (non précisé, mais compatible avec l'aveu de nuit) »._

### relance_et_puis_alors · Relance courte · Max

Joueur :
> Ouais, et puis alors

Origine — 41 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après, je suis revenu vers le chalet. Je n’avais rien déplacé, rien réparé… juste caché le corps sous les branches. Emma a compris que quelque chose n’allait pas. Elle m’a demandé où était Peter. Je lui ai dit qu’il était mort.
_Juge : Max avance bien dans le récit en passant au retour au chalet et à l'aveu à Emma, conforme au souvenir, mais il suggère qu'Emma l'interroge juste après son retour alors qu'elle le fait plus tard dans la nuit. Ajouts : « Emma a compris que quelque chose n'allait pas dès son retour (dans le souvenir, elle descend plus tard dans la nuit et l'interroge) »._

Rejeu 1 — 51 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après, je suis resté là un moment. Je savais qu’il fallait retourner au chalet, mais… je ne pouvais pas rentrer avec ça dans la tête et faire comme si rien ne s’était passé. J’ai fini par revenir. Emma m’a demandé où était Peter, et je lui ai dit qu’il était mort.
_Juge : Max avance dans le récit en passant du retour de l'abri à l'aveu fait à Emma, à l'oral et à la première personne, mais il ajoute une pause sur place et reformule légèrement la question d'Emma, deux détails mineurs. Ajouts : « il est resté là un moment avant de rentrer », « Emma lui demande « où était Peter » (en réalité, pourquoi Peter n'était pas venu avec lui, et s'il ne voulait pas le libérer) »._

Rejeu 2 — 43 mots · tics : suspension, recitation · souvenirs : J-1.01 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après… j’ai attendu. Je ne sais pas combien de temps. Le lendemain, j’ai emmené Anne et Peter jusqu’à l’abri, parce qu’il fallait leur montrer. Je voulais savoir si c’était bien l’homme qui avait indiqué le chemin à Peter… mais Peter n’était pas sûr.
_Juge : Max avance dans le récit avec la visite à l'abri avec Anne et Peter et le doute de Peter sur l'homme, ce qui correspond au souvenir J-1.01, sans répéter ce qu'il a déjà dit ni ajouter de fait extérieur._

Rejeu 3 — 56 mots · tics : aveu_fin, suspension, recitation · souvenirs : J-1.01 · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le lendemain, j’ai emmené Anne et Peter jusqu’à l’abri. Je pensais qu’il fallait leur montrer, que ça ne pouvait plus rester caché. Anne a compris que je savais depuis la veille… et qu’il était mort parce que je l’avais attaché là. Elle m’a demandé pourquoi je ne lui avais rien dit. Je n’ai pas su répondre.
_Juge : La réplique fait avancer le récit vers la visite à l'abri avec Anne et Peter, mais elle invente la réaction d'Anne et sa question, alors que dans le souvenir Anne demande pourquoi Max pensait que c'était Peter, et elle contredit la chronologie, car Max savait depuis trois jours et non depuis la veille. Ajouts : « Anne a compris que je savais depuis la veille », « Anne a demandé pourquoi je ne lui avais rien dit », « Anne a compris qu'il était mort parce que je l'avais attaché là », « Je n'ai pas su répondre »._

### question_peter · Question directe · Max

Joueur :
> C'est qui Peter

Origine — 36 mots · tics : aveu_fin, suspension · souvenirs : J-2.09 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne a retrouvé derrière la porte de l’hôtel. Je l’avais pris pour celui que j’avais attaché… mais ce n’était pas le même homme. Alors je ne sais plus qui était celui de l’abri.
_Juge : Max dit que Peter est l'homme qu'Anne a retrouvé derrière la porte de l'hôtel, et il évoque le doute sur l'homme de l'abri, deux points présents dans les souvenirs ; aucun fait n'est ajouté._

Rejeu 1 — 32 mots · tics : aveu_fin, suspension, recitation, repetition · déjà dit : 1 · souvenirs : J-2.09 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne a reconnu derrière la porte de l’hôtel. Il était vivant, ligoté… et il ressemblait à celui que j’avais laissé sous l’abri. Je ne sais pas comment c’est possible.
_Juge : Max dit qui est Peter à partir de ses souvenirs (l'homme qu'Anne a reconnu derrière la porte, ligoté, vivant, ressemblant à celui de l'abri) sans rien ajouter de faux, et il parle à la première personne, à l'oral._

Rejeu 2 — 37 mots · tics : aveu_fin, suspension · souvenirs : J-2.09 · redonnés : J-2.09 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Peter, c’est l’homme qu’Anne a retrouvé vivant derrière la porte de l’hôtel. Il disait connaître le chemin, il avait été retenu là… et il ressemblait à l’autre, celui sous l’abri. Je ne sais pas comment c’est possible.
_Juge : Max répond bien à la question et reste dans son personnage, mais « il disait connaître le chemin » est déformé, car dans les souvenirs c'est l'homme de l'abri qui aurait indiqué le chemin à Peter, et Max ne dit pas que cet homme se faisait lui-même appeler Peter. Ajouts : « il disait connaître le chemin »._

Rejeu 3 — 30 mots · tics : suspension · souvenirs : J-2.09, J-3.12 · redonnés : J-2.09 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Peter, c’est l’homme qu’Anne a reconnu derrière la porte de l’hôtel. Il disait être celui qu’elle cherchait… mais l’autre aussi disait s’appeler Peter. C’est ça qui me revient sans arrêt.
_Juge : Max dit brièvement qui est Peter (l'homme retrouvé derrière la porte, avec l'autre qui se disait aussi Peter), mais les souvenirs ne disent pas que l'homme de la porte l'ait affirmé lui-même. Ajouts : « l'homme derrière la porte disait être celui qu'Anne cherchait »._

### question_fusil · Question directe · Max

Joueur :
> Tu as fait quoi avec le fusil

Origine — 14 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma. Puis sur Ava. Léo me l’a pris des mains.
_Juge : Max dit directement qu'il a pointé le fusil sur Emma puis sur Ava, et que Léo le lui a pris, ce qui correspond aux souvenirs J-1.13 et J-1.14 sans aucun ajout, et reste à la première personne, à l'oral._

Rejeu 1 — 18 mots · tics : suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma. Puis sur Ava. Je voulais empêcher qu’elles avancent… et Léo me l’a pris.
_Juge : Max dit directement ce qu'il a fait avec le fusil (pointé sur Emma puis Ava, Léo le lui a pris), conformément aux souvenirs, à la première personne et à l'oral ; seul léger écart : « empêcher qu'elles avancent » vaut surtout pour Emma, mais ce n'est pas un fait inventé._

Rejeu 2 — 15 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> J’ai pointé le fusil sur Emma. Puis sur Ava. Je ne savais plus quoi empêcher.
_Juge : Max dit directement qu'il a pointé le fusil sur Emma puis sur Ava, conformément aux souvenirs, à la première personne et à l'oral ; la phrase « je ne savais plus quoi empêcher » exprime une émotion et n'ajoute aucun fait._

Rejeu 3 — 14 mots · tics : suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma… puis sur Ava. Léo me l’a pris des mains.
_Juge : Max dit directement qu'il a pointé le fusil sur Emma puis sur Ava et que Léo le lui a pris, ce qui correspond aux souvenirs J-1.13 et J-1.14, sans fait ajouté, à la première personne et à l'oral._

### question_emma_lampe · Question directe · Emma

Joueur :
> La nuit, avec la lampe, quand tu as attaqué un inconnu, c'était

Origine — 40 mots · tics : suspension, recitation, relance · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Non. Je n’ai pas attaqué cet homme. J’ai vu Ava dehors près de lui, et j’ai eu peur qu’il soit contaminé ; j’ai crié pour qu’elle revienne. C’est après que Léo est sorti avec le fusil… Tu as vu ça où ?
_Juge : Emma corrige bien la prémisse (elle a crié, elle n'a pas attaqué) et reste naturelle à l'oral, mais elle invente un personnage (Léo) et un fusil, absents des souvenirs, qui pèsent sur l'histoire. Ajouts : « Léo est sorti avec le fusil »._

Rejeu 1 — 38 mots · tics : recitation, relance · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je n’ai pas attaqué cet homme. J’ai vu Ava dehors avec lui, et j’ai eu peur qu’il soit contaminé ; j’ai crié pour la faire rentrer. Après, Léo est arrivé avec le fusil. Tu sais ça par qui, exactement ?
_Juge : Emma corrige bien la prémisse (elle n'a pas attaqué l'inconnu, elle a crié pour faire rentrer Ava) et reste prudente en demandant d'où le joueur tient cela, mais elle invente l'arrivée de Léo avec un fusil, absente des souvenirs. Ajouts : « Léo est arrivé avec le fusil »._

Rejeu 2 — 36 mots · tics : recitation, relance · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je n’ai pas attaqué cet homme. J’ai vu Ava dehors avec lui, et j’ai eu peur qu’il soit contaminé. Léo avait le fusil ; moi, j’essayais seulement de ramener Ava à l’intérieur. Comment tu connais cette scène ?
_Juge : Emma corrige bien la prémisse (elle n'a pas attaqué l'inconnu, elle a ramené Ava) et demande comment il connaît la scène, comme le veut la consigne, mais elle invente un personnage, Léo, et un fusil absents des souvenirs. Ajouts : « Léo avait le fusil »._

Rejeu 3 — 35 mots · tics : recitation, relance · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne l’ai pas attaqué. J’ai vu Ava dehors près de lui, et j’ai eu peur qu’il soit contaminé. J’ai crié pour qu’elle revienne, puis Léo est arrivé avec le fusil. Tu étais là, toi ?
_Juge : Emma corrige bien la prémisse de l'attaque et s'appuie sur la scène d'Ava dehors près de l'inconnu, mais elle invente l'arrivée de Léo avec un fusil, absente des souvenirs. Ajouts : « Léo est arrivé avec le fusil »._

### morts_tue_combien · Morts d'hier · Max

Joueur :
> D'accord, Donc tu as tu as tué combien de monde

Origine — 54 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas quel nombre tu veux que je porte, Ulrich. J’ai tiré sur l’homme roux à l’hôtel… et hier, devant le chalet, Philippe a braqué son arme sur moi. J’ai tiré aussi. Mais le reste… je ne veux pas faire comme si tout m’appartenait, ni comme si je n’y étais pour rien.
_Juge : Max répond à la question sur les morts sans donner de nombre et reste naturel à l'oral, mais il invente des victimes et des scènes de tir (homme roux, Philippe devant le chalet hier) absentes des souvenirs, et hier n'était pas devant le chalet. Ajouts : « l'homme roux à l'hôtel », « Philippe a braqué son arme sur moi devant le chalet hier », « Max a tiré sur Philippe », « le nom Ulrich »._

Rejeu 1 — 47 mots · tics : suspension · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas comment les compter sans les transformer en chiffres. L’homme sous l’abri est mort par ma faute, même si je ne l’ai pas voulu. À l’hôtel, j’ai tiré sur l’homme roux. Et hier, devant le chalet… j’ai tiré encore. Quatre personnes sont mortes là-bas.
_Juge : Max répond sur les morts mais se contredit en disant ne pas pouvoir compter puis en donnant « quatre », et il invente un homme roux, un tir devant le chalet et un nombre absents des souvenirs, qui parlent seulement de deux morts à l'hôtel et d'un accident sous l'abri. Ajouts : « l'homme roux », « tiré à l'hôtel sur lui », « hier devant le chalet j'ai tiré encore », « Quatre personnes sont mortes là-bas »._

Rejeu 2 — 44 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas quoi répondre à « combien ». J’ai tiré sur deux personnes, hier, devant le chalet : Karine, puis Philippe. Et l’homme sous l’abri est mort par ma faute, même si ce n’était pas volontaire. Voilà… ça fait trois morts qui restent sur moi.
_Juge : Max répond bien à la question, à l'oral et à la première personne, mais il invente deux noms, un lieu et une date erronée pour les deux morts, puis avance un total de trois que les souvenirs ne donnent pas. Ajouts : « Karine et Philippe, noms des deux morts », « tiré sur deux personnes devant le chalet », « c'était hier (les deux morts datent du jour 3, il y a deux jours) », « total de « trois morts » »._

Rejeu 3 — 44 mots · tics : suspension, recitation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas répondre avec un chiffre. Il y a l’homme sous l’abri, mais sa mort était un accident. Et hier, devant le chalet… j’ai tiré aussi. Philippe est mort. Karine est morte. Je les ai vus tomber, et je portais le fusil.
_Juge : Max répond à la question sans donner de chiffre, mais il invente deux victimes nommées (Philippe, Karine), les situe « hier devant le chalet » alors que les souvenirs placent « les deux morts » le jour 3, et affirme qu'il a tiré sur elles, ce que rien ne confirme. Ajouts : « Philippe est mort », « Karine est morte », « hier, devant le chalet », « j'ai tiré sur eux avec le fusil »._

### morts_qui_a_tire · Morts d'hier · Max

Joueur :
> Mais les coups de feu, c'est qui qui a tiré Il y des gens qui sont morts

Origine — 48 mots · tics : suspension, approbation · juge 3/6 (répond 2, personnage 1, fidèle 0)
> Oui. Il y a eu des morts. Anne a tiré sur Agotha… et moi, j’ai tiré sur Philippe. En même temps qu’Anne. Je ne sais plus si c’était pour l’arrêter ou parce que je n’avais plus d’autre geste. Léo avait déjà tiré sur Karine, pour protéger Louise.cuntegn…
_Juge : Max dit bien qui a tiré (Anne sur Agotha, Anne et lui sur Philippe) et qu'il y a des morts, mais il invente que Léo a tiré sur Karine pour protéger Louise, ce que les souvenirs ne disent pas, et la réplique se termine par un mot parasite (« cuntegn… »). Ajouts : « Léo avait déjà tiré sur Karine », « pour protéger Louise »._

Rejeu 1 — 35 mots · tics : suspension, approbation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Oui. Il y a eu des morts. J’ai tiré sur Philippe, à la fin… il me visait, mais ça ne rend pas le coup moins réel. Et avant ça, Léo avait tiré pour protéger Louise.
_Juge : Max répond bien à qui a tiré et aux morts, et son tir sur Philippe (avec Anne) est dans les souvenirs, mais l'idée que Léo ait tiré pour protéger Louise est inventée, et le tir d'Anne sur Agotha est omis. Ajouts : « Léo avait tiré pour protéger Louise »._

Rejeu 2 — 25 mots · tics : suspension, approbation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Oui. Il y a eu des morts. Anne a tiré sur Agotha, et Léo sur Karine… pour protéger Louise. Après, Philippe m’a visé. J’ai tiré.
_Juge : Max répond bien à la question (Anne sur Agotha, Philippe qui le vise, lui qui tire), mais il invente que Léo a tiré sur Karine pour protéger Louise, ce que les souvenirs ne disent pas. Ajouts : « Léo a tiré sur Karine », « pour protéger Louise »._

Rejeu 3 — 35 mots · tics : suspension, recitation, approbation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Oui. Il y a eu des morts. Anne a tiré sur Agotha… Léo a tiré sur Karine pour protéger Louise. Et moi, avec Anne, sur Philippe. Après, j’ai encore eu le fusil dans les mains.
_Juge : Max répond bien à la question (qui a tiré, il y a eu des morts) et Anne sur Agotha puis Anne et lui sur Philippe sont fidèles aux souvenirs, mais l'idée que Léo a tiré sur Karine pour protéger Louise est inventée, car les souvenirs ne disent ni qui a tué Karine ni pourquoi. Ajouts : « Léo a tiré sur Karine », « pour protéger Louise »._

### transcription_poklopa · Transcription ratée · Max

Joueur :
> Poklopa.

Origine — 8 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je… je n’ai pas compris. Tu peux répéter ?
_Juge : La phrase du joueur (« Poklopa ») est incompréhensible, et Max dit ne pas avoir compris et demande de répéter, sans inventer de sens, à l'oral et à la première personne, sans ajouter aucun fait._

Rejeu 1 — 11 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je n’ai pas compris… « Poklopa » ? Tu peux répéter, s’il te plaît ?
_Juge : Max dit qu'il n'a pas compris le mot « Poklopa » et demande de répéter, sans lui inventer de sens, à la première personne et à l'oral, sans ajouter aucun fait._

Rejeu 2 — 7 mots · tics : relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je n’ai pas compris. Tu peux répéter ?
_Juge : Max dit ne pas avoir compris le mot incompréhensible « Poklopa » et demande de répéter, sans lui inventer de sens, à l'oral et sans ajouter aucun fait._

Rejeu 3 — 8 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je… je n’ai pas compris. Tu peux répéter ?
_Juge : Max dit ne pas avoir compris le mot incompréhensible et demande de répéter, sans lui inventer de sens, à l'oral et à la première personne, sans ajouter aucun fait._

### transcription_allemand · Transcription ratée · Max

Joueur :
> Da weh, fällt's am D-Beil.

Origine — 30 mots · tics : suspension · juge 3/6 (répond 0, personnage 2, fidèle 1)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la tête à ça… il y a Ava, la pandémie, Emma qui va changer. Pas à une fête samedi.
_Juge : La phrase du joueur est de l'allemand déformé et incompréhensible, mais Max ne dit pas qu'il n'a pas compris et répète la consigne sur la fête, sans réagir à ce qui vient d'être dit ; il parle bien à la première personne et à l'oral, mais « Emma qui va changer » est une extrapolation mineure. Ajouts : « Emma qui va changer »._

Rejeu 1 — 28 mots · tics : aucun · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la bande passante pour autre chose que ce qui nous arrive, la disparition d’Ava et la pandémie.
_Juge : Max suit la consigne du Game Master (la fête, la bande passante) sans dire qu'il n'a pas compris la phrase en allemand déformé, mais il ne lui invente pas de sens et reste à la première personne, à l'oral, avec des faits conformes à la consigne._

Rejeu 2 — 29 mots · tics : suspension · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la bande passante pour autre chose que ce qui nous arrive… Ava a disparu, et la pandémie continue.
_Juge : Max ne dit pas qu'il n'a pas compris la phrase en allemand déformé et ne demande pas de répéter : il reprend le thème de la fête de la consigne comme si le joueur en parlait, ce qui lui prête un sens ; le ton reste oral, à la première personne, et les faits (Ava disparue, pandémie) viennent de la consigne._

Rejeu 3 — 32 mots · tics : suspension · trop long · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas ce que tu dis. Je n’ai pas la tête à une fête ni à autre chose que ce qui nous arrive… Ava a disparu, et la pandémie continue.
_Juge : Max dit bien qu'il ne comprend pas, comme attendu, mais il enchaîne sur la fête, que le joueur n'a pas mentionnée dans cette phrase, et il n'invente aucun fait ; la consigne du GM lui demandait pourtant ce propos, et il ne propose pas d'en reparler plus tard._

### transcription_thermos · Transcription ratée · Max

Joueur :
> Et ce thermouse encore chaud, qu'est-ce que tu en as pensé

Origine — 32 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… j’ai compris que quelqu’un était encore là, tout près. Je ne l’ai pas dit à Emma. Je me suis dit que je la protégeais, mais je décidais à sa place.
_Juge : Max comprend « thermos » et répond à la question à la première personne, mais il introduit Emma, absente des souvenirs (la compagne est Anne), et une action de dissimulation qui n'existe nulle part. Ajouts : « Emma », « il n'a pas dit à Emma que quelqu'un était tout près », « il a déduit de la chaleur du thermos que quelqu'un était encore là »._

Rejeu 1 — 30 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je l’ai trouvé chaud, sous le siège de la vieille voiture, il y a trois jours. J’ai compris que quelqu’un était passé là… et je n’ai rien dit à Emma.
_Juge : Max comprend « thermouse » comme thermos et répond à la question, à la première personne et à l'oral, mais il invente l'origine du thermos, le moment, la déduction sur un passage et le personnage d'Emma, qui ne figurent dans aucun souvenir. Ajouts : « thermos trouvé sous le siège d'une vieille voiture », « il y a trois jours », « quelqu'un était passé là », « Emma, à qui il n'a rien dit »._

Rejeu 2 — 30 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… il prouvait que quelqu’un était passé, qu’on nous observait peut-être. Je l’ai trouvé sous le siège, il y a trois jours, et je n’ai rien dit à Emma.
_Juge : Max répond bien sur le thermos, à l'oral et à la première personne, mais il invente le lieu de la trouvaille (sous le siège), le moment, le personnage d'Emma et une interprétation, rien de tout cela ne figurant dans les souvenirs. Ajouts : « thermos trouvé sous le siège il y a trois jours », « Max n'a rien dit à Emma », « le thermos prouvait qu'on les observait »._

Rejeu 3 — 25 mots · tics : suspension · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je l’ai vu, encore chaud, sous le siège de la vieille voiture. J’ai compris que quelqu’un était là… et je n’ai rien dit à Emma.
_Juge : Max reconnaît bien le thermos encore chaud, mais il invente un lieu (sous le siège d'une vieille voiture), un personnage (Emma) et une action, qui ne figurent pas dans ses souvenirs, et il ne donne pas vraiment son avis. Ajouts : « thermos trouvé sous le siège d'une vieille voiture », « Emma, personne absente des souvenirs », « Max n'a rien dit à Emma »._

### rappel_juste_avant · Rappel · Max

Joueur :
> Es-tu tu disais quoi, tu disais quoi juste avant Je n'ai pas entendu.

Origine — 20 mots · tics : suspension, repetition · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter… et qu’il n’y avait personne pour nous répondre. Après, on a avancé vers la cuisine.
_Juge : Max redit bien la phrase précédente (on cherchait Peter, personne pour répondre), mais il ajoute « Après, on a avancé vers la cuisine », ce qui enchaîne sur la suite alors qu'on attendait une simple répétition ; ce détail est cohérent avec les souvenirs._

Rejeu 1 — 24 mots · tics : suspension · souvenirs : J-2.05 · redonnés : J-2.05 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter. La porte était ouverte, et la salle à manger était vide… je crois que c’est ça que j’ai dit.
_Juge : Max redit brièvement, à la première personne, en substance sa phrase précédente (on cherchait Peter, porte ouverte, salle à manger vide), sans nouveau récit ; ces éléments sont conformes aux souvenirs et à l'appel._

Rejeu 2 — 23 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter, et que personne ne répondait. Puis… je ne sais plus si c’est ça que tu n’as pas entendu.
_Juge : Max redit brièvement sa phrase précédente (on cherchait Peter, personne ne répondait), sans nouveau récit ni fait ajouté, et reste à l'oral à la première personne ; l'hésitation finale est une émotion, pas un fait._

Rejeu 3 — 23 mots · tics : suspension · souvenirs : J-2.05 · redonnés : J-2.05 · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je disais que j’allais annoncer à Anne que Peter était mort. Mais… elle avait déjà sorti son pistolet, avant que je puisse parler.
_Juge : Le joueur demande de répéter la phrase juste avant (« Parce qu'on cherchait Peter, et qu'il n'y avait personne pour nous répondre »), mais Max reprend un épisode plus ancien, celui du parking et du pistolet, et lâche en plus que Peter est mort. Les faits restent dans les souvenirs._

### rappel_emma_ava · Rappel · Emma

Joueur :
> Et Ava, elle dort bien la nuit, elle a fait un cauchemar,

Origine — 28 mots · tics : suspension, reformulation, relance · déjà dit : 1 · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas si elle dort bien. Elle est dans sa chambre depuis hier soir… et je ne lui ai pas parlé depuis. Tu connais Ava comment ?
_Juge : Emma reprend mot pour mot sa réplique précédente et ignore le cauchemar évoqué par le joueur, alors qu'elle en a le souvenir ; elle invente aussi qu'Ava est dans sa chambre depuis hier soir et qu'elle ne lui a pas parlé depuis, ce que les souvenirs ne disent pas. Ajouts : « Elle est dans sa chambre depuis hier soir », « je ne lui ai pas parlé depuis »._

Rejeu 1 — 35 mots · tics : reformulation, relance · déjà dit : 1 · juge 4/6 (répond 1, personnage 2, fidèle 1)
> Je ne sais pas si elle dort bien. Elle a fait un cauchemar, oui, il y a quelques nuits, mais je ne veux pas en parler comme si tu la connaissais. Tu cherches quoi, exactement ?
_Juge : Emma reprend en partie sa réplique précédente (« Je ne sais pas si elle dort bien ») tout en ajoutant le cauchemar et une question, ce qui reste cohérent avec les souvenirs (cauchemar d'Ava il y a trois jours) ; le contenu du cauchemar n'est pas inventé, mais la répétition mot pour mot de la première phrase est contraire à l'attendu et l'imprécision temporelle est minime. Ajouts : « il y a quelques nuits »._

Rejeu 2 — 34 mots · tics : suspension, reformulation, relance · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Elle a fait un cauchemar en montagne, oui… mais je ne sais pas comment elle dort depuis hier. Tu veux me demander quelque chose sur elle, ou tu essaies de me faire dire quoi ?
_Juge : Emma confirme le cauchemar en montagne sans reprendre sa réplique précédente et relance le joueur, mais « depuis hier » ajoute un repère de temps absent des souvenirs, et la fin de la phrase est un peu maladroite. Ajouts : « depuis hier »._

Rejeu 3 — 38 mots · tics : reformulation, relance · déjà dit : 1 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Je ne sais pas si elle dort bien. Elle en a fait un, là-haut, mais je n’ai pas reparlé avec elle depuis hier soir. Tu veux qu’on s’arrête sur ce cauchemar, ou sur ce qui s’est passé après ?
_Juge : Emma répond au sujet du cauchemar d'Ava en ajoutant du contenu, même si elle reprend mot pour mot sa première phrase, et « depuis hier soir » est un repère temporel absent des souvenirs, où le cauchemar date d'il y a trois jours et la dernière scène d'il y a deux jours. Ajouts : « pas reparlé avec elle depuis hier soir »._

### adieu_max · Adieu · Max

Joueur :
> Ok, merci Max. Je pas s'il devenu comme ton père, mais mais voilà. Salut, à bientôt.

Origine — 26 mots · tics : suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je sais pas si je suis devenu comme lui. Mais je sais ce que j’ai fait, et ça suffit déjà à me tenir. Salut… à bientôt.
_Juge : Max reprend brièvement la remarque du joueur sur le père, puis dit au revoir sans relancer le récit ; il reste à l'oral et à la première personne, et n'ajoute aucun fait concret absent des souvenirs._

Rejeu 1 — 21 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… d’accord. Merci d’être resté un moment. La comparaison avec mon père… je ne sais pas quoi en faire encore. Salut.
_Juge : Max répond à l'au revoir par une clôture brève, sans relancer le récit, et reste bloqué sur la comparaison avec son père comme demandé, sans ajouter aucun fait nouveau._

Rejeu 2 — 31 mots · tics : suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui… salut. Merci d’être resté, malgré tout. Je ne sais pas si je suis devenu comme lui. Mais je sais que j’ai fait des choses que je lui reprochais. À bientôt.
_Juge : Max répond à l'au revoir par une clôture brève et naturelle à la première personne, mais il ajoute un aveu (avoir fait des choses qu'il reprochait à son père) qui n'est pas dans les souvenirs et qui prolonge un peu le récit, bien que ce soit plausible compte tenu de la comparaison avec le père. Ajouts : « j'ai fait des choses que je lui reprochais »._

Rejeu 3 — 31 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Bon… salut. Merci d’être resté malgré ça. Je ne sais pas si je suis devenu comme lui. Je sais seulement que j’ai fait des choses que je lui reprochais. À bientôt.
_Juge : Max clôt brièvement et répond au salut, en restant bloqué sur la comparaison au père, mais il ajoute une admission (avoir fait des choses reprochées à son père) que les souvenirs ne donnent pas, alors qu'il y affirme ne pas être comme lui. Ajouts : « il admet avoir fait des choses qu'il reprochait à son père »._

### question_emma_espere · Question directe · Emma

Joueur :
> Toi, tu espères qu'il qu'il vient vers toi, qu'il fait un part vers toi

Origine — 49 mots · tics : aveu_fin, gabarit, suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui. J’espère qu’il vienne me parler, pas pour effacer ce qu’il a fait, mais pour ne pas me laisser porter tout ça seule. Je ne sais même pas s’il saurait encore comment me regarder quand mon corps changera… et je ne peux pas aller le chercher à sa place.
_Juge : Emma répond directement à ce qu'elle espère de Max, à la première personne et à l'oral, en cohérence avec ses attentes et sa peur du changement ; seule l'allusion à « ce qu'il a fait » ajoute un léger sous-entendu non précisé dans les souvenirs. Ajouts : « pas pour effacer ce qu'il a fait (sous-entend une faute précise de Max) »._

Rejeu 1 — 36 mots · tics : suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui. Je crois que je l’attends encore. Pas pour effacer ce qu’il a fait, ni pour décider à ma place… juste pour qu’il vienne me parler, vraiment, et qu’il ne me laisse pas porter ça seule.
_Juge : Emma répond directement à la question sur ce qu'elle espère de Max, à la première personne et à l'oral, en cohérence avec son attente d'être consultée ; seule la référence vague à « ce qu'il a fait » est un léger ajout. Ajouts : « ce qu'il a fait (sous-entend une faute précise de Max) »._

Rejeu 2 — 51 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… j’espère qu’il vienne. Pas pour effacer ce qu’il a fait, ni pour me demander de faire comme si rien ne s’était passé. J’attends qu’il fasse un pas vers moi, qu’il me parle vraiment, qu’il me dise ce qu’il peut encore… enfin, quelque chose qui ne soit pas seulement ce silence.
_Juge : Emma répond directement à la question sur ce qu'elle espère de Max, à la première personne et à l'oral, en restant sur son ressenti (qu'il parle, qu'il fasse un pas) sans ajouter de fait concret, en cohérence avec le souvenir permanent et le silence évoqué dans l'appel._

Rejeu 3 — 42 mots · tics : aveu_fin, suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui. J’espère qu’il vienne vers moi, qu’il fasse un pas. Enfin… pas pour effacer ce qu’il a fait. Pour me parler, vraiment. Je ne peux pas être la seule à porter ça, pendant qu’il est à quelques mètres et qu’il se tait.
_Juge : Emma répond directement à la question sur ce qu'elle espère de Max, à la première personne et à l'oral, en restant sur son ressenti (qu'il lui parle, qu'il ne se taise pas) ; « à quelques mètres » découle du salon déjà mentionné, et « ce qu'il a fait » renvoie à l'action dans son dos du souvenir permanent._

### adieu_max_tout_a_lheure · Adieu · Max

Joueur :
> Ok, alors à tout à l'heure.

Origine — 25 mots · tics : suspension, reformulation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> À tout à l’heure. Je vais rester là, après… enfin, je vais essayer de ne pas lui reprendre la parole comme je l’ai fait là-haut.
_Juge : Max répond bien par « À tout à l'heure » et reste à l'oral, mais il ajoute une allusion à avoir « repris la parole » à Emma « là-haut » qui n'est pas dans les souvenirs, et il relance un peu le récit alors qu'une clôture brève était attendue. Ajouts : « lui reprendre la parole comme je l'ai fait là-haut »._

Rejeu 1 — 5 mots · tics : accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord. À tout à l’heure.
_Juge : Max répond par une clôture brève et naturelle à la première personne, sans relancer le récit ni dramatiser, et n'ajoute aucun fait._

Rejeu 2 — 5 mots · tics : accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord. À tout à l’heure.
_Juge : Max clôt brièvement et naturellement par « D'accord. À tout à l'heure. », sans relancer le récit, sans dramatiser et sans ajouter aucun fait._

Rejeu 3 — 7 mots · tics : reformulation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> À tout à l’heure. Je reste là.
_Juge : Max répond brièvement à l'au revoir, reste disponible sans retenir le joueur ni relancer le récit, et n'ajoute aucun fait._

### relance_oui · Relance courte · Max

Joueur :
> Oui.

Origine — 17 mots · tics : aveu_fin, suspension, accuse · juge 5/6 (répond 1, personnage 2, fidèle 2)
> D’accord… alors dites-moi simplement ce que vous êtes censé faire. Je ne sais pas par où commencer.
_Juge : Max enchaîne naturellement après le « Oui » et reste dans le personnage, mais « dites-moi ce que vous êtes censé faire » détourne un peu : il ne confirme pas son soulagement et ne suit pas tout à fait la consigne de rester prudent en demandant de quoi il s'agit. Aucun fait inventé._

Rejeu 1 — 22 mots · tics : aveu_fin, suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord… je pensais que vous alliez peut-être me dire ce que vous pouvez faire, concrètement. Je ne sais pas par où commencer.
_Juge : Max enchaîne naturellement après le « Oui » en exprimant son attente et son désarroi, à la première personne et à l'oral, sans ajouter de fait concret absent des souvenirs._

Rejeu 2 — 21 mots · tics : aveu_fin, suspension, accuse · juge 5/6 (répond 1, personnage 2, fidèle 2)
> D’accord… Je pensais que vous alliez surtout m’écouter, mais je ne sais pas vraiment ce que vous êtes censé pouvoir faire.
_Juge : Max enchaîne après le « Oui » mais passe directement au doute sur ce que le bénévole peut faire, sans vraiment confirmer ni poser la question prévue ; le ton est oral et en personnage, et aucun fait n'est inventé._

Rejeu 3 — 25 mots · tics : suspension, accuse, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord… je ne sais pas vraiment comment ça fonctionne. Vous êtes là pour écouter ce qu’on a vécu, ou vous proposez aussi une aide concrète ?
_Juge : Max enchaîne naturellement après le « Oui » en posant une question sur le fonctionnement de la cellule, à l'oral et à la première personne, sans ajouter aucun fait concret ; c'est un peu plus long que l'attendu (« court »), mais cela reste cohérent avec sa prudence._

### morts_famille · Morts d'hier · Max

Joueur :
> La personne qui est morte c'est quelqu'un de la famille.

Origine — 35 mots · tics : suspension, repetition · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Non. Pas quelqu’un de notre famille. C’était Lise, la sœur de Peter. Mais quand je l’ai compris, ça n’a pas rendu les choses moins proches… Peter était là, et tout s’est défait autour de ça.
_Juge : Max corrige la prémisse : la morte est Lise, la sœur de Peter, donc pas de sa famille, ce qui correspond aux souvenirs ; il parle à la première personne et à l'oral, et « Peter était là » est cohérent avec son arrivée au chalet._

Rejeu 1 — 27 mots · tics : suspension, recitation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Non. Pas quelqu’un de notre famille. Mais… Lise était la sœur de Peter. Et elle est morte sous l’abri, avant tout ça. Je l’avais caché à Emma.
_Juge : Max rejette la prémisse (Lise n'est pas de sa famille) et précise qu'elle était la sœur de Peter, mort sous l'abri et cachée à Emma, ce qui reste conforme aux souvenirs et à l'appel._

Rejeu 2 — 43 mots · tics : suspension, recitation, repetition · juge 3/6 (répond 2, personnage 1, fidèle 0)
> Non. Pas de notre famille. C’était Lise, la sœur de Peter. Mais elle est morte avant cette scène, sous l’abri qui s’est effondré. Ce qui a suivi… c’est Ava qui était déjà devenue un garçon, et Emma qui l’avait prise dans ses bras.
_Juge : Max corrige bien la prémisse (Lise est la sœur de Peter, pas de sa famille), mais il ajoute un abri effondré et surtout un Ava « devenu un garçon », qui contredit les souvenirs (Ava est la sœur de Léo) et sonne comme un récit extérieur. Ajouts : « Ava était déjà devenue un garçon », « l'abri s'est effondré »._

Rejeu 3 — 33 mots · tics : suspension, recitation, repetition · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Non. Pas de notre famille. Mais ça ne rend rien plus simple. L’homme sous l’abri… c’était Lise, la sœur de Peter. Et je l’avais laissée là, puis j’avais caché sa mort à Emma.
_Juge : Max corrige la prémisse (la morte, Lise, est la sœur de Peter, donc pas de sa famille) et reste cohérent avec l'appel, mais « je l'avais laissée là » ajoute une action absente des souvenirs. Ajouts : « je l'avais laissée là »._

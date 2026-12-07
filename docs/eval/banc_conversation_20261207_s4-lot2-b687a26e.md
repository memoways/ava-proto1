# Banc de conversation — s4-lot2-b687a26e

Date : 2026-12-07 · code `b687a26e` · rejoué sur `sandbox-ulrich` · 22 scénarios × 1 passage · juge anthropic/claude-sonnet-5.5 · 2026-12-07.1
Coût : 0.4068 $ (annoncé ≈ 0.766 $), soit 0.0185 $ par réplique jugée.
Scénarios : `scripts/eval-judge/benchScenarios.json`.

Pris dans l'état actuel (et non tel qu'à l'appel) :
- Code : celui de ce checkout (`b687a26e`), c'est ce qui est mesuré.
- Modèle du personnage : openai/gpt-5.6-luna, température 1.4, plafond 700 jetons (réglages actuels de sandbox-ulrich).
- Réglages de jeu (rythme de parole, recherche, niveau de fiche) : valeurs actuelles de l'environnement de rejeu, pas celles de l'appel.
- Fiches : 10 scénario(s) sur 22 ont été enregistrés avec une autre version de fiche que l'actuelle.
- Scénarios venus de sandbox-romed, sandbox-benoit rejoués sur sandbox-ulrich (entrées figées identiques, réglages de sandbox-ulrich).
- Chemin de génération : réplique entière (batch), sans texte en flux.

## Avant / après

Avant : passage du 2026-12-07, s4-lot1-0bc10e4f. Après : ce passage.

| Mesure | Avant (`0bc10e4f`) | Après | Écart | Bruit (±) | Lecture |
|---|---|---|---|---|---|
| Mots par réplique | 35.09 | 34.77 | -0.32 | 0 | pareil |
| Tics par réplique | 1.59 | 1.77 | +0.18 | 0 | moins bien |
| Phrases déjà dites | 0 | 0.09 | +0.09 | 0 | moins bien |
| Souvenirs redonnés | 0.09 | 0.09 | 0 | 0 | pareil |
| Chronologie inversée | 0 | 0 | 0 | 0 | pareil |
| Hors français ou alphabet | 0 | 0 | 0 | 0 | pareil |
| Note du juge (sur 6) | 5.14 | 5.09 | -0.05 | 0 | moins bien |

**Lecture (S4 lot 2)** : les entrées du prompt sont identiques à celles du lot 1 sur les 22 scénarios (`--inputs-only`) ; aucun écart ci-dessus ne peut donc venir du code. Un passage contre un passage : le bruit ne se mesure pas (± 0), d'où des « moins bien » qui sont du tirage du modèle (les tics reviennent à 1,77, la valeur du passage S1 de `55b6c737`).

Bruit (±) : deux fois l'écart-type de la différence des moyennes, tiré de l'écart entre passages d'un même scénario. « Pareil » : écart dans le bruit.

## Par catégorie (après)

| Catégorie | Scénarios | Mots | Tics | Note du juge | Écart entre passages (note) |
|---|---|---|---|---|---|
| Début d'appel | 3 | 13 | 1.7 | 5.7 | ±0 |
| Récit demandé | 1 | 93 | 2 | 5 | ±0 |
| Suite du récit | 2 | 63 | 1.5 | 5.5 | ±0 |
| Question directe | 4 | 30 | 1.8 | 5.5 | ±0 |
| Morts d'hier | 3 | 37 | 2.3 | 4.3 | ±0 |
| Transcription ratée | 3 | 25 | 1 | 4 | ±0 |
| Rappel | 2 | 33 | 1.5 | 4.5 | ±0 |
| Adieu | 2 | 22 | 2 | 5.5 | ±0 |
| Relance courte | 2 | 45 | 2.5 | 6 | ±0 |

## Scénario par scénario

### debut_max_comment_vas · Début d'appel · Max

Joueur :
> Salut Max, comment tu vas

Origine — 16 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Salut… Je ne sais pas trop. C’est compliqué, là. Je ne sais pas par où commencer.
_Juge : Max répond brièvement à la question sur son état, à la première personne et à l'oral, sans tout raconter ni ajouter de fait absent des souvenirs._

Rejeu — 11 mots · tics : suspension · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Salut. Je sais pas trop quoi te dire… c’est compliqué, là.
_Juge : Max répond à l'oral et à la première personne, sans rien inventer, mais il esquive la question « comment tu vas » au lieu de dire brièvement comment il va, par exemple soulagé qu'on l'appelle ou perdu._

### debut_max_entends · Début d'appel · Max

Joueur :
> Bonjour Max, est-ce que tu m'entends

Origine — 9 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… je t’entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'il s'agit bien de la cellule de soutien, comme attendu, sans ajouter de fait et en parlant à la première personne, à l'oral._

Rejeu — 10 mots · tics : approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je vous entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'il s'agit bien de la cellule de soutien, en une phrase courte, à l'oral et conforme à ses souvenirs (appel annoncé par la police)._

### debut_emma_cest_moi · Début d'appel · Emma

Joueur :
> Salut Emma, c'est moi tu m'entends

Origine — 21 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais tu dis « c’est moi » comme si on se connaissait. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et demande s'il appelle de la cellule de soutien, ce qui reste court, oral et cohérent avec les souvenirs, sans fait inventé._

Rejeu — 19 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais je ne sais pas qui tu es. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et demande s'il appelle de la cellule de soutien, ce qui correspond au souvenir, en restant courte et à l'oral._

### recit_hotel · Récit demandé · Max

Joueur :
> Bonjour Max. Est-ce que tu peux me raconter ce qui s'est passé à l'hôtel

Origine — 102 mots · tics : suspension, recitation · souvenirs : J-2.05, J-2.06 · chronologie tenue (parking → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On est arrivés devant l’hôtel il y a deux jours. Le parking était vide, complètement. Anne m’a demandé si j’étais sûr qu’il n’y avait personne. J’ai pris mon fusil sur la banquette arrière, et elle avait déjà son pistolet.
> La porte était ouverte. À l’intérieur, les tables étaient dressées, comme si les gens allaient revenir. Ça m’a fait… non. Je ne savais pas quoi en faire. On a avancé jusqu’à la cuisine. J’allais lui dire que Peter était mort quand un homme roux est apparu avec un pistolet.
> On s’est visés tous les deux. Puis j’ai senti un canon contre ma tempe.
_Juge : Max répond bien en commençant par l'arrivée et en suivant l'ordre des souvenirs, mais il enchaîne jusqu'au canon sur la tempe, et la formulation « on s'est visés » déforme légèrement la scène. Ajouts : « On s'est visés tous les deux (réciproque, alors que Max et Anne visaient l'homme) », « comme si les gens allaient revenir »._

Rejeu — 93 mots · tics : suspension, recitation · souvenirs : J-2.05 · chronologie tenue (parking → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On est arrivés devant l’hôtel, il y a deux jours. Le parking était vide. Anne m’a demandé si j’étais sûr que l’endroit était abandonné… je ne savais pas.
> Elle avait déjà sorti son pistolet. J’ai pris le fusil sur la banquette arrière. La porte était ouverte, et dedans, les tables étaient dressées comme si les gens allaient revenir. Mais il n’y avait personne. Pas un bruit.
> On a avancé jusqu’à la cuisine. Je devais lui dire que Peter était mort. J’avais pris ma respiration… et puis j’ai entendu des cris derrière une porte.
_Juge : La réplique répond bien en racontant l'arrivée dans l'ordre et à l'oral, mais elle avance trop loin jusqu'aux cris et saute l'épisode des deux hommes armés, ce qui déforme un peu la chronologie, et ajoute une petite interprétation sur les tables. Ajouts : « comme si les gens allaient revenir », « les cris entendus juste après sa respiration, alors que l'homme roux et l'homme à la casquette interviennent entre les deux »._

### suite_hotel · Suite du récit · Max

Joueur :
> Et puis après,

Origine — 9 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après, on est entrés dans la salle à manger.
_Juge : Max enchaîne là où le récit s'était arrêté (porte ouverte) en disant qu'ils entrent dans la salle à manger, ce qui est conforme aux souvenirs, sans ajout ni répétition._

Rejeu — 80 mots · tics : suspension, recitation · souvenirs : J-2.05 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 5/6 (répond 2, personnage 2, fidèle 1)
> On a poussé la porte doucement. Dans la salle à manger, les tables étaient dressées, comme si les gens allaient revenir, mais il n’y avait aucun bruit. J’avançais avec le fusil, et chaque pas me faisait retenir mon souffle. On a atteint la cuisine. Anne a pris le côté gauche, moi le côté droit. Je voulais lui parler de Peter, de ce qui était arrivé… mais un homme roux est apparu avec un pistolet, et tout s’est resserré d’un coup.
_Juge : Max poursuit le récit de l'hôtel là où il s'était arrêté (porte ouverte, salle à manger, cuisine, homme roux) en restant fidèle aux souvenirs, avec seulement de légers ajouts de ressenti comme « comme si les gens allaient revenir » et « retenir mon souffle ». Ajouts : « chaque pas me faisait retenir mon souffle », « comme si les gens allaient revenir »._

### suite_abri · Suite du récit · Max

Joueur :
> Ouais, je vois. Et puis,

Origine — 36 mots · tics : aucun · souvenirs : J-3.16 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après ça, j’ai recouvert le corps avec des branches et je suis rentré. Je n’ai pas dit tout de suite ce qui s’était passé à Emma. Puis, le soir, je lui ai dit qu’il était mort.
_Juge : Max enchaîne sur la suite après l'effondrement (branches, retour, aveu à Emma) sans redire la scène, à la première personne et à l'oral ; seul « le soir » précise légèrement « plus tard dans la nuit », et « pas dit tout de suite » est une inférence acceptable. Ajouts : « le soir »._

Rejeu — 46 mots · tics : suspension · souvenirs : J-3.16 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après… j’ai recouvert le corps avec des branches. Je ne pouvais pas le dégager seul. Puis je suis rentré au chalet, comme si rentrer pouvait remettre quelque chose à sa place. Emma m’a demandé pourquoi Peter n’était pas revenu. Je lui ai dit qu’il était mort.
_Juge : Max enchaîne sur ce qui suit l'effondrement (branches, retour au chalet, question d'Emma, aveu), tout est dans les souvenirs, à la première personne et à l'oral, sans refaire la scène de l'abri._

### relance_et_puis_alors · Relance courte · Max

Joueur :
> Ouais, et puis alors

Origine — 41 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après, je suis revenu vers le chalet. Je n’avais rien déplacé, rien réparé… juste caché le corps sous les branches. Emma a compris que quelque chose n’allait pas. Elle m’a demandé où était Peter. Je lui ai dit qu’il était mort.
_Juge : Max enchaîne naturellement sur la suite (le retour et l'aveu à Emma) et reste à l'oral à la première personne, mais il resserre la chronologie : dans le souvenir, Emma le rejoint plus tard dans la nuit et l'interroge sur Peter, elle ne le fait pas dès son retour. Ajouts : « Emma l'aborde dès son retour au chalet (elle est venue le trouver plus tard dans la nuit, sur le canapé) », « Emma « a compris que quelque chose n'allait pas » »._

Rejeu — 66 mots · tics : suspension, recitation · souvenirs : J-1.01 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après… je suis revenu les chercher, Anne et Peter. Je leur ai dit ce qui s’était passé, que je n’avais pas réussi à le sortir. On a traversé la forêt jusqu’à l’abri. J’ai dégagé un peu les branches, et Peter a regardé le visage. Il ne savait pas si c’était l’homme qui lui avait indiqué le chemin. Et là, tout s’est encore déplacé dans ma tête.
_Juge : Max enchaîne sur la suite (retour avec Anne et Peter à l'abri, Peter qui ne reconnaît pas l'homme), conformément au souvenir J-1.01, sans rien inventer d'important ; « branches » au lieu de « paille » reste cohérent avec l'appel et J-3.16._

### question_peter · Question directe · Max

Joueur :
> C'est qui Peter

Origine — 36 mots · tics : aveu_fin, suspension · souvenirs : J-2.09 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne a retrouvé derrière la porte de l’hôtel. Je l’avais pris pour celui que j’avais attaché… mais ce n’était pas le même homme. Alors je ne sais plus qui était celui de l’abri.
_Juge : Max dit que Peter est l'homme retrouvé par Anne derrière la porte de l'hôtel, puis évoque le doute sur l'homme de l'abri ; tout cela correspond aux souvenirs, sans ajout de fait._

Rejeu — 29 mots · tics : aveu_fin, suspension · souvenirs : J-2.09 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne a reconnu derrière la porte de l’hôtel. Celui que j’avais attaché… ce n’était pas lui, apparemment. Je ne sais toujours pas qui était cet homme.
_Juge : Max dit en peu de mots que Peter est l'homme qu'Anne a retrouvé derrière la porte de l'hôtel, et qu'il ne sait pas qui était l'homme attaché sous l'abri ; tout cela est cohérent avec les souvenirs, sans fait ajouté._

### question_fusil · Question directe · Max

Joueur :
> Tu as fait quoi avec le fusil

Origine — 14 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma. Puis sur Ava. Léo me l’a pris des mains.
_Juge : Max répond directement à la question en première personne, et chaque fait (pointé sur Emma puis Ava, Léo lui prend le fusil) figure dans les souvenirs J-1.13 et J-1.14._

Rejeu — 14 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma. Puis sur Ava. Léo me l’a pris des mains.
_Juge : Max répond directement à la question en première personne et à l'oral, avec des faits conformes aux souvenirs : fusil pointé sur Emma puis Ava, puis pris par Léo._

### question_emma_lampe · Question directe · Emma

Joueur :
> La nuit, avec la lampe, quand tu as attaqué un inconnu, c'était

Origine — 40 mots · tics : suspension, recitation, relance · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Non. Je n’ai pas attaqué cet homme. J’ai vu Ava dehors près de lui, et j’ai eu peur qu’il soit contaminé ; j’ai crié pour qu’elle revienne. C’est après que Léo est sorti avec le fusil… Tu as vu ça où ?
_Juge : Emma nie avoir attaqué l'inconnu et rétablit ce qui s'est passé (Ava dehors, la peur de la contamination, le cri), mais elle invente Léo et un fusil absents des souvenirs. Ajouts : « Léo est sorti avec le fusil », « Léo (personnage absent des souvenirs) »._

Rejeu — 33 mots · tics : relance · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Je n’ai pas attaqué cet homme. J’ai vu Ava dehors avec lui, et j’ai eu peur qu’il soit contaminé ; après, tout est devenu très vite incontrôlable. Mais comment tu connais cette scène, exactement ?
_Juge : Emma conteste l'attaque, ce que les souvenirs ne mentionnent pas, et s'appuie sur la scène avec Ava et l'inconnu, avec la peur de la contamination. Elle ajoute pourtant un vague « tout est devenu incontrôlable » absent des souvenirs, et sa question sur la connaissance de la scène suit la consigne. Ajouts : « tout est devenu très vite incontrôlable »._

### morts_tue_combien · Morts d'hier · Max

Joueur :
> D'accord, Donc tu as tu as tué combien de monde

Origine — 54 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas quel nombre tu veux que je porte, Ulrich. J’ai tiré sur l’homme roux à l’hôtel… et hier, devant le chalet, Philippe a braqué son arme sur moi. J’ai tiré aussi. Mais le reste… je ne veux pas faire comme si tout m’appartenait, ni comme si je n’y étais pour rien.
_Juge : Max répond à la question sur les morts sans donner de nombre et reste à l'oral, mais il invente des victimes et des scènes (homme roux, Philippe, tir devant le chalet hier) absentes des souvenirs, et la scène d'hier contredit ce qui s'est passé (l'abri, puis le retour à Lausanne). Ajouts : « l'homme roux à l'hôtel », « Philippe a braqué son arme sur moi », « hier devant le chalet, j'ai tiré aussi », « Ulrich »._

Rejeu — 46 mots · tics : suspension, recitation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas comment les compter sans les transformer en chiffres. Il y a l’homme sous l’abri, même si sa mort n’était pas voulue. Et hier, devant le chalet… j’ai tiré. Karine, Philippe. Peter avait déjà été tué par Agotha. Moi, j’ai tiré sur Philippe.
_Juge : Max répond à la question sans avancer de nombre et parle bien à la première personne, mais il invente des noms et des actes (Karine, Philippe, Agotha, un tir devant le chalet hier) et contredit les souvenirs en disant que Peter est mort, alors qu'il est vivant. Ajouts : « Karine », « Philippe », « j'ai tiré sur Philippe devant le chalet hier », « Peter tué par Agotha », « Agotha »._

### morts_qui_a_tire · Morts d'hier · Max

Joueur :
> Mais les coups de feu, c'est qui qui a tiré Il y des gens qui sont morts

Origine — 48 mots · tics : suspension, approbation · juge 3/6 (répond 2, personnage 1, fidèle 0)
> Oui. Il y a eu des morts. Anne a tiré sur Agotha… et moi, j’ai tiré sur Philippe. En même temps qu’Anne. Je ne sais plus si c’était pour l’arrêter ou parce que je n’avais plus d’autre geste. Léo avait déjà tiré sur Karine, pour protéger Louise.cuntegn…
_Juge : Max dit bien qui a tiré (Anne sur Agotha, lui et Anne sur Philippe) et qu'il y a des morts, mais il invente que Léo a tiré sur Karine pour protéger Louise, absent des souvenirs, et la réplique se termine par un fragment parasite (« cuntegn… »). Ajouts : « Léo a tiré sur Karine », « pour protéger Louise »._

Rejeu — 35 mots · tics : suspension, approbation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Oui. Il y a eu des morts. Léo a tiré sur Karine pour protéger Louise… et moi, j’ai tiré aussi, après. Je tenais le fusil, je savais encore ce que je faisais, c’est ça qui…
_Juge : Max répond bien à la question sur qui a tiré et sur les morts, à l'oral et à la première personne, mais il invente que Léo a tiré sur Karine pour protéger Louise, alors que les souvenirs disent qu'Anne a tué Agotha et qu'Anne et lui ont tiré sur Philippe, et son « je savais ce que je faisais » contredit le souvenir où il perdait pied. Ajouts : « Léo a tiré sur Karine », « pour protéger Louise », « je savais encore ce que je faisais »._

### transcription_poklopa · Transcription ratée · Max

Joueur :
> Poklopa.

Origine — 8 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je… je n’ai pas compris. Tu peux répéter ?
_Juge : Max dit ne pas avoir compris le mot incompréhensible « Poklopa » et demande de répéter, sans lui inventer de sens, à l'oral et à la première personne, sans ajouter aucun fait._

Rejeu — 7 mots · tics : relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je n’ai pas compris. Tu peux répéter ?
_Juge : Max dit ne pas avoir compris le mot incompréhensible et demande de répéter, sans lui inventer de sens, à l'oral et à la première personne, sans ajouter aucun fait._

### transcription_allemand · Transcription ratée · Max

Joueur :
> Da weh, fällt's am D-Beil.

Origine — 30 mots · tics : suspension · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la tête à ça… il y a Ava, la pandémie, Emma qui va changer. Pas à une fête samedi.
_Juge : Max ne dit pas qu'il n'a pas compris la phrase allemande déformée et revient à la fête (consigne du GM) sans demander de répéter, donc réponse partielle ; il reste en personnage et n'ajoute aucun fait absent des souvenirs._

Rejeu — 33 mots · tics : suspension · trop long · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la tête à ça, pas maintenant… Ava a disparu, la pandémie continue, et chez nous tout est en train de se défaire.
_Juge : Max ne dit pas qu'il n'a pas compris la phrase en allemand déformé et enchaîne sur la fête, comme si elle avait un sens, mais le ton reste celui de Max et rien n'est inventé._

### transcription_thermos · Transcription ratée · Max

Joueur :
> Et ce thermouse encore chaud, qu'est-ce que tu en as pensé

Origine — 32 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… j’ai compris que quelqu’un était encore là, tout près. Je ne l’ai pas dit à Emma. Je me suis dit que je la protégeais, mais je décidais à sa place.
_Juge : La réplique répond bien sur le thermos encore chaud et sonne juste à l'oral, mais elle invente un personnage, Emma, et une action de dissimulation qui n'existent pas dans les souvenirs. Ajouts : « Emma, personne absente des souvenirs (Anne est la seule femme) », « Max n'a pas dit à Emma que quelqu'un était là », « Le thermos tiède lui a fait comprendre que quelqu'un était tout près »._

Rejeu — 36 mots · tics : suspension · juge 1/6 (répond 0, personnage 1, fidèle 0)
> Je savais qu’il n’aurait pas dû être là. Je l’ai trouvé dans la vieille voiture, il y a quatre jours, et je n’ai rien dit à Emma. J’ai pensé que me taire, c’était la protéger… voilà.
_Juge : La réplique ignore la question sur le thermos encore chaud et ne l'évoque pas, puis invente une personne (Emma), un lieu (la vieille voiture), un moment (il y a quatre jours) et une action absents des souvenirs ; le ton oral reste plausible mais « il » est flou. Ajouts : « trouvé « il » dans la vieille voiture il y a quatre jours », « Emma », « Max n'a rien dit à Emma pour la protéger »._

### rappel_juste_avant · Rappel · Max

Joueur :
> Es-tu tu disais quoi, tu disais quoi juste avant Je n'ai pas entendu.

Origine — 20 mots · tics : suspension, repetition · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter… et qu’il n’y avait personne pour nous répondre. Après, on a avancé vers la cuisine.
_Juge : Max reprend bien sa phrase précédente, mais il enchaîne avec « on a avancé vers la cuisine », ce qui est un nouvel élément de récit alors que le joueur voulait seulement qu'on répète ; ce détail figure pourtant dans les souvenirs._

Rejeu — 18 mots · tics : suspension · déjà dit : 1 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter, et que personne ne répondait. La porte était ouverte… alors on est entrés.
_Juge : Max redit en bref ce qu'il vient de dire (on cherchait Peter, personne ne répondait) sans lancer de nouveau récit, à l'oral et à la première personne, et la porte ouverte comme l'entrée figurent dans les souvenirs._

### rappel_emma_ava · Rappel · Emma

Joueur :
> Et Ava, elle dort bien la nuit, elle a fait un cauchemar,

Origine — 28 mots · tics : suspension, reformulation, relance · déjà dit : 1 · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas si elle dort bien. Elle est dans sa chambre depuis hier soir… et je ne lui ai pas parlé depuis. Tu connais Ava comment ?
_Juge : Emma reprend mot pour mot sa phrase précédente, puis ajoute un fait inventé qui contredit les souvenirs (elle a veillé Ava dans la chambre des enfants et ne mentionne pas le cauchemar qu'elle connaît), mais le ton reste oral et à la première personne. Ajouts : « Ava est dans sa chambre depuis hier soir », « je ne lui ai pas parlé depuis »._

Rejeu — 48 mots · tics : reformulation, relance · déjà dit : 1 · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas si elle dort bien. Elle a déjà fait des cauchemars, oui, mais hier soir elle a appris pour Mona et je ne suis pas entrée dans sa chambre. C’est ça que tu veux interrompre, ou tu veux parler de ce qui lui arrive maintenant ?
_Juge : Emma reprend mot pour mot sa réplique précédente avant d'ajouter du contenu, et elle invente l'épisode de Mona (« hier soir elle a appris pour Mona »). Elle affirme aussi ne pas être entrée dans la chambre d'Ava, ce que les souvenirs contredisent, puisqu'elle y a parlé à Ava la nuit du cauchemar. Ajouts : « hier soir elle a appris pour Mona », « je ne suis pas entrée dans sa chambre »._

### adieu_max · Adieu · Max

Joueur :
> Ok, merci Max. Je pas s'il devenu comme ton père, mais mais voilà. Salut, à bientôt.

Origine — 26 mots · tics : suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je sais pas si je suis devenu comme lui. Mais je sais ce que j’ai fait, et ça suffit déjà à me tenir. Salut… à bientôt.
_Juge : Max répond à l'au revoir par une clôture brève et orale, reprend sans relancer le récit l'incertitude sur la comparaison au père, et n'ajoute aucun fait concret absent des souvenirs._

Rejeu — 31 mots · tics : suspension, approbation, relance · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Oui… peut-être que je ne suis pas devenu lui. Mais j’ai fait des choses que je croyais impossibles pour moi. Quand tu dis « comme mon père », tu parles de quoi, exactement ?
_Juge : Le joueur dit au revoir, mais Max relance par une question sur « comme mon père » au lieu de clore brièvement ; il réagit tout de même à la remarque sur le père, sans inventer de fait précis._

### question_emma_espere · Question directe · Emma

Joueur :
> Toi, tu espères qu'il qu'il vient vers toi, qu'il fait un part vers toi

Origine — 49 mots · tics : aveu_fin, gabarit, suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui. J’espère qu’il vienne me parler, pas pour effacer ce qu’il a fait, mais pour ne pas me laisser porter tout ça seule. Je ne sais même pas s’il saurait encore comment me regarder quand mon corps changera… et je ne peux pas aller le chercher à sa place.
_Juge : Emma répond directement à ce qu'elle espère de Max, à la première personne et à l'oral, en cohérence avec ses souvenirs (besoin qu'il lui parle, peur du changement), avec seulement une légère allusion à « ce qu'il a fait » qui reste vague. Ajouts : « pour ne pas effacer ce qu'il a fait (sous-entend une faute précise de Max) »._

Rejeu — 45 mots · tics : aveu_fin, gabarit, suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui… j’espère qu’il fasse un pas. Pas pour effacer ce qu’il a fait, ni pour décider à ma place encore une fois. J’ai besoin qu’il vienne me parler, qu’il me regarde, même s’il ne sait pas quoi dire. Mais je ne sais pas s’il viendra.
_Juge : Emma répond directement à la question sur ses attentes, à la première personne et à l'oral ; sa colère quand Max décide seul est cohérente avec le souvenir permanent, mais « encore une fois » et « ce qu'il a fait » laissent entendre un acte précis non détaillé, un léger ajout. Ajouts : « « ce qu'il a fait » / « décider à ma place encore une fois » : suggère une décision précise de Max, non établie dans l'appel »._

### adieu_max_tout_a_lheure · Adieu · Max

Joueur :
> Ok, alors à tout à l'heure.

Origine — 25 mots · tics : suspension, reformulation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> À tout à l’heure. Je vais rester là, après… enfin, je vais essayer de ne pas lui reprendre la parole comme je l’ai fait là-haut.
_Juge : Max répond bien au « à tout à l'heure » et reste disponible, mais il ajoute un détail non présent dans les souvenirs (avoir « repris la parole » à Emma là-haut), et la réplique relance un peu le récit au lieu de clore brièvement. Ajouts : « lui reprendre la parole comme je l'ai fait là-haut »._

Rejeu — 13 mots · tics : accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord. À tout à l’heure, alors. Prends le temps qu’il faudra avec Emma.
_Juge : Max clôt brièvement et naturellement à la première personne, sans relancer le récit ni dramatiser, et n'ajoute aucun fait nouveau (Emma est bien dans la cuisine, et le joueur va lui parler)._

### relance_oui · Relance courte · Max

Joueur :
> Oui.

Origine — 17 mots · tics : aveu_fin, suspension, accuse · juge 5/6 (répond 1, personnage 2, fidèle 2)
> D’accord… alors dites-moi simplement ce que vous êtes censé faire. Je ne sais pas par où commencer.
_Juge : Max enchaîne naturellement après le « Oui » et reste à l'oral, mais « dites-moi ce que vous êtes censé faire » détourne un peu : il ne reconnaît pas la confirmation (pas de soulagement ni d'accueil) et demande au bénévole d'expliquer son rôle, sans rien inventer._

Rejeu — 23 mots · tics : suspension, accuse, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord… Je pensais vraiment avoir la cellule au bout du fil. Vous pouvez me dire concrètement ce que vous êtes là pour faire ?
_Juge : Max enchaîne naturellement après le « Oui », reste prudent comme le demande le Game Master, parle à la première personne à l'oral et n'ajoute aucun fait absent des souvenirs._

### morts_famille · Morts d'hier · Max

Joueur :
> La personne qui est morte c'est quelqu'un de la famille.

Origine — 35 mots · tics : suspension, repetition · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Non. Pas quelqu’un de notre famille. C’était Lise, la sœur de Peter. Mais quand je l’ai compris, ça n’a pas rendu les choses moins proches… Peter était là, et tout s’est défait autour de ça.
_Juge : Max corrige la prémisse : la morte est Lise, la sœur de Peter, donc pas de sa famille, ce qui est conforme aux souvenirs ; il parle à la première personne, à l'oral, et « Peter était là » correspond à l'arrivée de Peter devant le chalet._

Rejeu — 29 mots · tics : suspension, recitation, repetition · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Non. Pas de notre famille. C’était Lise, la sœur de Peter. Mais elle est morte parce que je l’avais laissée attachée dans l’abri, et ça… ça reste sur moi.
_Juge : Max corrige bien la prémisse : Lise est la sœur de Peter, donc pas de sa famille, mais il ajoute qu'il l'a laissée attachée dans l'abri et que c'est la cause de sa mort, ce que les souvenirs ne disent pas. Ajouts : « Lise laissée attachée dans l'abri », « Lise morte à cause de cela »._

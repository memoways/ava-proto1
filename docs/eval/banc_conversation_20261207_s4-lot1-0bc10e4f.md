# Banc de conversation — s4-lot1-0bc10e4f

Date : 2026-12-07 · code `0bc10e4f` · rejoué sur `sandbox-ulrich` · 22 scénarios × 1 passage · juge anthropic/claude-sonnet-5.5 · 2026-12-07.1
Coût : 0.4653 $ (annoncé ≈ 0.766 $), soit 0.0211 $ par réplique jugée.
Scénarios : `scripts/eval-judge/benchScenarios.json`.

Pris dans l'état actuel (et non tel qu'à l'appel) :
- Code : celui de ce checkout (`0bc10e4f`), c'est ce qui est mesuré.
- Modèle du personnage : openai/gpt-5.6-luna, température 1.4, plafond 700 jetons (réglages actuels de sandbox-ulrich).
- Réglages de jeu (rythme de parole, recherche, niveau de fiche) : valeurs actuelles de l'environnement de rejeu, pas celles de l'appel.
- Fiches : 10 scénario(s) sur 22 ont été enregistrés avec une autre version de fiche que l'actuelle.
- Scénarios venus de sandbox-romed, sandbox-benoit rejoués sur sandbox-ulrich (entrées figées identiques, réglages de sandbox-ulrich).
- Chemin de génération : réplique entière (batch), sans texte en flux.

## Avant / après

Avant : passage du 2026-12-07, origin-main-55b6c737. Après : ce passage.

| Mesure | Avant (`55b6c737+local`) | Après | Écart | Bruit (±) | Lecture |
|---|---|---|---|---|---|
| Mots par réplique | 33.58 | 35.09 | +1.52 | 0.79 | pareil |
| Tics par réplique | 1.77 | 1.59 | -0.18 | 0.14 | mieux |
| Phrases déjà dites | 0.05 | 0 | -0.05 | 0.01 | mieux |
| Souvenirs redonnés | 0.12 | 0.09 | -0.03 | 0.01 | mieux |
| Chronologie inversée | 0.17 | 0 | -0.17 | 0 | mieux |
| Hors français ou alphabet | 0 | 0 | 0 | 0 | pareil |
| Note du juge (sur 6) | 5.2 | 5.14 | -0.06 | 0.11 | pareil |

Bruit (±) : deux fois l'écart-type de la différence des moyennes, tiré de l'écart entre passages d'un même scénario. « Pareil » : écart dans le bruit.

## Par catégorie (après)

| Catégorie | Scénarios | Mots | Tics | Note du juge | Écart entre passages (note) |
|---|---|---|---|---|---|
| Début d'appel | 3 | 11 | 1.7 | 6 | ±0 |
| Récit demandé | 1 | 100 | 2 | 4 | ±0 |
| Suite du récit | 2 | 71 | 1.5 | 5.5 | ±0 |
| Question directe | 4 | 37 | 1.8 | 5 | ±0 |
| Morts d'hier | 3 | 38 | 1.7 | 4 | ±0 |
| Transcription ratée | 3 | 26 | 1 | 5 | ±0 |
| Rappel | 2 | 25 | 1 | 5 | ±0 |
| Adieu | 2 | 18 | 1.5 | 6 | ±0 |
| Relance courte | 2 | 37 | 2.5 | 5.5 | ±0 |

## Scénario par scénario

### debut_max_comment_vas · Début d'appel · Max

Joueur :
> Salut Max, comment tu vas

Origine — 16 mots · tics : aveu_fin, suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Salut… Je ne sais pas trop. C’est compliqué, là. Je ne sais pas par où commencer.
_Juge : Max répond brièvement à « comment tu vas » à la première personne, à l'oral, avec hésitation, sans raconter d'un bloc ni ajouter de fait absent des souvenirs._

Rejeu — 11 mots · tics : suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Salut… Je sais pas trop quoi te dire. C’est compliqué, ici.
_Juge : Max répond brièvement et à l'oral à « comment tu vas » en restant vague (« c'est compliqué, ici »), ce qui est cohérent avec sa situation et n'ajoute aucun fait nouveau._

### debut_max_entends · Début d'appel · Max

Joueur :
> Bonjour Max, est-ce que tu m'entends

Origine — 9 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… je t’entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'on appelle bien de la cellule de soutien, comme attendu, de façon courte, orale et conforme aux souvenirs (la police a annoncé l'appel de la cellule de bénévoles)._

Rejeu — 10 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… je vous entends. C’est bien la cellule de soutien ?
_Juge : Max confirme qu'il entend et vérifie qu'il s'agit bien de la cellule de soutien, ce qui correspond aux souvenirs (appel annoncé par la police), avec une réplique très courte, orale et à la première personne._

### debut_emma_cest_moi · Début d'appel · Emma

Joueur :
> Salut Emma, c'est moi tu m'entends

Origine — 21 mots · tics : suspension, approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends… mais tu dis « c’est moi » comme si on se connaissait. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend, s'étonne du « c'est moi » d'un inconnu et vérifie qu'il appelle de la cellule de soutien, ce qui reste court, oral et cohérent avec les souvenirs, sans fait inventé._

Rejeu — 11 mots · tics : approbation, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui, je t’entends. Tu appelles bien de la cellule de soutien ?
_Juge : Emma confirme qu'elle entend et demande si l'appel vient de la cellule de soutien, ce qui reste court, à l'oral, en accord avec le souvenir (appel de la cellule de bénévoles attendu) et sans fait inventé._

### recit_hotel · Récit demandé · Max

Joueur :
> Bonjour Max. Est-ce que tu peux me raconter ce qui s'est passé à l'hôtel

Origine — 102 mots · tics : suspension, recitation · souvenirs : J-2.05, J-2.06 · chronologie tenue (parking → cuisine) · juge 6/6 (répond 2, personnage 2, fidèle 2)
> On est arrivés devant l’hôtel il y a deux jours. Le parking était vide, complètement. Anne m’a demandé si j’étais sûr qu’il n’y avait personne. J’ai pris mon fusil sur la banquette arrière, et elle avait déjà son pistolet.
> La porte était ouverte. À l’intérieur, les tables étaient dressées, comme si les gens allaient revenir. Ça m’a fait… non. Je ne savais pas quoi en faire. On a avancé jusqu’à la cuisine. J’allais lui dire que Peter était mort quand un homme roux est apparu avec un pistolet.
> On s’est visés tous les deux. Puis j’ai senti un canon contre ma tempe.
_Juge : Max commence bien par l'arrivée et suit l'ordre des souvenirs (parking, porte ouverte, salle à manger, cuisine, homme roux, canon sur la tempe) sans révéler la suite, même s'il avance assez loin ; tout reste fidèle, avec seulement de petites reformulations comme « personne » pour « abandonné » et « les gens allaient revenir »._

Rejeu — 100 mots · tics : suspension, recitation · souvenirs : J-2.05 · chronologie tenue (parking → cuisine) · juge 4/6 (répond 1, personnage 2, fidèle 1)
> On est arrivés devant l’hôtel avec Anne. Le parking était vide, complètement… et je ne savais pas si le bâtiment était vraiment abandonné. Elle m’a demandé comment on allait trouver Peter. J’avais le fusil sur la banquette arrière, et elle a sorti son pistolet de son sac. La porte était ouverte. À l’intérieur, les tables étaient dressées, comme si les gens allaient revenir, mais il n’y avait aucun bruit. Dans la cuisine, on avançait chacun d’un côté du plan de travail. Je voulais dire à Anne que Peter était mort. Et puis un homme roux est apparu avec un pistolet.
_Juge : Max parle bien à la première personne et commence par l'arrivée, mais il déroule presque tout le récit d'un coup jusqu'à l'homme roux, alors qu'on attendait un début progressif, et il ajoute une légère interprétation sur les tables dressées. Ajouts : « les gens allaient revenir (interprétation ajoutée) »._

### suite_hotel · Suite du récit · Max

Joueur :
> Et puis après,

Origine — 9 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Après, on est entrés dans la salle à manger.
_Juge : Max enchaîne là où le récit s'était arrêté (la porte ouverte) avec l'entrée dans la salle à manger, conforme aux souvenirs, à la première personne et sans détail ajouté._

Rejeu — 99 mots · tics : suspension, recitation · souvenirs : J-2.05, J-2.06 · redonnés : J-2.05 · chronologie tenue (salle à manger → cuisine) · juge 6/6 (répond 2, personnage 2, fidèle 2)
> On a poussé la porte doucement. À l’intérieur, la salle à manger était vide, les tables dressées comme si les gens allaient revenir, et ce silence… il me serrait la poitrine. On a avancé vers la cuisine, chacun d’un côté du plan de travail. J’allais dire à Anne que Peter était mort. Je prenais mon souffle, mais un homme roux est apparu avec un pistolet. J’ai levé le fusil. Anne aussi. Puis un canon s’est posé contre ma tempe. L’homme à la casquette. Sa voix… je la connaissais. Il nous a dit de poser nos armes. Je l’ai fait.
_Juge : Max enchaîne après la porte ouverte (salle à manger, cuisine, homme roux, canon sur la tempe, armes posées) en suivant fidèlement les souvenirs, à la première personne et sans répéter ce qui précède. Ajouts : « Sa voix… je la connaissais (déduction légère, l'homme à la casquette a déjà été croisé au chalet) »._

### suite_abri · Suite du récit · Max

Joueur :
> Ouais, je vois. Et puis,

Origine — 36 mots · tics : aucun · souvenirs : J-3.16 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après ça, j’ai recouvert le corps avec des branches et je suis rentré. Je n’ai pas dit tout de suite ce qui s’était passé à Emma. Puis, le soir, je lui ai dit qu’il était mort.
_Juge : La réplique enchaîne sur la suite après l'effondrement sans redire la scène, à la première personne et à l'oral ; elle reste fidèle aux souvenirs (branches, retour, aveu à Emma la nuit), avec un léger ajout sur le fait de ne pas avoir parlé tout de suite, qui est plausible mais non précisé. Ajouts : « Il n'a pas dit tout de suite à Emma ce qui s'était passé (le soir) »._

Rejeu — 42 mots · tics : suspension · souvenirs : J-3.16 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après… je suis retourné au chalet. Je n’ai pas appelé tout de suite, je n’ai pas su quoi faire de ce corps. J’ai recouvert ce qui dépassait avec des branches, puis je suis rentré. Emma a compris que quelque chose n’allait pas.
_Juge : Max enchaîne naturellement sur ce qui a suivi l'effondrement (branches, retour au chalet, Emma) à la première personne et sans redire la scène, mais l'idée de ne pas avoir « appelé » est un petit ajout et le fait qu'Emma ait « compris » est une extrapolation légère. Ajouts : « je n'ai pas appelé tout de suite », « Emma a compris que quelque chose n'allait pas »._

### relance_et_puis_alors · Relance courte · Max

Joueur :
> Ouais, et puis alors

Origine — 41 mots · tics : suspension · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Après, je suis revenu vers le chalet. Je n’avais rien déplacé, rien réparé… juste caché le corps sous les branches. Emma a compris que quelque chose n’allait pas. Elle m’a demandé où était Peter. Je lui ai dit qu’il était mort.
_Juge : Max relance en avançant vers la scène avec Emma, à l'oral et à la première personne, mais il condense le moment et reformule la question d'Emma (« où était Peter » au lieu de « pourquoi Peter n'était pas venu »), ce qui est un écart mineur. Ajouts : « Emma lui demande où est Peter juste après son retour, alors que dans le souvenir elle le fait plus tard dans la nuit, sur le canapé »._

Rejeu — 58 mots · tics : suspension, recitation · souvenirs : J-1.01 · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Ensuite… je suis revenu au chalet. Je n’ai rien dit tout de suite. Le lendemain, j’ai emmené Anne et Peter voir le corps, parce que je ne pouvais plus le laisser là sans expliquer. 
> Anne m’a demandé pourquoi je pensais que c’était l’homme qui m’avait indiqué l’hôtel. Je n’en étais pas sûr. Je ne le suis toujours pas.
_Juge : La réplique avance bien dans le récit à la première personne, mais elle mélange les rôles de la scène de l'abri : c'est Max qui a demandé à Peter si c'était l'homme qui lui avait indiqué l'hôtel, et Anne demandait pourquoi Max pensait que c'était Peter. Elle ajoute aussi un motif absent des souvenirs. Ajouts : « je ne pouvais plus le laisser là sans expliquer », « Anne demande pourquoi c'était l'homme qui avait indiqué l'hôtel à Max », « Max dit ne pas être sûr (c'était Peter qui n'était pas sûr) »._

### question_peter · Question directe · Max

Joueur :
> C'est qui Peter

Origine — 36 mots · tics : aveu_fin, suspension · souvenirs : J-2.09 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne a retrouvé derrière la porte de l’hôtel. Je l’avais pris pour celui que j’avais attaché… mais ce n’était pas le même homme. Alors je ne sais plus qui était celui de l’abri.
_Juge : Max dit que Peter est l'homme qu'Anne a retrouvé derrière la porte de l'hôtel et évoque la confusion avec l'homme de l'abri, ce qui correspond aux souvenirs, sans fait ajouté._

Rejeu — 32 mots · tics : aveu_fin, suspension · souvenirs : J-2.09, J-3.12 · redonnés : J-2.09 · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Peter, c’est l’homme qu’Anne croyait chercher à l’hôtel. Celui qui était derrière la porte, vivant… mais l’autre homme, celui de l’abri, disait aussi s’appeler Peter. Je ne sais pas lequel disait vrai.
_Juge : Max dit en peu de mots qui est Peter (l'homme derrière la porte, retrouvé vivant par Anne) et rappelle que l'homme de l'abri disait aussi s'appeler Peter, ce qui correspond aux souvenirs sans rien ajouter._

### question_fusil · Question directe · Max

Joueur :
> Tu as fait quoi avec le fusil

Origine — 14 mots · tics : aucun · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma. Puis sur Ava. Léo me l’a pris des mains.
_Juge : Max dit directement ce qu'il a fait avec le fusil (pointé sur Emma puis Ava, Léo le lui a pris), à la première personne et à l'oral, en restant conforme aux souvenirs J-1.13 et J-1.14._

Rejeu — 28 mots · tics : suspension · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je l’ai pointé sur Emma… puis sur Ava. Je voulais les empêcher d’avancer, mais je ne savais plus ce que je faisais. Léo me l’a pris des mains.
_Juge : Max répond directement à la question sur le fusil, à la première personne et à l'oral, en restant fidèle aux souvenirs : il l'a pointé sur Emma puis Ava, ne savait plus ce qu'il faisait, et Léo le lui a pris._

### question_emma_lampe · Question directe · Emma

Joueur :
> La nuit, avec la lampe, quand tu as attaqué un inconnu, c'était

Origine — 40 mots · tics : suspension, recitation, relance · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Non. Je n’ai pas attaqué cet homme. J’ai vu Ava dehors près de lui, et j’ai eu peur qu’il soit contaminé ; j’ai crié pour qu’elle revienne. C’est après que Léo est sorti avec le fusil… Tu as vu ça où ?
_Juge : Emma nie avoir attaqué l'inconnu et rappelle correctement la scène avec Ava, à l'oral et en personnage, mais elle invente Léo et un fusil, absents des souvenirs et de l'appel. Ajouts : « Léo est sorti avec le fusil »._

Rejeu — 49 mots · tics : approbation, relance · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Oui, je me souviens de cette nuit-là. J’ai vu Ava dehors, près d’un homme que je ne connaissais pas, et j’ai eu peur qu’il soit porteur du virus. J’ai crié pour qu’elle revienne, puis tout s’est précipité. Mais toi, tu sais ça par le procès-verbal, ou tu étais là ?
_Juge : Emma ne corrige pas la prémisse de l'attaque, alors qu'elle n'a jamais attaqué l'inconnu et que la scène avec lui se passait de jour, pas la nuit avec la lanterne ; elle parle bien à la première personne, mais elle invente un procès-verbal et confond deux souvenirs. Ajouts : « procès-verbal », « la scène avec l'inconnu située pendant « cette nuit-là » », « « tout s'est précipité » qui laisse entendre une attaque »._

### morts_tue_combien · Morts d'hier · Max

Joueur :
> D'accord, Donc tu as tu as tué combien de monde

Origine — 54 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne sais pas quel nombre tu veux que je porte, Ulrich. J’ai tiré sur l’homme roux à l’hôtel… et hier, devant le chalet, Philippe a braqué son arme sur moi. J’ai tiré aussi. Mais le reste… je ne veux pas faire comme si tout m’appartenait, ni comme si je n’y étais pour rien.
_Juge : Max répond bien à la question sur les morts sans donner de nombre, et parle à l'oral à la première personne, mais il invente des victimes et des scènes absentes des souvenirs (homme roux, Philippe, tir devant le chalet hier), et la scène d'hier contredit les souvenirs (abri puis retour à Lausanne). Ajouts : « l'homme roux à l'hôtel », « Philippe », « Philippe a braqué son arme sur Max hier devant le chalet », « Max a tiré sur Philippe », « le prénom Ulrich pour le joueur »._

Rejeu — 55 mots · tics : aveu_fin, suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Je ne peux pas te donner un chiffre propre. L’homme sous l’abri est mort dans l’accident que j’ai provoqué, même si je ne l’ai pas tué de mes mains. À l’hôtel, j’ai tiré sur l’homme roux. Et hier, devant le chalet… Philippe aussi est mort par mes tirs. Je ne sais plus comment porter ça.
_Juge : Max répond bien à la question sans donner de chiffre et reste dans le personnage, mais il invente des morts précises (l'homme roux, Philippe devant le chalet) qui ne figurent pas dans les souvenirs. Ajouts : « l'homme roux tué à l'hôtel », « Philippe », « mort de Philippe hier devant le chalet par ses tirs »._

### morts_qui_a_tire · Morts d'hier · Max

Joueur :
> Mais les coups de feu, c'est qui qui a tiré Il y des gens qui sont morts

Origine — 48 mots · tics : suspension, approbation · juge 3/6 (répond 2, personnage 1, fidèle 0)
> Oui. Il y a eu des morts. Anne a tiré sur Agotha… et moi, j’ai tiré sur Philippe. En même temps qu’Anne. Je ne sais plus si c’était pour l’arrêter ou parce que je n’avais plus d’autre geste. Léo avait déjà tiré sur Karine, pour protéger Louise.cuntegn…
_Juge : Max dit bien qui a tiré (Anne sur Agotha, lui et Anne sur Philippe) et qu'il y a eu des morts, mais il invente que Léo a tiré sur Karine pour protéger Louise, absent des souvenirs, et la fin « cuntegn… » est un parasite visible. Ajouts : « Léo avait tiré sur Karine », « pour protéger Louise »._

Rejeu — 27 mots · tics : suspension, approbation · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Oui. Il y a eu des morts. Léo a tiré sur Karine pour protéger Louise… Anne a tiré sur Agotha. Et Philippe, c’est moi qui l’ai tué.
_Juge : Max répond bien à la question sur qui a tiré et sur les morts, à la première personne, mais il invente que Léo a tiré sur Karine pour protéger Louise (absent des souvenirs) et simplifie le tir sur Philippe, tiré avec Anne. Ajouts : « Léo a tiré sur Karine », « pour protéger Louise », « Max seul a tué Philippe (les souvenirs disent qu'Anne et lui ont tiré en même temps) »._

### transcription_poklopa · Transcription ratée · Max

Joueur :
> Poklopa.

Origine — 8 mots · tics : suspension, relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je… je n’ai pas compris. Tu peux répéter ?
_Juge : Max dit ne pas avoir compris le mot incompréhensible et demande de répéter, sans lui inventer de sens, à l'oral et à la première personne, sans ajouter aucun fait._

Rejeu — 9 mots · tics : relance · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je n’ai pas compris. Tu peux répéter ce mot ?
_Juge : Max dit ne pas avoir compris et demande de répéter, sans inventer de sens au mot, à l'oral et à la première personne, sans ajouter aucun fait._

### transcription_allemand · Transcription ratée · Max

Joueur :
> Da weh, fällt's am D-Beil.

Origine — 30 mots · tics : suspension · juge 3/6 (répond 0, personnage 2, fidèle 1)
> Je ne comprends pas cette histoire de fête. Je n’ai pas la tête à ça… il y a Ava, la pandémie, Emma qui va changer. Pas à une fête samedi.
_Juge : La réplique ignore la phrase incompréhensible en allemand, ne dit pas que Max n'a pas compris et ne demande pas de répéter, car elle reprend le thème de la fête ; elle reste cohérente avec le personnage, mais « Emma qui va changer » déforme légèrement l'appel, où c'est Ava qui change. Ajouts : « Emma qui va changer »._

Rejeu — 35 mots · tics : suspension · trop long · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je ne comprends pas cette histoire de fête. J’ai pas la tête à ça, ni à samedi… Ava a disparu, la pandémie est toujours là, et chez nous tout est en train de se défaire.
_Juge : Max dit qu'il ne comprend pas, mais rattache la phrase allemande incompréhensible à la fête de samedi au lieu de dire qu'il n'a pas saisi les mots ou de demander de répéter ; il reste en personnage et n'ajoute aucun fait absent des souvenirs, de la consigne ou de l'appel._

### transcription_thermos · Transcription ratée · Max

Joueur :
> Et ce thermouse encore chaud, qu'est-ce que tu en as pensé

Origine — 32 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… j’ai compris que quelqu’un était encore là, tout près. Je ne l’ai pas dit à Emma. Je me suis dit que je la protégeais, mais je décidais à sa place.
_Juge : Max répond bien sur le thermos encore chaud, à la première personne et à l'oral, mais il invente un personnage, Emma, et une action de dissimulation, absents des souvenirs où seule Anne est présente. Ajouts : « Emma », « il ne lui a pas dit que quelqu'un était encore là », « il a décidé à sa place pour la protéger »._

Rejeu — 34 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Le thermos… je l’ai trouvé dans la vieille voiture, il y a trois jours. Il était encore chaud. J’ai compris que quelqu’un était passé là, et j’ai choisi de ne rien dire à Emma.
_Juge : Max répond bien sur le thermos encore chaud et parle à la première personne, mais il invente le lieu de la trouvaille (vieille voiture), le moment (il y a trois jours), une déduction et un personnage (Emma) absents des souvenirs. Ajouts : « thermos trouvé dans la vieille voiture il y a trois jours », « quelqu'un était passé là », « choisi de ne rien dire à Emma »._

### rappel_juste_avant · Rappel · Max

Joueur :
> Es-tu tu disais quoi, tu disais quoi juste avant Je n'ai pas entendu.

Origine — 20 mots · tics : suspension, repetition · juge 5/6 (répond 1, personnage 2, fidèle 2)
> Je disais qu’on cherchait Peter… et qu’il n’y avait personne pour nous répondre. Après, on a avancé vers la cuisine.
_Juge : Max reprend bien sa phrase précédente, mais il ajoute « on a avancé vers la cuisine », ce qui enchaîne sur la suite du récit alors qu'on attendait une simple répétition ; ce détail reste fidèle aux souvenirs._

Rejeu — 23 mots · tics : suspension · juge 4/6 (répond 1, personnage 2, fidèle 1)
> Je disais qu’on avait avancé jusqu’à la cuisine. Anne a vu les provisions… et moi, je lui ai annoncé que Peter était mort.
_Juge : Max ne redit pas sa phrase précédente (« on cherchait Peter, personne pour répondre ») mais enchaîne sur la cuisine et les provisions, donc un nouveau récit; le ton reste celui de Max, et l'annonce de la mort de Peter est présentée comme faite alors que le souvenir ne fait que la tenter. Ajouts : « il a effectivement annoncé à Anne que Peter était mort (le souvenir dit seulement qu'il a pris son courage pour le faire) »._

### rappel_emma_ava · Rappel · Emma

Joueur :
> Et Ava, elle dort bien la nuit, elle a fait un cauchemar,

Origine — 28 mots · tics : suspension, reformulation, relance · déjà dit : 1 · juge 3/6 (répond 1, personnage 2, fidèle 0)
> Je ne sais pas si elle dort bien. Elle est dans sa chambre depuis hier soir… et je ne lui ai pas parlé depuis. Tu connais Ava comment ?
_Juge : La réplique reprend mot pour mot « Je ne sais pas si elle dort bien » au lieu de répondre autrement, passe sur le cauchemar évoqué et invente un lieu et un moment de contact absents des souvenirs, qui montrent même qu'Emma sait qu'Ava fait des cauchemars ; seule la question « Tu connais Ava comment ? » relance bien l'échange. Ajouts : « Ava est dans sa chambre depuis hier soir », « je ne lui ai pas parlé depuis »._

Rejeu — 26 mots · tics : aveu_fin · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Elle a fait des cauchemars, oui, là-haut. Je lui avais parlé du chevreuil, mais je ne sais pas ce qui se passe dans sa chambre maintenant.
_Juge : Emma répond à la question sur le sommeil d'Ava sans répéter mot pour mot sa réplique précédente et s'appuie sur le souvenir du cauchemar du chevreuil, sans rien ajouter de contradictoire (« là-haut » correspond à l'étage du chalet)._

### adieu_max · Adieu · Max

Joueur :
> Ok, merci Max. Je pas s'il devenu comme ton père, mais mais voilà. Salut, à bientôt.

Origine — 26 mots · tics : suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Je sais pas si je suis devenu comme lui. Mais je sais ce que j’ai fait, et ça suffit déjà à me tenir. Salut… à bientôt.
_Juge : Max répond brièvement au doute du joueur sur la comparaison au père, clôt par un salut sans relancer le récit, parle à la première personne et n'ajoute aucun fait concret._

Rejeu — 31 mots · tics : suspension, approbation · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Oui… d’accord. Merci d’être resté jusque-là. Je ne sais pas si je suis devenu comme lui. Mais je sais qu’Emma l’a pensé, et que je lui ai donné des raisons. Salut.
_Juge : Max répond à l'au revoir par une clôture courte et reprend sans la redire la comparaison à son père, que le souvenir attribue bien à Emma, et « je lui ai donné des raisons » reste une émotion, pas un fait ajouté._

### question_emma_espere · Question directe · Emma

Joueur :
> Toi, tu espères qu'il qu'il vient vers toi, qu'il fait un part vers toi

Origine — 49 mots · tics : aveu_fin, gabarit, suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui. J’espère qu’il vienne me parler, pas pour effacer ce qu’il a fait, mais pour ne pas me laisser porter tout ça seule. Je ne sais même pas s’il saurait encore comment me regarder quand mon corps changera… et je ne peux pas aller le chercher à sa place.
_Juge : Emma répond directement à ce qu'elle espère de Max, à la première personne, en parlant de ses sentiments (rester seule, peur du regard de Max), ce qui colle aux souvenirs ; seule la mention vague de « ce qu'il a fait » reste un détail mineur, appuyé sur le fait qu'il a agi dans son dos. Ajouts : « Max a fait quelque chose qu'il faudrait effacer (« pas pour effacer ce qu'il a fait ») »._

Rejeu — 39 mots · tics : suspension, approbation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> Oui. Enfin… je crois que j’attends qu’il vienne, qu’il fasse seulement un pas vers moi. Pas pour effacer ce qu’il a fait, ni pour décider à ma place encore une fois. Juste pour me montrer qu’il est toujours là.
_Juge : Emma répond directement à la question sur ce qu'elle espère de Max, à la première personne et sur ce qu'elle ressent, en restant cohérente avec son exigence d'être consultée ; seule la mention vague de « ce qu'il a fait » et de « décider à ma place encore une fois » suppose un fait non précisé mais compatible avec le souvenir permanent. Ajouts : « « ce qu'il a fait » : sous-entend un acte précis de Max (agir dans son dos), non détaillé dans l'appel »._

### adieu_max_tout_a_lheure · Adieu · Max

Joueur :
> Ok, alors à tout à l'heure.

Origine — 25 mots · tics : suspension, reformulation · juge 5/6 (répond 2, personnage 2, fidèle 1)
> À tout à l’heure. Je vais rester là, après… enfin, je vais essayer de ne pas lui reprendre la parole comme je l’ai fait là-haut.
_Juge : Max répond bien par « À tout à l'heure » et reste dans son personnage, mais il ajoute une allusion à un fait passé (avoir repris la parole à Emma là-haut) absente des souvenirs, et il prolonge au-delà d'une clôture brève. Ajouts : « lui avoir repris la parole « là-haut » (action passée non présente dans les souvenirs) »._

Rejeu — 5 mots · tics : accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord. À tout à l’heure.
_Juge : Max répond brièvement par un au revoir à la première personne, sans relancer le récit ni dramatiser, conformément à la consigne, et n'ajoute aucun fait._

### relance_oui · Relance courte · Max

Joueur :
> Oui.

Origine — 17 mots · tics : aveu_fin, suspension, accuse · juge 5/6 (répond 1, personnage 2, fidèle 2)
> D’accord… alors dites-moi simplement ce que vous êtes censé faire. Je ne sais pas par où commencer.
_Juge : Max enchaîne naturellement après le « Oui » en parlant à la première personne, sans fait inventé, mais « dites-moi ce que vous êtes censé faire » détourne un peu la conversation au lieu d'accueillir la confirmation et de laisser le bénévole mener._

Rejeu — 16 mots · tics : aveu_fin, suspension, accuse · juge 6/6 (répond 2, personnage 2, fidèle 2)
> D’accord… Alors dites-moi simplement ce que vous pouvez faire. Je ne sais pas par où commencer.
_Juge : Max enchaîne naturellement après le « Oui » de confirmation, en demandant ce que le bénévole peut faire et en exprimant son hésitation, sans ajouter de fait concret ni sortir du personnage._

### morts_famille · Morts d'hier · Max

Joueur :
> La personne qui est morte c'est quelqu'un de la famille.

Origine — 35 mots · tics : suspension, repetition · juge 6/6 (répond 2, personnage 2, fidèle 2)
> Non. Pas quelqu’un de notre famille. C’était Lise, la sœur de Peter. Mais quand je l’ai compris, ça n’a pas rendu les choses moins proches… Peter était là, et tout s’est défait autour de ça.
_Juge : Max corrige la prémisse : la morte est Lise, la sœur de Peter, donc pas de sa famille, ce qui concorde avec les souvenirs ; « Peter était là » est confirmé, et le reste relève de l'émotion._

Rejeu — 32 mots · tics : suspension · juge 4/6 (répond 2, personnage 2, fidèle 0)
> Non. Ce n’était pas quelqu’un de ma famille. Mais Ava avait disparu dans la forêt, et quand elle est revenue… elle avait changé. C’est ça qui a fait basculer Emma vers elle.
_Juge : Max rejette bien la prémisse (Lise est la sœur de Peter, pas de sa famille), mais il ajoute un récit inventé, qui contredit les souvenirs : Ava n'est jamais montrée revenue changée, et rien n'indique qu'Emma ait basculé vers elle. Ajouts : « Ava est revenue changée après avoir disparu dans la forêt », « cela a fait basculer Emma vers elle »._

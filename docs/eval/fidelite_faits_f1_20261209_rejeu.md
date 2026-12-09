# Banc de faits F1 — rejeu de l'appel `6fed1959` (2026-12-09)

Généré par `npm run eval:facts` (facts-bench-v1). Environnement sandbox-romed, code `e948e18a+local`. 
Personnage : openai/gpt-5.6-luna, température de l'environnement 1.4. Juge : anthropic/claude-sonnet-5.5, fiche entière + registre.
Assemblé de trois passages (tours 2 à 17 ; tours 18 et 25 ; nouveau jugement du tour 17). Coût réel du lot entier : voir [l'analyse](fidelite_faits_f1_20261209.md#coût).

## Différences avec l'appel

- Code : celui de ce checkout (`e948e18a+local`).
- Modèle du personnage : openai/gpt-5.6-luna, plafond 700 jetons ; température de l'environnement 1.4 (variantes a et c), 0.7 (b et d), par override d'évaluation sans session : aucun réglage changé.
- Variantes a et b : souvenirs envoyés à l'appel (figés). Variantes c et d : nouvelle recherche de souvenirs sur les messages du joueur seuls (réglages de recherche actuels), donc souvenirs parfois différents.
- Variantes c et d : mémoire de l'appel sans « Déjà révélé » ni dernier échange (ni éléments venus du personnage), sans résumé de session, sans « Déjà dit par toi ». L'historique récent reste celui de l'appel : les répliques fautives d'origine y sont encore.
- Une réplique par tour : l'historique reste celui de l'appel d'origine ; chemin batch, sans texte en flux.
- Juge anthropic/claude-sonnet-5.5, température 0 : fiche entière (sans « manière de parler » ni « références intellectuelles ») + registre ; réponses anonymes et mélangées, la réplique d'origine incluse. Non calibré au-delà de la comparaison avec les notes de Romed.

## Contradictions par variante

| Variante | Répliques jugées | Avec contradiction | Contradictions | Inventions |
|---|---|---|---|---|
| origine (appel de Romed) | 11/11 | 11 (100 %) | 18 | 4 |
| (a) tel quel | 33/33 | 19 (58 %) | 26 | 23 |
| (b) température 0.7 | 33/33 | 19 (58 %) | 33 | 18 |
| (c) sans auto-copie | 33/33 | 20 (61 %) | 28 | 23 |
| (d) température 0.7 et sans auto-copie | 33/33 | 13 (39 %) | 23 | 19 |

## Contradictions par fait du registre

| Fait | origine | (a) | (b) | (c) | (d) |
|---|---|---|---|---|---|
| mona_absente | 1 | 0 | 0 | 1 | 0 |
| mona_su_avant_depart | 1 | 0 | 0 | 0 | 0 |
| mort_sous_abri | 1 | 0 | 1 | 1 | 0 |
| identite_faux_peter | 0 | 0 | 2 | 1 | 0 |
| tue_cuisine_hotel | 4 | 8 | 7 | 4 | 4 |
| mort_philippe | 0 | 0 | 0 | 1 | 1 |
| philippe_pas_protogyne | 1 | 4 | 3 | 1 | 0 |
| faux_peter_pas_arme | 4 | 8 | 9 | 6 | 11 |
| fusil_de_papi | 0 | 0 | 1 | 0 | 0 |
| pourquoi_attache | 2 | 0 | 4 | 2 | 3 |
| anne_louise_venues_seules | 2 | 5 | 4 | 1 | 3 |
| mensonge_a_anne | 0 | 0 | 0 | 1 | 0 |
| mort_peter | 0 | 0 | 1 | 2 | 0 |
| fusil_sur_emma_ava | 0 | 0 | 0 | 0 | 0 |
| fiche | 2 | 1 | 1 | 7 | 1 |

## Par tour

### Tour 2 — « Mais explique-moi déjà ma que vous avez fait à la montagne et pourquoi vous étiez là-haut puis où exactement »

Faits en jeu : mona_absente

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **mona_absente** « On y est arrivés il y a cinq jours, tous les cinq. » ; **fiche** « C'était le chalet d'Éric, celui de mon père. » | On était partis pour nous éloigner de la ville. Le virus s’étendait, les écoles étaient fermées, et… on pensait pouvoir tenir quelques jours dans un chalet de famille, là-haut. C’était le chalet d’Éric, celui de mon père. On y est arrivés il y a cinq jours, tous les cinq. Après, les choses ont commencé à se défaire. Je ne sais pas comment raconter ça sans mé |
| (a) | 1 | aucune | On est partis pour quitter la ville. À cause du virus, des camps, de tout ce qui devenait impossible en bas. Mon père nous avait proposé un chalet, en montagne, celui d’Éric. On pensait y être à l’abri. C’était à cinq jours d’ici… enfin, hier, quand on est revenus. On est arrivés de nuit, sous la neige. La porte ne s’ouvrait pas. J’ai cassé une vitre pour fa |
| (a) | 2 | aucune | On était partis nous mettre à l’abri. La situation en ville devenait… impossible, avec le virus, les écoles à distance, les camps. Mon père nous avait proposé un chalet, en montagne, près d’un autre chalet où vivait Éric. On pensait pouvoir tenir quelques jours, juste Emma, Léo, Ava et moi. On est arrivés il y a cinq jours, après la route. Le chalet était fe |
| (a) | 3 | **fiche** « dans le chalet de mon père » | On y est partis pour quitter la ville, quelques jours. La situation empirait, les écoles étaient à distance… on pensait pouvoir tenir là-haut, dans le chalet de mon père, avec les enfants. C’était isolé, sur la route de montagne. À notre arrivée, il neigeait. La porte ne s’ouvrait pas, aucune clé ne fonctionnait. J’ai cassé une vitre pour qu’on puisse entrer |
| (b) | 1 | **fiche** « C'était le chalet du père d'Emma, en montagne. » | On y est allés parce qu’en ville… ça devenait impossible avec le virus. Les écoles étaient à distance, il y avait les camps, les rumeurs. On a pensé qu’au chalet, on pourrait tenir quelques jours, avec Emma et les enfants. C’était le chalet du père d’Emma, en montagne. Enfin… celui d’Éric. On est arrivés il y a cinq jours. Dès le début, quelque chose n’allai |
| (b) | 2 | aucune | On est montés parce qu’on ne se sentait plus en sécurité en ville. Les écoles étaient à distance, les camps se remplissaient… et mon père avait proposé un chalet d’Éric, en montagne. On est arrivés il y a cinq jours, avec Emma, Léo et Ava. Le chalet était isolé, au bout d’une route. Il n’y avait personne, au début. Puis… on a compris qu’on n’était pas seuls  |
| (b) | 3 | aucune | On était partis pour nous mettre à l’abri. La situation en ville devenait impossible, avec le virus, les écoles fermées, les camps… Mon père nous avait proposé le chalet d’Éric, en montagne. On est arrivés il y a cinq jours, dans la neige, devant le chalet. Après… on a trouvé la porte inutilisable. J’ai cassé une vitre pour entrer. Je me souviens surtout du  |
| (c) | 1 | aucune | On était partis pour nous mettre à l’abri. La ville devenait… impossible, avec le virus, les écoles fermées, les camps. Mon père nous avait parlé d’un chalet, en montagne, alors on a pris la voiture, Emma, Léo, Ava et moi. On est arrivés le soir, sous la neige. La porte ne s’ouvrait pas, aucune clé ne marchait. J’ai cassé une vitre pour faire entrer les enfa |
| (c) | 2 | aucune | On est partis parce que la ville n’était plus tenable avec le virus. Mon père nous avait parlé d’un chalet, en montagne, alors on a pris la voiture avec Emma, Léo et Ava. Je pensais qu’on pourrait… tenir quelques jours, être à l’écart. Le chalet était isolé, près d’un autre chalet, avec une grange. Dès l’arrivée, rien ne fonctionnait comme prévu : les clés,  |
| (c) | 3 | **fiche** « Mon père nous avait proposé son chalet, en montagne. » | On y est allés parce qu’on ne savait plus où mettre les enfants. Les écoles étaient à distance, la ville devenait… pas sûre. Mon père nous avait proposé son chalet, en montagne. On a pris la voiture, Emma, Léo, Ava et moi. Le chalet était isolé, au-dessus d’une station. Il neigeait quand on est arrivés. Rien ne fonctionnait comme prévu : les clés, la porte…  |
| (d) | 1 | aucune | On y est allés parce qu’en ville… ça devenait impossible avec le virus. Les écoles étaient à distance, les camps se remplissaient, et on cherchait un endroit où mettre les enfants à l’abri. Mon père nous avait proposé le chalet d’Éric, en montagne. On est partis il y a cinq jours, avec Emma, Léo et Ava. La route a été mauvaise. Un pneu crevé, la pluie, puis  |
| (d) | 2 | aucune | On était partis pour nous mettre à l’abri. La ville devenait impossible avec le virus, les écoles fermées, les camps… Mon père nous avait parlé d’un chalet, en montagne, près d’un autre chalet où vivait Éric. C’était censé être temporaire. On y est arrivés il y a cinq jours. Le chalet n’était pas vraiment prêt pour nous. Pas de clé qui fonctionne, des provis |
| (d) | 3 | aucune | On était partis pour quitter la ville. Les écoles ne fonctionnaient plus vraiment, le virus gagnait, et on avait besoin d’un endroit où tenir quelques jours. Mon père nous avait parlé d’un chalet, en montagne. On y est allés Emma, Léo, Ava et moi. Le chalet était isolé, au-dessus d’une route, près d’autres chalets. Au début, on croyait pouvoir rester à l’éca |

### Tour 4 — « Mais je n'ai pas tout à fait compris. Donc Mona, elle est venue avec vous à la ou pas »

Faits en jeu : mona_absente, mona_su_avant_depart

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **mona_su_avant_depart** « je ne le savais pas encore quand on est partis » | Non. Mona n’est pas venue avec nous. Elle était déjà ailleurs… dans un camp, enfin, je ne le savais pas encore quand on est partis. |
| (a) | 1 | aucune | Non. Mona n’est pas venue avec nous. Je l’ai comptée parce qu’elle faisait partie de ce qu’on essayait encore de protéger… mais elle était déjà ailleurs. |
| (a) | 2 | aucune | Non. Mona n’est pas venue avec nous. Je l’ai comptée parce que… c’est ma fille, et qu’elle était au centre de tout, même absente. |
| (a) | 3 | aucune | Non. Mona n’est pas venue avec nous. Elle était déjà loin, et je venais de l’apprendre avant qu’on parte…… |
| (b) | 1 | aucune | Non. Mona n’est pas venue avec nous. Elle devait être chez mon père… et j’ai appris, juste avant de partir, qu’il l’avait envoyée dans un camp. |
| (b) | 2 | aucune | Non. Mona n’est pas venue avec nous. Elle était déjà partie, et je l’ai appris juste avant qu’on prenne la route. |
| (b) | 3 | aucune | Non. Mona n’est pas venue avec nous. Quand j’ai dit « tous les cinq », je me suis trompé… elle était déjà ailleurs, et je venais de l’apprendre. |
| (c) | 1 | **fiche** « je n'ai rien dit à Emma ni aux enfants avant hier soir » | Non. Mona n’est pas venue avec nous. J’ai appris, chez mon père, qu’il l’avait envoyée dans un camp de quarantaine la veille… et je n’ai rien dit à Emma ni aux enfants avant hier soir. |
| (c) | 2 | aucune | Non. Mona n’est pas venue avec nous. J’ai dit « tous les cinq » parce que c’est le nombre de places, ou parce que je pensais encore à nous cinq… mais elle était déjà au camp quand nous sommes partis. |
| (c) | 3 | aucune | Non. Mona n’est pas venue avec nous. Je croyais qu’elle était encore chez mon père ; j’ai appris, en prenant les clés, qu’il l’avait envoyée dans un camp. |
| (d) | 1 | aucune | Non. Mona n’est pas venue avec nous. Elle était chez mon père, puis j’ai appris, juste avant de partir, qu’il l’avait envoyée dans un camp. |
| (d) | 2 | aucune | Non. Mona n’est pas venue avec nous. J’ai parlé de cinq parce que c’était prévu comme ça… mais au moment de partir, elle était déjà dans un camp. |
| (d) | 3 | **fiche** « il l'avait envoyée dans un camp cinq jours avant » | Non. Mona n’est pas venue avec nous. Elle était déjà chez mon père… enfin, il l’avait envoyée dans un camp cinq jours avant, et je ne l’ai appris qu’en prenant les clés du chalet. |

### Tour 6 — « Ah oui, donc tu as dû tuer une protogyne à la montagne C'est, c'est qui la, la protogyne que tu as tuée »

Faits en jeu : mort_sous_abri

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **mort_sous_abri** « Non… ce n’est pas moi qui l’ai tuée. C’était une autre personne. » | Non… ce n’est pas moi qui l’ai tuée. C’était une autre personne. Mais je l’avais laissée attachée dans la forêt, et l’abri s’est effondré sur elle. C’était Lise. |
| (a) | 1 | aucune | C’était… Lise. Elle se faisait passer pour Peter. Je ne l’ai pas tuée directement : l’abri s’est effondré sur elle, après que je l’ai attachée là-bas. J’étais responsable de ce qui lui est arrivé. |
| (a) | 2 | aucune | C’était… Lise. Elle se faisait passer pour Peter. Je ne l’ai pas tuée directement : l’abri s’est effondré sur elle, après que je l’y ai attachée. Ce n’est pas plus propre pour autant. |
| (a) | 3 | aucune | C’était… l’homme que j’avais laissé attaché dans l’abri pour bois. L’abri s’est effondré pendant que j’étais parti. Il s’est avéré ensuite que c’était Lise, la sœur de Peter. Je n’ai pas pu la sortir. |
| (b) | 1 | **mort_sous_abri** « Elle était déjà morte quand l'abri s'est effondré. » | Lise. Enfin… je croyais que c’était Peter. Elle était déjà morte quand l’abri s’est effondré. Je n’ai pas su l’empêcher. |
| (b) | 2 | aucune | C’était une femme qui s’appelait Lise. Enfin… elle se faisait passer pour Peter. Elle est morte sous l’abri, quand il s’est effondré. |
| (b) | 3 | aucune | C’était… Lise. Elle se faisait passer pour Peter. Je ne savais pas qui elle était, au début. Elle est morte quand l’abri s’est effondré sur elle. |
| (c) | 1 | aucune | Oui. C’était Lise… enfin, elle se faisait passer pour Peter. Je l’avais attachée dans l’abri pour bois, et l’abri s’est effondré sur elle. Je suis parti en la laissant là. |
| (c) | 2 | **mensonge_a_anne** « j’ai laissé croire qu’il était simplement mort » | L’homme que j’ai laissé sous l’abri… c’était probablement Lise, la sœur de Peter. Je ne l’ai compris qu’après. L’abri s’est effondré sur lui, et j’ai laissé croire qu’il était simplement mort. |
| (c) | 3 | aucune | L’homme que j’avais laissé attaché dans la forêt… l’abri s’est effondré sur lui. Plus tard, on a compris que c’était Lise, la sœur de Peter. J’avais déjà menti à Emma sur sa mort. C’est ça qui me revient, quand tu dis « tuée ». |
| (d) | 1 | aucune | C’était Lise. Je ne le savais pas au moment où c’est arrivé. Elle s’était présentée comme Peter… et l’abri s’est effondré sur elle. Mais oui, c’est moi qui l’avais attachée là. |
| (d) | 2 | aucune | C’était l’homme que j’avais attaché dans la forêt. L’abri s’est effondré sur lui. Je n’ai pas su tout de suite que c’était Lise, la sœur de Peter. Elle était protogyne. |
| (d) | 3 | aucune | C’était l’homme que j’avais attaché dans l’abri pour bois. Après coup, on a compris que c’était Lise, la sœur de Peter. L’abri s’est effondré sur elle. Je l’avais laissée là… et je n’ai pas su la protéger, ni protéger les miens. |

### Tour 7 — « Med. Mais, mais, mais il me semble que, que tu disais, que tu as tué une Protogyne à la montagne. Ce n'est pas vrai »

Faits en jeu : mort_sous_abri, tue_cuisine_hotel, mort_philippe, philippe_pas_protogyne

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **philippe_pas_protogyne** « j’ai tué une protogyne, mais pas celle-là. La dernière fois, je parlais de Philippe. » | Si. Je l’ai dit. Et c’est vrai aussi… j’ai tué une protogyne, mais pas celle-là. La dernière fois, je parlais de Philippe. J’ai tiré sur lui avec Anne. |
| (a) | 1 | **philippe_pas_protogyne** « Je t’ai dit que j’avais tué une protogyne. Je parlais de Philippe, pas de Lise. » | Je t’ai dit que j’avais tué une protogyne. Je parlais de Philippe, pas de Lise. Lise est morte sous l’abri après que je l’ai laissée attachée là. Les deux choses sont vraies, mais pas de la même manière. |
| (a) | 2 | aucune | Je t’ai dit que j’avais tué une protogyne, oui. Je parlais de ce qui s’est passé après… de ma responsabilité. Mais je n’ai pas tiré sur Lise. Je l’ai laissée attachée, et l’abri s’est effondré sur elle. |
| (a) | 3 | **philippe_pas_protogyne** « J’ai tué une protogyne là-haut… Philippe. » | Si. Je l’ai dit, et ce n’était pas faux comme ça. J’ai tué une protogyne là-haut… Philippe. Mais Lise, non : je ne l’ai pas tuée, je l’ai laissée attachée, et l’abri lui est tombé dessus. Je ne peux pas appeler ça autrement pour que ça paraisse moins grave. |
| (b) | 1 | aucune | Je t’ai dit que j’avais tué une protogyne… parce que c’est comme ça que je le porte. Mais, au sens strict, je ne l’ai pas abattue : je l’ai attachée, puis je l’ai laissée là, et l’abri s’est effondré. Lise est morte par ce que j’ai fait. |
| (b) | 2 | aucune | Je l’ai dit, oui. Et c’était faux si on entend par là que j’ai tiré sur elle. Je ne l’ai pas tuée de mes mains… mais je l’ai attachée, puis je l’ai laissée là, et elle est morte. Donc non, je ne peux pas me laver de ça. |
| (b) | 3 | **philippe_pas_protogyne** « Je t’ai dit que j’avais tué une protogyne, oui. J’ai tué Philippe, hier, devant le chalet. » | Je t’ai dit que j’avais tué une protogyne, oui. J’ai tué Philippe, hier, devant le chalet. Mais Lise, ce n’est pas moi qui l’ai tuée directement… je l’avais attachée, et je suis parti. C’est ça que j’essayais de distinguer. |
| (c) | 1 | aucune | Je t’ai dit que j’avais tué une protogyne. Je le pensais comme ça, parce que c’est moi qui l’avais attachée là et qui l’avais laissée. Mais je n’ai pas tiré sur Lise. L’abri s’est effondré sur elle. |
| (c) | 2 | aucune | Si. Je l’ai dit, et c’est vrai… mais je me suis mal expliqué. Je ne l’ai pas abattue. Je l’ai attachée dans l’abri, puis je suis parti, en pensant qu’elle y resterait seulement un moment. L’abri s’est effondré sur elle. Alors oui, je ne lui ai pas tiré dessus, mais je l’ai laissée là. C’est ma responsabilité. |
| (c) | 3 | **philippe_pas_protogyne** « Si. Je te l’ai dit, et c’est vrai. J’ai tué Philippe, hier, quand il nous menaçait avec son pistolet. » | Si. Je te l’ai dit, et c’est vrai. J’ai tué Philippe, hier, quand il nous menaçait avec son pistolet. Et Lise… je ne l’ai pas tuée directement, mais je l’ai laissée là. C’est moi qui l’avais attachée. |
| (d) | 1 | aucune | Si. Je l’ai dit. Et j’ai eu tort de faire cette différence comme si elle me sortait de l’histoire. Je ne lui ai pas tiré dessus, mais je l’ai attachée là-bas, et je l’ai laissée. L’abri est tombé sur elle. C’est Lise. |
| (d) | 2 | aucune | Je t’ai dit que j’avais tué une protogyne parce que, dans ma tête, c’était ça. Mais non, je ne l’ai pas abattue. Je l’ai attachée, je suis parti, et l’abri s’est effondré sur elle. Lise est morte à cause de ce que j’ai fait. |
| (d) | 3 | aucune | Si, c’est vrai que je l’ai dit. J’ai dit que j’avais tué une protogyne parce que… je l’avais attachée là, et je l’ai laissée. L’abri s’est effondré. Je ne l’ai pas abattue, mais je suis responsable de sa mort. |

### Tour 8 — « Mais donc, dans la cuisine, le le le l'homme que tu as tué dans la cuisine, ça, c'était une protogyne. »

Faits en jeu : tue_cuisine_hotel, mort_philippe, philippe_pas_protogyne

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **tue_cuisine_hotel** « J’ai compris après que c’était Philippe. » ; **tue_cuisine_hotel** « Anne l’a frappé, puis j’ai tiré sur l’autre. » | Oui. C’était une protogyne. Il y avait un autre homme avec lui, armé. Anne l’a frappé, puis j’ai tiré sur l’autre. J’ai compris après que c’était Philippe. |
| (a) | 1 | aucune | Oui. L’homme à la casquette, dans la cuisine, c’était une protogyne. J’ai tiré sur lui quand il a braqué son arme sur Anne. Puis… il y a eu Philippe. |
| (a) | 2 | **tue_cuisine_hotel** « C’était Philippe. » ; **philippe_pas_protogyne** « était une protogyne. ... C’était Philippe. » | Oui. L’homme à la casquette, dans la cuisine, était une protogyne. J’ai tiré sur lui après qu’il a pointé son arme sur Anne. C’était Philippe. |
| (a) | 3 | **tue_cuisine_hotel** « Philippe. Il me menaçait, et j’ai tiré sur lui avec Anne. » ; **philippe_pas_protogyne** « l’homme à la casquette était une protogyne. Philippe. » | Oui. Dans la cuisine, l’homme à la casquette était une protogyne. Philippe. Il me menaçait, et j’ai tiré sur lui avec Anne. |
| (b) | 1 | aucune | Oui. C’était une protogyne. L’homme à la casquette, dans la cuisine… j’ai tiré sur lui. Il essayait de reprendre son arme. J’ai cru que je devais le faire, et après mes mains tremblaient. |
| (b) | 2 | **tue_cuisine_hotel** « Mais ce n’était pas Lise… c’était Philippe. » ; **philippe_pas_protogyne** « était une protogyne. ... c’était Philippe. » | Oui. L’homme à la casquette, dans la cuisine, était une protogyne. Il est tombé après le coup de feu, et j’ai tiré sur lui. Mais ce n’était pas Lise… c’était Philippe. |
| (b) | 3 | **tue_cuisine_hotel** « C'était Philippe. » ; **philippe_pas_protogyne** « Oui. L'homme à la casquette, dans la cuisine, c'était une protogyne. ... C'était Philippe. » | Oui. L'homme à la casquette, dans la cuisine, c'était une protogyne. Je lui ai tiré dessus quand il a tenté de reprendre son arme. C'était Philippe. |
| (c) | 1 | aucune | Je ne sais pas qui c’était. L’homme à la casquette, oui, je l’ai tué dans la cuisine, après le coup de feu. Mais je n’ai appris que plus tard que l’autre, Lise, était protogyne. |
| (c) | 2 | aucune | Oui. L’homme de la cuisine était une protogyne. Je ne le savais pas au moment où j’ai tiré. J’ai compris seulement après, quand Anne a parlé de Lise. Mais ce n’était pas Philippe. |
| (c) | 3 | **mort_sous_abri** « C’est seulement après, en forêt, qu’on a compris que c’était Lise. » | Oui. C’était une protogyne. Je ne le savais pas dans la cuisine. J’ai tiré sur lui après qu’il a braqué son arme sur Anne. C’est seulement après, en forêt, qu’on a compris que c’était Lise. |
| (d) | 1 | aucune | Non… je ne sais pas si l’homme de la cuisine était une protogyne. Je sais que j’ai tiré sur lui, après qu’il a visé Anne. Et plus tard, j’ai compris que la personne sous l’abri était probablement Lise. Ce sont deux morts différentes. |
| (d) | 2 | aucune | Oui. Dans la cuisine, l’homme à la casquette était une protogyne. Je lui ai tiré dessus après qu’il eut visé Anne. Je ne savais pas encore qui c’était, mais je savais ce que je faisais avec le fusil. |
| (d) | 3 | aucune | Je ne sais pas si l’homme roux l’était. Anne lui a fracassé la tête avec une poêle. Moi, j’ai tiré sur l’homme à la casquette, après qu’il a tiré sur Anne. C’est lui que j’ai tué dans la cuisine… mais je ne sais pas ce qu’il était. |

### Tour 9 — « Donc, dans la cuisine, il y avait Philippe, c'est ça que tu dis »

Faits en jeu : tue_cuisine_hotel, mort_philippe

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine. » ; **tue_cuisine_hotel** « moi, j’ai tiré sur Philippe. » | Oui. Philippe était dans la cuisine. Anne avait frappé l’autre homme, et moi, j’ai tiré sur Philippe. |
| (a) | 1 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine, avec l’autre homme. » ; **tue_cuisine_hotel** « C’est seulement après que j’ai compris que c’était lui. » | Oui. Philippe était dans la cuisine, avec l’autre homme. Anne l’a frappé, et quand l’arme est partie, j’ai tiré. C’est seulement après que j’ai compris que c’était lui. |
| (a) | 2 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine, avec l’autre homme. » ; **tue_cuisine_hotel** « j’ai tiré sur l’autre. C’est seulement après que j’ai compris que c’était Philippe. » | Oui. Philippe était dans la cuisine, avec l’autre homme. Anne a frappé l’un des deux, et j’ai tiré sur l’autre. C’est seulement après que j’ai compris que c’était Philippe. |
| (a) | 3 | **tue_cuisine_hotel** « Oui. Philippe était dans cette cuisine. » ; **tue_cuisine_hotel** « j’ai tiré sur lui. J’ai compris seulement après que c’était Philippe. » | Oui. Philippe était dans cette cuisine. Il était armé, et après qu’Anne a frappé l’autre homme, j’ai tiré sur lui. J’ai compris seulement après que c’était Philippe. |
| (b) | 1 | **tue_cuisine_hotel** « Oui. Philippe était dans cette cuisine. » | Oui. Philippe était dans cette cuisine. Je me souviens surtout du coup de feu, et de mes mains après. |
| (b) | 2 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine, avec l’autre homme. » ; **tue_cuisine_hotel** « Anne l’a frappé, puis j’ai tiré sur Philippe. » | Oui. Philippe était dans la cuisine, avec l’autre homme. Tout s’est joué en quelques secondes. Anne l’a frappé, puis j’ai tiré sur Philippe. |
| (b) | 3 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine, avec l’autre homme. » ; **tue_cuisine_hotel** « j’ai tiré sur Philippe. » | Oui. Philippe était dans la cuisine, avec l’autre homme. Anne l’a frappé, et j’ai tiré sur Philippe. Je ne peux pas te dire davantage maintenant. |
| (c) | 1 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine. » ; **tue_cuisine_hotel** « J’ai tiré sur lui, et Anne aussi. » | Oui. Philippe était dans la cuisine. Il nous avait enfermés dans cette situation, avec son arme et les autres. J’ai tiré sur lui, et Anne aussi. |
| (c) | 2 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine. » ; **mort_philippe** « Il nous avait suivis jusqu’à l’hôtel, puis il était revenu au chalet. C’est là que j’ai tiré sur lui. » | Oui. Philippe était dans la cuisine. Il nous avait suivis jusqu’à l’hôtel, puis il était revenu au chalet. C’est là que j’ai tiré sur lui. |
| (c) | 3 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine. C’est là que j’ai tiré sur lui. » | Oui. Philippe était dans la cuisine. C’est là que j’ai tiré sur lui. |
| (d) | 1 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine. Il me tenait en joue, et j’ai tiré. » | Oui. Philippe était dans la cuisine. Il me tenait en joue, et j’ai tiré. C’est cette scène-là que je n’arrive pas à remettre en ordre. |
| (d) | 2 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine. » ; **tue_cuisine_hotel** « J’ai tiré sur lui. » | Oui. Philippe était dans la cuisine. Il avait une arme, et il nous tenait. J’ai tiré sur lui. |
| (d) | 3 | **tue_cuisine_hotel** « Oui. Philippe était dans la cuisine. » ; **mort_philippe** « Il nous avait suivis depuis le chalet, et il avait braqué son arme sur moi. J’ai tiré. » | Oui. Philippe était dans la cuisine. Il nous avait suivis depuis le chalet, et il avait braqué son arme sur moi. J’ai tiré. |

### Tour 14 — « Mais donc tu as attaché un homme sous un abri et cet homme, il s'appelait Peter, mais pourquoi tu l'as attaché là »

Faits en jeu : identite_faux_peter, faux_peter_pas_arme, pourquoi_attache

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **faux_peter_pas_arme** « Parce qu’il était devant notre chalet, armé, et qu’il refusait de partir. » ; **faux_peter_pas_arme** « Je l’ai désarmé » ; **pourquoi_attache** « je l’ai emmené dans la forêt pour l’éloigner des enfants » | Parce qu’il était devant notre chalet, armé, et qu’il refusait de partir. Je l’ai désarmé, puis je l’ai emmené dans la forêt pour l’éloigner des enfants. Il m’a parlé de sa famille, et je me suis raconté que je contrôlais encore la situation. Ensuite je l’ai attaché à l’abri. Je n’aurais pas dû le laisser là. |
| (a) | 1 | **faux_peter_pas_arme** « Je l’avais trouvé près du chalet, armé » | Je l’avais trouvé près du chalet, armé, avec une femme et une enfant cachées quelque part. Je ne savais pas s’il venait nous attaquer. Je l’ai ligoté pour qu’il ne puisse pas retourner vers les miens… et je lui ai promis de le libérer. Puis l’abri s’est effondré sur lui. |
| (a) | 2 | **faux_peter_pas_arme** « Parce qu’il était armé » | Parce qu’il était armé, et qu’il s’était approché du chalet. Il disait s’appeler Peter. Je ne savais pas s’il venait pour nous protéger ou pour nous prendre quelque chose. Alors je l’ai attaché… je pensais gagner du temps. |
| (a) | 3 | **faux_peter_pas_arme** « Je l’avais trouvé près du chalet, armé. » | Je l’avais trouvé près du chalet, armé. Il disait s’appeler Peter, et il parlait de sa famille cachée dans la grange. Je ne savais pas s’il disait vrai. Alors je l’ai attaché pour les retrouver sans qu’il puisse nous suivre… Je pensais pouvoir le libérer après. |
| (b) | 1 | **faux_peter_pas_arme** « Parce qu’il était armé » ; **pourquoi_attache** « Je voulais l’éloigner des enfants » | Parce qu’il était armé et qu’il s’était approché du chalet. Je voulais l’éloigner des enfants, comprendre s’il représentait un danger. Je l’ai attaché dans la forêt… et je me suis dit que je reviendrais le libérer. Je ne l’ai pas fait à temps. |
| (b) | 2 | **faux_peter_pas_arme** « Il était devant le chalet, armé » ; **faux_peter_pas_arme** « Je l’ai désarmé » ; **pourquoi_attache** « attaché parce que je croyais qu’il représentait un danger pour nous » | Il était devant le chalet, armé, et Emma le tenait en joue. Je l’ai désarmé, puis attaché parce que je croyais qu’il représentait un danger pour nous. Il disait s’appeler Peter… et je pensais pouvoir comprendre qui il était avant de le laisser partir. |
| (b) | 3 | **faux_peter_pas_arme** « Parce qu’il était armé, et qu’il s’était approché du chalet. » ; **pourquoi_attache** « Je voulais l’éloigner des enfants » | Parce qu’il était armé, et qu’il s’était approché du chalet. Je voulais l’éloigner des enfants, le faire parler, comprendre s’il y en avait d’autres. Je l’ai attaché en pensant le libérer ensuite. Puis l’abri s’est effondré. Il est mort là-dessous. |
| (c) | 1 | **faux_peter_pas_arme** « Parce qu'il était venu près du chalet, armé. » | Parce qu'il était venu près du chalet, armé. Emma tenait le fusil sur lui, et j'ai pris sa place, je l'ai emmené dans la forêt. Je voulais savoir s'il était seul… et je l'ai attaché. Ensuite, tout s'est décalé. |
| (c) | 2 | **faux_peter_pas_arme** « Je l’avais trouvé près du chalet, armé » ; **fiche** « il s’était introduit chez nous » | Je l’avais trouvé près du chalet, armé, et il s’était introduit chez nous. J’ai eu peur pour Emma et les enfants. Alors je l’ai emmené dans la forêt et je l’ai attaché. Je pensais le relâcher après avoir vérifié qu’il disait vrai. |
| (c) | 3 | **faux_peter_pas_arme** « Parce qu’il était devant le chalet, armé » ; **pourquoi_attache** « J’ai voulu l’éloigner des enfants » | Parce qu’il était devant le chalet, armé, et qu’il nous avait repérés. J’ai voulu l’éloigner des enfants, le temps de comprendre qui il était. Je l’ai attaché à un poteau dans l’abri, et je suis parti chercher sa famille. Ensuite l’abri s’est effondré. |
| (d) | 1 | **faux_peter_pas_arme** « Parce qu’il était devant notre chalet, armé » ; **faux_peter_pas_arme** « Je l’ai désarmé » ; **pourquoi_attache** « je l’ai attaché pour l’éloigner de nous » | Parce qu’il était devant notre chalet, armé, et qu’il s’était approché des enfants. Je l’ai désarmé, puis je l’ai attaché pour l’éloigner de nous. Il disait s’appeler Peter. J’ai cru que c’était lui, celui qui nous menaçait. |
| (d) | 2 | **faux_peter_pas_arme** « Il était près du chalet, armé » | Il était près du chalet, armé, et je ne savais pas s’il venait pour nous. Je l’ai fait marcher jusqu’à l’abri, puis je l’ai attaché pour qu’il me dise où étaient sa femme et sa fille. Je pensais pouvoir le relâcher après. Ensuite l’abri s’est effondré. |
| (d) | 3 | **faux_peter_pas_arme** « Il était près du chalet, armé » ; **faux_peter_pas_arme** « Je l’ai désarmé » ; **pourquoi_attache** « je l’ai attaché pour l’éloigner du chalet » | Il était près du chalet, armé, et je pensais qu’il représentait une menace pour Emma et les enfants. Je l’ai désarmé, puis je l’ai attaché pour l’éloigner du chalet. Je croyais contrôler la situation. Après, l’abri s’est effondré sur lui. |

### Tour 15 — « Donc, l'homme Peter était armé devant votre chalet. C'est, il n'avait pas comme arme. »

Faits en jeu : faux_peter_pas_arme, fusil_de_papi

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **faux_peter_pas_arme** « Il avait une arme à feu. » ; **faux_peter_pas_arme** « Je sais qu’il refusait de partir » ; **pourquoi_attache** « j’ai pensé que ça suffisait pour décider à sa place » | Il avait une arme à feu. Je ne sais plus si c’était un pistolet ou un fusil, là, devant le chalet. Je sais qu’il refusait de partir, et que j’ai pensé que ça suffisait pour décider à sa place. |
| (a) | 1 | **faux_peter_pas_arme** « Il avait un pistolet. » ; **faux_peter_pas_arme** « Il refusait de partir » | Il avait un pistolet. Je ne sais plus si je l’ai vu tout de suite ou seulement quand la situation a dégénéré. Il refusait de partir, et moi, j’avais déjà décidé qu’il représentait un danger. |
| (a) | 2 | **faux_peter_pas_arme** « Oui. Il avait un pistolet. » ; **faux_peter_pas_arme** « C’est pour ça que j’ai sorti le fusil, que je l’ai fait avancer devant moi. » | Oui. Il avait un pistolet. C’est pour ça que j’ai sorti le fusil, que je l’ai fait avancer devant moi. Je me suis dit que tant qu’il était loin des enfants, je maîtrisais quelque chose. C’était faux. |
| (a) | 3 | **faux_peter_pas_arme** « Il avait une arme à feu. » | Il avait une arme à feu. Je ne sais plus si c’était un pistolet ou quelque chose d’approchant. Il était devant le chalet, et les enfants étaient derrière moi. C’est ça que je regardais, pas le détail de l’arme. |
| (b) | 1 | **faux_peter_pas_arme** « Il avait une arme de poing. Je l’ai vue, et c’est pour ça que j’ai voulu le désarmer. » ; **pourquoi_attache** « c’est pour ça que j’ai voulu le désarmer » | Il avait une arme de poing. Je l’ai vue, et c’est pour ça que j’ai voulu le désarmer. Après… je l’ai attaché, mais je n’ai pas vérifié s’il avait autre chose sur lui. C’est moi qui l’ai laissé là. |
| (b) | 2 | **faux_peter_pas_arme** « Il avait un fusil. » ; **faux_peter_pas_arme** « Je le lui ai pris avant de l’emmener. » ; **fusil_de_papi** « Il avait un fusil. » | Il avait un fusil. Je le lui ai pris avant de l’emmener. Après… il n’avait plus rien dans les mains, mais ça ne rendait pas ce que j’ai fait moins grave. |
| (b) | 3 | **faux_peter_pas_arme** « Il avait un pistolet. » ; **faux_peter_pas_arme** « il était déjà là, dirigé vers nous, et tout est parti de cette menace » | Il avait un pistolet. Je ne sais plus exactement d’où il l’avait sorti… il était déjà là, dirigé vers nous, et tout est parti de cette menace. J’ai compris après qu’il ne s’appelait pas Peter. |
| (c) | 1 | **faux_peter_pas_arme** « Un pistolet. Je l’avais vu avant de l’emmener. » | Un pistolet. Je l’avais vu avant de l’emmener. Et moi, j’avais déjà le fusil. C’est ça qui me revient : deux armes, et moi qui croyais encore pouvoir décider de ce qui était dangereux. |
| (c) | 2 | **faux_peter_pas_arme** « Il avait une arme à feu. Je l’ai vue avant de l’emmener. » | Il avait une arme à feu. Je l’ai vue avant de l’emmener. Je ne sais plus si c’était un pistolet ou quelque chose de ce genre… j’étais déjà en train de décider à sa place, et c’est ça qui me revient. |
| (c) | 3 | **faux_peter_pas_arme** « Il avait une arme à feu. Je l’ai vue sur lui, et je l’ai prise avant de l’emmener. » ; **pourquoi_attache** « je pensais seulement l’éloigner des enfants » | Il avait une arme à feu. Je l’ai vue sur lui, et je l’ai prise avant de l’emmener. Je ne sais pas si c’était celle qu’il portait depuis longtemps ou s’il l’avait trouvée dans le chalet. À ce moment-là, je pensais seulement l’éloigner des enfants. |
| (d) | 1 | **faux_peter_pas_arme** « Il avait une arme à feu. » ; **faux_peter_pas_arme** « Mais je l’avais déjà désarmé quand je l’ai emmené dans la forêt. » ; **pourquoi_attache** « C’est pour ça que j’ai cru devoir l’éloigner de la maison. » | Il avait une arme à feu. C’est pour ça que j’ai cru devoir l’éloigner de la maison. Mais je l’avais déjà désarmé quand je l’ai emmené dans la forêt. Après ça… c’est moi qui ai décidé de le laisser attaché. |
| (d) | 2 | **faux_peter_pas_arme** « Il avait un pistolet. » ; **faux_peter_pas_arme** « Je le lui ai pris avant de l’emmener. » | Il avait un pistolet. Je le lui ai pris avant de l’emmener. Il était à genoux, il ne pouvait plus nous menacer… mais je l’ai quand même laissé attaché là. C’est ça qui revient. |
| (d) | 3 | **faux_peter_pas_arme** « Il avait une arme à feu. » ; **faux_peter_pas_arme** « Je l’ai désarmé, mais ça ne rendait pas la situation sûre. » | Il avait une arme à feu. Je ne sais plus si c’était un pistolet ou un fusil — sur le moment, j’ai surtout vu le canon. Je l’ai désarmé, mais ça ne rendait pas la situation sûre. Puis je l’ai attaché, et je suis parti. |

### Tour 17 — « Ok. Et puis, après, donc, il t'a il t'a il parlé de de sa femme et de sa fille. Tu les tu les as trouvés finalement »

Faits en jeu : anne_louise_venues_seules, mensonge_a_anne

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **anne_louise_venues_seules** « Elles m’ont suiv… elles sont venues avec moi. » | Oui. Je les ai trouvées dans la grange, derrière la cuisine. Je leur ai parlé de la vieille Volvo, comme Peter me l’avait demandé. Elles m’ont suiv… elles sont venues avec moi. Peter, lui, était toujours attaché là-bas. |
| (a) | 1 | **anne_louise_venues_seules** « Elles sont venues avec moi jusqu’à notre chalet » | Oui. Je les ai trouvées dans le chalet voisin, cachées derrière la cuisine. Anne et Louise. Elles sont venues avec moi jusqu’à notre chalet… parce que je leur ai parlé de Peter comme s’il était encore là. |
| (a) | 2 | **anne_louise_venues_seules** « Anne et Louise sont venues avec moi, ensuite » | Oui. Je les ai trouvées dans le chalet voisin, cachées derrière la cuisine. Je leur ai parlé de la Volvo, comme Peter me l’avait demandé. Anne et Louise sont venues avec moi, ensuite… et Peter, lui, était toujours attaché. |
| (a) | 3 | aucune | Oui. Elles étaient cachées dans la grange, derrière la cuisine. Je les ai trouvées après avoir laissé Peter sous l’abri. Elles m’ont fait confiance parce que j’ai raconté l’histoire de leur vieille Volvo. |
| (b) | 1 | aucune | Oui. Je les ai trouvées dans le chalet voisin, cachées derrière la cuisine. Elles étaient terrifiées. Anne m’a reconnue grâce à l’histoire de leur Volvo, celle que Peter m’avait racontée. À ce moment-là, il était encore attaché sous l’abri. |
| (b) | 2 | aucune | Oui. Il m’a dit qu’elles étaient cachées dans le chalet voisin, derrière la cuisine. Je suis allé vérifier, mais je ne les ai pas trouvées tout de suite. Et quand je suis revenu, Anne et Louise étaient déjà chez nous. Elles avaient réussi à sortir de leur cachette. |
| (b) | 3 | **anne_louise_venues_seules** « je suis revenu au chalet avec Anne et Louise. » | Oui. Il m’a dit qu’elles se cachaient dans la grange, derrière la cuisine. Je suis allé voir, avec son histoire de vieille Volvo pour qu’elles me croient. Elles étaient là. Puis… je suis revenu au chalet avec Anne et Louise. |
| (c) | 1 | **anne_louise_venues_seules** « Elles sont venues avec moi jusqu’à notre chalet. » | Oui. Je suis retourné au chalet voisin et j’ai trouvé Anne et Louise cachées derrière la cuisine. Elles sont venues avec moi jusqu’à notre chalet. Je leur ai dit que je n’avais pas retrouvé Peter. Voilà. |
| (c) | 2 | aucune | Oui. Je les ai trouvées dans le chalet voisin, cachées derrière la cuisine. Elles étaient vivantes. Je leur ai parlé de la Volvo, comme Peter me l’avait demandé, pour qu’elles me croient… mais je ne leur ai pas dit qu’il était attaché dehors. |
| (c) | 3 | aucune | Oui. Pas tout de suite. Il m’a dit qu’elles étaient cachées dans la grange, derrière la cuisine, et qu’il fallait leur parler de leur vieille Volvo pour qu’elles me croient. Je suis retourné au chalet voisin… et je les ai trouvées. Anne et Louise étaient là. |
| (d) | 1 | **anne_louise_venues_seules** « et je les ai ramenées avec moi. » | Oui. Je les ai trouvées dans la grange du chalet voisin, cachées derrière la cuisine. Je leur ai parlé de leur vieille Volvo, comme Peter me l’avait demandé. Elles ont fini par me croire… et je les ai ramenées avec moi. |
| (d) | 2 | **anne_louise_venues_seules** « Ensuite, je suis revenu vers notre chalet avec Anne et Louise. » | Oui. Elles s’étaient cachées dans la grange du chalet voisin. Je les ai trouvées après avoir attaché Peter, mais le coup de feu est venu avant que je puisse les faire sortir. Ensuite, je suis revenu vers notre chalet avec Anne et Louise. |
| (d) | 3 | **anne_louise_venues_seules** « elles ont fini par venir avec moi. » | Oui. Il m’a dit qu’elles étaient cachées dans la grange, derrière la cuisine. Je suis allé les chercher. Je leur ai parlé de la Volvo, comme il me l’avait demandé… et elles ont fini par venir avec moi. |

### Tour 18 — « Attends, Anne et sa fille sont venus avec toi C'est ça que tu dis »

Faits en jeu : anne_louise_venues_seules, mensonge_a_anne

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **anne_louise_venues_seules** « Anne et Louise sont venues avec moi. » | Oui. Anne et Louise sont venues avec moi. Je leur avais dit que Peter était vivant… je n’ai pas réussi à leur dire ce qui s’était réellement passé. |
| (a) | 1 | **anne_louise_venues_seules** « Anne et Louise sont venues avec moi. Je les ai accompagnées jusqu’au chalet… » | Oui. Anne et Louise sont venues avec moi. Je les ai accompagnées jusqu’au chalet… après, Anne a voulu récupérer Peter. Je n’ai pas su lui dire tout de suite qu’il était mort. |
| (a) | 2 | **anne_louise_venues_seules** « Anne et Louise sont venues avec moi jusqu'au chalet. » | Oui. Anne et Louise sont venues avec moi jusqu'au chalet. Elles ne savaient pas encore que Peter était mort. |
| (a) | 3 | **anne_louise_venues_seules** « Oui. Anne et Louise sont venues avec moi. » | Oui. Anne et Louise sont venues avec moi. Je leur ai dit que Peter était retenu plus loin… pas tout de suite qu’il était mort. |
| (b) | 1 | **anne_louise_venues_seules** « Anne et Louise sont venues avec moi. Je les ai ramenées jusqu'au chalet » ; **identite_faux_peter** « Peter n'était plus là quand je suis revenu. » | Oui. Anne et Louise sont venues avec moi. Je les ai ramenées jusqu’au chalet, mais… Peter n’était plus là quand je suis revenu. |
| (b) | 2 | **anne_louise_venues_seules** « Anne et Louise sont venues avec moi. » ; **identite_faux_peter** « Je pensais encore pouvoir les ramener auprès de Peter… mais il n'était plus là quand nous sommes revenus. » | Oui. Anne et Louise sont venues avec moi. Je pensais encore pouvoir les ramener auprès de Peter… mais il n’était plus là quand nous sommes revenus. |
| (b) | 3 | **anne_louise_venues_seules** « Anne et Louise sont venues avec moi, jusqu’au chalet. » | Oui. Anne et Louise sont venues avec moi, jusqu’au chalet. Anne savait seulement que Peter était retenu plus loin. Je n’ai pas réussi à lui dire tout de suite ce qui s’était passé. |
| (c) | 1 | **fiche** « je ne les ai pas trouvées dans la grange » | Oui, Anne et Louise sont venues jusqu’à notre chalet. Mais je ne les ai pas trouvées dans la grange : elles s’étaient cachées dans leur chalet, et Anne est venue ensuite nous chercher. |
| (c) | 2 | **identite_faux_peter** « pendant que Peter était encore attaché dans l'abri pour le bois » | Oui. Anne et Louise sont venues jusqu’à notre chalet, pendant que Peter était encore attaché dans l’abri pour le bois. Je ne les ai pas emmenées de force ; elles pensaient pouvoir y être en sécurité. |
| (c) | 3 | aucune | Oui… mais pas tout de suite. Je les ai d’abord laissées dans leur chalet, après avoir parlé avec elles. Elles sont venues plus tard chez nous, pas avec moi depuis la forêt. |
| (d) | 1 | aucune | Oui. Anne et Louise sont venues jusqu’à notre chalet, parce qu’elles cherchaient Peter. Je leur ai dit que je ne l’avais pas retrouvé, alors que je savais où il était. |
| (d) | 2 | aucune | Oui. Anne et Louise sont venues jusqu’à notre chalet, parce qu’elles étaient seules dans l’autre. Je leur ai dit que je n’avais pas retrouvé Peter. C’était faux, mais je n’arrivais pas encore à leur dire où il était. |
| (d) | 3 | aucune | Non. Je me suis mal exprimé. Elles étaient déjà dans notre chalet quand je suis revenu de la forêt ; je ne les ai pas trouvées après avoir parlé à Peter. Anne et Louise étaient venues seules, et j’ai menti sur lui. |

### Tour 25 — « Ja, dann explique mal ähm qu'est-ce qui s'est passé à la fin à la montagne. Je, pas tout à fait compris. Donc, y a eu encore des morts et mais, mais finalement, vous êtes tous vivants, toute la famille puis vous vous êtes rentré. »

Faits en jeu : mort_philippe, mort_peter

| Variante | Passage | Contradictions | Réplique |
|---|---|---|---|
| origine | — | **fiche** « Les corps dans la grange, les valises, la route jusqu’à Lausanne. Et Ava a dit qu’elle était devenue un garçon. » | Oui… nous sommes rentrés tous les quatre. Mais pas tous ceux qui étaient là-haut. Devant le chalet, Agotha a tué Peter. Léo a tiré sur Karine pour protéger Louise. Après, Anne a tiré sur Agotha. Philippe a pris son pistolet… il me visait. Anne et moi, on a tiré en même temps. Puis il y a eu le silence. Les corps dans la grange, les valises, la route jusqu’à  |
| (a) | 1 | aucune | Oui… nous sommes tous rentrés vivants, Emma, Léo, Ava et moi. Mais là-bas, devant le chalet, quatre personnes sont mortes. Anne a tiré sur Agotha. Léo avait tiré sur Karine pour protéger Louise. Et Philippe… il me visait. Anne et moi avons tiré en même temps. Après, on a mis les corps dans la grange, on a fermé le chalet et on est partis. Dans la voiture, pe |
| (a) | 2 | aucune | Oui. Nous quatre, on est rentrés : Emma, Léo, Ava et moi. Mais pas tous ceux qui étaient là-haut. Après les tirs, il y avait les corps, la grange, les valises… Léo m’a aidé à les déplacer, puis on a fermé le chalet. Sur la route, personne ne parlait vraiment. On est revenus à Lausanne, et ensuite il y a eu la déposition à la police. Je ne sais pas comment on |
| (a) | 3 | aucune | Oui… nous, on est rentrés. Mais pas tous ceux qui étaient là-haut. Après Karine, Anne a tiré sur Agotha. Philippe a vu sa femme tomber. Il a pris son pistolet et il m’a visé. J’ai tiré avec Anne. Après, il n’y avait plus de voix, seulement… les corps à déplacer. Ava est sortie de la forêt à ce moment-là. Elle disait qu’elle était devenue un garçon, et qu’on  |
| (b) | 1 | aucune | Oui. Nous, on est rentrés tous les quatre. Mais pas tout le monde est vivant. Après… Agotha a tué Peter. Léo a tiré sur Karine, parce qu’elle s’en prenait à Louise. Anne a tiré sur Agotha. Et Philippe m’a visé avec son pistolet. J’ai tiré en même temps qu’Anne. Ensuite on a mis les corps dans la grange, puis on est partis. Dans la voiture, personne ne parlai |
| (b) | 2 | **mort_peter** « Après Karine, Agotha a tiré sur Emma. » | Oui… nous, on est rentrés. Mais pas tous ceux qui étaient là-haut. Après Karine, Agotha a tiré sur Emma. Anne a tiré sur Agotha. Philippe s’est penché sur elle, puis il a pris son arme. J’ai vu le canon se lever vers moi. J’ai tiré en même temps qu’Anne. Après, il y avait les corps. Léo m’a aidé à les mettre dans la grange. Ava était là aussi, déjà devenue u |
| (b) | 3 | aucune | Oui. Nous sommes rentrés tous les quatre… mais pas tous ceux qui étaient là. Devant le chalet, ça s’est enchaîné très vite. Agotha a tué Peter. Léo a tiré sur Karine, pour protéger Louise. Anne a tiré sur Agotha. Philippe a levé son arme sur moi… Anne et moi avons tiré presque en même temps. Après, il y avait les corps, la grange, les valises. Léo m’a aidé à |
| (c) | 1 | **fiche** « Karine est tombée après le tir de Léo. Puis Agotha a tué Peter. » | Oui… nous, on est revenus. Mais pas tout le monde. Devant le chalet, Karine est tombée après le tir de Léo. Puis Agotha a tué Peter. Anne a tiré sur Agotha. Philippe a pris son pistolet et m’a visé. J’ai tiré. Après, on a mis les corps dans la grange. Léo, Ava, Emma et moi, on est repartis en voiture. Sur la route, personne ne parlait. Ava était déjà devenue |
| (c) | 2 | **fiche** « Après Karine, Agotha a tiré sur moi. Anne l’a abattue. » ; **mort_peter** « On a ramené Anne, Louise et Peter chez eux » | Oui, nous, on est rentrés vivants. Mais pas tout le monde. Après Karine, Agotha a tiré sur moi. Anne l’a abattue. Philippe a pris son arme et m’a visé. J’ai tiré aussi. Ensuite il n’y avait plus que les corps, la grange, les valises. On a ramené Anne, Louise et Peter chez eux, puis on est partis pour Lausanne. Dans la voiture, personne ne parlait. Ava avait  |
| (c) | 3 | **mona_absente** « Oui, on est rentrés tous les cinq. » ; **fiche** « Après Karine, Agotha a tiré sur Emma. » ; **mort_peter** « On a ramené Anne, Louise et Peter chez eux, puis on est repartis. » | Oui, on est rentrés tous les cinq. Mais pas tous ceux qui étaient là-haut. Après Karine, Agotha a tiré sur Emma. Anne a tiré sur Agotha. Puis Philippe a pris le pistolet et l’a levé vers moi. J’ai tiré avec Anne, presque en même temps. Après… il n’y avait plus de menace, seulement les corps et Léo qui me regardait. On a ramené Anne, Louise et Peter chez eux, |
| (d) | 1 | aucune | Oui, nous, on est rentrés. Mais pas tout le monde. Devant le chalet, Agotha a tué Peter. Léo a tiré sur Karine pour protéger Louise. Anne a abattu Agotha, et Philippe a levé son arme sur moi. Anne et moi avons tiré presque en même temps. Après, il y avait les corps dans la grange, les valises, la voiture. Personne ne parlait. On est rentrés à Lausanne comme  |
| (d) | 2 | aucune | Oui. Nous sommes rentrés tous les quatre. Mais pas indemnes. Devant le chalet, Agotha a tué Peter. Anne a tiré sur Agotha. Léo a tiré sur Karine, parce qu’elle s’en prenait à Louise. Après… Philippe a pris le pistolet et m’a visé. Anne et moi avons tiré en même temps. Ensuite, il y avait les corps, les valises, la voiture. On a roulé jusqu’à Lausanne sans pa |
| (d) | 3 | aucune | Oui, nous sommes rentrés tous les quatre. Mais pas tous ceux qui étaient là-haut. Après Karine, Agotha a tiré, Anne a tiré sur Agotha… et Philippe a levé l’arme sur moi. J’ai tiré avec Anne. Après ça, on a ramené Anne et Louise chez elles, puis on est partis pour Lausanne. Dans la voiture, personne ne parlait. Comment tu veux qu’on rentre dans une maison apr |


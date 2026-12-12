# Cinématiques : description des souvenirs, brouillon à valider

Lot 2 du [plan cinématiques-souvenirs](../plan_cinematiques_souvenirs.md). Proposé par `openai/gpt-5.6-luna` le 2026-12-12
(code `6a3bc2ae+local`, 0.065 $) à partir du titre, du contexte, de la description IA, des retours
de testeurs et de la liste des souvenirs de Max et d'Emma (Base Caractères, lue par l'index, jamais modifiée).
**Rien n'est écrit dans Notion ni dans la base** : Ulrich ou Romed corrigent, puis reportent eux-mêmes dans « Vidéos AVA ».

## En bref

- 49 cinématiques ; 28 reliées à au moins un souvenir, 21 sans souvenir (ambiance abstraite) ;
  2 proposées « souvenir et ambiance ».
- 27 lignes portent au moins un ⚠ (à vérifier) ; 0 sans réponse du modèle.
- Le jour et le lieu ne sont jamais devinés : ils viennent du titre du souvenir choisi. Sans souvenir, ils restent vides.
- « À l'écran » : sûr seulement quand le titre nomme la personne ; **les images n'ont pas été regardées**.

## Comment reporter

1. **Timeline** (existe déjà) : une référence par ligne, par exemple `SOUVENIR MAX J-1.15`. C'est le champ le plus important.
2. Propriétés à créer une fois dans « Vidéos AVA », avec exactement ces noms :
   « Jour du film » (sélection : J-7, J-5, J-4, J-3, J-2, J-1, aujourd'hui) ; « Lieu » (sélection ou texte) ;
   « Ambiance » (case à cocher : la vidéo sert aussi d'échappée abstraite) ; « Émotions » et « À l'écran »
   (choix multiples, déjà proposées au lot 6). « Jour du film » peut rester vide quand la Timeline est remplie :
   le jeu prendra le jour du souvenir le plus ancien.
3. Une cinématique sans souvenir ni jour est une ambiance : ne rien cocher. « Ambiance » ne sert qu'aux vidéos
   qui montrent un moment précis **et** peuvent aussi servir d'échappée.
4. Synchroniser les vidéos dans l'admin. Le jour, le lieu et la case ne seront lus qu'après la migration et le
   redéploiement de `sync-notion` (accord d'Ulrich). La sélection des vidéos ne change pas avant le lot 3.

## Tableau

Ordre de l'histoire (J-5 = arrivée au chalet, J-1 = dernier jour), puis les ambiances. ⚠ = à vérifier.
Dernière colonne libre pour la correction.

| # | Cinématique | Personnages | Souvenirs (Timeline) | Jour | Lieu | À l'écran | Émotions | Aussi ambiance | Correction |
|---|---|---|---|---|---|---|---|---|---|
| 1 | [AVA sous la neige regarde vers le haut](https://app.notion.com/p/42462322e595810e941dee72296b2e91) | Ava | emma:J-5.10<br>max:J-5.08 ⚠ | J-5 ⚠ | devant le chalet ⚠ | Ava, Emma ⚠ | inquiétude, tendresse | non | |
| 2 | [Emma regard feu avec Max](https://app.notion.com/p/40b62322e5958001a228d314adefd698) | Max, Emma | emma:J-5.21<br>max:J-5.19 ⚠ | J-5 ⚠ | salon du chalet ⚠ | Max, Emma | tendresse, inquiétude | non | |
| 3 | [La biche sort du bois](https://app.notion.com/p/42462322e59581c99b37c426fba2e04d) | Tous | emma:J-5.10<br>max:J-5.08<br>emma:J-1.15<br>max:J-1.16 ⚠ | J-5 ⚠ | devant le chalet ⚠ | animal | tristesse, inquiétude | oui ⚠ | |
| 4 | [Max dehors la nuit dans la neige](https://app.notion.com/p/42462322e5958159bef2ee476b46317c) | Max | max:J-5.06<br>max:J-5.07 | J-5 | route de montagne | Max, autre personne ⚠ | inquiétude, peur, sidération | non | |
| 5 | [Max et ke pompiste](https://app.notion.com/p/42462322e5958189953be69fcd9f4b73) | Max | max:J-5.03 | J-5 | station-service | Max, autre personne ⚠ | méfiance, inquiétude | non | |
| 6 | [test slowly-turning-on-himself](https://app.notion.com/p/3c362322e59580c6a299fdb7e31eab63) | Max | max:J-5.17 ⚠ | J-5 ⚠ | devant le chalet ⚠ | Max, animal ⚠ | inquiétude, désarroi, solitude | non | |
| 7 | [Max avec la voiture qui s'ouvre](https://app.notion.com/p/42462322e595817aade4d3ba13be8507) | Max | max:J-4.10 ⚠ | J-4 ⚠ | dans la vieille voiture ⚠ | Max, animal ⚠ | inquiétude, méfiance | non | |
| 8 | [Max lampe perdu dans la neige](https://app.notion.com/p/40b62322e59580c0869cd4b7e586b299) | Max | max:J-4.18 ⚠ | J-4 ⚠ | chambre des parents du chalet ⚠ | Max | inquiétude, méfiance | oui ⚠ | |
| 9 | [Max lampe perdu dans la neige 4](https://app.notion.com/p/42462322e59581afa427f9f0beffff4b) | Max | max:J-4.18 | J-4 | chambre des parents du chalet | Max | inquiétude, méfiance | non | |
| 10 | [transformation in smartphone](https://app.notion.com/p/42462322e5958143a2bac7e626fa1f14) | Max | max:J-4.07 ⚠ | J-4 ⚠ | cuisine du chalet ⚠ | Emma ⚠ | tristesse, inquiétude | non | |
| 11 | [transformation in smartphone](https://app.notion.com/p/42462322e59581d18dace4dbb56ec91d) | Max | max:J-4.07 ⚠ | J-4 ⚠ | cuisine du chalet ⚠ | Emma, Mona, Léo ⚠ | tristesse, inquiétude | non | |
| 12 | [Emma cherche reception avec brouillard](https://app.notion.com/p/40b62322e595803dbfcfdf267364cea4) | Emma | emma:J-3.01 ⚠ | J-3 ⚠ | forêt près du chalet ⚠ | Emma, Ava ⚠ | inquiétude, tristesse | non | |
| 13 | [Emma cherche reception avec son smartphone](https://app.notion.com/p/42462322e595812d9942ebf533c19085) | Emma | emma:J-3.01 ⚠ | J-3 ⚠ | forêt près du chalet ⚠ | Emma | inquiétude, tristesse, solitude | non | |
| 14 | [Leo dans la forêt regarde](https://app.notion.com/p/42462322e595811ebe98eea94056f27c) | Léo | emma:J-3.01<br>max:J-3.05<br>max:J-3.11 ⚠ | J-3 ⚠ | forêt près du chalet ⚠ | Léo | inquiétude, méfiance | non | |
| 15 | [Max court](https://app.notion.com/p/42462322e595814cb13cd0bbc2bcecd1) | Max | max:J-3.05<br>max:J-3.10<br>max:J-3.11 ⚠ | J-3 ⚠ | forêt et chalet voisin ⚠ | Max, animal ⚠ | peur, inquiétude, culpabilité | non | |
| 16 | [Max et Emma face à face tension](https://app.notion.com/p/40b62322e59580bbbe0ecef8bba8ee6d) | Max, Emma | emma:J-3.04<br>max:J-3.03 | J-3 | devant le chalet | Max, Emma | inquiétude, colère, méfiance | non | |
| 17 | [Max hésite avec son fusil](https://app.notion.com/p/3c362322e59580ed9bbdfd02d39b1819) | Max | max:J-3.05 ⚠ | J-3 ⚠ | forêt et chalet voisin ⚠ | Max | inquiétude, méfiance | non | |
| 18 | [Max pense avec Emma](https://app.notion.com/p/40b62322e5958038b6c8ecaf1e570adb) | Max, Emma | emma:J-3.06<br>max:J-3.24<br>max:J-3.26 ⚠ | J-3 ⚠ | salon du chalet ⚠ | Max, Emma | inquiétude, méfiance, culpabilité | non | |
| 19 | [Max perdu devant le mort](https://app.notion.com/p/42462322e59581a7b520c5326d96e786) | Max | max:J-3.16 ⚠ | J-3 ⚠ | abri pour bois ⚠ | Max, autre personne ⚠ | sidération, culpabilité, désarroi | non | |
| 20 | [Max regarde le mort](https://app.notion.com/p/42462322e59581c5a12eef8cb070f517) | Max | max:J-3.16 ⚠ | J-3 ⚠ | abri pour bois ⚠ | Max, autre personne ⚠ | culpabilité, sidération, tristesse | non | |
| 21 | [Max, Emma et Leo figés avec coup de feu](https://app.notion.com/p/42462322e595816c8755f195a0ff4210) | Max | emma:J-3.09<br>max:J-3.07 ⚠ | J-3 ⚠ | devant le chalet ⚠ | Max, Emma, Léo, autre personne ⚠ | honte, inquiétude, colère | non | |
| 22 | [Ava dans les bras de Emma](https://app.notion.com/p/40b62322e59580f9b5bbc177ffbda6f9) | Emma, Ava | emma:J-1.14 | J-1 | devant le chalet | Emma, Ava | inquiétude, sidération, tendresse | non | |
| 23 | [Devant la tombe, il neige](https://app.notion.com/p/42462322e5958111b70ee8169069ac92) | Max | max:J-1.03<br>max:J-1.05 ⚠ | J-1 ⚠ | forêt ⚠ | Max, Emma, autre personne ⚠ | tristesse, culpabilité, sidération | non | |
| 24 | [Du sang dans la main](https://app.notion.com/p/42462322e595811f94bac0baf28e63fd) | Tous | emma:J-1.02<br>max:J-1.06 ⚠ | J-1 ⚠ | salon du chalet et devant le chalet ⚠ | Emma ⚠ | inquiétude, sidération | non | |
| 25 | [Emma sous la menace de Max](https://app.notion.com/p/42462322e5958123ab9cdbf896190a72) | Emma | emma:J-1.03<br>max:J-1.06 | J-1 | devant le chalet | Max, Emma | peur, sidération, désarroi | non | |
| 26 | [Max s'effondre fin du film](https://app.notion.com/p/40b62322e595805c8a94dff653d8c71a) | Max | max:J-1.14<br>max:J-1.15 ⚠ | J-1 ⚠ | devant le chalet ⚠ | Max | désarroi, culpabilité, sidération | non | |
| 27 | [Max, Emma et Leo suspendus, tension](https://app.notion.com/p/40b62322e59580659850d7099af5b5bf) | Max, Emma, Léo | emma:J-1.11<br>max:J-1.11 ⚠ | J-1 ⚠ | devant le chalet ⚠ | Max, Emma, Léo | inquiétude, sidération | non | |
| 28 | [AVA attend les cheveux dans le vent](https://app.notion.com/p/42462322e59581b4be96c960b31cd831) | Ava | — | — | — | Ava | tristesse, solitude | (ambiance) | |
| 29 | [Ava regarde dans caméra](https://app.notion.com/p/42462322e595811ebb64db0320674f0c) | Ava | — | — | — | Ava | inquiétude, sidération | (ambiance) | |
| 30 | [Biche arrive](https://app.notion.com/p/42462322e59581789cd7c5b823e63647) | Tous | — | — | — | animal | apaisement, solitude | (ambiance) | |
| 31 | [Emma a peur](https://app.notion.com/p/42462322e59581e18113f894f995885d) | Emma | — | — | — | Emma | peur, sidération | (ambiance) | |
| 32 | [Emma dans la neige](https://app.notion.com/p/42462322e5958120a881e5d9d443289c) | Emma | — | — | — | Emma | inquiétude, solitude | (ambiance) | |
| 33 | [Emma pense avec fumée](https://app.notion.com/p/42462322e5958140a413cdf00ed32860) | Emma | — | — | — | Emma | tristesse, solitude | (ambiance) | |
| 34 | [Emma pense avec fumée regard caméra](https://app.notion.com/p/40b62322e59580728d27c71d0a3666d7) | Emma | — | — | — | Emma | désarroi, solitude | (ambiance) | |
| 35 | [Emma sort de la famille](https://app.notion.com/p/42462322e59581578201c977eda43628) | Emma | — | — | — | Emma, Max, Léo, Ava ⚠ | tristesse, désarroi, tendresse | (ambiance) | |
| 36 | [Jeune fille figée](https://app.notion.com/p/42462322e59581d4a229df8ddba88356) | Tous | — | — | — | Emma, Max ⚠ | sidération, inquiétude | (ambiance) | |
| 37 | [La biche parle](https://app.notion.com/p/42462322e59581579fa7d145bc04a474) | Tous | — | — | — | animal | apaisement | (ambiance) | |
| 38 | [Leo regarde video smartphone](https://app.notion.com/p/42462322e5958130bc6dfd2aa0213f1d) | Léo | — | — | — | Léo | inquiétude, solitude | (ambiance) | |
| 39 | [Max avec son fusil](https://app.notion.com/p/42462322e5958113a907ca65b9c0fd04) | Max | — | — | — | Max | inquiétude, méfiance | (ambiance) | |
| 40 | [Max couché pense](https://app.notion.com/p/42462322e59581e0a990ef5ca419d542) | Max | — | — | — | Max | solitude, tristesse, inquiétude | (ambiance) | |
| 41 | [Max dans le noir pense et fumée](https://app.notion.com/p/42462322e5958123a281f04f1e507f10) | Max | — | — | — | Max | tristesse, culpabilité, solitude | (ambiance) | |
| 42 | [Max et Emma dans la nature](https://app.notion.com/p/40b62322e59580a59e5ffbfe3253ed16) | Max, Emma | — | — | — | Max, Emma | inquiétude, méfiance | (ambiance) | |
| 43 | [Max et Emma lueur de bougie](https://app.notion.com/p/42462322e59581ac85d7ed93381a9b05) | Max | emma:permanent.06<br>max:permanent.06 ⚠ | — | — | Max, Emma | tendresse, apaisement | non | |
| 44 | [Max et Leo sous la neige](https://app.notion.com/p/42462322e595815290afd1a01982977a) | Max | — | — | — | Max, Léo | inquiétude | (ambiance) | |
| 45 | [Max marche la nuit avec lampe de poche](https://app.notion.com/p/42462322e595815f87ccc50133835e06) | Max | — | — | — | Max | peur, inquiétude | (ambiance) | |
| 46 | [Max perdu dans ses pensees feu de cheminee](https://app.notion.com/p/3c362322e59580208adaed9e1b7734d3) | Max | — | — | — | Max | solitude, tristesse | (ambiance) | |
| 47 | [Max perdu dans ses pensees feu de cheminée](https://app.notion.com/p/42462322e59581a7a3c8ea3908bea3a0) | Max | — | — | — | Max | tristesse, solitude, inquiétude | (ambiance) | |
| 48 | [Max pris dans le brouillard](https://app.notion.com/p/40b62322e5958090acc3dffcce89280f) | Max | — | — | — | Max | inquiétude, désarroi | (ambiance) | |
| 49 | [Max sort le regard du groupe familial](https://app.notion.com/p/42462322e59581c19620f4da1b3bd23c) | Max | — | — | — | Max, Emma, Mona ⚠ | solitude, tristesse | (ambiance) | |

## Détail : souvenirs proposés et points à vérifier

**1. AVA sous la neige regarde vers le haut** — souvenir
- Pourquoi : La neige, Ava et la main adulte sur son épaule évoquent l'arrivée au chalet sous la neige, mais le regard vers le haut n'est pas décrit dans le souvenir. (source : description IA, à vérifier)
- `emma:J-5.10` : Arrivée sous la neige, et le chevreuil qui agonise
- `max:J-5.08` : Arrivée sous la neige, et le chevreuil qui agonise
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : description IA)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-5.10)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : Emma (images non regardées) (titre, plus description IA)

**2. Emma regard feu avec Max** — souvenir
- Pourquoi : Le titre et la description montrent Emma et Max ensemble près d'un feu, ce qui correspond au premier repas devant la cheminée. (source : titre, sûr)
- `emma:J-5.21` : Le premier repas devant la cheminée
- `max:J-5.19` : Le premier repas devant la cheminée
- ⚠ Souvenirs : 3 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-5.21)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)

**3. La biche sort du bois** — souvenir et ambiance
- Pourquoi : La biche ou le chevreuil renvoie clairement aux deux scènes où cet animal apparaît, mais la prairie et la route ne permettent pas de distinguer laquelle. (source : titre, à vérifier)
- `emma:J-5.10` : Arrivée sous la neige, et le chevreuil qui agonise
- `max:J-5.08` : Arrivée sous la neige, et le chevreuil qui agonise
- `emma:J-1.15` : Le chevreuil et la barre de céréales d'Ava
- `max:J-1.16` : Le chevreuil et la barre de céréales d'Ava
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : plusieurs jours : J-5, J-1 ; le plus ancien est proposé, les autres sont des récits de ce moment (jour du souvenir emma:J-5.10)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ Ambiance : souvenir et ambiance : à confirmer (modèle)

**4. Max dehors la nuit dans la neige** — souvenir
- Pourquoi : Le titre montre Max dehors la nuit dans la neige, tandis que les phares et l'homme correspondent à la scène de la route de montagne. (source : titre, sûr)
- `max:J-5.06` : Le changement de roue sous la pluie, la radio, un homme dans les phares
- `max:J-5.07` : L'homme à la casquette : « roulez du côté gauche »
- ⚠ À l'écran : ajouté d'après la description IA : autre personne (images non regardées) (titre, plus description IA)

**5. Max et ke pompiste** — souvenir
- Pourquoi : Le titre mentionne Max et le pompiste, et la description montre un homme derrière une vitre avec une personne floue assise. (source : titre, sûr)
- `max:J-5.03` : La pompiste, et l'homme à la mitraillette derrière la vitre
- ⚠ À l'écran : ajouté d'après la description IA : autre personne (images non regardées) (titre, plus description IA)

**6. test slowly-turning-on-himself** — souvenir
- Pourquoi : Max cherche seul dehors sous la neige avec une lanterne, ce qui correspond au moment où le chevreuil a disparu devant le chalet. (source : contexte, à vérifier)
- `max:J-5.17` : Dehors, le chevreuil a disparu
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : contexte)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-5.17)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : Max, animal (images non regardées) (description IA)

**7. Max avec la voiture qui s'ouvre** — souvenir
- Pourquoi : Le retour mentionne explicitement le thermos trouvé dans la vieille voiture, et l'image montre Max près du van dont la porte s'ouvre. (source : retour de testeur, sûr)
- `max:J-4.10` : Le thermos encore chaud sous le siège : tu décides de ne rien dire à Emma
- ⚠ Souvenirs : 1 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : retour de testeur)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-4.10)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : animal (images non regardées) (titre, plus description IA)

**8. Max lampe perdu dans la neige** — souvenir et ambiance
- Pourquoi : Max cherche dehors dans la neige avec une lanterne et un couteau, ce qui rappelle sa sortie après le signalement de Léo, mais le contexte précise que la recherche peut être mentale. (source : contexte, à vérifier)
- `max:J-4.18` : Léo a vu quelqu'un dehors : tu sors avec un couteau
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : contexte)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-4.18)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ Ambiance : souvenir et ambiance : à confirmer (modèle)

**9. Max lampe perdu dans la neige 4** — souvenir
- Pourquoi : Max sort de nuit dans la neige avec une lanterne et un couteau, comme lorsqu'il sort après que Léo a vu quelqu'un dehors. (source : titre, sûr)
- `max:J-4.18` : Léo a vu quelqu'un dehors : tu sors avec un couteau

**10. transformation in smartphone** — souvenir
- Pourquoi : Le titre et la description montrent une personne qui fait défiler des photos de visages sur un smartphone, ce qui correspond le plus directement à la photo de Mona sur le téléphone d'Emma. (source : titre, à vérifier)
- `max:J-4.07` : La photo de Mona sur le téléphone d'Emma
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-4.07)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : Emma (images non regardées) (description IA)

**11. transformation in smartphone** — souvenir
- Pourquoi : La vidéo montre un téléphone affichant successivement le portrait d’une femme puis celui d’un jeune homme, ce qui évoque la photo de Mona sur le téléphone d’Emma, mais le jeune homme n’est pas clairement identifié. (source : description IA, à vérifier)
- `max:J-4.07` : La photo de Mona sur le téléphone d'Emma
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : description IA)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-4.07)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : Emma, Mona, Léo (images non regardées) (description IA)

**12. Emma cherche reception avec brouillard** — souvenir
- Pourquoi : Le titre, le contexte et le retour décrivent Emma cherchant du réseau dans la forêt pour appeler Mona. (source : retour de testeur, sûr)
- `emma:J-3.01` : Dans la forêt avec Ava : pas de réseau, et « Mona adore être un garçon »
- ⚠ Souvenirs : 1 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : retour de testeur)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-3.01)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : Ava (images non regardées) (titre, plus description IA)

**13. Emma cherche reception avec son smartphone** — souvenir
- Pourquoi : Le retour situe clairement Emma au chalet, tentant d'appeler Mona sans réseau, et l'image la montre avec son téléphone dans une forêt. (source : retour de testeur, sûr)
- `emma:J-3.01` : Dans la forêt avec Ava : pas de réseau, et « Mona adore être un garçon »
- ⚠ Souvenirs : 1 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : retour de testeur)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-3.01)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)

**14. Leo dans la forêt regarde** — souvenir
- Pourquoi : Le titre désigne Léo dans une forêt, mais la description ne permet pas d'identifier avec certitude l'action ni le moment exact. (source : titre, à vérifier)
- `emma:J-3.01` : Dans la forêt avec Ava : pas de réseau, et « Mona adore être un garçon »
- `max:J-3.05` : À travers la forêt, jusqu'au chalet voisin
- `max:J-3.11` : Dans la forêt, l'homme parle de sa famille
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-3.01)
- ⚠ Lieu : plusieurs lieux : forêt près du chalet, forêt et chalet voisin, forêt (lieu du souvenir)

**15. Max court** — souvenir
- Pourquoi : Max court en forêt avec un fusil, ce qui évoque sa traversée de la forêt et l'homme qu'il y emmène. (source : titre, à vérifier)
- `max:J-3.05` : À travers la forêt, jusqu'au chalet voisin
- `max:J-3.10` : Tu ligotes l'homme et tu l'emmènes en forêt
- `max:J-3.11` : Dans la forêt, l'homme parle de sa famille
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-3.05)
- ⚠ Lieu : plusieurs lieux : forêt et chalet voisin, devant le chalet, forêt (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : animal (images non regardées) (titre, plus description IA)

**16. Max et Emma face à face tension** — souvenir
- Pourquoi : Le titre et le contexte montrent clairement Max et Emma face à face dehors, dans la confrontation silencieuse de J-3. (source : titre, sûr)
- `emma:J-3.04` : Ce que tu ne supportais pas : décidée pour toi plutôt qu'avec toi
- `max:J-3.03` : « Tu deviens comme ton père »

**17. Max hésite avec son fusil** — souvenir
- Pourquoi : Max marche en forêt avec un fusil, mais le dépôt puis la reprise de l'arme ne correspondent clairement à aucun souvenir précis. (source : titre, à vérifier)
- `max:J-3.05` : À travers la forêt, jusqu'au chalet voisin
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-3.05)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)

**18. Max pense avec Emma** — souvenir
- Pourquoi : Le retour évoque le fusil, les secrets de Max et la confiance d’Emma, tandis que le titre et l’image montrent les deux personnages pensifs ensemble. (source : retour de testeur, à vérifier)
- `emma:J-3.06` : Dans le chalet, chacun dans sa bulle, et les photos de Mona
- `max:J-3.24` : Sur le canapé, la photo de Mona sur le téléphone d'Emma
- `max:J-3.26` : Ta mauvaise conscience, et ce que tu dis à Philippe de Mona
- ⚠ Souvenirs : 1 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : retour de testeur)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-3.06)
- ⚠ Lieu : plusieurs lieux : salon du chalet, cuisine du chalet (lieu du souvenir)

**19. Max perdu devant le mort** — souvenir
- Pourquoi : Le retour décrit explicitement l'abri effondré et le corps découvert par Max, comme dans le souvenir J-3.16. (source : retour de testeur, sûr)
- `max:J-3.16` : L'abri s'est effondré : l'homme est mort
- ⚠ Souvenirs : 1 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : retour de testeur)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-3.16)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : autre personne (images non regardées) (titre, plus description IA)

**20. Max regarde le mort** — souvenir
- Pourquoi : Le retour décrit Max découvrant sous l'abri le corps de l'homme mort après l'effondrement. (source : retour de testeur, sûr)
- `max:J-3.16` : L'abri s'est effondré : l'homme est mort
- ⚠ Souvenirs : 3 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : retour de testeur)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-3.16)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : autre personne (images non regardées) (titre, plus description IA)

**21. Max, Emma et Leo figés avec coup de feu** — souvenir
- Pourquoi : Le titre et les retours montrent Max, Emma et Léo figés autour du fusil, au moment où Léo désarme Max et où Emma est menacée. (source : titre, sûr)
- `emma:J-3.09` : Léo te met le fusil dans les mains, et tu cries sur Ava
- `max:J-3.07` : Emma tient un fusil sur un homme à genoux
- ⚠ Souvenirs : 2 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-3.09)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : autre personne (images non regardées) (titre, plus description IA)

**22. Ava dans les bras de Emma** — souvenir
- Pourquoi : Le titre et le contexte décrivent explicitement Emma prenant Ava dans ses bras au moment où elle se fait contaminer. (source : contexte, sûr)
- `emma:J-1.14` : Léo prend le fusil à Max, et tu prends Ava (déjà garçon) dans tes bras et te contamines également

**23. Devant la tombe, il neige** — souvenir
- Pourquoi : Le titre indique une tombe sous la neige, mais la description montre seulement trois personnes accroupies en forêt, sans tombe clairement visible. (source : titre, à vérifier)
- `max:J-1.03` : Le gouffre : un emballage rouge dans ta poche
- `max:J-1.05` : Anne a touché le corps, et l'emballage rouge dans ta poche
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : titre)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-1.03)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : Max, Emma, autre personne (images non regardées) (description IA)

**24. Du sang dans la main** — souvenir
- Pourquoi : Emma regarde une main ensanglantée devant des arbres et une barrière, ce qui évoque une blessure lors de l'affrontement avec Agotha, sans correspondance parfaitement certaine. (source : description IA, à vérifier)
- `emma:J-1.02` : Agotha te saute dessus : coups, nez qui saigne, tu lui rends la clé
- `max:J-1.06` : Devant le chalet : Agotha pointe un pistolet sur Emma
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : description IA)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-1.02)
- ⚠ Lieu : plusieurs lieux : salon du chalet et devant le chalet, devant le chalet (lieu du souvenir)
- ⚠ À l'écran : ajouté d'après la description IA : Emma (images non regardées) (description IA)

**25. Emma sous la menace de Max** — souvenir
- Pourquoi : Le titre et l'image montrent Emma sous la menace d'une arme tenue par Max. (source : titre, sûr)
- `emma:J-1.03` : Agotha te tient en joue, Philippe ouvre la grange : « Tu peux sortir, Karine »
- `max:J-1.06` : Devant le chalet : Agotha pointe un pistolet sur Emma

**26. Max s'effondre fin du film** — souvenir
- Pourquoi : Le retour relie explicitement l'effondrement de Max au moment où Léo lui prend le fusil et où il comprend ce qu'il fait à Emma et Ava. (source : retour de testeur, sûr)
- `max:J-1.14` : Léo te prend le fusil
- `max:J-1.15` : Ava, déjà garçon, était en train de contaminer Emma : vous seriez une famille de mecs
- ⚠ Souvenirs : 1 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : retour de testeur)
- ⚠ Jour : suit le souvenir (jour du souvenir max:J-1.14)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)

**27. Max, Emma et Leo suspendus, tension** — souvenir
- Pourquoi : Le contexte et le retour décrivent Ava devenue un garçon, tandis que Max, Emma et Léo restent suspendus et inquiets devant le chalet. (source : contexte, sûr)
- `emma:J-1.11` : Les boîtes de conserve, et Ava annonce qu'elle est devenue un garçon
- `max:J-1.11` : Les boîtes de conserve, et Ava annonce qu'elle est devenue un garçon
- ⚠ Souvenirs : 1 retour(s) de testeur sur cette vidéo : relire avec eux (souvenir du personnage, choisi d'après : contexte)
- ⚠ Jour : suit le souvenir (jour du souvenir emma:J-1.11)
- ⚠ Lieu : suit le souvenir (lieu du souvenir)

**28. AVA attend les cheveux dans le vent** — ambiance
- Pourquoi : Le titre montre Ava qui attend, sans action ni lieu permettant d'identifier un souvenir précis. (source : titre, à vérifier)

**29. Ava regarde dans caméra** — ambiance
- Pourquoi : Le titre et la description montrent Ava en gros plan, mais aucune action ni scène précise d'un souvenir n'est identifiable. (source : titre, à vérifier)

**30. Biche arrive** — ambiance
- Pourquoi : La vidéo montre uniquement une biche dans un pré, sans action ni lieu correspondant clairement à un souvenir précis. (source : titre, sûr)

**31. Emma a peur** — ambiance
- Pourquoi : Le titre et le visage effrayé d'Emma indiquent une peur, mais aucun lieu ni moment précis ne permet de rattacher la vidéo à un souvenir. (source : titre, à vérifier)

**32. Emma dans la neige** — ambiance
- Pourquoi : Le titre montre Emma, mais la pluie et la neige ne correspondent clairement à aucune action précise de la liste. (source : titre, à vérifier)

**33. Emma pense avec fumée** — ambiance
- Pourquoi : Le titre montre Emma dans une réflexion abstraite avec de la fumée, sans action ni moment précis d'un souvenir. (source : titre, à vérifier)

**34. Emma pense avec fumée regard caméra** — ambiance
- Pourquoi : Emma est seule, pensive et perdue dans ses pensées, sans action ni lieu précis permettant d'identifier un souvenir. (source : contexte, sûr)

**35. Emma sort de la famille** — ambiance
- Pourquoi : Le titre évoque la sortie d'Emma de la famille, tandis que l'étreinte familiale semble surtout une image onirique sans moment précis identifiable. (source : titre, à vérifier)
- ⚠ À l'écran : ajouté d'après la description IA : Max, Léo, Ava (images non regardées) (titre, plus description IA)

**36. Jeune fille figée** — ambiance
- Pourquoi : La jeune femme figée et le jeune homme dans un paysage verdoyant évoquent une échappée onirique sans action ni moment clairement identifiables. (source : description IA, à vérifier)
- ⚠ À l'écran : ajouté d'après la description IA : Emma, Max (images non regardées) (description IA)

**37. La biche parle** — ambiance
- Pourquoi : Le gros plan d'une tête de faon empaillée aux yeux clignotants est une image onirique sans action datée ni lieu identifiable. (source : description IA, sûr)

**38. Leo regarde video smartphone** — ambiance
- Pourquoi : Le titre montre Léo regardant une vidéo sur son smartphone, sans action ni lieu correspondant clairement à un souvenir précis. (source : titre, à vérifier)

**39. Max avec son fusil** — ambiance
- Pourquoi : Le titre et la description montrent Max avec un fusil, mais aucun lieu ni événement précis ne permet d'identifier un souvenir unique. (source : titre, à vérifier)

**40. Max couché pense** — ambiance
- Pourquoi : Le titre indique Max pensif, tandis que l'arrière-plan sombre et flou ne montre aucun lieu ni action datée. (source : titre, sûr)

**41. Max dans le noir pense et fumée** — ambiance
- Pourquoi : Le titre montre Max seul, dans le noir, pensif et fumant, sans action ni lieu correspondant clairement à un souvenir précis. (source : titre, à vérifier)

**42. Max et Emma dans la nature** — ambiance
- Pourquoi : Le brouillard menaçant montre Max et Emma dans la nature, mais aucun souvenir ne correspond clairement à cette action précise. (source : contexte, à vérifier)

**43. Max et Emma lueur de bougie** — souvenir
- Pourquoi : Le titre montre Max et Emma ensemble à la lueur d'une bougie, sans correspondre clairement à une scène datée. (source : titre, à vérifier)
- `emma:permanent.06` : Ta rencontre avec Max
- `max:permanent.06` : Ta rencontre avec Emma
- ⚠ Souvenirs : lien incertain (souvenir du personnage, choisi d'après : titre)

**44. Max et Leo sous la neige** — ambiance
- Pourquoi : Le titre montre Max et Léo sous la neige, mais la description indique seulement deux hommes sous la pluie et ne permet pas d'identifier un souvenir précis. (source : titre, à vérifier)

**45. Max marche la nuit avec lampe de poche** — ambiance
- Pourquoi : La vidéo montre Max seul dans la nuit avec une lampe et de la fumée, sans action ni lieu correspondant clairement à un souvenir précis. (source : titre, à vérifier)

**46. Max perdu dans ses pensees feu de cheminee** — ambiance
- Pourquoi : Max est seul, pensif devant la cheminée, sans action ni moment précis correspondant à un souvenir. (source : contexte, sûr)

**47. Max perdu dans ses pensees feu de cheminée** — ambiance
- Pourquoi : Le titre et le visage pensif de Max n'ancrent pas la vidéo dans un souvenir précis ; elle peut servir d'échappée abstraite. (source : titre, à vérifier)

**48. Max pris dans le brouillard** — ambiance
- Pourquoi : Le titre et le contexte décrivent Max enveloppé par un brouillard intense, sans correspondance avec un souvenir précis de la liste. (source : titre, sûr)

**49. Max sort le regard du groupe familial** — ambiance
- Pourquoi : Le titre montre Max qui détourne le regard du groupe familial ; l'étreinte évoque la famille, sans correspondre clairement à un souvenir daté. (source : titre, à vérifier)
- ⚠ À l'écran : ajouté d'après la description IA : Emma, Mona (images non regardées) (titre, plus description IA)

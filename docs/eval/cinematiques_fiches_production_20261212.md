# Cinématiques : fiches de production « Refaire » et « Créer » (12 décembre 2026, lot 6)

Préparé pour la [centrale de production](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f), dont la
structure n'est pas décidée (tâche « Cadrer une centrale de production », à faire). Rien n'est écrit dans Notion :
**une fiche = une future ligne de la centrale**, au format le plus simple à reporter (titre, puis champs fixes).
Plan : [plan_cinematiques_souvenirs.md](../plan_cinematiques_souvenirs.md).

Sources lues le 12 décembre, en lecture seule : `cinematic_feedback` (31 lignes, toutes en direct, aucun choix
enregistré depuis la page Retours), `experience_events` (journal des tours, souvenirs donnés au personnage),
`video_triggers` (49 cinématiques, 37 extraits), timeline de Max (`character_prompts`), page Retours
(`cinematicFeedbackActions.ts`, `cinematicMissedExplanation.ts`). Les images n'ont pas été regardées.

## 1. L'appel après publication du lot 5

**Version publiée** : `b149abfc` (lot 5) sur ava-proto1.lovable.app ; le journal de l'appel porte `bufferedAheadS`,
qui n'existe que depuis le lot 5 : la correction du lecteur était bien en jeu.

**Appel d'Ulrich, 12 décembre 21 h 51** (sandbox-ulrich, session `ab50af53`, Max, 9 tours, raccroché après 5 min ;
`MEMORY_LINK`, `PRELOAD`, `RECOUNT_SPACING` allumés, écart habituel 1 tour, écart pendant un récit 2) :

| Tour | Ce que dit Max (début) | Cinématique choisie | Résultat |
|---|---|---|---|
| 1 | — | — | avant le premier tour permis |
| 2 | « chaque pièce me rappelle… » | Max perdu dans ses pensées, feu de cheminée | **montrée**, 1,5 s après le choix |
| 3 | — | — | sélecteur : lien trop faible |
| 4 | « Mona… dans un camp » (J-1.20) | transformation in smartphone | **perdue** : rien reçu (`bufferedAheadS` 0), non préparée |
| 5 | « Philippe, hier, devant le chalet » (J-1.10) | Max perdu devant le mort | **perdue** : réserve pleine (`bufferedAheadS` 4) mais l'image n'a pas démarré |
| 6 | « j'ai pointé l'arme sur Emma puis sur Ava » (J-1.13) | Max, Emma et Leo figés avec coup de feu | **montrée**, 1,5 s, préparée ; note 5 |
| 7 | l'abri effondré, le corps (J-3.16) | Max regarde le mort | **montrée**, 1,7 s, préparée ; note 5 |
| 8 | Anne touche le corps : « c'était Lise » (J-3.11) | Devant la tombe, il neige | **montrée**, 1,2 s, préparée ; note 5 |
| 9 | « je ne sais pas comment je peux encore être son père » | Max dans le noir pense et fumée (ambiance) | **montrée**, 1,2 s, préparée ; note 5 |

**7 choix, 5 montrés, 2 perdus** (appel de 19 h 31, avant la correction : 7 choix, 2 montrés, 5 perdus). Les
5 montrées partent entre 1,2 et 1,7 s après le choix ; 4 notes, toutes 5 ; aucun « il en manque une ».

Les deux pertes restantes ne se ressemblent pas :
- tour 4, **réseau** : vidéo jamais demandée, rien reçu en 2,5 s ;
- tour 5, **lecteur** : 4 s d'image en réserve, et pourtant pas d'image au délai. Le départ 0,7 s avant le délai n'a
  pas suffi ou n'a pas eu lieu. Cas unique, cause non établie (à lire dans `GumletVideoPlayer` si cela se répète).
  Le choix lui-même était discutable : « Philippe meurt » (J-1.10) n'a pas de cinématique, le sélecteur a pris
  « Max perdu devant le mort » (J-3.16) ; voir fiche C4.

**Écart pendant un récit** : la règle est en jeu (`recountSpacing` dans chaque ligne du journal) mais l'écart habituel
de sandbox-ulrich est déjà de 1 tour, donc elle ne raccourcit rien ici. Réglages : `RECOUNT_SPACING` allumé sur
sandbox-ulrich, sandbox-romed (écart 2 → 2 pendant un récit) et sandbox-benoit (écart 2 → 1) ; prod et
sandbox-julien inchangés (écart 3, aucun réglage des lots 3 à 5).

**Retours depuis le lot 5** : 4 notes de 5 dans cet appel (fusil, mort sous l'abri, tombe de Lise, Max dans le
noir), aucun commentaire, aucun moment manqué. Aucun choix d'action n'a encore été enregistré sur la page Retours :
les actions ci-dessous sont celles que proposent ses règles, relues à la main.

## 2. Ce que les retours demandent

| Action | Moments | Fiche |
|---|---|---|
| Refaire | 1 (jeu trop exagéré) | R1 |
| Créer | 6 demandes, regroupées en 5 scènes | C1 à C5 |
| Décrire (pas une fiche de production) | 4 cinématiques | § 4 |
| Algorithme ou mécanique (pas une fiche) | thermos, effondrement, abri, Emma au téléphone, « regard feu » | § 4 |

Ce que dit Ulrich après l'appel du 12 décembre, 21 h 51 (chat) : quand la bonne cinématique arrive au bon moment,
« ça amène quelque chose de troublant, de cinématographique ». Il faut **plus de cinématiques, un jeu d'acteur
mieux maîtrisé, des micro-narrations qui font sens**, à partir d'images du film ou de moments et d'ambiances
inventés. Avis de Romed (point du 11 décembre) : ne pas laisser l'IA inventer un jeu (pas de pleurs non joués) ;
plutôt vent, fumée, ralenti, zoom, avec une mise en scène et des prompts précis, validés artistiquement.

## 3. Les fiches

Champs de chaque fiche, dans l'ordre : action, moment (session, tour, testeur), ce que dit le personnage, souvenirs
et jour du film, lieu, à l'écran, ambiance et émotion, ce qui ne va pas ou ce qui manque, image source possible,
piste de prompt, priorité. « Image source » nomme un **extrait du film** déjà dans « Vidéos AVA » quand il y en a un
pour ce souvenir ; sinon un plan du film à retrouver.

### R1 — Refaire : « Max, Emma et Leo figés avec coup de feu »

- **Action** : Refaire (jeu).
- **Moment** : `e9b8233e`, tour 22 — retour de **Romed** : « beaucoup trop exagérée au niveau du jeu ».
- **Avis contraires** : Ulrich l'a notée 4 (`c206c164` t5) et **5** (`ab50af53` t6, « j'ai pointé l'arme sur Emma
  puis sur Ava »). À trancher entre Ulrich et Romed avant de la refaire.
- **Ce que dit Max** (t22) : « je devrais dire que je lui ai fait peur, que le fusil était dans mes mains quand elle a
  parlé. Léo, lui, a dû me désarmer. »
- **Souvenirs** : `max:J-1.14` « Léo te prend le fusil », `emma:J-1.14` ; sert aussi pour `max:J-1.13` « Tu pointes
  ton fusil sur Emma, puis sur Ava ». **Jour** : J-1. **Lieu** : devant le chalet.
- **À l'écran** : Max, Emma, Léo (la fiche dit seulement « Max » dans « Personnages » : à compléter, § 4).
- **Ambiance, émotion** : sidération, suspension juste après le coup de feu.
- **Ce qui ne va pas** : le jeu ajouté par la génération (expressions trop marquées).
- **Contrainte** : sans faire rejouer les acteurs ; repartir de l'image source, pas de la vidéo actuelle.
- **Image source** : plan du film à J-1 où Léo prend le fusil (l'extrait « Ava annonce qu'elle est un garçon » couvre
  J-1.11 à J-1.13, pas J-1.14 : plan à retrouver dans le film).
- **Piste de prompt** : visages figés, seul le décor bouge (fumée du coup de feu, vent dans les cheveux), ralenti,
  léger travelling avant ; aucune expression nouvelle.
- **Priorité** : moyenne (elle sort souvent et au bon moment ; le défaut est jugé différemment).

### C1 — Créer : l'hôtel, onirique, les moments importants en boucle

- **Action** : Créer (2 demandes).
- **Moments** : `c206c164` t1 et `f415da1b` t1 — retours d'**Ulrich** : « des vidéos d'ambiance dans l'hôtel avec des
  images qui remontent » ; « d'une manière plutôt onirique et qui passe en boucle les moments importants ».
- **Ce que dit Max** : « À l'hôtel, il y a deux jours, le parking était vide… les tables étaient dressées, comme si
  les gens allaient revenir » ; « dans la cuisine, l'homme roux a commencé à parler de la nature… ».
- **Souvenirs et plans proposés** (un plan par souvenir, J-2) :
  1. `max:J-2.05` « L'hôtel désert : le pistolet d'Anne, la cuisine » — salle à manger, tables dressées, vide
     (ambiance) ;
  2. `max:J-2.07` « Le discours de l'homme roux sur la nature » — cuisine de l'hôtel ;
  3. `max:J-2.08` « La poêle d'Anne, et tes coups de fusil » — cuisine de l'hôtel ;
  4. `max:J-2.09` « Derrière une porte : Peter, vivant » (voir C2).
- **Lieu** : hôtel (parking, salle à manger, cuisine). **Jour** : J-2.
- **À l'écran** : Max, Anne, l'homme roux, l'homme à la casquette, Peter.
- **Ambiance, émotion** : onirique, irréel (lieu dressé et vide), menace ; boucle courte.
- **Image source** : extraits « protogyne se bat pour l'égalité » (J-2.07) et « Max tue un protogyne à l'hôtel »
  (J-2.08) ; pour J-2.05 et J-2.09, plans du film à retrouver.
- **Piste de prompt** : plan fixe ou travelling très lent, lumière qui vacille, ralenti, flou de bord ; pas de
  violence montrée en clair, l'arme hors champ ou en amorce.
- **Priorité** : haute (demandée deux fois ; aucune cinématique à J-2).

### C2 — Créer : Peter, vivant, et l'autre homme

- **Action** : Créer.
- **Moment** : `c206c164` t3 — retour d'**Ulrich** : « illustrer avec une vidéo de Peter… pour se rendre compte qu'il
  y a plusieurs Peter… plus de cinématiques avec les différents personnages ».
- **Ce que dit Max** : « Peter était derrière la porte, vivant. Anne l'a reconnu tout de suite… je pensais à l'autre
  homme, celui que j'avais laissé dans l'abri pour bois. Ils se ressemblaient un peu. »
- **Souvenirs** : `max:J-2.09` « Derrière une porte : Peter, vivant » ; en écho `max:J-3.12` « Tu l'attaches à un
  poteau de l'abri pour bois ». **Jours** : J-2 (et J-3 en écho).
- **Lieu** : cuisine de l'hôtel, une porte ; en écho l'abri pour bois.
- **À l'écran** : Peter, Anne ; en écho l'homme attaché.
- **Ambiance, émotion** : reconnaissance, trouble (deux visages qui se répondent).
- **Image source** : plan du film où Peter apparaît derrière la porte (aucun extrait n'est relié à J-2.09 côté Max ;
  « Emma apprend que Mona est dans un camps » porte `emma:J-2.09`, un autre moment : ne pas confondre).
- **Piste de prompt** : portrait de Peter, regard caméra, puis fondu sur l'homme attaché, même cadrage.
- **Priorité** : moyenne. Ouvre une série plus large demandée par Ulrich : **un portrait par personnage secondaire**
  (Peter, Anne, Philippe, Agotha, Karine, Louise).

### C3 — Créer : l'arrivée de nuit sous la neige, en ambiance abstraite

- **Action** : Créer (la page Retours la laisse « à choisir » : le retour ne nomme pas de vidéo).
- **Moment** : `578ae76f` t1 — retour d'**Ulrich** : « quand il s'agit de raconter l'arrivée, il faut des cinématiques
  ambiances un peu abstraites, qui donnent le ton… je pense qu'il y en a une qui existe ; si ce n'est pas le cas, il
  faut en rajouter une ».
- **Ce que dit Max** : « La pluie s'était changée en neige, et les phares éclairaient la façade noire… Le chevreuil
  était là, dans la neige, vivant encore. »
- **Souvenirs** : `max:J-5.08` « Arrivée sous la neige, et le chevreuil qui agonise ». **Jour** : J-5.
- **Lieu** : devant le chalet, de nuit. **À l'écran** : la façade dans les phares, la neige, le chevreuil ; personne
  au premier plan (ambiance).
- **Existe en partie** : « La biche sort du bois » (porte J-5.08, mais de jour, dans un pré) ; « Max dehors la nuit dans
  la neige » (J-5.06, J-5.07) ; « Max et Leo sous la neige ». Aucune ne montre l'arrivée elle-même.
- **Image source** : plan du film de l'arrivée (phares sur la façade) à retrouver.
- **Piste de prompt** : neige qui tombe dans le faisceau des phares, façade noire, lent zoom avant ; boucle.
- **Priorité** : moyenne. À cocher « Ambiance » une fois créée.

### C4 — Créer : devant le chalet, hier (J-1), un plan suspendu par moment violent

- **Action** : Créer (3 demandes et un choix perdu).
- **Moments** :
  - `6c80fb87` t4 — **Ulrich** : « prendre tous les plans de cette scène… faire des moments en suspension en boucle de
    chacun de ces moments violents, intenses… pour illustrer l'impact psychologique et émotionnel » ;
  - `c206c164` t13 — **Ulrich** : « il manque clairement une vidéo de ce moment-là » ;
  - `a289d757` t2 — **Ulrich** : Max raconte tout en vrac ; « ajouter une cinématique sur un moment important » ;
  - `ab50af53` t5 : « Philippe, hier, devant le chalet » n'a trouvé qu'une vidéo d'un autre jour (perdue).
- **Souvenirs** (J-1, devant le chalet) et cinématiques existantes :

  | Souvenir de Max | Cinématique aujourd'hui | À faire |
  |---|---|---|
  | J-1.06 Agotha pointe un pistolet sur Emma | aucune | **créer** |
  | J-1.07 Ava est perdue, Léo et Louise sortent de la forêt | aucune | **créer** |
  | J-1.08 Peter est tué par Agotha | aucune | **créer** |
  | J-1.09 Karine tombe sur Louise | aucune | **créer** |
  | J-1.10 Agotha et Philippe meurent | aucune | **créer** |
  | J-1.11 Ava annonce qu'elle est un garçon | Max, Emma et Leo suspendus, tension | — |
  | J-1.12 Ava dit vrai : Emma recule, puis avance | aucune | **créer** |
  | J-1.13 Tu pointes ton fusil sur Emma, puis sur Ava | Emma sous la menace de Max (réservée à Emma) | décrire (§ 4) |
  | J-1.14 Léo te prend le fusil | Max, Emma et Leo figés avec coup de feu | voir R1 |
  | J-1.15 Ava contamine Emma | Max s'effondre ; Ava dans les bras de Emma | — |

- **À l'écran** : selon le plan ; Max présent ou en amorce pour qu'ils restent les siens.
- **Ambiance, émotion** : suspension, sidération ; chaque plan est un instant figé qui boucle, pas une action.
- **Image source** : l'extrait « Ava annonce qu'elle est un garçon » (J-1.11 à J-1.13) ; pour J-1.06 à J-1.10, plans du
  film à retrouver.
- **Piste de prompt** : arrêt sur image animé (fumée, neige, cheveux), ralenti extrême, son étouffé ; jamais l'impact
  lui-même.
- **Priorité** : **la plus haute** : J-1 devant le chalet revient dans la plupart des appels lus, et 6 des 10 souvenirs
  du tableau n'ont aucune cinématique.

### C5 — Créer : Max et Emma, silencieux face à face

- **Action** : Créer (complément ; le moment lui-même relève aussi de la mécanique).
- **Moment** : `3e99cccb` t9 — retour d'**Ulrich** : « plusieurs occasions pour montrer des vidéos où Emma et Max sont
  silencieux l'un face à l'autre et n'arrivent pas à parler… des moments en suspension entre Emma et Max ».
- **Ce que dit Max** : « Là-bas, Emma et moi avons parlé de ce qui s'était passé, de ce qu'il fallait dire… pas de ce
  que son corps allait devenir. Je n'ai pas su lui en parler. »
- **Souvenirs** : `max:J-3.19` « Emma s'assoit près de toi : tu avoues la mort de l'homme », `max:J-3.20` « Il faut le
  dire à Anne », `max:J-2.20` « Tu avoues, Emma s'en va » ; aujourd'hui, au retour : « depuis notre retour, elle est
  dans la cuisine et moi ici ». **Jours** : J-3 (nuit), J-2 (nuit), aujourd'hui.
- **Lieu** : salon du chalet de nuit ; étage du chalet ; l'appartement aujourd'hui.
- **À l'écran** : Max et Emma, ou l'un en amorce de l'autre.
- **Existe** : « Max pense avec Emma », « Max et Emma lueur de bougie » (choisies à ce tour, perdues au chargement
  avant la correction du lot 5), « Emma regard feu avec Max ». Extraits : « Il faut le dire à Anne » (J-3.20),
  « Max avoue que Mona est dans un camp » (J-2.20).
- **Piste de prompt** : deux visages qui ne se regardent pas, lumière de cheminée, souffle, ralenti ; une série par
  jour pour que la garde chronologique puisse choisir le bon.
- **Priorité** : haute (Ulrich l'a demandé deux fois dans le même appel).

## 4. Pas des fiches de production

**Décrire** (fiches « Vidéos AVA », à saisir par Ulrich ou Romed, l'agent n'y écrit pas) :
- « Emma sous la menace de Max » porte `max:J-1.13` mais « Personnages » ne dit que Emma : le jeu ne la montre pas
  quand Max raconte le fusil braqué (`6c80fb87` t4). Ajouter Max.
- « Max, Emma et Leo figés avec coup de feu » : « Personnages » ne dit que Max ; à l'écran il y a aussi Emma et Léo.
- « Devant la tombe, il neige » (notée 5 sur « c'était Lise ») : aucun souvenir ; proposer `max:J-1.04`, `max:J-1.05`.
- Les 49 cinématiques ont toujours « Jour du film », « Lieu » et « Ambiance » vides : la garde chronologique s'appuie
  seulement sur les souvenirs (« Emma regard feu avec Max » reste sans jour).

**Algorithme ou mécanique, déjà traités ou rejouables au banc** : le thermos (`578ae76f` t4, montré au lot 4),
Max s'effondre (`c206c164` t8), l'abri effondré (`c206c164` t4, `6c80fb87` t11 : « Max regarde le mort » est sortie
au bon moment dans l'appel de 21 h 51), Emma au téléphone (`c206c164` t9, réservée à Emma), « Emma regard feu »
notée 0 (`578ae76f` t3, chronologie), « Max pense avec Emma » répétée (`e9b8233e` t13).

## 5. Ce qui reste à décider (Ulrich)

1. La structure de la centrale de production (tâche « Cadrer une centrale… ») : ces fiches en sont le lot pilote.
2. R1 : la refaire ou non (Romed contre, Ulrich 5/5).
3. L'ordre de production proposé : C4, puis C5, puis C1, puis C3 et C2.

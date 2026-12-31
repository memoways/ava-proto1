# Constat — Extraits et cinématiques : l'image ne suit pas ce qui est raconté (17 décembre 2026)

Lecture seule de l'appel `91d34773` (`sandbox-ulrich`, Max, voix seule, 17 tours, version publiée `8faea367`), des 82 notes
données depuis le 12 décembre, puis rejeu hors appel. **Aucun code du jeu modifié.**

## L'appel

- Choix enregistré : **« pas vu »**. (Une partie « vu » avec Emma, ouverte 6 secondes avant, n'a aucun tour.)
- **Un seul extrait**, au tour 17, le dernier : « Ava annonce qu'elle est un garçon » (souvenir J-1.13).
- **8 cinématiques notées : 0, 0, 0, 4, 0, 0, 0, 3.**

## Pourquoi un seul extrait, si tard

| Tour | Ce qui s'est passé |
|---|---|
| 7 | Max raconte déjà le moment de l'extrait. Son souvenir J-1.13 n'était pas parmi ceux envoyés ce tour-là, et la cinématique du tour 6 occupait encore l'écran. **L'extrait aurait dû venir ici.** |
| 8, 9 | Moment reconnu : J-1.14, la suite immédiate. Aucun extrait n'est relié à J-1.14. |
| 13, 15 | Max raconte les tirs de l'hôtel. L'extrait existe (J-2.08), mais ce souvenir n'était pas envoyé à ces tours-là. |
| 15, 16 | Moment reconnu : J-1.10. Aucun extrait n'existe. |

Deux causes, donc :

1. **Mécanique** : l'app ne cherche un extrait que parmi les quelques souvenirs envoyés au personnage ce tour-là, pas dans ce
   qu'il raconte vraiment.
2. **Contenu** : **aucun extrait de J-1.06 à J-1.10** (la fusillade devant le chalet) **ni pour J-1.14**. C'était le cœur de
   cet appel. Même avec une mécanique juste, il aurait eu 2 ou 3 extraits, pas beaucoup plus.

## Pourquoi les cinématiques tombent à côté

- **Un mot commun suffit** : « fusil », « bras » ou « regarder » amènent la vidéo qui porte ce mot.
- **L'app se fie aux souvenirs envoyés, pas au souvenir raconté.** Au tour 5, Max raconte la veille ; l'app le croit deux jours
  plus tôt et refuse la bonne vidéo (« Peter est tué ») comme « trop tard dans l'histoire ». Elle aura 4 au tour 11.
- **Une cinématique à l'écran bloque l'extrait suivant.**

Notes depuis le 12 décembre (82, moyenne 3,12, douze 0) : choix par souvenir envoyé + mot commun, **1,67** (9 notes) ; choix
par le modèle, 3,25 (69) ; ambiance, 4,25 (4).

## Rejeu : demander « quel moment raconte-t-il ? »

`scripts/eval-judge/toldMomentReplay.ts` donne au modèle la réplique et tous les souvenirs du personnage qui ont une vidéo. Il
rend deux moments au plus, ou aucun. Comparé ensuite à la vidéo montrée et à sa note (81 notes relues sur 82) :

| Vidéo montrée | Notes | Moyenne | Notes 0 | Notes 4 ou 5 |
|---|---|---|---|---|
| **reliée au moment raconté** | 13 | **4,23** | 1 | 11 |
| reliée à un autre moment | 15 | 3,07 | 3 | 8 |
| reliée à un moment, alors que rien n'est raconté | 7 | 2,00 | 2 | 2 |
| ambiance, alors qu'un moment illustrable est raconté | 25 | 2,88 | 4 | 13 |
| ambiance, rien n'est raconté | 21 | 3,10 | 2 | 10 |

Sur l'appel : extrait J-1.13 possible dès les tours 6 et 7, extrait de l'hôtel aux tours 13 à 15, « Peter est tué » au tour 11,
rien aux tours 5, 12 et 16.

**Ce que cela ne prouve pas.** Une règle stricte aurait évité 9 des douze 0, mais aussi retiré ou remplacé 23 vidéos notées 4
ou 5 ; la note des remplaçantes est inconnue. 13 notes seulement pour le meilleur cas. La consigne a été mise au point sur cet
appel. Deux premiers rejeux ont été jetés : le modèle recopiait le code donné en exemple. Réponse du modèle : 1,4 s en
médiane, attente du banc comprise.

## Piste proposée (à valider par Ulrich, rien n'est codé)

**L'image suit le moment raconté.** Après chaque réplique, une seule question au modèle : quel moment raconte-t-il, ou aucun ?

1. Moment raconté avec extrait, film pas vu, extrait pas encore montré : **l'extrait d'abord**.
2. Sinon, sa cinématique.
3. Aucun moment raconté : pas de vidéo d'un moment précis ; seules les vidéos d'ambiance restent possibles.
4. Un mot commun ne suffit plus jamais. Le jour de l'histoire vient du moment raconté.

Exemple : Max dit qu'il a pointé le fusil et que Léo le lui a pris. Aujourd'hui, « fusil » amène « Max hésite avec son fusil ».
Demain, l'app reconnaît J-1.13 et montre l'extrait du film.

À décider côté contenu (Ulrich ou Romed, dans Notion) : produire des images pour J-1.06 à J-1.10, et relier ou non J-1.14 à
l'extrait J-1.13.

Suite : [prompt de reprise](prompt_reprise_moment_raconte_lot_1.md).

## Lot 1 — codé, éteint par défaut (17 décembre 2026)

Piste approuvée par Ulrich. Réglage « L'image suit le moment raconté » (Admin › Cinématiques › Le choix du plan), par
environnement, **éteint partout**. Éteint, rien ne change.

- **Une question au modèle par réplique**, à la place de celle des extraits et commune aux cinématiques.
- **Cinématique à l'écran quand un extrait est choisi : « il attend la fin »** (choix d'Ulrich). L'extrait part dès que
  l'écran est libre ; si le joueur parle, si un nouveau tour commence ou si le personnage change, il est rendu et pourra
  revenir.
- Quand le film a déjà été vu, la question s'ajoute à celle du choix d'ambiance (deux appels au lieu d'un), posée en même
  temps.

**Ce que le constat ne disait pas.** Son rejeu lisait le texte complet des souvenirs, que seul un admin peut lire : le
navigateur d'un joueur ne l'a pas. Cet accès est volontairement fermé et le reste. En jeu, un moment est donc décrit par les
fiches de ses vidéos et par les souvenirs envoyés ce tour-là. Or **46 des 53 vidéos reliées à un souvenir n'ont aucun texte
écrit dans Notion, dont les 33 extraits** : le modèle n'a que le titre et la description automatique de l'image.

### Rejeu avant et après (81 notes, code livré)

| Vidéos montrées en appel | Nombre | Gardées avant | Gardées après | Remplacées après | Plus aucune image après |
|---|---|---|---|---|---|
| mauvaises (0 ou 1) | 23 | 19 | **6** | 14 | 3 |
| moyennes (2 ou 3) | 14 | 11 | 4 | 7 | 3 |
| bonnes (4 ou 5) | 44 | 36 | **14** | 19 | 11 |

- 17 mauvaises sur 23 disparaissent, mais **30 bonnes sur 44 aussi** (8 avant : le choix du modèle varie d'un essai à l'autre).
  La note des remplaçantes est inconnue.
- Moyenne des vidéos gardées : 3,15 avant, 3,33 après. **Écart trop faible pour conclure.**
- Vidéo du moment raconté : 3,70 (10 notes). Avec les textes complets des souvenirs : 4,10 (10 notes), et 11 extraits trouvés
  au lieu de 5.

### Rejeu de l'appel `91d34773`

Extrait de l'hôtel aux tours 13 et 15, extrait « Ava annonce » au tour 17 ; « Peter est tué » aux tours 5 et 11. **Au tour 7,
l'extrait attendu ne vient pas** : le modèle reconnaît la suite immédiate (J-1.14) et montre « Max s'effondre ». Rien
n'indique dans la fiche de l'extrait que Max y pointe son fusil. Le rejeu juge chaque tour seul : l'écart entre deux vidéos et
le temps restant ne sont pas rejoués.

### Vitesse

Médiane 2,29 s avant, 2,11 s après ; décision en moins de 3,5 s : 72 % avant, 74 % après. Pas plus lent.

**Rien n'est prouvé sur la qualité** : il faut un appel réel noté, réglage allumé.
Suite : [prompt de reprise, lot 2](prompt_reprise_moment_raconte_lot_2.md).

## Lot 2 — plus d'image générale pendant un récit (17 décembre 2026)

Règle approuvée par Ulrich : quand un moment précis est raconté et n'a ni extrait ni cinématique à montrer, **aucune image
générale ne vient**, ambiance comprise. Quand rien n'est raconté, les images générales et les ambiances gardent leurs règles.
Réglage éteint, rien ne change.

### L'appel réel `c729cb8f` (Max, film pas vu, réglage allumé, 20 tours)

- 4 extraits, aux tours 4, 11, 14 et 20 (un seul, au dernier tour, dans l'appel `91d34773`).
- 5 cinématiques notées : **0, 0, 0, 5, 0** (tours 2, 6, 8, 10, 13). Toutes générales, sans souvenir ni jour.
- Aux tours 6, 8, 10 et 13, le moment était **bien reconnu**, mais sans vidéo à montrer : l'app prenait alors une image générale.
- Au tour 2, le moment était reconnu aussi, mais sa citation a été refusée : l'extrait de l'hôtel est venu deux tours trop tard.

### Pourquoi la citation du tour 2 était refusée

Tour rejoué 16 fois : le bon moment à chaque fois, citation refusée 4 fois. Le modèle **abrège** : il recopie le début d'une
phrase, saute un passage et continue plus loin. Aucun mot n'est inventé, mais les mots ne se suivent pas dans la réplique.

Correction : un seul passage sauté est admis, si les deux côtés sont mot pour mot dans la réplique, dans le même ordre, avec au
moins cinq mots de suite d'un côté. Seul ce côté est gardé. Un mot changé, ajouté ou déplacé reste refusé, et la citation refusée
est maintenant écrite dans le journal. Après correction : 8 essais sur 8 acceptés, dont 2 que l'ancienne lecture refusait.

### Quand la reconnaissance échoue

Décision : **pas d'image générale non plus** (doute, citation refusée, réponse trop lente ou illisible, erreur). Raison : sur les
réponses lisibles des 86 notes, un moment est raconté environ 9 fois sur 10. Dans le doute, une image générale tomberait donc
presque toujours sur un récit. Ce choix repose sur peu de cas : 7 échecs, dont 5 réponses trop lentes ce soir-là.

### Rejeu (86 notes relues sur 87, mêmes réponses du modèle pour les lots 1 et 2)

| Vidéos montrées en appel | Nombre | Gardées : éteint / lot 1 / **lot 2** | Remplacées : éteint / lot 1 / **lot 2** | Aucune image : éteint / lot 1 / **lot 2** |
|---|---|---|---|---|
| mauvaises (0 ou 1) | 27 | 19 / 8 / **1** | 6 / 15 / **11** | 2 / 4 / **15** |
| moyennes (2 ou 3) | 14 | 9 / 4 / **2** | 2 / 8 / **3** | 3 / 2 / **9** |
| bonnes (4 ou 5) | 45 | 36 / 17 / **9** | 6 / 22 / **12** | 3 / 6 / **24** |

- Mauvaises vidéos gardées : 8 au lot 1, **1 au lot 2**.
- **Le prix : 8 bonnes vidéos perdues de plus** (17 gardées au lot 1, 9 au lot 2), et **48 tours notés sur 86 sans image, au
  lieu de 12**.
- Moyenne des vidéos gardées : 3,17 éteint, 3,24 au lot 1, **4,08 au lot 2, sur 12 notes seulement**.
- Les images générales retirées pendant un récit et déjà notées : 15 notes, moyenne 2,47, autant de bonnes que de mauvaises (7 et 7).
- Une citation de plus a été acceptée après ce rejeu (un mauvais cas passe de « aucune image » à « remplacée »).

### Rejeu de l'appel `c729cb8f`

Les quatre images notées 0 disparaissent ; celle notée 5 (tour 10) aussi. L'extrait de l'hôtel devient possible dès le tour 2.
Aux tours 5 à 9, 12, 13 et 15 à 19, un moment est raconté et l'écran reste sur Max. Tours sans image : 7 sur 20 au lot 1, 13 au
lot 2. Le rejeu juge chaque tour seul : ni l'écart entre deux vidéos ni la règle du premier tour n'y sont appliqués.

### Ce que cela ne prouve pas

La note d'un tour sans image n'existe pas, et celle des vidéos de remplacement est inconnue. Il faut un nouvel appel réel noté.
Le modèle était lent pendant le rejeu (1,85 s en médiane, une réponse sur dix au-delà de 8,7 s), contre environ 1 s pendant l'appel.

Suite : [prompt de reprise, lot 3](prompt_reprise_moment_raconte_lot_3.md).

## Lot 3 — noter les extraits, une phrase par vidéo (17 décembre 2026)

### L'appel réel `12d11035` (Max, film pas vu, réglage allumé, 23 tours, lot 2 publié `575fabde`)

- **5 cinématiques notées 5, 4, 4, 5, 5 : moyenne 4,6**, contre 1,0 dans l'appel `c729cb8f`. Quatre montrent le moment raconté ;
  une est générale (tour 7, rien n'était raconté).
- **3 extraits**, aux tours 2, 9 et 13. Ils ne pouvaient pas encore être notés.
- **15 tours sans image.** 10 fois le moment est reconnu mais n'a rien à montrer ; 1 fois il n'est pas reconnu (tour 6) ; les autres
  sont des tours interrompus, le premier tour ou une vidéo déjà à l'écran. Aucune citation refusée.
- Retour d'Ulrich : les images tombent au bon moment, mais **il manque encore des extraits pour certains moments**.

### Ce qui manque, d'après cet appel

| Souvenir de Max | Moment | Tours sans image |
|---|---|---|
| **J-1.02** | Anne comprend qu'il lui a caché la mort, la dispute devant le corps | 11, 12, 18, 19, 20 |
| J-2.05 | L'arrivée à l'hôtel désert | 10, 11 |
| J-3.18 | Dans la cuisine, il dit à Anne ne pas avoir retrouvé Peter | 12, 19 |
| J-1.17 | Anne demande à être ramenée | 15 |
| J-2.09 | Peter retrouvé vivant derrière une porte | 16 |
| J-1.01 | Il emmène Peter et Anne à l'abri | 17 |

Aucune vidéo n'est reliée à ces six souvenirs. Au tour 23, la vidéo du moment avait déjà été montrée. **C'est un manque de
contenu, pas de mécanique** : une phrase de plus dans une fiche n'y changera rien. J-1.02 vient en premier, cinq tours sur dix.

### Noter un extrait

En mode test, un extrait du film se note de 0 à 5 comme une cinématique, sans migration. Sa lecture et la conversation ne changent
pas. L'admin compte les extraits à part : leur moyenne ne se mélange jamais à celle des cinématiques.

### Une phrase par vidéo : ce que le rejeu mesure

46 phrases proposées : [tableau à relire](propositions_textes_videos.md). Rien n'est écrit dans Notion.

Rejeu des 91 notes de cinématiques (aucun extrait n'était encore noté) et des 23 tours de l'appel `12d11035`. Chaque réplique est
posée trois fois au modèle, règle du lot 2 : fiches d'aujourd'hui, fiches complétées par les phrases, puis fiches d'aujourd'hui une
seconde fois. Ce troisième passage est le **témoin** : il montre ce que le modèle change tout seul d'un essai à l'autre.

| Vidéos notées | Nombre | Gardées : aujourd'hui / **phrases** / témoin | Aucune image : aujourd'hui / **phrases** / témoin |
|---|---|---|---|
| mauvaises (0 ou 1) | 27 | 1 / **2** / 0 | 14 / **12** / 17 |
| moyennes (2 ou 3) | 14 | 2 / **3** / 3 | 9 / **7** / 9 |
| bonnes (4 ou 5) | 50 | 12 / **12** / 12 | 24 / **25** / 23 |

- **Les phrases n'apportent rien de mesurable.** Mêmes bonnes vidéos gardées (12), une mauvaise de plus, deux ou trois tours sans
  image de moins : c'est l'ordre de grandeur du hasard. Sur les 114 répliques, la vidéo change 30 fois avec les phrases et 20 fois
  avec le témoin.
- **Extraits : 13 aujourd'hui, 9 avec les phrases, 10 au témoin.** Pas de gain.
- **Une perte nette sur l'appel**, au tour 2 : avec les phrases, le modèle croit Max dans le présent et l'extrait « Ava annonce
  qu'elle est un garçon » ne vient plus. Le témoin le garde.
- La description automatique de l'image suffit donc en général à reconnaître le moment ; ce qui manque, ce sont des vidéos pour les
  moments racontés (tableau plus haut).
- Vitesse inchangée : 2,1 s en médiane. Coût du rejeu : 369 appels au modèle, 0,32 $.

**Conseil** : ne pas recopier ces phrases en bloc. Garder au cas par cas celles qui corrigent une fiche fausse (la dernière colonne
du tableau), et mettre l'effort sur les vidéos qui manquent, J-1.02 d'abord.

Suite : [prompt de reprise, lot 4](prompt_reprise_moment_raconte_lot_4.md).

## Lot 4 — noter après coup, les extraits d'abord, ce qui manque (18 décembre 2026)

### L'appel réel `ff0b5f3d` (Max, film pas vu, 25 tours, lot 3 publié `5323ceac`)

- **6 cinématiques**, tours 3, 13, 15, 19, 21, 25, notées 4, 5, 0, 4, 4, 4 : moyenne 3,5.
- **5 extraits**, tours 10, 12, 17, 20, 23. Deux notés, 3 et 4 ; **trois sans note**, faute de temps pendant la lecture.
- Les deux commentaires d'Ulrich sur des extraits ont été enregistrés comme « il en manquait une ici » : un commentaire ignorait
  les extraits. Corrigé.
- Retour d'Ulrich : trop de cinématiques, pas assez d'extraits, et elles arrivent trop tôt.

### Noter après coup

Une vidéo finie sans note garde ses pastilles, avec son titre (« Extrait d'avant : … »). La dernière vue vient d'abord, puis les
précédentes. Une vidéo à l'écran passe toujours en premier. « × » écarte la vidéo. Aucun effet sur la conversation.

### Les extraits d'abord (`UNSEEN_BALANCE`, éteint partout)

Parcours « film pas vu » seulement, si les extraits sont actifs. Deux limites, réglables dans « Le rythme du montage » :

1. **Cinématiques d'avance sur les extraits : 1.** Une seule avant le premier extrait, puis une de plus par extrait montré.
2. **Tours après une vidéo, extrait compris : 2.** Au moins un tour sans cinématique après chaque vidéo.

Rejeu sur les trois appels « film pas vu » où le moment raconté était allumé (vidéos vraiment montrées, aucun appel au modèle) :

| Appel | Cinématiques : avant → après | Extraits | Tours des cinématiques gardées |
|---|---|---|---|
| `c729cb8f` (20 tours) | 6 → **3** | 4 | 2, 6, 13 |
| `12d11035` (23 tours) | 5 → **3** | 3 | 5, 7, 21 |
| `ff0b5f3d` (25 tours) | 6 → **4** | 5 | 3, 15, 19, 25 |
| **Total** | **17 → 10** | **12** | |

Limites de ce rejeu : il retire des cinématiques, il ne dit pas celles qui seraient venues plus tard à leur place. Sur `ff0b5f3d`, il
retire aussi deux bonnes cinématiques (notées 5 et 4) et garde celle notée 0 : la règle change le rythme, pas la qualité du choix.

**Plus d'extraits** : un seul extrait existant a été retenu par l'écart entre extraits (J-4.17, tour 24). Passer cet écart de 2 à 1
(réglage existant) en ajouterait donc très peu. Ce sont surtout les extraits eux-mêmes qui manquent.

### Moments racontés sans image : la liste, sur les trois appels

| Souvenir de Max | Titre | Tours | Vidéo |
|---|---|---|---|
| **J-1.02** | Anne comprend que tu avais caché la mort, et la dispute | 5 | à créer |
| **J-3.13** | Dans la grange du chalet voisin : un coup de feu | 4 | à créer |
| J-2.05 | L'hôtel désert : le pistolet d'Anne, la cuisine | 2 | à créer |
| J-3.06 | Dans le chalet voisin : un pull féminin, et un homme devant chez vous | 2 | à créer |
| J-3.18 | Dans la cuisine, tu dis à Anne que tu n'as pas retrouvé Peter | 2 | à créer |
| J-3.27 | Philippe te demande la clé de la grange | 2 | à créer |

18 autres souvenirs, une fois chacun : 8 sans vidéo, 8 dont la vidéo avait déjà été montrée dans l'appel, 2 dont la vidéo existe mais
était retenue par les réglages (J-1.14, J-4.17). Liste complète et à jour dans l'admin.

Suite : [prompt de reprise, lot 5](prompt_reprise_moment_raconte_lot_5.md).

## Lot 6 — cinématiques manquantes (31 décembre 2026)

Constat : 34 cinématiques vues pour 100 décisions du 10 au 16 décembre, 23 du 18 au 30. Cause principale : le lot 2
(`generalImageAllowed`). Refus depuis le 26 : 102 sans vidéo, 42 extrait seul (film vu), 20 déjà montrée ; 37 refus sur 263
portaient sur des références « aujourd'hui » ou « permanent ».

Deux exceptions, avec « L'image suit le moment raconté » allumé. La consigne et la liste envoyées au modèle ne changent pas.

1. **Un moment fait seulement de références « aujourd'hui » ou « permanent » n'interdit plus l'image générale.** C'est un état
   présent, pas une scène. S- et M- restent des moments. Actif dès la publication, sans réglage.
2. **Repli, éteint par défaut** (`TOLD_MOMENT_FALLBACK`, par environnement) : moment sans image et aucune cinématique aux trois
   échanges précédents → une image générale peut de nouveau venir. Un moment non reconnu reste sans image.

Journal : `generalOverMoment` (`standing_only` ou `fallback`) sur la décision. Quand aucune image générale ne vient finalement, le
tour reste « moment raconté sans image » (cause dans `generalImage`), donc dans la liste de l'admin. Quand une image générale vient,
le tour **reste** aussi dans la liste : le moment n'a toujours pas d'image à lui.

### Rejeu des appels enregistrés (18 au 31 décembre, 23 appels, 263 refus)

`scripts/eval-judge/generalImageReplay.ts` : le moment vient du journal, seule la règle change ; le choix de la cinématique est
redemandé au modèle (115 appels). Réglages de `sandbox-ulrich` (écart entre deux plans : 1 tour ; « extraits d'abord » allumé).

| | Repli éteint | Repli allumé |
|---|---|---|
| Tours ouverts à une image générale | 35 | 107 (35 + 72) |
| Images générales ajoutées | 18 | 62 |
| Cinématiques sur ces 23 appels : avant → après | 109 → 118 | 109 → 149 |
| Cinématiques enregistrées écartées (vidéo déjà utilisée ou rythme, après un ajout) | 9 | 22 |
| Note moyenne des vidéos ajoutées, quand elles sont déjà notées | 3,05 (18) | 3,17 (60) |

Limites : la note d'une vidéo vient d'autres tours, pas de celui-ci ; une vidéo écartée aurait pu être remplacée par une autre ;
temps restant dans la réplique, vidéo encore à l'écran et écart plus court pendant un récit non rejoués.
D'un rejeu à l'autre, le modèle change quelques choix. **La qualité reste à juger en appel réel.**

**Hors lot, signalé** : une cinématique longue à charger est abandonnée après 2,5 s. Suite :
[prompt de reprise](prompt_reprise_cinematiques_manquantes_lot_2.md).

## Lot 7 — cinématiques abandonnées au chargement (31 décembre 2026)

Mesure en lecture seule (`experience_events`, 18 au 31 décembre) : 10 abandons `overlay_start_deadline` (vidéo pas prête) sur 154
cinématiques lancées (ordinateur 9/148, smartphone 1/6 ; `sandbox-benoit` 6, `sandbox-romed` 4). Préparation allumée partout,
production comprise. Temps manquant non journalisé (tampon à l'abandon : 0 s six fois, 2 s deux fois, 4 s deux fois).

Cause probable, non confirmée en appel réel : hls.js mesurait le débit sur la qualité la plus légère puis passait à 720p ou
1080p, qui n'étaient pas préparés.

Corrigé : préparation et départ en 720p (préparation finie seulement), préparations en cours arrêtées si la vidéo choisie n'est
pas prête, délai 3,5 s (retenu par Ulrich ; l'attente du tampon reste à l'échelle de 2,5 s). Extraits de film : 4 s, inchangé.

Banc avant/après, vrai lecteur dans le Chromium de test de Playwright, réseau simulé, 6 vidéos, une passe (6 essais par case),
préparation lancée 0, 2 ou 8 s avant le choix. Temps médian jusqu'à l'image, avant → après :

| Débit | 0 s | 2 s | 8 s |
|---|---|---|---|
| 3 Mb/s | 2,2 → 2,0 s | 2,0 → 2,0 s | 2,0 → 1,1 s |
| 1,5 Mb/s | 3,5 → 2,2 s | 2,6 → 2,2 s | 2,3 → 1,9 s |

À 1,5 Mb/s : au-delà de 2,5 s 13 → 9 essais sur 18, au-delà de 3,5 s 6 → 2. Limites : petit échantillon, réseau simulé depuis un
seul Mac, CDN déjà chaud. Une vidéo préparée longtemps avant peut avoir quitté le cache : le départ en 720p serait alors à froid.
Départ en 720p au lieu de 1080p pendant les premières secondes sur grand écran.


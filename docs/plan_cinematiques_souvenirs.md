# Cinématiques : des images-souvenirs (algorithme, mécanique, retours, production)

Plan rédigé le 12 décembre 2026, approuvé par Ulrich le même jour. Remplace la suite du
[plan justesse et notation](plan_cinematiques_justesse_notation.md) (son lot 8 est absorbé ici).
Tâche Notion : [Cinématiques AVA](https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f).
Production : [centrale de production](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f) (structure non décidée).

Portée : les cinématiques (vidéos `transformed`). Les extraits du film ne changent pas.

## Cap fixé par Ulrich (12 décembre 2026, non rediscuté)

- Les cinématiques sont des **images-souvenirs** : elles doivent venir quand un personnage raconte le passé.
- But : un algorithme et une mécanique fondés sur la conversation et sur ce que montrent les vidéos ; refaire presque
  toutes les cinématiques ; en créer de nouvelles.
- Les notes ne changent jamais le choix toutes seules.
- La page « Retours cinématiques » doit séparer l'analyse de l'action, mettre l'essentiel en avant et dire quoi faire.
- Les retours alimenteront plus tard la centrale de production Notion : on le prévoit, sans décider sa structure.

**Déjà fait** : la règle « pas de cinématique pendant un récit au passé » et son réglage sont supprimés
([PR 494](https://github.com/memoways/ava-proto1/pull/494), main `304666df`). Ni publié ni testé en appel depuis.

## Ce que j'ai compris, avec des exemples réels

Sources lues le 12 décembre 2026, en lecture seule : `cinematic_feedback` (19 lignes : 6 notes, 3 commentaires,
10 moments manqués, toutes en direct), `experience_events` sur 14 jours, `video_triggers`, la session `e978faa1`, et
la page Retours sur l'admin locale.

**Une bonne vidéo montre le même moment de l'histoire, les mêmes personnes, le même lieu que ce qui est dit.** À
défaut, une ambiance qui ne contredit pas la chronologie. Une mauvaise vidéo est pire qu'aucune.

- « Emma regard feu avec Max » : notée **0** (session `578ae76f`, tour 3 : « c'est bien plus tard […] faut rester
  avec la narration »), notée **5** ailleurs (`c206c164`, tour 11), au bon moment. La vidéo n'est pas mauvaise :
  c'est le moment. Il manque la chronologie.

**Beaucoup de « moments manqués » ne demandent pas de nouvelle vidéo : elle existe mais n'a pas été choisie.**

| Moment (session, tour) | Ce que dit le personnage | Vidéo existante | Action |
|---|---|---|---|
| `c206c164`, 8 | « Je me suis… effondré » | Max s'effondre fin du film | Algorithme |
| `578ae76f`, 4 | le thermos, dans la vieille voiture | Max avec la voiture qui s'ouvre | Algorithme |
| `c206c164`, 4 | l'abri effondré, le corps dessous | Max regarde le mort, Max perdu devant le mort | Algorithme |
| `c206c164`, 9 | Emma essaie d'appeler Mona | Emma cherche reception… (fiche réservée à Emma) | Décrire |

**D'autres demandent une création** : l'hôtel (`c206c164` t1, `f415da1b` t1 : « onirique, qui passe en boucle les
moments importants »), Peter (`c206c164` t3), l'arrivée de nuit sous la neige, en ambiance abstraite (`578ae76f` t1).

**D'autres une reprise** : « beaucoup trop exagérée au niveau du jeu » (`e9b8233e` t22, « Max, Emma et Leo figés
avec coup de feu »). Avis de Romed : on refait sans faire jouer les acteurs (image source et prompt).

**L'appel `e978faa1`** (12 tours, aucune vidéo) : 7 tours retenus par la règle du passé (supprimée depuis), 2 vidéos
choisies (le fusil au tour 3, « Max et Emma face à face » au tour 10) perdues au chargement (corrigé, PR 493).

**Freins restants** (blocages sur 14 jours, toutes sandbox) :

| Raison | Tours |
|---|---|
| aucune vidéo permise (espacement, personnage absent) | 204 |
| sélecteur : rien ne correspond | 50 |
| sélecteur : erreur | 47 |
| sélecteur : lien trop faible | 31 |
| réplique trop courte | 17 |

Le sélecteur (`src/services/overlayVideoSelector.ts`) exige un mot concret commun à la réplique et à la vidéo et
refuse l'ambiance ; le lien d'ambiance existe dans le code, éteint.

**Les vidéos ne disent pas quel moment elles montrent.** Sur 49 cinématiques : 0 émotion, 0 enjeu, 0 « à l'écran »,
**0 lien vers un souvenir**, durée 10 s partout (valeur par défaut). Les extraits du film, eux, ont une chronologie :
33 sur 37 portent des références de souvenirs (`max:J-1.11`).

**La page Retours aujourd'hui** : trois listes qui répètent les mêmes lignes (carnet, commentaires, notes) ; titres
faits du début de la transcription brute ; un regroupement faux (« abri effondré » au tour 4 et « devant le chalet »
au tour 13 comptés comme une même scène) ; aucune action possible, sauf « structurer ».

### Chaque retour donne une action

- **Algorithme** : la bonne vidéo existe, ou la vidéo montrée était à contresens. Le cas devient rejouable au banc.
- **Décrire** : la vidéo existe mais sa fiche l'empêche de sortir (personnage, moment, lieu manquants).
- **Refaire** : la vidéo sort au bon moment mais elle est ratée (jeu, cadrage, prompt). Sans faire rejouer les acteurs.
- **Créer** : aucune vidéo ne montre ce moment.

## Algorithme proposé : « souvenir dit ↔ souvenir montré »

1. **Ce qui est dit** : chaque tour connaît déjà les souvenirs donnés au personnage (références `max:J-1.11`, trace
   du tour) et leur jour (`src/services/souvenirDay.ts`). S'y ajoutent les personnes et le lieu cités.
2. **Ce que montre la vidéo** : une fiche par cinématique, avec les souvenirs qu'elle illustre (même format que les
   extraits), le jour du film (J-n), les personnes à l'écran, le lieu, les émotions, et peut-être un **type** :
   « souvenir », « ambiance abstraite », ou les deux (une cinématique peut servir aux deux). Le lot 2 dira si ce type
   est nécessaire ou si l'absence de jour et de lieu suffit à reconnaître une ambiance. Saisie dans « Vidéos AVA » par
   Ulrich ou Romed à partir d'un brouillon ; l'agent n'y écrit pas.
3. **Trois niveaux de lien, du plus sûr au plus faible** :
   - **Souvenir** : la vidéo illustre un souvenir donné à ce tour. Règle sans modèle, immédiate, prioritaire.
   - **Illustration** : lien concret (lieu, action, objet), vérifié comme aujourd'hui par le sélecteur.
   - **Ambiance** (réponse d'Ulrich, 12 décembre) : une émotion **actuelle** du personnage qui résonne avec un moment
     du film. On montre alors une cinématique **sans ancrage dans le temps ni le lieu** : une échappée abstraite,
     dans la tête du personnage. Permise pour les deux expériences (film vu et pas vu). **Le lien avec le
     personnage est indispensable** : la vidéo doit être la sienne (il est à l'écran, ou c'est son souvenir).
4. **Garde chronologique** : jamais une vidéo **ancrée** (souvenir daté) d'un jour plus tardif que le jour raconté
   (le cas « bien plus tard »). Une vidéo ancrée sans jour connu n'a droit qu'au lien « illustration ». Une vidéo
   d'ambiance abstraite n'a pas de jour : la garde ne s'y applique pas, le lien personnage oui.
5. Sinon, aucune vidéo.

| Réglable (admin, par environnement) | Fixe (code) |
|---|---|
| Première vidéo (tour) | Garde chronologique |
| Espacement entre deux vidéos | Jamais deux fois la même vidéo dans un appel |
| Maximum par appel | Une vidéo à la fois ; l'extrait du film passe avant |
| Présentation (pendant / après la réponse) | Seuils de confiance du sélecteur ; ambiance seulement avec un lien personnage |
| Démarrer à la phrase repère | Les notes ne changent jamais le choix |
| Son sous la voix, muet sur smartphone | Pas de vidéo plutôt qu'une mauvaise |
| Lien d'ambiance oui / non | |

**Mécanique** : espacement plus court quand le récit enchaîne des souvenirs liés (à mesurer, jamais changé sans le
dire) ; préchargement du début des 2 ou 3 vidéos candidates dès que le choix commence, contre le délai de chargement.

## Comment mesurer

- **Banc de rejeu** (`npm run eval:cinematics`) avec, comme corpus prioritaire, les cas classés « Algorithme » par la
  page Retours (tour, vidéo attendue ou vidéo à éviter).
- Indicateurs, par ordre d'importance :
  1. **contresens** (note 0, « pas à ce moment ») : viser 0 ;
  2. **souvenirs couverts** : tours qui racontent un souvenir doté d'une cinématique et qui la reçoivent ;
  3. moments manqués « Algorithme » retrouvés ;
  4. note moyenne ;
  5. délai entre le choix et l'image.
  La variété n'est plus un objectif en soi.
- Après chaque lot qui change le jeu : un appel réel en mode test, journal avant / après.

## Maquette de la page Retours

```
Retours cinématiques     [7 j | 30 j]   [Ulrich · Romed · Benoît ▾]
┌ L'essentiel ──────────────────────────────────────────────────┐
│ 19 retours · 6 notes (moy. 4,0) · 1 contresens · 10 manqués    │
│ À traiter : 4 Algorithme · 1 Décrire · 1 Refaire · 4 Créer     │
└───────────────────────────────────────────────────────────────┘
[ Actions ]  [ Analyse ]                        ← deux onglets

Actions : une carte = un moment, une action proposée, modifiable
┌ ALGORITHME  Max raconte qu'il s'est effondré (c206c164, tour 8) ┐
│ « Je me suis… effondré… »   Vidéo existante : Max s'effondre    │
│ [Ajouter au banc]  [Changer d'action ▾]  [Traité]               │
└─────────────────────────────────────────────────────────────────┘
┌ DÉCRIRE  Emma appelle Mona : vidéo réservée à Emma              ┐
│ [Ouvrir la fiche Notion]  [Traité]                              │
└─────────────────────────────────────────────────────────────────┘
┌ REFAIRE  Max, Emma et Leo figés : « jeu trop exagéré »          ┐
│ À changer : jeu   [Préparer pour la production]                 │
└─────────────────────────────────────────────────────────────────┘
┌ CRÉER  L'hôtel, onirique (2 demandes)                           ┐
│ Scène · personnes · lieu · jour · émotion   [Préparer]          │
└─────────────────────────────────────────────────────────────────┘

Analyse (lecture seule) : par cinématique (note, contresens, moments),
par jour du film, raisons de blocage du journal.
```

L'action est proposée sans modèle quand c'est sûr (moment manqué avec une vidéo existante nommée → Algorithme ;
note 0 → Algorithme ; moment manqué sans vidéo → Créer), sinon par le brouillon déjà existant, toujours validé par
un humain. Écriture en ajout seul, comme au lot 4 du plan précédent (nouvelle ligne `source: 'admin'`, aucune
migration). « Préparer » produit une fiche prête pour la centrale de production : export seulement.

## Lots

Un lot par conversation : livré, puis arrêt et prompt de reprise du suivant.

- **Lot 0 — règle du passé retirée** : fait (PR 494). Reste : publication et appel réel.
- **Lot 0 bis — ce plan** : docs, tâche Notion.
- **Lot 1 — page Retours : l'essentiel et les actions** : fait le 12 décembre (règles dans
  `src/services/cinematicFeedbackActions.ts`, page vérifiée sur l'admin locale, rien enregistré ; publication à faire).
  Sur les 19 retours réels : 4 Algorithme, 1 Décrire, 1 Refaire, 3 Créer, 4 à choisir. Prévu à l'origine (code client, aucune migration) : Refonte de
  `src/components/CinematicFeedbackPanel.tsx` (onglets Actions / Analyse, bandeau Essentiel), règles pures dans
  `src/services/cinematicFeedbackBoard.ts` (action proposée, regroupement corrigé, statut « traité »), « Ajouter au
  banc » par export vers `docs/eval/cinematiques_annotations.json`. Vérifié sur l'admin locale avec les lignes réelles.
- **Lot 2 — décrire les cinématiques** : fait le 12 décembre. `npm run eval:cinematic-memories` (règles dans
  `src/services/cinematicMemoryDraft.ts`) a produit le [brouillon](eval/cinematiques_souvenirs_brouillon.md) des
  49 cinématiques (0,065 $) : 28 reliées à au moins un souvenir, 21 ambiances, 27 lignes ⚠. Le modèle choisit
  seulement des souvenirs de la liste des personnages ; jour et lieu viennent du titre du souvenir, jamais devinés.
  `sync-notion` lit « Jour du film », « Lieu » et « Ambiance » (colonnes `film_day`, `place`, `ambiance`), et
  continue sans elles tant que la migration n'est pas appliquée. **Restent, sur accord d'Ulrich** : migration
  collée dans Lovable, redéploiement de `sync-notion` prouvé par un appel réel, création des propriétés et report
  du brouillon par Ulrich ou Romed. Voir « Résultat du lot 2 » ci-dessous.
- **Lot 3 — algorithme souvenir, ambiance et garde chronologique** : fait le 12 décembre, derrière le réglage
  « Montrer le souvenir raconté, dans l'ordre du récit » (`MEMORY_LINK`, éteint partout). Règles dans
  `src/services/cinematicMemoryLink.ts`. Voir « Résultat du lot 3 » ci-dessous.
- **Lot 4 — préchargement et « existe / à créer »** : fait le 12 décembre (recadré par Ulrich après son appel du
  12 décembre, 17 h 34). Préchargement derrière « Préparer les vidéos pendant le choix » (`PRELOAD`, éteint partout) ;
  explication sur chaque « il en manque une » de la page Retours. Voir « Résultat du lot 4 » ci-dessous.
- **Lot 5 — départ avant le délai, espacement pendant un récit, réglages regroupés** : fait le 12 décembre. L'appel
  avec `PRELOAD` a montré la vraie cause des vidéos perdues : le lecteur attendait plus longtemps que le délai. Corrigé
  pour tous ; écart plus court derrière « Écart plus court pendant un récit » (`RECOUNT_SPACING`, éteint partout) ;
  page Cinématiques en quatre blocs. Voir « Résultat du lot 5 » ci-dessous.
- **Lot 6 — appel réel et fiches de production** : fait le 12 décembre. Voir « Résultat du lot 6 » ci-dessous.
  Le chantier est fini côté jeu ; la suite est un nouveau chantier, la batterie de génération
  ([plan](plan_batterie_cinematiques.md), décidé avec Ulrich le 12 décembre au soir ;
  [reprise lot 1](prompt_reprise_batterie_lot_1_bases_sources.md) : bases de sources, de plans et d'essais, prompt
  validé par un humain, envoi aux services, retour par Gumlet).

## Résultat du lot 2 (12 décembre 2026)

**Type « souvenir / ambiance » : pas de propriété de type.** Une cinématique reliée à un souvenir (Timeline) ou à
un jour est un souvenir ; sans souvenir ni jour, c'est une ambiance abstraite. Une seule case suffit pour le cas
double : « Ambiance », cochée quand une vidéo qui montre un moment précis peut aussi servir d'échappée. Règle :
`cinematicKinds` dans `supabase/functions/_shared/videoMetadata.ts`. Le jour d'une vidéo est « Jour du film », sinon
le jour de son souvenir le plus ancien (`cinematicFilmDay` ; les souvenirs plus tardifs racontent ce moment).

**Relecture de l'agent sur les cas connus** (à confirmer par Ulrich ou Romed) :

| Cinématique | Proposé | Avis |
|---|---|---|
| Max s'effondre fin du film | `max:J-1.14`, `max:J-1.15`, J-1, devant le chalet | Juste (le moment manqué `c206c164` t8). |
| Max avec la voiture qui s'ouvre | `max:J-4.10`, J-4, dans la vieille voiture | Juste (le thermos, `578ae76f` t4). « animal » à l'écran : à retirer. |
| Emma cherche reception (les deux) | `emma:J-3.01`, J-3, forêt près du chalet | Juste ; reste réservée à Emma par « Personnages » (choix éditorial). |
| Max regarde le mort / perdu devant le mort | `max:J-3.16`, J-3, abri pour bois | Juste (`c206c164` t4). |
| Emma regard feu avec Max | `J-5.19` / `J-5.21` (premier repas), J-5 | **Douteux** : fronts qui se touchent, « tu m'aimerais encore ? » devant la cheminée (`max:J-4.17`, `emma:J-4.16`) semble plus proche ; c'est la vidéo notée 0 « bien plus tard ». |
| Max, Emma et Leo figés avec coup de feu | `J-3.07` / `J-3.09` | Douteux : l'explication du modèle parle de J-1. |
| Max et Emma lueur de bougie | `permanent.06` (leur rencontre) | Faux probable : à laisser en ambiance ou à dater. |
| La biche sort du bois | chevreuil de J-5 et de J-1 | Deux moments : choisir, ou laisser en ambiance. |

**Ce qui n'est pas fait** : aucune écriture dans « Vidéos AVA » (ni valeurs ni propriétés), migration non
appliquée, `sync-notion` non redéployée, sélection inchangée. Les images n'ont pas été regardées.

## Résultat du lot 3 (12 décembre 2026)

**Ce qui est en place, réglage allumé** (présentation « pendant la réponse » seulement) :

1. **Souvenir** : une cinématique dont « Timeline » porte un souvenir donné au personnage à ce tour, **et** dont la
   réplique reprend un mot concret écrit par l'équipe (titre, contexte, description ; mot rare dans le catalogue),
   passe d'abord, choisie par le code, sans modèle ni attente. Ordre : rang du souvenir, puis priorité.
2. **Illustration** : le sélecteur actuel, sur les seules vidéos qui passent la garde.
3. **Ambiance** : permise aux deux expériences quand le personnage dit ce qu'il ressent maintenant ; seulement une
   vidéo d'ambiance (sans souvenir ni jour, ou case « Ambiance ») qui est la sienne (nommée dans « Personnages »,
   jamais par « all », ou un de ses souvenirs).

**Garde chronologique** (fixe) : le jour raconté est celui du souvenir daté le mieux classé du personnage ; une vidéo
ancrée d'un jour plus tardif est retirée ; ancrée sans jour, elle ne va qu'au sélecteur ; une ambiance n'a pas de jour.
Chaque ligne du journal porte `memoryLink` (niveau choisi, jour raconté, refus). Réglage éteint : choix inchangé.

**Banc** ([mesures](eval/cinematiques_souvenirs_lot_3_20261212.md), 78 tours, 19 retours) : contresens inchangé
(2 / 2 : « Emma regard feu » n'a ni souvenir ni jour, la garde ne peut rien), souvenirs couverts 12 → 13 sur 80 dans
la chaîne (18 → 21 au sélecteur), 4 choix faits par le code sans modèle, tous justes (Max regarde le mort, Max
s'effondre, la voiture du thermos). Correction en cours de lot : un souvenir **donné** n'est pas toujours **raconté**
(« Max regarde le mort » pendant le fusil) ; d'où l'exigence d'écho.

**Pour que la garde serve** : remplir « Jour du film » au moins pour « Emma regard feu avec Max » et les vidéos sans
souvenir. **Restent, sur accord d'Ulrich** : allumer le réglage sur un environnement de test, un appel en mode test,
publication.

## Résultat du lot 4 (12 décembre 2026)

**Appel d'Ulrich lu** (sandbox-ulrich, `MEMORY_LINK` allumé à 17 h 33, session `6c80fb87`, 12 tours, Max) : 6 choix,
3 montrés à temps, **3 perdus parce que la vidéo n'était pas chargée** au bout de 2,5 s (`startMissing: "media"`) :
« Max avec la voiture qui s'ouvre » (tour 5, souvenir J-4.10, montrée au tour 6), un choix du sélecteur (tour 10),
« Max regarde le mort » (tour 11, souvenir J-3.16, montrée au tour 12). Ce sont les deux « un tour trop tard » : le
choix était juste, le chargement trop lent. Une vidéo déjà vue démarrait en 0,8 à 1,1 s.
Le « il en manque une » du tour 4 (le fusil braqué sur Emma et Ava) : l'espacement gardait le tour libre (dernière
au tour 2, 3 tours d'écart) ; J-1.14 a sa cinématique, J-1.13 n'en a aucune. Celui du tour 11 : « Max découvre
l'homme inconnu sous l'abri effondré » existe, mais comme **extrait du film** ; les cinématiques ne prennent pas les
extraits. Aucune vidéo n'a de « Jour du film » (0 sur 86) : la garde chronologique ne s'appuie que sur les souvenirs.

**Préchargement** (`src/services/cinematicPrewarm.ts`, réglage `PRELOAD`) : dès que le prompt du personnage est
prêt, les cinématiques des souvenirs qui lui sont donnés (3 au plus, jamais un extrait, jamais une déjà jouée, rien
si l'espacement garde le tour libre) ; puis, au début du choix, le souvenir choisi ou les meilleures candidates du
sélecteur. Ce qui est demandé : la liste du flux, la piste son, deux qualités d'image et leurs 4 premières secondes
(requêtes simples, par plages d'octets). Rien n'est attaché au lecteur, rien ne joue sans choix. Le journal du tour
porte `prewarm` (`warm`, `warming`, `cold`, avance en ms) sur la lecture et sur l'annulation.
**Mesure** (réseau, depuis Zurich, 4 vidéos jamais demandées) : début froid 0,6 à 2,5 s, préparé 0,5 à 1,2 s.
[Détail](eval/cinematiques_souvenirs_lot_4_20261212.md).

**Page Retours** (`src/services/cinematicMissedExplanation.ts`) : chaque « il en manque une » dit, en une phrase,
si la cinématique **existe et a été écartée** (espacement, pas chargée à temps, sélecteur, réplique trop courte,
cinématique précédente encore à l'écran), **existe seulement en extrait du film**, ou **n'existe pas : à créer**,
souvenir par souvenir (trois au plus). Lu dans le journal du tour ; sans le réglage « souvenir » lors de l'appel,
la page dit que les souvenirs du tour sont inconnus.

**Pas fait ici** : espacement pendant un récit et regroupement des réglages (lot 5), appel réel avec `PRELOAD`
(réglage à allumer par Ulrich), publication.

## Résultat du lot 5 (12 décembre 2026)

**Appel d'Ulrich lu** (sandbox-ulrich, `MEMORY_LINK` et `PRELOAD` allumés à 19 h 30, session `3e99cccb`, Max,
12 tours) : 7 choix, **2 montrés, 5 perdus** « pas prête en 2,5 s » (tours 5 à 9), dont 2 préparées à l'avance (91 s
et 29 s). Tour 1 : avant la première vidéo ; tours 3, 4, 11, 12 : écart de 3 tours. La vidéo du tour 10 est partie en
0,5 s parce qu'elle s'était chargée au tour 5. Le « il en manque une » du tour 9 (Emma et Max silencieux face à face)
désigne « Max pense avec Emma » (tour 8) et « lueur de bougie » (tour 9) : choisies, puis perdues.

**Cause** : après la première lecture, le lecteur attend 4 s d'image en réserve avant de lancer une cinématique
(jusqu'à 4 s, réglage du 6 novembre contre les saccades), alors que la présentation « pendant la réponse » abandonne
au bout de 2,5 s. Le préchargement du lot 4 réchauffe le serveur vidéo, pas cette réserve. Le lot 4 attribuait ces
pertes au seul premier chargement : c'était incomplet. Les deux « un tour trop tard » de l'appel `6c80fb87` étaient
déjà des deuxièmes essais d'une vidéo chargée au tour d'avant.

**Correction** (sans réglage, présentation « pendant la réponse ») : le lecteur cesse d'attendre 0,7 s avant le délai
et joue ce qu'il a. Un départ encore perdu note la réserve (`bufferedAheadS`) : 0 dira « rien reçu », proche de 4
« presque prête ». Non mesuré en appel réel : il faut publier, puis appeler.

**Écart pendant un récit** (`RECOUNT_SPACING`, éteint) : même jour raconté que lors de la dernière cinématique, ou le
jour suivant → `MIN_TURNS_BETWEEN_RECOUNT` (2 par défaut, jamais plus que l'écart habituel). « Souvenir suivant de la
Timeline » est lu comme « même jour ou jour suivant » : les références ne disent pas où finit un jour. Banc : 91 → 103 cinématiques sur 204 tours rejoués, « il en manque une » couverts 6 → 10 sur 14, justesse inchangée (13/18). [Mesures](eval/cinematiques_souvenirs_lot_5_20261212.md).

**Page Cinématiques** : quatre blocs, « Le choix du plan » (présentation, souvenir raconté), « Le rythme du montage »
(premier plan, écart, maximum, écart pendant un récit), « Le départ du plan » (phrase repère, préparation), « Le
son ». Le lien d'ambiance ancien (`AMBIANCE_LINK`) reste caché, comme avant.

## Résultat du lot 6 (12 décembre 2026)

**Appel réel après publication** (version publiée `b149abfc`, sandbox-ulrich, session `ab50af53`, 21 h 51, Max,
9 tours) : **7 choix, 5 montrés** en 1,2 à 1,7 s, 4 notes de 5, aucun moment manqué (avant la correction du lecteur :
2 montrés sur 7). Deux pertes : une vidéo jamais demandée, rien reçu (`bufferedAheadS` 0, réseau) ; une avec 4 s de
réserve mais sans image au délai (cause non établie, cas unique). `RECOUNT_SPACING` allumé sur sandbox-ulrich,
-romed et -benoit ; à 1 tour d'écart habituel, il ne change rien sur sandbox-ulrich.

**Fiches** : [cinematiques_fiches_production_20261212.md](eval/cinematiques_fiches_production_20261212.md), une
fiche par future ligne de la centrale (structure toujours non décidée) : R1 Refaire « figés avec coup de feu » (Romed
contre, Ulrich 5/5 : à trancher) ; C1 l'hôtel onirique (J-2) ; C2 Peter ; C3 l'arrivée sous la neige ; C4 devant le
chalet, un plan suspendu par moment (6 souvenirs de J-1 sans cinématique, priorité la plus haute) ; C5 Max et Emma
silencieux. Et quatre fiches « Vidéos AVA » à compléter (Décrire), dont « Emma sous la menace de Max », qui porte
`max:J-1.13` mais reste réservée à Emma. Rien écrit dans Notion hors la tâche.

## Réponses d'Ulrich (12 décembre 2026)

1. **Fiches** : oui. L'agent prépare un brouillon ; Ulrich ou Romed le reportent dans « Vidéos AVA ».
2. **Ambiance** : permise pour les deux expériences. Une émotion actuelle qui résonne avec un moment du film appelle
   une cinématique sans ancrage dans le temps ni le lieu, une échappée abstraite dans la tête du personnage. Le lien
   avec le personnage est indispensable. Idée à évaluer au lot 2 : un type « ambiance abstraite » et / ou
   « souvenir » (une cinématique peut être les deux).
3. **Page Retours** : utilisée par Ulrich, Romed et Benoît. Vocabulaire de tournage et de production, pas de
   termes techniques ; chaque carte dit qui a fait le retour ; filtre par testeur.

## Limites

Base Caractères et « Vidéos AVA » en lecture seule. Aucun réglage, aucune publication sans accord. Le corpus reste
petit (19 retours) : chaque lot qui change le jeu se termine par un appel réel en mode test.

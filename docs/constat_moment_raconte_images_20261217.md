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

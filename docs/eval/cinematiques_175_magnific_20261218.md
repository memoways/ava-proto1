# Image 175 : comparatif de modèles vidéo sur Magnific (18 décembre 2026)

Plan Notion « J-3.12 — L'homme attaché, moment suspendu (Magnific) », souvenir `max:J-3.12` (J-3, abri pour bois),
image de départ 175 « L'homme inconnu, mains liées au poteau de l'abri, tête baissée ». Même méthode que la manche 278
(Runway, [rapport](cinematiques_278_comparatif_modeles_20261218.md)), cette fois sur Magnific, **entièrement par l'API**
(Space, devis, lancement, attente, téléchargement), sans geste manuel.

## Ce qui a été fait

- **Outils** : `video_generate`, `simulate_cost`, `simulate_spaces`, `spaces_state`, `spaces_run`, `spaces_wait`,
  `creations_wait` et `creations_get` sont exposés par le connecteur Magnific. Rien ne manquait.
- **Voie** : le Space « Image 175 — moment suspendu (comparatif modèles) » (image 175 en première et dernière image de
  6 générateurs, 10 s, 16:9). Devis par `simulate_spaces` nœud par nœud (« exact »), annoncé à Ulrich, **lancement après
  son accord** sur le total : 4 920 crédits. Pas de mode Relax par l'API.
- **Image** : 175 (1920×1012) sans 60 px de chaque côté, puis 1920×1080 (recette du § 6 bis du plan de batterie).
  Déposée par Ulrich sur le Space, reliée en première et dernière image (Kling 2.5 : première image seule, le nœud n'a
  pas de connexion de fin).
- **Prompt** : celui d'Ulrich (brume légère, respiration, attente, micro-jeu, son étouffé, boucle). Kling 2.5 : sans la
  première phrase ni la phrase « Audio ».
- **Coût réel** : **4 640 crédits** (solde 576 160 → 571 520). Kling 2.5 a été refusé avant génération et n'a rien
  coûté (4 920 − 280).
- **Ralenti ×2** sur chaque vidéo reçue, gratuit, en local (ffmpeg `minterpolate` à 48 i/s puis `setpts=2*PTS`, son
  `atempo=0.5`, 20 s). Brut et ralenti sont joints à la même ligne Essais.
- **Mesures** (ffmpeg) : ressemblance (SSIM) dernière/première image (boucle) ; SSIM de la première image et de l'image
  du milieu avec 175 recadrée au format de la vidéo (fidélité) ; écart moyen entre images successives et pic (mouvement) ;
  niveau sonore (EBU R128, crête). Planches de 12 images et bande de visages agrandis.
- **Réseau** : le proxy refusait le CDN Magnific ; `pikaso.cdnpk.net` ajouté à l'environnement cloud (accord d'Ulrich).

## Résultats

Grille sur 14 : visage, jeu, arme et pose, suspension, boucle, fidélité, **brume** (ajoutée pour ce plan), de 0 à 2
chacun. Boucle : 2 si SSIM ≥ 0,93, 1 entre 0,70 et 0,93, 0 en dessous. Lecture de l'agent sur planches ; Ulrich juge, et
écoute le son.

| Modèle | Déf. | Crédits | Boucle (SSIM) | Fidélité 175 (1re / milieu) | Mouvement (moy. / pic) | Son (LUFS / crête) | Grille |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Seedance 2.5 (brouillon) | 854×480 | 2 000 | 0,979 | 0,88 / 0,87 | 0,12 / 0,47 | −32,6 / −14,7 | 11 |
| Seedance 2.0 Fast | 864×496 | 1 200 | 0,965 | 0,85 / 0,83 | 0,19 / 0,47 | −29,0 / −11,5 | 11 |
| MiniMax H3 Max | 832×480 | 500 | 0,937 | 0,77 / 0,71 | 0,30 / 0,88 | −32,6 / −12,3 | 11 |
| MiniMax H3 Max Turbo | 832×480 | 240 | 0,934 | 0,77 / 0,74 | 0,30 / 0,88 | −33,8 / −17,9 | 11 |
| Seedance 2.0 Mini | 864×496 | 700 | 0,500 | 0,87 / 0,61 | 1,09 / 4,95 | −25,6 / −7,0 | 6 |
| Kling 2.5 (720p, muet) | — | 0 (devis 280) | — | — | — | — | refusé |

Détail des points :

| Modèle | Visage | Jeu | Arme, pose | Suspension | Boucle | Fidélité | Brume |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Seedance 2.5 | 2 | 1 | 2 | 2 | 2 | 2 | 0 |
| Seedance 2.0 Fast | 2 | 1 | 2 | 2 | 2 | 2 | 0 |
| MiniMax H3 Max | 2 | 2 | 1 | 2 | 2 | 1 | 1 |
| MiniMax H3 Max Turbo | 2 | 2 | 1 | 2 | 2 | 1 | 1 |
| Seedance 2.0 Mini | 1 | 1 | 1 | 1 | 0 | 0 | 2 |

![Visages agrandis, 8 instants par vidéo. De haut en bas : Seedance 2.5, Seedance 2.0 Fast, Seedance 2.0 Mini, H3 Max, H3 Max Turbo](cinematiques_175_visages_20261218.jpg)

Ce qu'on voit :

- **Seedance 2.5 et 2.0 Fast** : cadre, visage, fusil et poteau comme sur 175, boucle sans saut, **mais presque rien ne
  bouge** et **aucune brume** visible. Risque : en ralenti ×2, un plan qui semble figé. Fast donne un résultat très
  proche de Seedance 2.5 pour 1 200 crédits au lieu de 2 000.
- **MiniMax H3 Max et Turbo** : le meilleur jeu (la tête s'incline un peu, la bouche se ferme), brume légère, boucle
  propre. **Point d'attention : un filet de vapeur sort du bout du canon**, qui peut se lire comme de la fumée de tir
  malgré « no gunshot » (plus net chez Turbo). Turbo coûte 240 au lieu de 500 pour un résultat quasi identique.
- **Seedance 2.0 Mini** : seul modèle où la brume se voit nettement, mais il **recompose le plan** : le fusil et la
  main glissent dans le cadre et ne sont plus ceux de 175, le visage bouge, les lèvres s'entrouvrent, et il ne revient
  pas à 175 (boucle 0,50). À écarter pour ce plan.
- **Kling 2.5** : refusé par le filtre de sécurité du fournisseur (`content_flagged`), sans coût. Cause probable, comme
  Gemini sur 278 : l'arme pointée sur une personne attachée. Non relancé.

## Comparaison Runway (278) et Magnific (175) : Seedance 2.5 et H3 Max

À lire avec prudence : images différentes (278 : Max pointe le fusil, 175 : l'homme attaché), durées différentes
(6 s contre 10 s) et crédits de deux services différents, qui ne se convertissent pas.

| Modèle | Service, image | Durée, déf. | Crédits | Boucle | Mouvement | Son (LUFS) |
| --- | --- | --- | --- | --- | --- | --- |
| Seedance 2.5 | Runway, 278 | 6 s, 480p | 120 (Runway) | 0,978 | 0,19 | −30,8 |
| Seedance 2.5 | Magnific, 175 | 10 s, brouillon | 2 000 (Magnific) | 0,979 | 0,12 | −32,6 |
| H3 Max | Runway, 278 | 6 s, 480p (832×480) | 30 (Runway) | 0,960 | 0,40 | −31,9 |
| H3 Max | Magnific, 175 | 10 s, 480p (832×480) | 500 (Magnific) | 0,937 | 0,30 | −32,6 |

- Le comportement du modèle se retrouve d'un service à l'autre : Seedance 2.5 reste le plus calme, avec une boucle sans
  saut (0,98 des deux côtés) ; H3 Max garde un jeu plus marqué et une boucle un peu moins serrée. Même ordre, même
  risque (Seedance trop figé).
- Sur Magnific, Seedance 2.5 est en **brouillon** (854×480) et reste à finaliser en HD avant le **1er janvier 2027** si
  l'on veut une meilleure définition (`video_finalize_draft`) ; sinon il faut le régénérer.
- Le coût par seconde n'est pas comparable entre services (unités différentes). À l'intérieur de Magnific, Turbo (24 par
  seconde) coûte la moitié de H3 Max (50) et un peu plus du huitième de Seedance 2.5 (200).

## Leçons pour le prompt

- **Image de fin = image de début** : boucle sans saut chez Seedance 2.5, Fast et H3 Max ; ne suffit pas chez Seedance 2.0
  Mini (0,50), comme Kling sur 278. Toujours contrôler la boucle par mesure.
- **Brume** : aucun modèle propre n'en fait vraiment (Seedance 2.5 et Fast : rien ; H3 : un peu). Si Ulrich tient à la
  brume, tester une phrase plus appuyée ou une intensité plus haute sur Fast (peu cher) et sur H3 Max Turbo.
- **Fusil** : « no gunshot, no muzzle flash » n'empêche pas la vapeur au bout du canon chez H3. À surveiller en jugeant.
- **Micro-jeu** : lu avec retenue par les Seedance, un peu plus librement par H3 ; aucun sanglot ni parole ici.

## Suite proposée (à valider par Ulrich, devis avant envoi)

H3 Max Turbo, Seedance 2.0 Fast et Seedance 2.5 avec une phrase de brume plus marquée, et une phrase interdisant la vapeur
au bout du canon pour H3 ; Kling 2.5 relancé seulement avec un prompt adouci, si Ulrich le veut. Estimation au tarif
constaté : 240 + 1 200 + 2 000 = 3 440 crédits pour les trois.

## Limites

- Lecture faite sur des planches de 12 images et des visages agrandis : tremblements fins, respiration et contenu du son
  restent à juger par Ulrich.
- Le SSIM avec 175 de H3 (0,71 à 0,77) est bas en partie à cause de son format 832×480 ; celui des Seedance 2.0 en 864×496
  l'est aussi un peu.
- La brume est jugée à l'œil sur planches : « 0 » veut dire non visible à cette échelle, pas absente.
- L'agent n'a posé ni « Retenu » ni « Écarté » : tous les essais reçus sont « À juger ». Aucun « Commentaire humain »,
  aucune base Caractères touchée, ni Gumlet, ni page « Vidéos AVA ».

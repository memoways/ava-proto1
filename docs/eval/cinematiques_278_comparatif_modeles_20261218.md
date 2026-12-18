# Image 278 : comparatif de modèles vidéo, manche 1 (18 décembre 2026)

Plan Notion « J-1.13 — Max pointe le fusil, souvenir suspendu (comparatif modèles) », souvenirs `max:J-1.13` et
`emma:J-1.13`, image de départ 278. Demande d'Ulrich : trouver les modèles et la manière de prompter qui gardent le
visage et le jeu de l'acteur, pour un souvenir pénible, ultra-ralenti, en boucle.

## Ce qui a été fait

- **Service** : Runway, pour les 10 essais. Higgsfield : l'image 278 n'était pas sur le tableau (pas d'outil de dépôt
  dans cette session). Les 8 nœuds préparés restent prêts sans lancement. Magnific : le connecteur de cette session n'a
  pas de génération vidéo.
- **Image** : 278 (1920×1012) sans 60 px de chaque côté, puis agrandie en 1920×1080. En image de début, et en image
  de fin quand le modèle l'accepte.
- **Prompt A**, le même partout (texte dans le plan Notion et dans chaque ligne Essais). Trois adaptations, notées dans
  la ligne de l'essai : sans clause de fin (Grok, Gen-4.5, Muse), sans phrase sur le son (Gen-4.5, pas de son),
  « Recreate exactly the shot of the reference image » (Muse, pas d'image de début possible).
- **Réglages** : 6 s, 16:9, la plus basse définition offerte (360p à 720p selon le modèle), son activé.
- **Coût** : devis 847 crédits, dépense réelle 833 (Gemini bloqué, remboursé). Solde après : 2085 crédits.
- **Ralenti ×2** sur chaque vidéo reçue, gratuit, en local (ffmpeg `minterpolate` à 48 i/s puis `setpts=2*PTS`, son
  `atempo=0.5`). Brut et ralenti sont joints à la même ligne Essais.
- **Mesures** : ressemblance (SSIM) entre dernière et première image (boucle) et avec 278 (fidélité), écart moyen entre
  images successives (mouvement), niveau sonore (EBU R128 et crête). Planche de 12 images et bande de 8 visages
  agrandis.

## Résultats

Grille sur 12 : visage, jeu, arme et pose, suspension, boucle, fidélité, de 0 à 2 chacun. Le son est mesuré, mais
c'est Ulrich qui le juge à l'oreille.

| Modèle | Déf. | Crédits | Boucle (SSIM) | Mouvement | Son (LUFS) | Grille |
| --- | --- | --- | --- | --- | --- | --- |
| Seedance 2.5 | 480p | 120 | 0,978 | 0,19 | −30,8 | 12 |
| Seedance 2.6 | 720p | 192 | 0,974 | 0,27 | −29,9 | 12 |
| MiniMax H3 Max | 480p (832×480) | 30 | 0,960 | 0,40 | −31,9 | 11 |
| Kling 4.5 | 480p | 40 | 0,721 | 0,43 | −27,0 | 9 |
| Veo 3.1 | 720p | 240 | 0,858 | 0,93 | −28,0 | 6 |
| Grok Imagine 1.5 | 480p | 61 | 0,375 | 1,25 | −54,1 | 6 |
| Wan 3.0 | 480p | 30 | 0,977 (raccord forcé) | 1,88 (pic 10,3) | −36,4 | 5 |
| Muse Video 2 | 720p | 48 | 0,467 | 1,63 | −30,5 | 4 |
| Gen-4.5 | 720p | 72 | 0,473 | 3,39 | sans son | 1 |
| Gemini Omni 1.2 Flash | 360p | 0 | — | — | — | bloqué |

![Visages agrandis, 8 instants par vidéo. De haut en bas : Seedance 2.5, Seedance 2.6, Kling 4.5, Veo 3.1, H3 Max, Wan 3.0](cinematiques_278_visages_20261218.jpg)

Ce qui casse :

- **Veo 3.1** : sanglot bouche grande ouverte, proche de la parole ; la tête tourne et le visage dérive.
- **Kling 4.5** : grimace qui s'ouvre sur la seconde moitié ; ne revient pas à 278 malgré l'image de fin.
- **Wan 3.0** : la caméra recadre pendant le plan, puis saute d'un coup sur l'image de fin à la dernière image.
- **Grok Imagine 1.5** : Max relève la tête vers la caméra ; son presque inexistant.
- **Muse Video 2** : sans image de début, il recompose le plan au lieu de l'animer.
- **Gen-4.5** : Max épaule et tire (fumée aux canons), malgré « does not fire ».
- **Gemini Omni 1.2 Flash** : refusé à l'entrée par le filtre du fournisseur. Cause probable : l'arme pointée sur
  « someone he loves ». Non relancé.

## Leçons pour le prompt

- **Image de fin = image de début** : chez Seedance et H3 Max, elle donne une boucle sans saut. Chez Wan, elle crée un
  saut. Chez Kling, elle ne suffit pas. Il faut contrôler le saut par mesure, pas seulement à l'œil sur la dernière image.
- **« Camera completely fixed on a tripod »** reste tenu chez Seedance, H3 Max et Kling, comme aux lots 4. Il ne
  suffit pas chez Wan, Grok, Muse et Gen-4.5.
- **Le micro-jeu** (« eyelids slowly closing », « jaw trembling ») est bien lu par Seedance et H3 Max. Il est
  surinterprété par Veo et Kling, qui l'amplifient en sanglot. Pour ces deux modèles, la variante B (courte) ou une
  intensité plus basse est à essayer.
- **Le risque des meilleurs** : Seedance 2.5 bouge si peu qu'en ralenti ×2 le plan peut sembler figé. La variante D
  (micro-jeu un peu plus marqué) mesure si l'on gagne en souffrance sans perdre le visage.

## Suite proposée (manche 2, à valider par Ulrich, devis avant envoi)

Seedance 2.5, Seedance 2.6 et MiniMax H3 Max × variantes B (courte), C (subjective) et D (micro-jeu plus marqué), plus
une version de 10 s sur le meilleur. Estimation au tarif constaté : environ 1 130 crédits pour les 9 essais de 6 s
(3 × 120 + 3 × 192 + 3 × 30), plus 200 à 320 pour la version de 10 s.

## Limites

- Lecture faite sur des planches de 12 images et des visages agrandis : les tremblements fins et le contenu du son
  restent à juger en lecture par Ulrich.
- Le SSIM avec 278 de H3 Max (0,77) est bas en partie à cause de son format 832×480, différent du 16:9 de la source.
- L'agent n'a posé ni « Retenu » ni « Écarté » : tous les essais sont « À juger ».

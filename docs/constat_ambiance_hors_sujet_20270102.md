# Constat — les cinématiques hors sujet ne viennent pas de l'ambiance (2 janvier 2027)

Question de départ : `AMBIANCE_LINK` vaut « non » partout, mais des vidéos d'ambiance passent quand même. Est-ce la cause des vidéos jugées
« la plupart du temps hors sujet » par un testeur (session `8416ecbd`, 1er janvier) ? **Rien ne l'indique : le hors-sujet mesuré vient du lien concret.** La règle de choix ne change donc pas.

## Le contournement était voulu

Ulrich, 12 décembre 2026 : l'ambiance est « permise pour les deux expériences » quand le personnage dit une émotion actuelle, avec une vidéo
à lui ([plan](plan_cinematiques_souvenirs.md#réponses-dulrich-12-décembre-2026)). `MEMORY_LINK` (#499), puis `TOLD_MOMENT` (#553), remplacent
l'ancienne règle `AMBIANCE_LINK`, qui « reste caché » dans l'admin. Aucune phrase ne dit mot pour mot que ce réglage sera ignoré, et un tableau du
même plan le cite encore parmi les réglages : c'est la permission de l'ambiance qui a été décidée. Les cinq environnements ont les deux allumés : `AMBIANCE_LINK` n'y est jamais lu.

## La session citée

7 vidéos : 2 du moment raconté, 3 par lien concret, **2 par ambiance**. `overlay_selector` dans le journal ne veut pas dire « ambiance » :
c'est le champ `link` qui le dit. En direct, 6 des 7 vidéos ont été notées, toutes 5/5, alors que le questionnaire dit l'inverse : sur cette
session, les deux avis ne s'accordent pas.

## Notes données en direct depuis le 12 décembre (sandbox-ulrich et sandbox-romed)

| Choix du sélecteur | Notes | Moyenne sur 5 |
| --- | --- | --- |
| Ambiance | 13 | 4,2 |
| Lien concret | 110 | 3,3 |

## Rejeu avec et sans ambiance

147 vrais tours où le sélecteur a été interrogé (27 appels depuis le 18 décembre). La règle « émotion actuelle » s'allume sur 103 d'entre eux
(70 %), car elle est large : « je sais », « je ne sais pas », « maintenant » ou un « comment tu vas ? » du joueur suffisent ; les 44 autres ne peuvent pas changer. Ces 103 tours ont été rejoués avec, sans, puis encore avec ambiance, pour voir ce que le modèle
change tout seul. 29 tours étaient réservés, tirés d'avance par l'identifiant d'appel. Deux juges automatiques ont noté chaque couple
réplique et vidéo de 0 (hors sujet) à 2 (juste), sans savoir quelle règle l'avait choisi.

| 103 tours | Vidéos | Hors sujet pour au moins un juge | Pour les deux | Moyenne sur 2 |
| --- | --- | --- | --- | --- |
| Avec ambiance (1er / 2e passage) | 49 / 54 | 14 / 13 | 7 / 8 | 1,15 / 1,16 |
| Sans ambiance | 35 | 12 (34 %) | 4 | 1,11 |
| dont réservés, avec (1er / 2e) | 15 / 17 | 4 / 2 | 1 / 0 | 1,17 / 1,26 |
| dont réservés, sans | 14 | 4 | 0 | 1,21 |

- **Ambiance seule : 12 vidéos, 0 hors sujet, moyenne 1,58** (2e passage : 17, 0 hors sujet, 1,47). Lien concret (1er passage) : 37 vidéos, 14 hors sujet,
  moyenne 1,01.
- Sans ambiance, 20 vidéos disparaissent : 5 hors sujet (toutes par lien concret), 15 qui ne l'étaient pas. 6 autres apparaissent. Seules 7 des
  20 étaient des ambiances. Une partie est du bruit : entre les deux passages avec ambiance, 7 disparaissent et 12 apparaissent aussi.
- Sur la session citée, il ne resterait qu'une vidéo de sélecteur sur les 4 rejouées, et c'est celle que les deux juges trouvent hors sujet.

Couper l'ambiance donnerait moins de vidéos, pas des vidéos plus justes.

## D'où vient le hors-sujet

Du lien concret, sur quelques vidéos qui vont avec tout : « Max court » (3 choix sur 3 hors sujet), « Emma regard feu avec Max » (6 sur 9),
« Max pense avec Emma » (5 sur 13), « Max et Emma lueur de bougie » (3 sur 4), « Emma sort de la famille » (2 sur 5). Le couple s'affiche quand la réplique parle
d'un autre, ou la famille enlacée quand Emma dit ne plus pouvoir approcher ses enfants.

Exiger un mot commun entre la réplique et la vidéo n'aide pas : 10 hors sujet sur 26 avec un mot commun, 11 sur 41 sans.

**Pistes, non décidées** : préciser dans Notion ce que ces cinq vidéos montrent ou leur moment (travail éditorial) ; ou demander au sélecteur de
refuser une vidéo qui montre une autre personne que celle dont on parle, ou le contraire de ce qui est dit (à mesurer avant).

## Consigne de refus : mesurée, non retenue (2 janvier)

Consigne testée hors du dépôt : refuser une vidéo qui montre une autre personne que celle dont on parle, ou le contraire de ce qui est dit, avec
la liste des personnes à l'écran ajoutée à chaque vidéo. Les 147 tours, deux passages par version, 130 couples notés par deux juges neufs.

| 147 tours (1er / 2e passage) | Vidéos | Hors sujet pour au moins un juge | Pour les deux | Moyenne sur 2 |
| --- | --- | --- | --- | --- |
| Règle actuelle | 60 / 65 | 8 / 9 (13 % / 14 %) | 3 / 4 | 1,33 / 1,31 |
| Avec la consigne | 79 / 73 | 14 / 10 (18 % / 14 %) | 7 / 6 | 1,24 / 1,29 |
| dont réservés, règle actuelle | 17 / 18 | 3 / 2 | 0 / 0 | 1,26 / 1,28 |
| dont réservés, avec la consigne | 26 / 25 | 4 / 5 | 1 / 2 | 1,25 / 1,20 |

La consigne fait choisir **plus** de vidéos, pas de meilleures. Consigne et liste des personnes ont été testées ensemble : on ne sait pas laquelle
des deux pousse à choisir. **Le sélecteur ne change pas.**

Avec la règle actuelle, **deux vidéos font 14 des 17 hors-sujet** : « Max pense avec Emma » (7 sur 22) et « Emma regard feu avec Max » (7 sur 17).
La fiche de la seconde dit « proches, mais séparés » quand l'image montre deux fronts qui se touchent ; le sélecteur lit la fiche, les juges voyaient
les deux. Les notes humaines depuis le 12 décembre sont plus partagées : 3,25 sur 5 (12 notes) et 2,92 (13 notes), contre 3,47 pour les vidéos
non citées ici (163 notes). « Max court » est la seule nettement rejetée : 1,50 (6 notes).

Écarter toute vidéo sans souvenir choisie par lien concret supprimerait 48 vidéos sur 60 : trop.

Limites : les juges changent d'un jury à l'autre (75 couples notés deux fois : 19 hors sujet, puis 14) ; comparer les versions entre elles, pas les
pourcentages des deux rejeux. La consigne a été écrite après lecture de tous les mauvais couples, réservés compris. 382 appels au modèle.

## Nouveaux textes pour trois fiches : petit gain (2 janvier)

Écrits après lecture des images, à reporter dans Notion par Ulrich ou Romed (rien n'y a été écrit). Ils racontent la scène sans consigne, car le
personnage lit aussi le Contexte après la vidéo ; 160 caractères au plus, longueur lue par le sélecteur.

- **Max court**
  - Contexte : Max court dans la forêt, fusil à la main, dans l'urgence.
  - Description : Max, seul, court entre les sapins, de face puis de dos, essoufflé. Il porte un pull bleu et tient un fusil.
- **Emma regard feu avec Max**
  - Contexte : Un instant de tendresse entre Emma et Max devant le feu. Ils sont tout près l'un de l'autre, puis Emma relève les yeux, inquiète.
  - Description : Emma et Max, front contre front, devant un feu. Emma tourne lentement les yeux vers nous.
- **Max pense avec Emma**
  - Contexte : Max et Emma sont dans la même pièce sans se parler. Emma attend un mot de Max ; lui détourne les yeux, enfermé dans ses pensées.
  - Description : Max, de près, le regard ailleurs. Derrière lui, Emma, en pull bordeaux, le regarde en silence.

Mêmes 147 tours, mêmes passages sans changement, 118 couples notés par deux juges neufs qui ne voyaient que l'image décrite.

| 147 tours (1er / 2e passage) | Vidéos | Hors sujet pour au moins un juge | Nettement justes pour les deux | Moyenne sur 2 |
| --- | --- | --- | --- | --- |
| Fiches actuelles | 60 / 65 | 12 / 13 | 22 / 20 | 1,38 / 1,33 |
| Nouveaux textes | 70 / 70 | 11 / 13 | 27 / 28 | 1,43 / 1,41 |
| dont réservés, actuelles | 17 / 18 | 3 / 3 | 7 / 6 | 1,47 / 1,44 |
| dont réservés, nouveaux | 21 / 22 | 2 / 3 | 12 / 13 | 1,62 / 1,59 |

Le nombre de hors-sujet ne baisse pas ; il y a plus de vidéos justes. « Emma regard feu avec Max » sort moins (17 → 8 sur deux passages), « Max pense
avec Emma » bien plus (22 → 41), avec une moyenne égale (1,43). Ce qui reste : la réplique dit « lui parler » à propos d'Ava, et le couple s'affiche.

À vérifier par l'équipe : dans « Emma regard feu avec Max », l'autre personne a les cheveux bruns et bouclés ; est-ce bien Max ?

## Ce qui a changé

Dans l'admin, le réglage disait « aucun écran ne la montre » : faux, et c'est ce qui a égaré la lecture. Il s'appelle maintenant « Choisir par
l'ambiance, sans règle de récit » et dit quand il est sans effet, et à cause de quel réglage. Un test fixe la règle voulue.

Limites : les juges sont des modèles, d'accord entre eux sur 59 couples sur 90 ; leur accord avec les notes humaines ne prouve
presque rien (0,8 sur 2 pour 5 vidéos notées 0 à 2, 0,63 pour 4 notées 3, 1,3 pour 22 notées 4 ou 5) et ils ne voient que la description des vidéos. Douze ambiances seulement, dont 3 réservées :
0 sur 12 reste compatible avec un vrai taux d'environ 22 %. Chaque tour est rejoué
seul : l'écart entre deux vidéos et le temps de parole restant ne sont pas recomptés. Rejeu : 309 appels à `openai/gpt-5.6-luna`.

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

## Ce qui a changé

Dans l'admin, le réglage disait « aucun écran ne la montre » : faux, et c'est ce qui a égaré la lecture. Il s'appelle maintenant « Choisir par
l'ambiance, sans règle de récit » et dit quand il est sans effet, et à cause de quel réglage. Un test fixe la règle voulue.

Limites : les juges sont des modèles, d'accord entre eux sur 59 couples sur 90 ; leur accord avec les notes humaines ne prouve
presque rien (0,8 sur 2 pour 5 vidéos notées 0 à 2, 0,63 pour 4 notées 3, 1,3 pour 22 notées 4 ou 5) et ils ne voient que la description des vidéos. Douze ambiances seulement, dont 3 réservées :
0 sur 12 reste compatible avec un vrai taux d'environ 22 %. Chaque tour est rejoué
seul : l'écart entre deux vidéos et le temps de parole restant ne sont pas recomptés. Rejeu : 309 appels à `openai/gpt-5.6-luna`.

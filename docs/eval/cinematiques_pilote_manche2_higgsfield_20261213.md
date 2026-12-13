# Pilote cinématiques, manche 2 — Higgsfield, Seedance 2.0 (13 décembre 2026)

Trois essais, un à la fois, par le circuit du [plan](../plan_batterie_cinematiques.md) (§ 6 bis). Tableau
« AVA — Cinématiques (pilote C4) » (`cc641f1e-3511-4da4-91d3-acb6714be53e`), 6 s, 16:9, 720p, son généré, image en
référence (`input_images`).

## Les trois essais

| Plan | Image | Crédits | Lecture agent | Verdict d'Ulrich |
|---|---|---|---|---|
| J-1.06, essai 2 — Agotha pointe Emma | 221 | 27 | Caméra tenue ; la tête d'Agotha tourne dans la première demi-seconde ; son environ -50 dB | **À refaire** : le pistolet ne pointe pas Emma, son visage n'est pas crédible. Reporté |
| J-1.07, essai 1 — Louise sort de la forêt | 229 | 27 | Très stable, deux visages tenus, presque figé ; son environ -49 dB | **Retenu, 4/5** (posé dans Notion) |
| J-1.12, essai 1 — Emma avance | 271 | 27 | Très stable, trois visages en place, fusil bas, presque figé ; son environ -45 dB | **« Bon »** en conversation (Notion : « À juger ») |

Paroles et musique : non vérifiées à l'oreille par l'agent.

## Le pilote C4 au 13 décembre

| Plan | État |
|---|---|
| J-1.06 | À refaire, plus tard, sur demande d'Ulrich |
| J-1.07 | Retenu (Seedance) |
| J-1.08 | Retenu (Seedance, manche 1) |
| J-1.09 | **Abandonné** par Ulrich : la cinématique n'a pas de sens. Aucun essai, aucun remplacement |
| J-1.10 | Retenu (Seedance essai 2 et Grok essai 1). La correction préparée (images 254 et 256) n'a pas été envoyée |
| J-1.12 | Jugé bon en conversation |

Coût du pilote : 243,5 crédits Higgsfield (manche 1 : 104 ; lot 4 bis : 58,5 ; manche 2 : 81). Aucune nouvelle
dépense hors abonnement.

## Ce qui a marché

- Avec « caméra presque immobile » et « personne ne bouge de place », les trois essais tiennent le cadre : le défaut
  « catastrophique » de J-1.06 essai 1 ne revient pas.
- Les gros plans et les groupes sans menace directe (J-1.07, J-1.12) passent au premier essai.

## Ce qui n'a pas marché

- **Prompt contredisant l'image** : J-1.06 disait Agotha « de dos », l'image la montre de trois quarts ; sa tête a
  tourné. Relire chaque prompt contre son image avant l'envoi.
- **Lecture agent trop courte** : stabilité vérifiée, mais ni la visée de l'arme ni la crédibilité du visage.
- **Son d'ambiance** : entre -45 et -50 dB malgré « clear, well audible » dans le prompt. Le prompt ne règle pas le
  niveau. Piste non faite : remonter le niveau du fichier après coup, sans crédit.
- **Mouvement** : les plans sont parfois presque figés. Aucun reproche d'Ulrich sur ce point.

## Suite

Câbler Magnific et le tester sur d'autres images et d'autres moments (demande d'Ulrich, 13 décembre) :
[reprise](../prompt_reprise_batterie_lot_4_ter_magnific.md).

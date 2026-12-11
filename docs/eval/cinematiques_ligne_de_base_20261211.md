# Cinématiques : ligne de base du banc de rejeu (11 décembre 2026)

Lot 5 du [plan](../plan_cinematiques_justesse_notation.md). **Aucun changement de sélection** : code `2769e47e`
(`src/` identique à main pour la sélection), modèle `openai/gpt-5.6-luna`, réglages de `sandbox-ulrich`
(premier tour 2, espacement 3, pas de maximum). Détail chiffré : [JSON](cinematiques_ligne_de_base_20261211.json).

```bash
npm run eval:cinematics -- --build
```
`--build` reconstruit le corpus depuis la base ; `--dry-run` annonce le coût sans appeler le modèle.

## Corpus : maigre

5 sessions (4 `sandbox-ulrich`, 1 `sandbox-romed`), **69 tours** dont 68 rejouables, **18 lignes de retour** :
6 notes (5 à 4-5, 1 à 0), 3 commentaires sans note (non utilisés comme étiquettes), 9 moments manqués, 0 structure
validée. Soit **15 tours étiquetés**.

Les 9 moments manqués ont été lus par l'agent ([annotations](cinematiques_annotations.json), à corriger si besoin) :
4 désignent une vidéo existante, 3 en demandent une pertinente sans la nommer, 2 demandent une vidéo à produire
(hôtel, Peter).

## Deux lectures de chaque tour

- **Comme en appel** : règle du récit au passé, gardes (espacement, personnage, déjà jouée) avec les cinématiques
  réellement jouées avant ce tour, puis sélecteur.
- **Sélecteur seul** : le même sélecteur sur toutes les vidéos du personnage pas encore jouées, règles levées.

## Résultats (2 passages, cumulés)

| Mesure | Comme en appel | Sélecteur seul |
|---|---|---|
| Tours avec une vidéo | 35 / 136 (26 %) | 110 / 136 (81 %) |
| Justesse (vidéo notée 4-5 retrouvée) | 8 / 10 | 8 / 10 |
| Vidéo notée 0 rechoisie | 0 / 2 | 0 / 2 |
| Moments manqués nommés : bonne vidéo | **0 / 8** | 6 / 8 |
| Moments manqués sans vidéo nommée : une vidéo (pertinence non jugée) | **0 / 6** | 6 / 6 |
| Vidéo « à produire » : une autre mise à la place | 0 / 4 | 4 / 4 |
| Distinctes / part du top 3 | 10 / 51 % | 18 / 39 % |
| Latence p50 / p90 / max | 1,07 / 1,25 / 1,50 s | 1,07 / 1,30 / 3,23 s |

Comptes en rejeux (cas × 2 passages). Arrêts « comme en appel » : récit au passé 46, espacement 46, sélecteur sans
choix 9.

Variété **réelle** (journal, 30 jours, tous environnements, lu le 11 décembre) : 236 lectures dans 86 sessions,
46 cinématiques distinctes, top 3 = 29 %.

## Où s'arrêtent les vidéos réclamées

| Moment manqué | Vidéo attendue | Arrêtée par | Sélecteur seul |
|---|---|---|---|
| Le thermos, la voiture | Max avec la voiture qui s'ouvre | récit au passé | la choisit |
| Sous l'abri | Max regarde le mort / Max perdu devant le mort | récit au passé | choisit « Max regarde le mort » |
| Max s'effondre | Max s'effondre fin du film | récit au passé | la choisit |
| Emma au téléphone | les deux « Emma cherche reception » | **personnage** : réservées à Emma, l'appel est avec Max | choisit « transformation in smartphone » |

## Ce que cela dit

1. **Le sélecteur n'est pas le premier frein.** Sur les 7 moments manqués avec une demande de vidéo existante ou
   pertinente (14 rejeux), la règle du récit au passé les arrête tous. Levée, le sélecteur trouve la vidéo nommée
   3 fois sur 4.
2. **Emma au téléphone est impossible en parlant à Max** : le champ « Personnage » de ces vidéos dit qui peut parler
   pendant qu'elles passent, pas qui on voit. À trancher au lot 6 ou 7, sans toucher aux fiches d'ici.
3. **Lever la règle telle quelle remplirait aussi les moments sans bonne vidéo** (4 / 4 « à produire ») : le lot 7
   doit l'assouplir, pas la supprimer, et le banc mesurera le prix.

## Limites

- Les « attendues » viennent de vidéos que ce même sélecteur avait montrées : la justesse mesure surtout sa
  régularité.
- Le modèle varie d'un passage à l'autre : un premier passage complet a donné 6 / 10 en justesse, celui-ci 8 / 10.
  Un écart de 2 sur 10 n'est pas un progrès.
- Non rejoués : temps restant dans la réplique, priorité aux extraits, cinématique encore à l'écran.
- Pertinence des choix sur les moments « sans vidéo nommée » : à juger par un humain.

## Pour conclure vraiment

Viser **30 tours notés 4-5 et 10 notés 0-1**, plus les moments manqués : au rythme des 5 premières sessions (environ
une note et deux moments manqués par appel), **une quinzaine d'appels en mode test en touchant une pastille à chaque
cinématique**. Les mesures « moments manqués » sont déjà exploitables pour le lot 7.

## Coût

136 appels, 254 110 jetons en entrée, 8 501 en sortie, **0,061 $** pour ce passage ; environ 0,12 $ pour le lot
(deux passages complets). Estimation annoncée avant le lancement : 0,066 $ au plus.

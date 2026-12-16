# Campagne de tests de décembre : défauts mesurés appel par appel (gabarit de synthèse)

Campagne : 10 tests en visio menés par Benoît, du 11 au 26 décembre 2026
([configuration](../configuration_campagne_tests_decembre.md)). Ce document cumule les **comptes** des rapports
d'appel. Il ne contient ni nom de testeur ni parole des appels : les rapports détaillés, qui citent les tours,
restent dans `output/eval-campaign/` (ignoré par git). Plan : [plan_banc_conversation.md](../plan_banc_conversation.md#lot-3--relevé-de-campagne-10-décembre-2026).

**Rien ne change dans le jeu pendant la campagne.** Ce relevé observe ; les corrections attendent la fin des tests
(26 décembre) et une décision d'Ulrich.

## Après chaque test (gratuit sauf le juge)

1. Retrouver l'appel : `npm run eval:campaign -- --env sandbox-benoit --list`.
2. Mesurer et juger : `npm run eval:campaign -- --env sandbox-benoit --session <préfixe> --confirm-cost --max-cost-usd 0.5`
   (sans `--confirm-cost` : mesures seules et coût annoncé ; le juge coûte ≈ 0,02 $ par réplique).
3. Lire le rapport `output/eval-campaign/campaign-<préfixe>-….md` : défauts du plus fréquent au plus rare, tours cités.
   Vérifier les citations du juge (non calibré) avant d'en parler.
4. Cumuler : `npm run eval:campaign -- --synthesis`, puis recopier les deux tableaux de `output/eval-campaign/synthese.md`
   ci-dessous (comptes seulement).

## Ce qui est mesuré

| Défaut | Source | Comment |
|---|---|---|
| Fait contredit | juge des faits de `eval:facts` | fiche entière + [registre](faits_romed_20261208.json) ; identifiant du fait ou `fiche` |
| Prémisse fausse acceptée | même juge | la question du joueur affirme un fait faux et la réplique l'accepte |
| Fait concret inventé | même juge | absent de la fiche et du registre, sans les contredire ; signal le plus bruité |
| Phrase déjà dite | mesures S1 (`eval:bench`) | phrase de 4 mots ou plus déjà entendue dans l'appel |
| Souvenir déjà raconté | mesures S1 | deux paires de mots du souvenir déjà dites dans une réplique entendue |
| Tics | mesures S1 (`replyTics.ts`, règles françaises) | points de suspension, relance réflexe, aveu en fin… ; « répétition » comptée en phrase déjà dite |
| Souvenirs racontés à rebours | code du souvenir (J-2 avant J-1) | signal à relire : un retour en arrière peut être voulu |
| Langue | mesures S1 | langue de la réplique ≠ langue de l'appel, ou alphabet non latin |
| Longueur | mesures S1 | médiane et plus longues répliques par personnage (pas de seuil de défaut) |

Limites : le juge ne reçoit pas les souvenirs du personnage (faux « faits inventés »). Le registre de faits vient de l'appel
de Romed (Max « film pas vu », 20 faits dont 4 d'Emma) ; un fait absent du registre n'est jugé que contre la fiche. Les tics
sont écrits pour le français.

## Appels de la campagne

Relevé du 16 décembre (lot 3) : deux nouveaux appels de 3 répliques ou plus dans sandbox-benoit. Un appel de 2 répliques
(`825bf4a8`, essai vidéo du 15 décembre au soir) est écarté. Juge du lot 3 : annoncé 0,728 $, réel 0,480 $ ; cumul des
trois appels : 0,643 $.

| Appel | Date (UTC) | Environnement | Langue | Répliques | Jugées | Défauts | Coût réel |
|---|---|---|---|---|---|---|---|
| `a09519cf` | 2026-12-11 14:21 | sandbox-benoit | fr | 15 | 15 | 31 | 0.163 $ |
| `94ba33ff` | 2026-12-14 20:33 | sandbox-benoit | fr | 41 | 41 | 97 | 0.362 $ |
| `86bdaa75` | 2026-12-15 14:14 | sandbox-benoit | en | 14 | 14 | 12 | 0.118 $ |

## Défauts cumulés

Comptes bruts, faux positifs compris (voir la relecture).

| Défaut | Fois | Appels touchés | Pour 10 répliques |
|---|---|---|---|
| Tic : Points de suspension | 43 | 3/3 | 6.1 |
| Tic : Aveu d'impuissance en fin | 19 | 2/3 | 2.7 |
| Tic : Approbation en tête | 18 | 2/3 | 2.6 |
| Fait concret inventé (signalé par le juge) | 16 | 3/3 | 2.3 |
| Tic : Relance réflexe | 12 | 3/3 | 1.7 |
| Tic : Récitation du canon | 10 | 3/3 | 1.4 |
| Tic : Gabarit d'accroche « Et… je ne sais pas » | 6 | 2/3 | 0.9 |
| Tic : Reformulation | 5 | 1/3 | 0.7 |
| Tic : Accusé de réception | 3 | 1/3 | 0.4 |
| Fait contredit (registre ou fiche) | 3 | 3/3 | 0.4 |
| Phrase déjà dite dans l'appel | 2 | 2/3 | 0.3 |
| Souvenir déjà raconté | 1 | 1/3 | 0.1 |
| Tic : Méta | 1 | 1/3 | 0.1 |
| Tic : Prudence affichée | 1 | 1/3 | 0.1 |

### Relecture des signaux du juge

Contre la fiche, le registre et les souvenirs :

| Appel | Signal | Verdict |
|---|---|---|
| `a09519cf` | fait contredit, tour 1 (Max) | **faux positif** : « cellule de soutien » vient de l'ouverture envoyée par l'app (`OPENING_PHASE_CONTEXT`), que le juge ne reçoit pas |
| `a09519cf` | fait inventé, tour 4 (Max) | détail de geste, mineur |
| `94ba33ff` | fait contredit, tour 33 (Emma) | **vrai** : elle dit ignorer si Louise est vivante, alors que son souvenir J-1.16 la montre vivante après le drame |
| `94ba33ff` | 13 faits inventés (Emma) | **11 faux positifs** : ces faits sont dans ses souvenirs (J-1.09 surtout). Restent plausibles les tours 23 et 36 |
| `86bdaa75` | fait contredit, tour 11 (Max) | **vrai** : il dit avoir appris « hier » ce qu'il savait depuis cinq jours (`mona_su_avant_depart`) |
| `86bdaa75` | 2 faits inventés, tours 6 et 12 | ajouts mineurs |

- Après relecture : **2 vrais faits contredits** sur 70 répliques, et 5 ajouts au lieu de 16, dont 3 mineurs.
- Aucune prémisse fausse acceptée.
- « Phrase déjà dite » : au tour 16 de `a09519cf`, le joueur demandait de répéter (voulu) ; au tour 36 de `94ba33ff`, c'est
  seulement « je ne sais pas ».
- **Limite du juge** : il reçoit la fiche et le registre, jamais les souvenirs. Plus un personnage raconte ses souvenirs,
  plus il est accusé à tort d'inventer. Non corrigé (outil inchangé).

### Appel en anglais (`86bdaa75`) : mesure partielle

- Corrects : le juge des faits et le contrôle de langue.
- Sous-comptés : les tics (règles écrites pour le français, presque seuls les points de suspension jouent) et les souvenirs
  répétés ou racontés (comparés au texte français des souvenirs).
- Ses 12 défauts ne veulent donc pas dire que l'anglais est meilleur : ne pas comparer les taux entre langues.

### Défaut vu en plus, hors de ces comptes

Des fins de phrases du **joueur** sont coupées ou reportées au tour suivant, dans `94ba33ff` et `86bdaa75`. La réplique
répond alors à une question tronquée : une part des défauts ci-dessus peut en venir, sans qu'on sache laquelle.
[Constat](../constat_fins_de_phrases_coupees.md).

## Lecture provisoire (16 décembre, trois appels, 70 répliques)

- Les points de suspension restent premiers : 43 fois, dans les trois appels.
- Viennent ensuite l'aveu d'impuissance en fin de réplique (19) et l'approbation en tête (18), dans les deux appels français.
- Les faits tiennent : 2 vraies contradictions ; la plupart des « inventions » sont de vrais souvenirs.
- L'écoute du joueur est à traiter à part : ses phrases arrivent parfois tronquées au personnage.
- Trois appels, dont un en anglais mal mesuré : l'ordre des défauts reste provisoire.

## Lecture (à écrire le 27 décembre)

- Les trois défauts les plus fréquents, et sur combien d'appels.
- Ceux qui relèvent du registre de faits (lot F4b), du contrat de parole (S3) ou de la mémoire (S5).
- Ce qu'on ne sait pas trancher sans écoute.

## Données manquantes pour un rejeu fidèle

Relevé sur l'essai du 10 décembre (deux appels allemands de sandbox-ulrich, `127dcdc9` et `8e3053fc`, 12 répliques),
sans correction :

- **`conversation_turn_traces`** : aucune ligne pour ces appels (table plus écrite depuis le 27 octobre). Le rejeu
  n'en dépend pas : il reconstruit chaque tour depuis `conversation_log` (phrase du joueur, réplique entendue, souvenirs
  envoyés) et `gm_post_turn_log` (consigne du Game Master, radar, configuration, deltas de mémoire). Ce qu'on perd : le
  texte exact du prompt envoyé.
- **Mémoire structurée** : jamais enregistrée par tour, reconstruite depuis les deltas ; « approchée » sur 6 répliques
  sur 12 (écriture du Game Master à moins de 1,5 s du tour suivant : lue ou non).
- **Résumé de session** : seul le dernier est gardé ; absent aux tours 5 à 8 de `127dcdc9`.
- Souvenirs envoyés, consigne du Game Master et instantané de parole : enregistrés à chaque tour.
- Proposition déjà faite ([S1 lot 1, télémétrie](../plan_banc_conversation.md#télémétrie-proposée-non-faite-sans-migration),
  reportée après la campagne) : écrire `memory_last_turn` dans `pipeline` de chaque réplique, ce qui lève le doute de la
  fenêtre de 1,5 s. Le résumé lu à chaque tour n'y est pas : à ajouter à cette proposition si Ulrich veut des rejeux
  fidèles après le tour 4.

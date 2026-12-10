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

Limites : le registre de faits vient de l'appel de Romed (Max « film pas vu », 20 faits dont 4 d'Emma) ; un fait absent
du registre n'est jugé que contre la fiche. Les tics sont écrits pour le français.

## Appels de la campagne

| Appel | Date (UTC) | Environnement | Langue | Répliques | Jugées | Défauts | Coût réel |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Défauts cumulés

| Défaut | Fois | Appels touchés | Pour 10 répliques |
|---|---|---|---|
| | | | |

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

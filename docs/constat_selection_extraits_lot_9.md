# Sélection d'extraits ancrée sur la question (souvenirs et extraits, lot 9), constat

Date : 6 décembre 2026. Code et mesure. Aucune écriture Notion hors tâche, aucune migration ni Edge Function, aucun
réglage changé, aucune production, **rien publié**. Rien écouté : l'appel d'écoute de contrôle et la recette
« film pas vu » restent à faire.

## 1. Cause relue dans les données

Analyse gratuite du catalogue réel (28 extraits utilisables pour Max) : le lien « mot concret commun » acceptait des
mots que presque tous les extraits portent (« homme » dans les 28, « porte », « moi », « toi », « deux », « passé »)
et les cherchait dans **toute la réplique**. Hôtel : le mot « abri » de la dernière phrase suffisait ; Peter : « attaché »
cité en passant. L'extrait de l'hôtel n'était même pas en tête : classement par priorité, pas par la question.

## 2. Changement

- **Mot spécifique** : un mot ne lie que s'il est porté par peu d'extraits candidats (au plus un quart, au moins 3).
  « homme », « porte », « moi »… ne lient plus ; liste de mots vagues complétée (pronoms, « passé », « arrive »…).
- **Ancrage** (piste b) : la citation et le mot commun viennent de la **question** ou des **deux premières phrases** de
  la réplique, pas de la fin.
- **Classement par la question** (piste a, sans appel au modèle, donc sans latence) : candidats triés par mots
  spécifiques partagés avec la question (poids 3) ou le début de la réplique (2), divisés par le nombre d'extraits qui
  portent le mot ; puis souvenir en jeu, priorité. Le sélecteur reçoit l'ordre et la consigne « réponds d'abord à la
  question ». Le même classement sert au prompt, à la lecture de la réponse et au journal.
- **Piste (c) sans objet** : un extrait annulé avant lecture est déjà rendu (`triggeredVideoIdsRef`, code existant) ;
  l'abri du tour 3 était « déjà montré » parce que le tour 2 l'avait **vraiment montré**, à tort. Corriger le choix du
  tour 2 corrige le tour 3.

## 3. Mesure (rejeu payant, accord d'Ulrich ; environ 0,12 $ estimés avant et après, plafond 0,12 $)

19 cas (16 du lot 4 + 3 de l'appel `176f605c`), 4 passages, même modèle, sandbox-ulrich en lecture. Le proxy a répondu
429 à 76 appels d'affilée : 38 passages rejoués avec `--pause 2500` (option ajoutée à l'outil), même code.

| | Avant (main `f2cf98cf`) | Après |
|---|---|---|
| Rappel sur extraits attendus (13 cas) | 0,60 | **1,00** (dont les 16 du lot 4) |
| Faux positifs sur cas sans extrait (9 cas) | 0,11 | 0,08 (Peter, 3 passages sur 4) |
| Hôtel (tour 2 de l'appel) | abri, faux 4/4 | **hôtel, juste 4/4** |
| Abri (tour 3) | juste 4/4 | juste 4/4 |
| Peter (tour 4) | « attache l'homme inconnu » 4/4 | **encore faux 3/4**, une fois refusé |
| Latence du sélecteur (p50 / p90) | 1180 / 1342 ms | 1188 / 1346 ms |

Détail : [avant](eval/extraits_rejeu_lot_9_avant.json) · [après](eval/extraits_rejeu_lot_9_apres.json). Les attendus
restent ceux fixés par l'agent (indicatifs). Le bruit du modèle subsiste ; 4 passages, mêmes résultats d'un passage à l'autre.

## 4. Reste

- **Peter** : « celui que j'avais attaché » est dans la 2e phrase et « attache » est un mot spécifique (3 extraits) :
  l'ancrage ne l'écarte pas sans perdre « cauchemar » du cas `cauchemar-1` (3e phrase de la réplique). Pistes : exiger
  que le mot de la 2e phrase ne soit pas dans une proposition relative (« celui que… »), ou juger la question seule
  par un second appel (latence). Non essayé : accord de dépense non donné pour un 3e rejeu.
- Défauts signalés au lot 8, non traités : relance « raconte plus » avec souvenirs hors sujet ; Max qui répète le tour 6
  au tour 8 ; trace de session non enregistrée.
- Un seul appel d'Ulrich et 19 cas : l'ancrage peut perdre un bon extrait dont le mot n'est qu'en fin de réplique
  (aucun dans le corpus). À l'oreille : vérifier hôtel, abri, Peter après publication.

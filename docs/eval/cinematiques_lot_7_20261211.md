# Cinématiques, lot 7 : mesures du banc (11 décembre 2026)

Banc `npm run eval:cinematics` sur le corpus de 15 tours étiquetés, environnement `sandbox-ulrich` (lecture seule),
modèle `openai/gpt-5.6-luna`, température 0, deux passages par configuration. Étiquettes thèmes / émotions / enjeux
lues dans le [brouillon](cinematiques_etiquettes_brouillon.json) : Notion ne les a pas encore, rien n'a été écrit.

Colonnes « comme en appel » (règle du passé et gardes appliquées). « Attendues » : vidéo attendue retrouvée.
« Nommés » et « Libres » : moments manqués rejoués qui reçoivent la vidéo nommée, ou une vidéo quand le retour n'en
nomme pas. « À éviter » : vidéo choisie sur un moment où elle ne convient pas.

| Configuration | Vidéos / tours | Attendues | Nommés | Libres | À éviter | Distinctes | 3 premières |
|---|---|---|---|---|---|---|---|
| Ligne de base | 34/136 | 8/10 | 0/8 | 0/6 | 0/2 | 10 | 53 % |
| Faux passés corrigés | 32/136 | 8/10 | 0/8 | 0/6 | 0/2 | 8 | 66 % |
| Lien exact pendant un récit (film vu) | 54/136 | 6/10 | 4/8 | 2/6 | 0/2 | 13 | 50 % |
| Rotation | 31/136 | 3/10 | 0/8 | 0/6 | 1/2 | 9 | 61 % |
| Notes | 38/136 | 8/10 | 0/8 | 0/6 | 2/2 | 10 | 53 % |
| Étiquettes seules | 34/136 | 7/10 | 0/8 | 0/6 | 0/2 | 10 | 47 % |
| Ambiance, parcours « pas vu » | 31/136 | 8/10 | 0/8 | 0/6 | 0/2 | 10 | 48 % |
| Faux passés + lien exact + ambiance | 51/136 | 8/10 | 4/8 | 2/6 | 1/2 | 13 | 51 % |
| Espacement 2 au lieu de 3 | 55/136 | 6/10 | 0/8 | 0/6 | 0/2 | 12 | 42 % |

Latence médiane 1,1 à 1,3 s, p90 1,4 à 1,7 s (un passage « pas vu » à 3 s).

## Retenus au récit, sur le journal réel (`npm run eval:cinematic-recount`, sans modèle)

30 jours : 127 tours retenus par `overlay_past_recount`, 99 rejoués (28 dans une autre langue).

| Réglage | Tours libérés sur 99 |
|---|---|
| Faux passés corrigés | 3 |
| Lien exact pendant un récit | 14 |
| Les deux | 15 |

## Lecture

- **Lien exact pendant un récit** : le seul gain net, sur les moments manqués. En film « vu » seulement.
- **Faux passés** : juste (« jamais », conditionnels), effet faible.
- **Ambiance** : ne sort presque jamais (1 à 4 choix par configuration). Au premier essai, jamais : le prompt exigeait
  encore un lien concret ailleurs ; corrigé, avec un exemple. Dans la configuration combinée, une vidéo apparaît sur un
  des deux moments à éviter. À remesurer avec des étiquettes validées.
- **Rotation** : baisse la justesse sans élargir le choix au banc, qui rejoue les tours un par un et mesure mal la
  variété entre sessions.
- **Notes** : la vidéo notée 0 est rechoisie, parce qu'elle est bien notée ailleurs. Ne pas allumer en l'état.
- **Espacement** : plus de vidéos, aucun moment manqué retrouvé. Le réglage garde son sens et sa valeur (3).

## Limites

15 tours étiquetés : un écart de 2 sur 10 est dans la variation du modèle. Les « attendues » sont des vidéos déjà
montrées, que la rotation pénalise par construction. Les cinq sessions du corpus ont « vu » le film : « pas vu » est
simulé par `--path unseen`. Aucun appel réel. Coût LLM du lot : environ 1,21 $ (0,80 $ annoncés ; dépassement dû à la
correction du prompt d'ambiance, remesurée trois fois).

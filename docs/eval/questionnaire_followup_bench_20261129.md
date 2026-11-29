# Banc des relances — questionnaire v2, lot 4 (29 novembre 2026)

Après la recette voix d'Ulrich (relances jugées pinailleuses), le prompt de relance est réécrit : pas de relance par
défaut, une seulement si l'information essentielle de l'étape manque vraiment. Ce banc le vérifie.

- **Commande** : `npm run eval:questionnaire-followup` sur `sandbox-ulrich`, prompt par défaut
  `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT`, modèle de l'application (`openai/gpt-5.6-luna`), mêmes options que
  `conversationalFollowUpClient.ts` (température 0,2).
- **Corpus** : réponses d'origine (avant relance) des sessions `a8dd3b1f-6510-489a-820e-9b2a667dc9dc` (recette
  d'Ulrich) et `245e38bf-67ac-4399-9c0d-4f8cb87ecdf7` (lot 3 bis), lues à l'exécution dans `sessions` et jamais
  versionnées (12 réponses, aucune relance attendue) ; 9 réponses inventées : 5 suffisantes (« Tout était clair, je
  savais quoi faire », « Rien à signaler », « Bof, pas très convaincants », « Euh, oui. »…), 4 lacunaires (« Oui. »
  à la question technique, réponses hors sujet, « Merci. »), une relance attendue.
- **Coût** : annoncé ≈ 0,015 $ (plafond 0,10 $), réel 0,0026 $ puis 0,0056 $.

| Passage | Réponses | Conformes | Relances en trop | Relances manquées |
| --- | ---: | ---: | ---: | ---: |
| 1 (20 réponses) | 20 | 19 | 0 | 1 (« Euh, oui. », erreur du banc : la question est fermée, la réponse donne un avis) |
| 2 et 3 (21 réponses × 2) | 42 | 42 | 0 | 0 |

- Aucune relance sur les quatre cas de la recette (rôle de bénévole « bizarre », « je savais quoi faire », personnages
  « cohérents mais pas crédibles », temps de réponse).
- Relances obtenues sur les réponses lacunaires : « Quel problème technique vous a gêné ? », « Quel avis avez-vous sur
  les personnages ? », « Qu'avez-vous le plus aimé ou le moins aimé ? », et la question de Démarrage reposée telle
  quelle après une réponse hors sujet.

## Limites

Petit banc, réponses d'une équipe de test et réponses inventées. Il prouve l'absence de relance sur des réponses
suffisantes, pas la qualité ressentie : c'est la nouvelle recette voix d'Ulrich qui tranche. Une relance a été
écrite « vous a-t-il gêné », tournure maladroite mais rare.

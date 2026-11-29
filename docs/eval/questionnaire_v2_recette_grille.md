# Questionnaire v2 — grille de recette humaine

Pour Ulrich ou un testeur, sur iPhone, en voix réelle, sur l'environnement sandbox. Une passe complète prend
environ dix minutes après une courte séance. Noter le Session ID (Admin → Questionnaires) avec les réponses.

| # | Point | Question à se poser | Réponse (oui / non / mitigé + un mot) |
|---|---|---|---|
| 1 | Voix | Le micro démarre au toucher, la transcription est fidèle, on peut la corriger avant de valider ? | |
| 2 | Relance utile | Quand une relance arrive, porte-t-elle sur ce que vous n'aviez vraiment pas dit ? | |
| 3 | Relance de trop | Une relance est-elle arrivée alors que vous aviez tout dit ? À quelle étape ? | |
| 4 | Ton | Les relances sont-elles courtes, neutres, sans suggérer de réponse ? | |
| 5 | Note proposée | La note « Je dirais N/5 » correspond-elle à ce que vous pensiez ? Écart d'un point ou plus ? | |
| 6 | Correction | − / + et « Je préfère ne pas noter » sont-ils évidents ? | |
| 7 | Choix rapides | Les options (âge, familiarité, durée, recommandation, usage, prix) couvrent-elles votre cas ? | |
| 8 | Durée | Le questionnaire paraît-il trop long ? À partir de quelle étape ? | |
| 9 | Synthèse | Le radar et la synthèse finale reflètent-ils vos réponses ? | |

Constat de l'essai technique du 29 novembre (réponses écrites, sans voix) : relances aux étapes 2, 3 et 4, chacune sur
un point à couvrir absent (consignes, exemple de crédibilité, avis sur l'oubli de l'IA) ; aucune sur réponse complète.
Reste à savoir si une personne trouve ces relances utiles ou insistantes (points 2 à 4). Notes proposées : 5, 4, 5, 5, 4, toutes à un point
près de la note retenue.

Réglages possibles selon les retours seulement : prompt de relance et de note
(`DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT` dans `src/services/settingsService.ts`, surcharge admin), seuil de
confiance (0,6), textes des choix rapides.

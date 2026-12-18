# Plan — Questionnaire contextuel

Le questionnaire parle de ce que le joueur a vraiment vécu. Un lot à la fois. Suite de
[plan_questionnaire_conversationnel.md](plan_questionnaire_conversationnel.md), dont les six thématiques, les notes de 1 à 5 et le
radar ne changent pas.

## Lot 1 (18 décembre 2026) — questions sur les vidéos réellement vues

### Constat

- Extraits du film et cinématiques sont **comptés ensemble** dans `session_context.cinematics` (une fois chacun, `partial` si la
  vidéo a été coupée). Une vidéo en erreur n'y est pas.
- **Aucun titre n'est montrable** : ils racontent l'histoire. Les descriptions humaines sont presque toutes vides ; les
  descriptions IA existent mais peuvent aussi révéler l'histoire.
- Une question sur les vidéos pouvait partir sans vidéo vue : question complémentaire de l'onglet, ou relance du modèle à qui le
  prompt proposait « scènes du film ».

### Ce qui est fait

- **Curseur « Questions sur les vidéos vues »**, de 0 à 4, par environnement (Admin › Données › Questionnaires › Questions).
  Défaut : **1**. Champ `videoQuestions` du réglage `ava_questionnaire_questions`, aucune colonne.
- **Place** : étape « Immersion et émotion », après la réponse principale, **à la place de la relance**. Une seule question n'allonge
  donc pas le questionnaire. Au-delà, chaque question s'ajoute ; toutes se passent avec « Passer ».
- **Choix des vidéos** (`src/services/questionnaireVideoQuestions.ts`) :

  | Curseur | Les plus douteuses | Qui semblent avoir marché |
  |---|---|---|
  | 0 | 0 (relance habituelle) | 0 |
  | 1 | 1 | 0 |
  | 2 | 1 | 1 |
  | 3 | 2 | 1 |
  | 4 | 2 | 2 |

  Une vidéo est douteuse d'après sa note donnée pendant l'appel en mode test ; sans note, si elle a été coupée, puis si l'app
  hésitait en la choisissant. C'est un ordre entre les vidéos d'un appel, pas une mesure de qualité.
- **Texte** (`src/services/locale/questionnaireVideoTexts.ts`, fr, en, de, es) : « Une vidéo est apparue pendant la conversation :
  Max, dans la neige. Qu'en avez-vous pensé à ce moment-là ? ». Seuls Max et Emma sont nommés, avec un détail visuel pris dans
  une liste fermée (neige, téléphone, voiture…). Rien d'autre de la fiche ne peut sortir. Sans détail utilisable : « la première /
  la dernière vidéo ». Une vidéo impossible à distinguer d'une autre n'est pas demandée.
- **Aucune vidéo vue** : aucune question sur les vidéos. Les questions de l'onglet qui en parlent sont retirées ; une relance du
  modèle sur ce sujet est refusée. La vidéo d'introduction et l'avatar vidéo restent permis.
- **Vidéos vues** : les questions générales de l'onglet sur les vidéos laissent la place aux questions adaptées (sauf curseur à 0).
- **Enregistrement** : question posée, réponse, vidéo et raison du choix dans `dimensions.immersion.video_questions`. Les mêmes
  textes sont recopiés dans `follow_up`, que Notion et l'admin lisent déjà. Aucune migration, aucune Edge Function.

### Limites

- Les notes des appels passés (`cinematic_feedback`) sont réservées aux admins : le choix ne s'appuie que sur l'appel en cours.
- Sur 14 jours, la confiance du choix est faiblement liée aux notes : simple indice d'ordre.
- Le détail visuel vient de la description IA : une description fausse donnerait un détail faux.
- La note de l'étape est déduite de la réponse principale, pas des réponses sur les vidéos.
- Pas encore essayé sur un vrai appel noté par un joueur.

## Lots suivants

1. **Lot 2 — moments de la discussion** : poser une question sur un moment réel de l'appel (changement de personnage, silence long,
   réplique coupée, sujet abordé) à la place d'une relance. D'abord choisir avec Ulrich quels moments, et vérifier ce qui est déjà
   enregistré sans paroles de joueur.
2. **Lot 3 — synthèse par email** : envoyer sa synthèse au participant qui le demande. Demande une Edge Function, un service
   d'envoi et un accord sur le texte : décision d'Ulrich avant tout code.
3. **Lot 4 — fluidité** : temps d'attente entre deux questions, longueur réelle, abandons par étape ; mesurer avant de changer.

Reprise : [lot 2](prompt_reprise_questionnaire_contextuel_lot_2.md).

# Soleure — vue « Festival », budget et mesure (lot 2)

Tâche Notion : [Soleure : limiter les accès simultanés en production](https://app.notion.com/p/43462322e595810fb857faba9b3cb239), sections 4, 5 et 6 C.
Plan court écrit le 15 décembre 2026 sur main `80652afc`. Lots précédents :
[places et stations](plan_soleure_places_stations.md), [ligne occupée](plan_soleure_ligne_occupee.md).

## Écarts relevés avant le code (15 décembre)

- **Deepgram** : 0,0048 $/min en une langue et 0,0058 $/min en multilingue, tarif **promotionnel** (liste : 0,0077 et
  0,0092). Ava ouvre Nova-3 en **multilingue** avec dictionnaire de noms, facturé en plus 0,0013 $/min : environ
  0,0071 $/min aujourd'hui, 0,0105 $ au tarif de liste. Les 0,0077 $ de la page Notion sont donc à corriger. Valeur par
  défaut retenue : 0,0105 $ (prudente, modifiable).
- **ElevenLabs** : Creator 22 $, Pro 99 $, Scale 299 $, inchangés. Aucun prix du crédit supplémentaire publié ; le tarif à
  l'usage (0,08 $ pour 1 000 caractères à 0,44 crédit) donne environ 0,18 $ les 1 000 crédits : estimation, modifiable.
- **Tavus** Builder 59 $ (175 min, puis 0,35 $) et Growth 397 $ (1 300 min, puis 0,31 $) ; **Anam** Explorer 49 $ et
  Growth 299 $ (2 000 min, puis 0,12 $) : inchangés.

## Ce que fait le lot

1. **Mesure** : table privée `private.conversation_usage`, une ligne par flux (avatar vidéo ou micro Deepgram). Le
   navigateur envoie la durée cumulée toutes les 15 s et à la fin ; le serveur la borne à la durée écoulée de la session.
   Un onglet fermé perd au plus 15 s. Crédits voix et coût du modèle viennent des journaux existants.
2. **Calcul côté serveur** (`private.festival_*`) : une seule formule pour l'écran et pour le plafond. Coût estimé =
   abonnements saisis + vidéo et voix au-delà de l'inclus + modèle + transcription. Jours à l'heure de Zurich.
3. **Garde vidéo** : `acquire_conversation_seat` donne la voix au lieu de la vidéo quand « voix partout » est actif, quand
   les minutes vidéo du jour atteignent le plafond, ou à 100 % de l'enveloppe pendant la période. Cela vaut aussi quand
   les limites de places sont éteintes. Une conversation en cours n'est jamais coupée. Une panne du calcul ne bloque
   jamais un appel. Une station privée de vidéo peut prendre une des 12 places en voix.
4. **Écran Diffusion › Festival** : places en direct, jauge de l'enveloppe (alertes à 50, 80 et 100 %), minutes vidéo du
   jour, tableau par jour et cumul, « voix partout », réglages, export CSV.

Réglage `festival_budget`, **propre à chaque environnement** (pas d'héritage de la production), lisible par les
administrateurs seulement. Sans réglage : 7 derniers jours affichés, aucun plafond, rien ne change pour les joueurs.

## Limites connues

- Les alertes s'affichent dans l'écran ; aucun courriel.
- Transcription mesurée pour Deepgram seulement, à partir de la publication. Vidéo d'avant : durée de la séance.
- Le plafond peut être dépassé des conversations déjà commencées.
- Souvenirs (Voyage) et Lovable Cloud ne sont pas mesurés.

## Hors lot

Essai réel à 12 (6 D), activation en production, choix Anam ou Tavus, durée par mode.

# Soleure — écran « ligne occupée »

Demande d'Ulrich (15 décembre 2026), après son essai du refus : un écran accueillant à la place du message d'erreur,
avec le temps d'attente estimé, sans promettre la place.

- **Estimation** : `acquired_at` de la plus ancienne conversation voix + `TIMEOUT_SECONDS` de l'environnement. C'est un
  maximum : une conversation peut finir avant.
- **Suivi** : l'écran interroge `conversation_line_status` toutes les 8 s. Ligne libre → bouton d'appel. Ligne reprise
  par quelqu'un d'autre → le compte à rebours repart. Serveur muet → bouton « Réessayer » à la fin du compte à rebours.
- **Pas de file d'attente** : une personne partie bloquerait la place ; la première qui appelle l'obtient.
- **Second appel d'une expérience** : il redemande une place, car raccrocher rend la précédente.

Limites connues : une conversation reprise après rechargement de la page ne prend pas de place ; les textes `busy.*`
restent en français dans les autres langues tant qu'ils ne sont pas traduits dans le back-office.

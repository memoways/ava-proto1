# Compression de la fiche, lot 3 — non nécessaire

Ce lot (choix du niveau et recette) n'a plus d'objet : le 28 novembre, Ulrich a décidé que **« Fiche entière » est le niveau par défaut** de chaque personnage, avec la possibilité de baisser le niveau par personnage dans Admin › Réglages personnages › « Fiche envoyée ». Décision, mesures et raisons : [plan_compression_fiche.md](plan_compression_fiche.md).

Ce qui reste n'est pas un lot de code :

- **Raccourcir les champs dans Notion** (travail éditorial de l'équipe) : moins de caractères pour le même sens réduit délai et coût de chaque réplique. L'aperçu « Voir ce que reçoit le personnage » donne la taille et la part envoyée champ par champ ; `npm run eval:judge:sheets -- --env sandbox-ulrich` donne les tailles hors écran.
- **Écouter des appels** en « Fiche entière » après la synchronisation Lovable ; un juge peut être relancé après une réécriture importante des fiches (≈ 2 $ par comparaison, sur accord).

Lot suivant proposé : [Bible des réponses, lot 1](prompt_reprise_bible_reponses_lot_1.md).

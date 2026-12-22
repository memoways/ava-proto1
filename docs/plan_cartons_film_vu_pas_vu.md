# Cartons après « film vu / pas vu »

Tâche Notion : [Ajouter deux cartons après le choix « film vu / pas vu »](https://app.notion.com/p/bd562322e5958226b881810338c8ce9d).
Textes de Romed (22 décembre 2026), intégrés à la demande d'Ulrich le même jour.

## Ce qui est fait

- Parcours : vidéo d'introduction → question du film → **carton** → choix du personnage. L'ordre existant ne change pas.
- Un texte par réponse, sans minuteur : le joueur lit à son rythme, puis « Continuer ».
- « Retour » revient à la question ; la nouvelle réponse remplace l'ancienne.
- « Revoir la vidéo d'introduction » remontre le carton après la vidéo, sans « Retour » : la réponse au film est conservée.
  Romed veut que chacun puisse « lire et relire » la mission.
- Le second clic d'un double-clic sur la réponse ne saute pas le carton.
- Textes dans le catalogue (`filmCard.*`), une clé par phrase. Une traduction absente affiche la phrase française.
- Anglais et allemand : `20261222234500_translations_film_card.sql`, relus, non validés, appliqués le 22 décembre.

Seul écart avec le texte de Romed : « approfondie » devient « approfondis » (impératif).

Code : `FilmCardScreen.tsx`, phase `film_card` dans `IndexPRD4.tsx`.

## Limites

- Le bouton Précédent du navigateur quitte le jeu, comme sur les autres écrans.
- Les personnages ne reçoivent pas ce texte : leurs fiches et l'orchestration ne changent pas. « Hier, la famille a appelé
  la police pour tout avouer » est à comparer aux fiches de Max et Emma par Romed.
- Rendu vérifié sur navigateurs simulés (ordinateur, iPhone, iPad), pas sur appareil réel. Publié le 22 décembre.

## Recette (après publication)

1. Répondre « J'ai vu le film » : le carton dit « Le procès-verbal correspond au film. »
2. « Retour », puis « Je n'ai pas vu le film » : le carton dit « Pose-leur des questions… ».
3. « Continuer », puis « Revoir la vidéo d'introduction » : le même carton revient.
4. Même chose sur un téléphone : tout le texte et les boutons sont lisibles.

# Panneau « Qui est qui ? »

Demande : [tâche Notion](https://app.notion.com/p/ebd62322e59583f19fbf0106c10f26ce). Choix d'Ulrich le 27 décembre 2026 :
développé **éteint**, en texte, sans portraits, sans rien publier.

## Cadrage

- **But** : pendant l'appel, le joueur retrouve qui est parent, enfant ou sœur de qui.
- **Ce qu'il voit** : un bouton « Qui est qui ? » près du chrono. Il ouvre et referme une liste de trois familles.
- **L'appel continue** : aucun voile, aucun focus bloqué. Micro, voix et « Terminer l'appel » restent utilisables.
- **Clavier** : le bouton s'ouvre à la barre Espace sans couper le micro ; Échap ferme et rend la main au bouton.
  À la souris ou au doigt, la barre Espace revient au micro.
- **Vidéos** : bouton et panneau se rangent quand une vidéo couvre l'écran.
- **Mode commentaire** : note et commentaire de test s'affichent au-dessus du panneau.
- **Interrupteur** : « Panneau « Qui est qui ? » », page Appel & rythme (deux admins), `ava_gameplay_settings` ›
  `SHOW_WHO_IS_WHO`. Éteint par défaut, propre à chaque environnement, lu au début de chaque partie.
- **Contenu** : dans `src/components/prd4/WhoIsWhoPanel.tsx`, recopié de la tâche Notion, rien d'ajouté.

## Laissé de côté

- **« Protogyne »** : la tâche le note pour Mona, Lise et Karine. Pas affiché : cela peut révéler l'histoire. À décider par Romed.
- **Portraits** : les images ne sont pas choisies.
- **Anglais et allemand** : les six textes sont dans le catalogue, sans traduction. Une partie en anglais ou en allemand les verrait
  en français. À traduire avant d'allumer le panneau dans ces langues. **Dès la publication, même éteint** : ces six textes comptent
  dans le contrôle des langues de l'admin. Une langue publique y sera signalée incomplète, une autre ne pourra pas être ouverte.
- **Seconde partie sans recharger la page** : elle garde la valeur lue au chargement, comme les réglages voisins.
- Aucune base, fonction serveur ni consigne de personnage modifiée. Les personnages ne savent pas que le panneau existe.

## Pour l'allumer

1. Publier le site (accord d'Ulrich, après les tests du 29 décembre).
2. Appel & rythme → « Panneau « Qui est qui ? » », d'abord dans un bac à sable.
3. Une partie sur téléphone et une sur ordinateur.

## Vérifications

- Tests : `WhoIsWhoPanel.test.tsx`, `CallPage.test.tsx` (même enregistrement dans les deux admins).
- Parcours navigateur (services simulés) : ordinateur, tablette, téléphone debout et couché. Une capture a montré le portrait
  par-dessus le panneau sur téléphone : corrigé, et contrôlé depuis par le parcours.
- Pas encore essayé sur un vrai téléphone.

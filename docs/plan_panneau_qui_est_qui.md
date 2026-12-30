# Panneau « Qui est qui ? »

Demande : [tâche Notion](https://app.notion.com/p/ebd62322e59583f19fbf0106c10f26ce). Choix initial d'Ulrich le 27 décembre 2026 :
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
- **Contenu** : dans `src/components/prd4/WhoIsWhoPanel.tsx`, recopié de la tâche Notion, « protogyne » compris, rien d'ajouté.

## Décisions du 27 décembre 2026 (au soir)

- **« Protogyne » : affiché** (réponse de Romed, transmise par Ulrich). Le panneau dit « Mona (protogyne) », « Lise (protogyne) »,
  « Karine (protogyne) ». Texte `whoIsWho.protogyne`.
- **Portraits : oui, images à venir.** Ulrich les génère ; format et prompt ci-dessous. Le panneau reste en texte d'ici là.
- **Traductions : les sept textes sont validés par Ulrich**, en anglais et en allemand.
- **Publication : accord d'Ulrich le 27 décembre**, sans attendre la fin des tests du 29. Panneau éteint partout.

| Français | Anglais | Allemand |
| --- | --- | --- |
| Qui est qui ? | Who's who? | Wer ist wer? |
| Fermer | Close | Schließen |
| {first} et {second} | {first} and {second} | {first} und {second} |
| Enfants : {names} | Children: {names} | Kinder: {names} |
| Enfant : {names} | Child: {names} | Kind: {names} |
| Sœur de {of} : {name} | {of}'s sister: {name} | Schwester von {of}: {name} |
| {name} (protogyne) | {name} (protogyne) | {name} (protogyn) |

**Où elles sont enregistrées** : table `translations_global` (`scope` = `ui`, `field` = la clé), commune à toutes les sandboxes et à la
production. L'admin écrit un brouillon, puis « Relu », puis « Validé ». Un texte garde le français dont il vient et son empreinte
(`sourceHash`) : si le français change, il devient périmé. Les joueurs ne lisent que « Validé » ; les testeurs invités lisent aussi « Relu ».
Tant qu'un texte publié n'est pas « Validé », l'admin signale la langue publique comme incomplète et refuse d'en ouvrir une autre.

## Arbres du 30 décembre 2026

Croquis d'Ulrich : un arbre par famille, pointillé entre les trois, fond distinct pour Anne et Peter. Le trait qui semble partir de Mona
vers Peter et Lise est lu comme le « p » de « protogyne » : aucune source ne donne ce lien, il n'est pas dessiné.

## Portraits posés le 30 décembre 2026

Onze portraits d'Ulrich, recadrés au visage dans `src/assets/family/` (224 px). Mona n'en a pas : initiale en attendant. Peter et Lise ont
été attribués d'après les images du film (Lise = l'homme aux cheveux bouclés, « homme inconnu » des sources cinématiques). Les portraits de
Max, Emma, Ava et Léo remplacent aussi leurs vignettes (`filmPortraits.ts`). La demande de portraits ci-dessous est conservée pour Mona.

## Portraits à fournir

Douze images : Emma, Max, Ava, Léo, Mona, Anne, Peter, Louise, Lise, Agotha, Philippe, Karine.

- **Format** : carré, 1024 × 1024 px, JPEG sRGB, moins de 300 Ko. Sans texte, cadre ni logo.
- **Noms** : `qui-est-qui-emma.jpg`, `qui-est-qui-leo.jpg`… en minuscules, sans accent.
- **Cadrage** : visage de face, centré, du haut des épaules au-dessus des cheveux. Yeux à 40 % de la hauteur, tête sur 60 % environ.
  La vignette sera **ronde et petite** (environ 56 px) : rien d'important dans les coins.
- **Style** : celui du portrait actuel d'Emma (`src/assets/characters/emma.jpg`) : photo de film, fond sombre et flou, lumière douce de face.
- **Source** : une image du film par personne, déjà de face ou presque : de profil, l'IA inventerait le visage. L'IA recadre et harmonise le fond et la lumière ; elle ne change ni le visage, ni l'âge, ni les vêtements.
- **À décider par Romed, avant de générer ces trois images** : Mona, Lise et Karine, avant ou après leur transformation ?

Prompt, à utiliser avec l'image du film en référence, et le portrait d'Emma en référence de style si l'outil l'accepte :

```txt
Reframe the person in the reference film still as a square head-and-shoulders portrait, 1:1.
Keep the person exactly as in the reference: same face, age, skin texture, hair, expression and clothes. No beautifying, no retouching.
Framing: facing the camera, centred, eyes at 40% of the image height, head filling about 60% of the height, a little space above the hair.
Background: plain dark interior, almost black with faint warm brown tones, strongly out of focus, no recognisable object, no other person.
Light: soft frontal key light, slightly warm, gentle shadows on the sides of the face, muted colours.
Look: realistic cinema still, 85mm lens, shallow depth of field, fine film grain.
No text, no logo, no border, no frame, no animal.
```

## Laissé de côté

- **Seconde partie sans recharger la page** : elle garde la valeur lue au chargement, comme les réglages voisins.
- Aucune base, fonction serveur ni consigne de personnage modifiée. Les personnages ne savent pas que le panneau existe.

## Pour l'allumer

1. Publier le site (accord d'Ulrich donné le 27 décembre) et enregistrer les traductions.
2. Appel & rythme → « Panneau « Qui est qui ? » », d'abord dans un bac à sable.
3. Une partie sur téléphone et une sur ordinateur.

## Vérifications

- Tests : `WhoIsWhoPanel.test.tsx`, `CallPage.test.tsx` (même enregistrement dans les deux admins).
- Parcours navigateur (services simulés) : ordinateur, tablette, téléphone debout et couché. Une capture a montré le portrait
  par-dessus le panneau sur téléphone : corrigé, et contrôlé depuis par le parcours.
- Pas encore essayé sur un vrai téléphone.

# Reprise — schémas techniques et architecture, lot 4 : les algorithmes vidéo

Lis `docs/plan_schemas_architecture_notion.md` et `docs/schemas/README.md` dans `~/CodeProjects/memoways/ava-proto1`.
Avant de commencer, vérifie que main est à jour (lot 3 fusionné ou plus récent), puis regarde `git status`, les
branches et les PR ouvertes. Fais **le lot 4, et seulement lui**. Réponds en français simple.

## Objectif

Remplir la sous-page Notion « 3. Algorithmes vidéo » (`43562322e59581caa24dea94463fa626`) avec son schéma en deux
niveaux : comment une cinématique et un extrait du film sont choisis, avec des exemples tirés d'un appel réel noté.

## État vérifié (13 décembre 2026, fin du lot 3)

- Notion Gamilab : get-self doit répondre `7e1a9a09-09cb-4deb-a306-83a29b831bc2`.
- Hub et sous-pages 1 et 2 remplis ; sous-pages 3 à 8 encore « À venir ».
- Gabarit `docs/schemas/_gabarit.html` ; rendu `outils/rendu.mjs` (options `css`, `notes`, `raw` pour du SVG libre).
  Modèles : `outils/schema_01.mjs` (flux), `outils/schema_02.mjs` (séquence, étapes animées). viewBox de 480 de large,
  hauteur 500 px, aucun texte sous 11 px à 510 px de large.
- Versement : `notion-create-file-upload`, puis un POST multipart (`curl -F file=@…;type=text/html`), puis
  `<embed source="file-upload://…">` dans l'heure. Mettre la sous-page en pleine largeur.
- Contrôle : captures à 510 × 500 en servant `docs/schemas/` sur 127.0.0.1, puis la page Notion dans le Browser pane.
  Après un remplacement de bloc, l'affichage peut rester vide : changer d'onglet suffit à le relancer.
- Sur ce tour (lot 3) : sélection de cinématique et d'extrait lancées en parallèle de la voix (présentation
  « par-dessus »), extrait prioritaire, petit appel LLM avec le modèle du maître du jeu.
- Relecture par Ulrich des onglets « En clair » (hub, sous-pages 1 et 2) : en attente. Tenir compte de ses remarques.
- Connu : le schéma 0 (hub) a des textes trop petits en colonne étroite. À corriger au lot 7.

## Étapes

1. **Lire le code** sur main : `cinematicSelectionRules.ts`, `extractSelection.ts` et leurs appelants
   (`IndexPRD4.tsx`, `videoTriggerService.ts`). Vérifier règles, seuils, fréquence, priorités, et ce qui relève de
   l'IA. Lire les réglages de production (`admin_settings`, lecture seule).
2. **Exemple réel** : prendre un appel déjà noté (lecture seule), sans recopier de propos privés ; reconstituer
   pourquoi une vidéo a été montrée ou écartée. Si la trace ne suffit pas, le dire et ne rien inventer.
3. **« En clair »** (`03_algorithmes_video_en_clair.html`, `.mmd`) : « Comment Ava choisit la vidéo à montrer ».
4. **« Technique »** (`03_algorithmes_video_technique.html`, `.mmd`) : les deux algorithmes, en deux vues si besoin.
   SHA de main en pied.
5. **Générateur** `outils/schema_03.mjs`, inventaire `README.md`.
6. **Sous-page Notion** : intention courte ; onglets « En clair » et « Technique » ; toggle « Source pour les agents » ;
   lien retour vers le hub. Vérifier avec `notion-fetch` et dans le Browser pane.

## Limites

- Écrire seulement dans la sous-page 3. **Base Caractères en lecture seule.** Aucun code applicatif, aucune migration,
  aucune publication, aucun appel LLM payant. Aucun accès au Trousseau. Pas de traduction anglaise.

## Livraison

Selon CLAUDE.md et AGENTS.md : `npm run test:quality` et `npm run test:delivery` ; une PR ; fusion par la garde
`ship-pr.mjs` via `~/CodeProjects/_shared/scripts/github-delivery-exec` ; vérification sur `origin/main` ;
synchronisation. Mettre à jour `docs/etat_courant.md`, le CHANGELOG et le plan (section « Fait »).

Puis arrêtez-vous et donnez le prompt de reprise du lot 5 (latence), précédé de son explication simple : ce qu'il
fait, pourquoi et l'enjeu, quand, ce qu'il faut faire avant de le lancer, comment le lancer. Le lot suivant porte la
même obligation.

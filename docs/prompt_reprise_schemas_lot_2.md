# Reprise — schémas techniques et architecture, lot 2 : production des cinématiques

Lis `docs/plan_schemas_architecture_notion.md` et `docs/schemas/README.md` dans `~/CodeProjects/memoways/ava-proto1`.
Avant de commencer, vérifie que main est à jour (lot 1 fusionné ou plus récent), puis regarde `git status`, les
branches et les PR ouvertes. Fais **le lot 2, et seulement lui**. Réponds en français simple.

## Objectif

Remplir la sous-page Notion « 1. Production des cinématiques » (`43562322e59581f3b6b5ef00ec0321f9`) avec son schéma
en deux niveaux, sur le gabarit du lot 1.

## État vérifié (13 décembre 2026, fin du lot 1)

- Notion Gamilab : get-self doit répondre `7e1a9a09-09cb-4deb-a306-83a29b831bc2`.
- Page hub `43562322e595804e95c8e61f8cbcd33d` remplie (pleine largeur) ; 8 sous-pages créées, chacune « À venir, lot N ».
- Bloc HTML Notion : JavaScript actif, **hauteur fixe 500 px**, largeur ≈ 510 à 720 px, mode sombre suivi.
- Gabarit : bloc commun entre `gabarit:début` et `gabarit:fin` dans `docs/schemas/_gabarit.html`. Rendu :
  `docs/schemas/outils/rendu.mjs` ; exemple de contenu : `outils/schema_00.mjs` (nœuds, flèches, fiches).
- Versement : `notion-create-file-upload` puis un POST multipart du fichier local (`curl -F file=@…`), puis
  `<embed source="file-upload://…">` dans l'heure.
- Relecture du niveau « En clair » du schéma 0 par Ulrich : en attente. Tenir compte de ses remarques s'il en a donné.

## Étapes

1. **Lire les sources** : `docs/plan_batterie_cinematiques.md` (circuit, statuts des Plans et Essais, lots 5 à 9),
   `docs/etat_courant.md` (lots 4 de la batterie). Notion en **lecture seule** : structure des bases Sources
   (`43462322e5958194bd4bf432cb1e62e9`), Plans (`43462322e59581d4880ce3530c988597`), Essais
   (`43462322e59581539d51c7c5035cf425`), « Vidéos AVA ». Code : `supabase/functions/import-gumlet-videos`,
   `supabase/functions/sync-notion` (→ `video_triggers`), `cinematic_feedback`, page Retours de l'admin.
2. **Schéma « En clair »** (`docs/schemas/01_production_cinematiques_en_clair.html` et `.mmd`) : le cycle en boucle.
   Image du film → plan → prompt validé → génération → essai retenu → Gumlet → En test → jeu → notes et commentaires →
   nouveau prompt. Les portes humaines en orange. Une fiche par étape au clic.
3. **Schéma « Technique »** (`01_production_cinematiques_technique.html` et `.mmd`) : les quatre bases et leurs
   relations ; diagramme d'états des Plans (À préparer → … → En ligne ; Abandonné) et des Essais (À envoyer, En cours,
   Reçu, Échec) ; outils de génération (Higgsfield, Magnific, Runway, Grok) ; `import-gumlet-videos`, `sync-notion` →
   `video_triggers`, `cinematic_feedback`. Distinguer ce qui est automatisé de ce qui est encore manuel (lots 5 à 9).
   Contre-vérifier chaque fait dans le code de main et noter le SHA en pied.
4. **Générateur** : `docs/schemas/outils/schema_01.mjs` sur le modèle de `schema_00.mjs`. Garder 500 px de haut :
   si le cycle ne tient pas, le scinder en deux vues ou réduire le texte, sans police sous 11 px à 510 px de large.
5. **Sous-page Notion**, dans cet ordre : texte d'intention court ; onglets « En clair » et « Technique » avec leur
   embed ; toggle « Source pour les agents » (Mermaid, fichiers, bases, tables) ; un lien retour vers le hub.
   Mettre à jour l'inventaire `docs/schemas/README.md`.
6. **Vérification** : relire la sous-page et le hub avec `notion-fetch` (sous-pages du hub conservées) ; capture des deux
   onglets dans le Browser pane ; faire relire « En clair » par Ulrich.

## Limites

- Écrire seulement dans la sous-page 1 (et, si besoin, une ligne du hub). Rien d'autre dans Notion.
- **Base Caractères en lecture seule.** Ne rien écrire dans Sources, Plans, Essais ni « Vidéos AVA ».
- Aucun code applicatif, aucune migration, aucune publication, aucune génération vidéo.
- Aucun accès au Trousseau. Pas de traduction anglaise.

## Livraison

Selon CLAUDE.md et AGENTS.md : `npm run test:quality` et `npm run test:delivery` ; une PR ; fusion par la garde
`ship-pr.mjs` via `~/CodeProjects/_shared/scripts/github-delivery-exec` ; vérification sur `origin/main` ;
synchronisation. Mettre à jour `docs/etat_courant.md`, le CHANGELOG et le plan (section « Fait »).

Puis arrêtez-vous et donnez le prompt de reprise du lot 3 (Un tour de conversation), précédé de son explication
simple : ce qu'il fait, pourquoi et l'enjeu, quand, ce qu'il faut faire avant de le lancer, comment le lancer. Le
lot suivant porte la même obligation.

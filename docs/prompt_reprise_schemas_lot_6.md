# Reprise — schémas techniques et architecture, lot 6 : Notion ↔ app, données et usages

Lis `docs/plan_schemas_architecture_notion.md` et `docs/schemas/README.md` dans `~/CodeProjects/memoways/ava-proto1`.
Avant de commencer, vérifie que main est à jour (lot 5 fusionné ou plus récent), puis regarde `git status`, les
branches et les PR ouvertes, et si une autre conversation travaille sur Ava. Fais **le lot 6, et seulement lui**.
Réponds en français simple.

## Objectif

Remplir deux sous-pages Notion :

- « 5. Notion ↔ app » (`43562322e595810bb967d25308b26465`) : ce que l'équipe écrit dans Notion et ce que l'app en fait.
- « 6. Données, sessions et usages » (`43562322e5958124a16ae1fa84a47480`) : ce qu'un appel laisse comme traces, à quoi
  elles servent et qui les regarde dans l'admin.

## État vérifié (13 décembre 2026, fin du lot 5)

- Notion Gamilab : get-self doit répondre `7e1a9a09-09cb-4deb-a306-83a29b831bc2`.
- Hub et sous-pages 1 à 4 remplis ; sous-pages 5 à 8 encore « À venir ».
- Gabarit `docs/schemas/_gabarit.html` ; rendu `outils/rendu.mjs` (options `css`, `notes`, `raw`). Modèles :
  `outils/schema_03.mjs` (arbre et récit), `outils/schema_04.mjs` (barre et cascade). viewBox de 480 de large, hauteur
  500 px, aucun texte sous 11 px à 510 px de large.
- Versement : `notion-create-file-upload`, puis un POST multipart (`curl -F file=@…;type=text/html`), puis
  `<embed source="file-upload://…">` dans l'heure. Mettre la sous-page en pleine largeur.
- Onglets Notion : la première ligne d'un onglet est son nom. Le contenu d'un toggle s'écrit **sans retrait**, sinon
  les blocs Mermaid deviennent du code en ligne. Relire avec `notion-fetch`.
- Dans le Browser pane, un bloc HTML Notion met jusqu'à 30 secondes à s'afficher : attendre avant de conclure.
- PostHog : la télémétrie d'Ava est dans le projet « AVA prototype 1 » (137897), pas le projet par défaut.
- Relecture par Ulrich des onglets « En clair » (hub, sous-pages 1 à 4) : en attente. Tenir compte de ses remarques.
- Connu : le schéma 0 (hub) a des textes trop petits en colonne étroite. À corriger au lot 7.

## Étapes

1. **Lire** `supabase/functions/sync-notion/`, `src/services/settingsService.ts`, `ragService.ts`,
   `conversationTraceService.ts`, `posthogService.ts`, `adminNavigation.ts` et `docs/synchro_notion_sans_effacement.md`.
2. **Vérifier** en lecture seule les tables et leurs usages (MCP Lovable, projet `1265958d-b74e-40f2-917d-182fe05163fc`),
   sans lire ni recopier de paroles de joueurs.
3. **Sous-page 5** : « En clair » (`05_notion_app_en_clair.html`, `.mmd`) et « Technique » (bases → `sync-notion` →
   tables ; prompts éditoriaux ; `admin_settings` par environnement et sur quels défauts ils s'appliquent).
4. **Sous-page 6** : « En clair » (`06_donnees_en_clair.html`, `.mmd`) et « Technique » (tables d'appel, événements
   PostHog groupés, plan de l'admin).
5. **Générateurs** `outils/schema_05.mjs` et `schema_06.mjs`, inventaire `README.md`, SHA de main en pied.
6. **Sous-pages Notion** : intention courte ; onglets « En clair » et « Technique » ; toggle « Source pour les
   agents » ; lien retour vers le hub. Vérifier avec `notion-fetch` et dans le Browser pane.

## Limites

- Écrire seulement dans les sous-pages 5 et 6. **Base Caractères en lecture seule : on n'en décrit que la structure.**
  Supabase et PostHog en lecture seule. Aucun code applicatif, aucune migration, aucune publication, aucun appel LLM
  payant. Aucun accès au Trousseau. Pas de traduction anglaise.

## Livraison

Selon CLAUDE.md et AGENTS.md : `npm run test:quality` et `npm run test:delivery` ; une PR ; fusion par la garde
`ship-pr.mjs` via `~/CodeProjects/_shared/scripts/github-delivery-exec` ; vérification sur `origin/main` ;
synchronisation. Mettre à jour `docs/etat_courant.md`, le CHANGELOG et le plan (section « Fait »).

Puis arrête-toi et donne le prompt de reprise du lot 7 (qualité et livraison, IA et écriture humaine, règle
d'entretien), précédé de son explication simple : ce qu'il fait, pourquoi et l'enjeu, quand, ce qu'il faut faire avant
de le lancer, comment le lancer. Le lot suivant porte la même obligation.

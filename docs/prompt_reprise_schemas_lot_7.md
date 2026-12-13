# Reprise — schémas techniques et architecture, lot 7 : qualité, IA et écriture humaine (dernier lot)

Lis `docs/plan_schemas_architecture_notion.md` et `docs/schemas/README.md` dans `~/CodeProjects/memoways/ava-proto1`.
Avant de commencer, vérifie que main est à jour (lot 6 fusionné ou plus récent), puis regarde `git status`, les
branches et les PR ouvertes, et si une autre conversation travaille sur Ava. Fais **le lot 7, et seulement lui**.
Réponds en français simple.

## Objectif

- Remplir « 7. Qualité et livraison » (`43562322e595817db68ff8e02e972385`) : de la demande au code fusionné, puis à la
  version publiée.
- Remplir « 8. IA, règles et écriture humaine » (`43562322e59581789c94c48363855f50`) : ce que décide une IA, ce que
  décide une règle, ce qu'écrit un humain (synthèse des sous-pages 1 à 7).
- Ajouter dans `AGENTS.md` la règle d'entretien des schémas (quand une PR change un flux décrit, quoi mettre à jour),
  courte et sans doublon avec l'existant.
- Relire l'ensemble (hub et 8 sous-pages) et corriger les textes trop petits du schéma 0 (hub).

## État vérifié (13 décembre 2026, fin du lot 6)

- Notion Gamilab : get-self doit répondre `7e1a9a09-09cb-4deb-a306-83a29b831bc2`.
- Hub et sous-pages 1 à 6 remplis ; sous-pages 7 et 8 encore « À venir ».
- Gabarit `docs/schemas/_gabarit.html` ; rendu `outils/rendu.mjs` (`render`, `mmd`). Modèles récents :
  `outils/schema_05.mjs` et `schema_06.mjs`. viewBox de 480 de large, hauteur 500 px, aucun texte sous 11 px à
  510 px de large.
- Versement : `notion-create-file-upload`, puis un POST multipart (`curl -F file=@…;type=text/html`), puis
  `<embed source="file-upload://…">` dans l'heure. Mettre la sous-page en pleine largeur.
- Onglets Notion : la première ligne d'un onglet est son nom. Le contenu d'un toggle s'écrit **sans retrait**, sinon
  les blocs Mermaid deviennent du code en ligne. Relire avec `notion-fetch`.
- Dans le Browser pane, une page Notion peut d'abord montrer son ancienne version, et un bloc HTML met jusqu'à
  30 secondes à s'afficher : attendre avant de conclure.
- Relecture par Ulrich des onglets « En clair » (hub, sous-pages 1 à 6) : en attente. Tenir compte de ses remarques.
- Constats du lot 6, à signaler à Ulrich sans les corriger dans ce lot : un champ manquant d'une ligne de réglage d'un
  bac à sable prend le défaut du code pendant l'appel, alors que l'écran admin peut montrer la valeur prod ; supprimer
  une partie laisse des mesures, des résumés et la copie Notion du questionnaire.

## Étapes

1. **Lire** `AGENTS.md`, `CLAUDE.md`, `.github/workflows/`, `.github/scripts/ship-pr.mjs`,
   `docs/adr_ci_complete_sur_pr.md` et les scripts de `package.json`.
2. **Sous-page 7** : « En clair » (`07_qualite_en_clair.html`, `.mmd`) et « Technique » (contrôles locaux, CI sur PR,
   garde de fusion, synchronisation Lovable, déploiement des fonctions, publication).
3. **Sous-page 8** : « En clair » (`08_ia_humain_en_clair.html`, `.mmd`) et « Technique » (tableau des décisions par
   IA, règle ou humain, avec renvoi vers la sous-page de chaque flux).
4. **Générateurs** `outils/schema_07.mjs` et `schema_08.mjs`, inventaire `README.md`, SHA de main en pied.
5. **AGENTS.md** : la règle d'entretien.
6. **Relecture** du hub et des 8 sous-pages (liens, dates, SHA, textes lisibles) et correction du schéma 0.

## Limites

- Écrire seulement dans le hub et ses sous-pages. **Base Caractères en lecture seule.** Supabase et PostHog en lecture
  seule. Aucun code applicatif, aucune migration, aucune publication, aucun appel LLM payant. Aucun accès au
  Trousseau. Pas de traduction anglaise.

## Livraison

Selon CLAUDE.md et AGENTS.md : `npm run test:quality` et `npm run test:delivery` ; une PR ; fusion par la garde
`ship-pr.mjs` via `~/CodeProjects/_shared/scripts/github-delivery-exec` ; vérification sur `origin/main` ;
synchronisation. Mettre à jour `docs/etat_courant.md`, le CHANGELOG et le plan (section « Fait »).

C'est le dernier lot du plan : dis ce qui reste (relecture d'Ulrich, constats). S'il reste un travail identifié, donne
son prompt de reprise, précédé de son explication simple : ce qu'il fait, pourquoi et l'enjeu, quand, ce qu'il faut
faire avant de le lancer, comment le lancer. Le lot suivant porte la même obligation.

# Reprise — schémas techniques et architecture, lot 5 : la latence

Lis `docs/plan_schemas_architecture_notion.md` et `docs/schemas/README.md` dans `~/CodeProjects/memoways/ava-proto1`.
Avant de commencer, vérifie que main est à jour (lot 4 fusionné ou plus récent), puis regarde `git status`, les
branches et les PR ouvertes. Fais **le lot 5, et seulement lui**. Réponds en français simple.

## Objectif

Remplir la sous-page Notion « 4. Latence » (`43562322e595812e8f55c7cb6397d0ca`) : pourquoi Max met quelques secondes à
répondre, étape par étape, avec ce qu'on ne peut pas réduire et ce qu'on peut encore gagner.

## État vérifié (13 décembre 2026, fin du lot 4)

- Notion Gamilab : get-self doit répondre `7e1a9a09-09cb-4deb-a306-83a29b831bc2`.
- Hub et sous-pages 1 à 3 remplis ; sous-pages 4 à 8 encore « À venir ».
- Gabarit `docs/schemas/_gabarit.html` ; rendu `outils/rendu.mjs` (options `css`, `notes`, `raw` pour du SVG libre).
  Modèles : `outils/schema_02.mjs` (séquence), `outils/schema_03.mjs` (arbre et récit). viewBox de 480 de large,
  hauteur 500 px, aucun texte sous 11 px à 510 px de large.
- Versement : `notion-create-file-upload`, puis un POST multipart (`curl -F file=@…;type=text/html`), puis
  `<embed source="file-upload://…">` dans l'heure. Mettre la sous-page en pleine largeur.
- Onglets Notion : la première ligne d'un onglet est son nom. Mettre l'embed juste après, sans sous-titre collé.
- Après un `replace_content`, relire avec `notion-fetch` : les blocs Mermaid placés dans un toggle doivent rester des
  blocs de code.
- Relecture par Ulrich des onglets « En clair » (hub, sous-pages 1 à 3) : en attente. Tenir compte de ses remarques.
- Connu : le schéma 0 (hub) a des textes trop petits en colonne étroite. À corriger au lot 7.

## Étapes

1. **Lire** `docs/audit_latence_2026-12-10.md`, `src/services/voiceTurnTelemetryV2.ts` et la sous-page 2 (ordre des
   étapes d'un tour).
2. **Mesures** : requête PostHog en lecture seule sur les 7 derniers jours (médianes et quantiles par jalon). Noter la
   date, la période, le nombre de tours et les environnements. Si l'échantillon est trop petit, le dire.
3. **« En clair »** (`04_latence_en_clair.html`, `.mmd`) : « Pourquoi Max met quelques secondes à répondre », une barre
   découpée en étapes. Prendre la durée mesurée, pas un chiffre rond.
4. **« Technique »** (`04_latence_technique.html`, `.mmd`) : cascade des jalons, classement incompressible /
   améliorable sans risque (A1 à A7) / décision d'Ulrich (B) / test de qualité nécessaire (C), Tavus à part. Vérifier
   lesquels sont déjà livrés depuis l'audit. SHA de main en pied.
5. **Générateur** `outils/schema_04.mjs`, inventaire `README.md`.
6. **Sous-page Notion** : intention courte ; onglets « En clair » et « Technique » ; toggle « Source pour les agents » ;
   lien retour vers le hub. Vérifier avec `notion-fetch` et dans le Browser pane.

## Limites

- Écrire seulement dans la sous-page 4. **Base Caractères en lecture seule.** PostHog en lecture seule. Aucun code
  applicatif, aucune migration, aucune publication, aucun appel LLM payant. Aucun accès au Trousseau. Pas de traduction
  anglaise.

## Livraison

Selon CLAUDE.md et AGENTS.md : `npm run test:quality` et `npm run test:delivery` ; une PR ; fusion par la garde
`ship-pr.mjs` via `~/CodeProjects/_shared/scripts/github-delivery-exec` ; vérification sur `origin/main` ;
synchronisation. Mettre à jour `docs/etat_courant.md`, le CHANGELOG et le plan (section « Fait »).

Puis arrête-toi et donne le prompt de reprise du lot 6 (Notion ↔ app, données et usages), précédé de son explication
simple : ce qu'il fait, pourquoi et l'enjeu, quand, ce qu'il faut faire avant de le lancer, comment le lancer. Le lot
suivant porte la même obligation.

# Plan — schémas techniques et architecture dans Notion

## Contexte
La page Notion Gamilab « Schémas techniques et architecture » (`43562322e595804e95c8e61f8cbcd33d`, Storygami Home / AVA) est vide. Ulrich veut une documentation visuelle de tout le projet. Elle doit lui servir à lui, à Benoît et Romed, aux agents, et plus tard au site web. Elle couvre la pile technique, les workflows (d'abord le cycle de production des cinématiques), les données enregistrées, la latence, les algorithmes (cinématiques, extraits), et les parts IA, règles et humain. Elle doit pouvoir évoluer.

Décisions d'Ulrich (13 décembre 2026) :
- **Structure** : une page hub (vue d'ensemble + sommaire visuel) et une sous-page par dimension.
- **Rendu mixte** : le schéma principal est un bloc HTML Notion interactif. Dessous, un toggle « Source pour les agents » contient le même schéma en Mermaid, avec une liste des fichiers et tables concernés.
- **Deux niveaux par dimension, en français** : « En clair » (Benoît, Romed, site) et « Technique » (Ulrich, agents). L'anglais pour le site viendra plus tard.
- **Latence** : un instantané PostHog daté, à rafraîchir sur demande.

## Ce que Notion permet (vérifié dans la spec Notion)
- Les blocs de code ` ```mermaid ` s'affichent comme diagrammes : c'est la source lisible par les agents.
- Un bloc HTML se crée avec `notion-create-attachment` (fichier `.html`, 200 Kio au plus) ou `notion-create-file-upload` (fichier local), puis `<embed source="file-upload://…">` dans la page. Un fichier versé expire au bout d'une heure s'il n'est pas placé.
- **Essai du 13 décembre 2026 (lot 1)** : l'aperçu est une iframe `allow-scripts allow-same-origin allow-popups`. JavaScript s'exécute ; survol CSS, clic, `details` et `:target` marchent. Largeur : celle de la colonne (≈ 510 à 720 px). **Hauteur fixe de 500 px**, le contenu ne l'agrandit pas. `prefers-color-scheme` suit le thème Notion. **Choix : schéma interactif en JavaScript**, dessiné pour tenir dans 500 px (SVG à l'échelle, fiche en surimpression au clic), avec info-bulles `<title>` sans JavaScript.
- Les onglets (`<tabs>`), titres dépliables, colonnes et callouts servent à ranger les deux niveaux sur chaque sous-page.

## Conventions communes à tous les schémas
- **Code couleur unique** dans tous les schémas :
  - IA (LLM, embedding) en violet ;
  - règle déterministe en bleu ;
  - humain (validation, écriture, notation) en orange ;
  - service externe en gris ;
  - données (Supabase, Notion) en vert.
- **Pied de schéma** : « vérifié le JJ/MM sur main `SHA` ». Il sert aux agents à savoir si le schéma est à jour.
- **Sources HTML versionnées dans le dépôt** sous `docs/schemas/` : un fichier par schéma, plus `_gabarit.html` pour la feuille de style et le comportement communs. Notion reçoit une copie, et le dépôt reste la référence pour les refaire.
- `docs/schemas/README.md` fait l'inventaire : schéma, sous-page Notion, fichiers de code qui le fondent. Quand un lot touche un domaine, le schéma concerné doit être mis à jour (règle ajoutée à AGENTS.md).
- Les schémas « En clair » restent autonomes (un seul fichier, sans dépendance), pour pouvoir être repris sur le site.
- Notion Gamilab est natif. Vérifier par get-self que l'ID est `7e1a9a09-…` avant toute écriture. **Base Caractères en lecture seule** : on ne lit que sa structure, jamais on n'y écrit.

## Inventaire des schémas (hub + 8 sous-pages)
| # | Page | En clair | Technique | Sources principales |
|---|---|---|---|---|
| 0 | **Hub : vue d'ensemble** | Carte « qui fait quoi » : joueur, Max/Emma, Notion (éditorial), app, IA, vidéos, équipe. Chaque zone renvoie à sa sous-page. | Carte des systèmes : front React (`IndexPRD4.tsx`) ; Lovable/Supabase (28 fonctions, grandes familles de tables) ; OpenRouter, Voyage, Deepgram, ElevenLabs, Tavus, Gumlet, PostHog, GitHub/CI | inventaire du code, `adminNavigation.ts` |
| 1 | **Production des cinématiques** (exemple prioritaire) | Cycle en boucle : image du film → plan → prompt validé → génération → essai retenu → Gumlet → En test → jeu → notes et commentaires → nouveau prompt. Portes humaines en orange. | Bases Sources / Plans / Essais / Vidéos AVA, statuts (diagramme d'états Plans et Essais), Higgsfield, Magnific, Runway, Grok, `import-gumlet-videos`, `sync-notion` → `video_triggers`, `cinematic_feedback`, page Retours. Ce qui est automatisé et ce qui est encore manuel (lots 5 à 9). | `plan_batterie_cinematiques.md`, `etat_courant.md` |
| 2 | **Un tour de conversation** | « Ce qui se passe quand vous parlez à Max » en 6 étapes animées, avec IA, règle ou humain sur chaque étape. | Diagramme de séquence : micro → STT → fin de tour (`handsFreeVoice.ts`) → recherche de souvenirs (`query-rag`) → prompt → LLM streamé → TTS → Tavus → choix vidéo → GM après le tour → traces | `prd4Orchestrator.ts`, `streamedVoiceTurn.ts`, `gameMasterPRD4.ts` |
| 3 | **Algorithmes vidéo** | Deux récits illustrés avec un exemple réel : « comment Ava choisit une cinématique » et « comment elle choisit un extrait », pas à pas. | Arbres de décision des 10 étapes de chaque algorithme. Réglages `MEMORY_LINK`, `PRELOAD`, `RECOUNT_SPACING`, seuils, garde chronologique, part de l'IA comparée à la part du code. | `cinematicSelectionRules.ts`, `cinematicMemoryLink.ts`, `extractSelection.ts`, `cinematicPrewarm.ts` |
| 4 | **Latence** | « Pourquoi Max met 3 secondes à répondre » : une barre découpée en étapes. Pour chaque étape, ce qu'on ne peut pas réduire et ce qu'on peut encore gagner. | Cascade des jalons (`voice_turn_events`) avec médianes et quantiles tirés de PostHog (instantané daté). Classement : incompressible, améliorable sans risque (A1 à A7), décision d'Ulrich (B), test de qualité nécessaire (C). Tavus à part. | `audit_latence_2026-12-10.md`, `voiceTurnTelemetryV2.ts`, PostHog |
| 5 | **Notion ↔ app** | « Ce que l'équipe écrit dans Notion, ce que l'app en fait. » | Bases Notion → `sync-notion` → tables (`characters`, `embeddings`, `video_triggers`, `eval_items`). Prompts éditoriaux. `admin_settings` par environnement et sur quels défauts ils s'appliquent. Base Caractères en lecture seule. | `sync-notion/index.ts`, `ragService.ts`, `settingsService.ts` |
| 6 | **Données, sessions et usages** | « Ce qu'un appel laisse comme traces et à quoi elles servent » : qui regarde quoi dans l'admin. | Tables d'appel (`sessions`, traces, latences, `llm_usage`, `experience_events`, `cinematic_feedback`, questionnaires). Événements PostHog groupés. Plan de l'admin. | `conversationTraceService.ts`, `posthogService.ts`, `adminNavigation.ts` |
| 7 | **Qualité et livraison** | « Comment une modification arrive chez les testeurs » : branche → tests → fusion → Lovable → publication. | Bancs `eval:*` et juge LLM, CI (`regression-gates`), garde `ship-pr.mjs`, synchro Lovable, environnements (prod et sandboxes), redéploiement explicite des fonctions | `.github/`, `AGENTS.md` |
| 8 | **IA, règles et écriture humaine** | Page de vulgarisation, réutilisable sur le site : ce que fait l'IA, ce qui est déterministe, ce que l'équipe écrit, les garde-fous éditoriaux. | Tableau complet des appels IA (modèle, rôle, coût et latence), avec renvoi vers chaque sous-page | synthèse des pages 1 à 7 |

Les schémas existants sont à reprendre, pas à recopier : `ExperienceArchitectureTab.tsx`, `PipelineSchema.tsx`, les Mermaid du PRD 4 et de `DESIGN-001`.

## Découpage en lots (un lot par conversation, puis arrêt et prompt de reprise)
- **Lot 0** (après approbation de ce plan) : livrer le plan dans le dépôt. Contenu :
  - `docs/plan_schemas_architecture_notion.md` ;
  - une ligne dans `etat_courant.md` et dans le CHANGELOG ;
  - `docs/prompt_reprise_schemas_lot_1.md`.

  Livraison par PR et garde `ship-pr.mjs`. Aucune écriture Notion.
- **Lot 1 : gabarit et vue d'ensemble.**
  - Essai technique d'un bloc HTML dans Notion : JavaScript, survol et clic, largeur, mode sombre. Selon le résultat, choisir entre interactif et statique avec états CSS.
  - `docs/schemas/_gabarit.html` et `README.md`.
  - Hub : schéma 0 en deux niveaux, sommaire, les 8 sous-pages créées vides avec leur titre.
- **Lot 2** : sous-page 1, production des cinématiques.
- **Lot 3** : sous-page 2, un tour de conversation.
- **Lot 4** : sous-page 3, les deux algorithmes (exemples tirés d'un appel réel noté).
- **Lot 5** : sous-page 4, latence. Requête PostHog en lecture seule sur les 7 derniers jours, chiffres datés.
- **Lot 6** : sous-pages 5 et 6 (Notion ↔ app, données et usages).
- **Lot 7** : sous-pages 7 et 8, règle d'entretien dans AGENTS.md, relecture d'ensemble.

Chaque lot à partir du lot 1 est livré ainsi :
- HTML et Mermaid dans `docs/schemas/`, par PR et garde ;
- page Notion à jour ;
- tâche Notion Ava à jour si elle existe ;
- prompt de reprise du lot suivant.

## Vérification (à chaque lot)
- Relire la page avec `notion-fetch` : embed présent, Mermaid bien formé, sous-pages conservées. Ne jamais lancer `update-page` sans y remettre les balises `<page>`.
- Ouvrir la page Notion dans le Browser pane et faire une capture : le HTML s'affiche, l'interaction répond, le Mermaid est rendu.
- Contre-vérifier chaque fait technique dans le code au SHA de main indiqué en pied de schéma. Une étape mal décrite dans le schéma est un défaut bloquant.
- Faire relire le niveau « En clair » par Ulrich (puis Benoît et Romed) : une personne extérieure le comprend-elle sans explication ?
- Dépôt : `npm run lint` ne concerne pas les docs, mais il faut CI verte et garde avant la fusion.

## Fait

- Lot 0 (13 décembre 2026) : ce plan, décidé avec Ulrich. Rien écrit dans Notion. Reprise : [lot 1](prompt_reprise_schemas_lot_1.md).
- Lot 1 (13 décembre 2026) : essai du bloc HTML (conclusion ci-dessus), gabarit et générateur dans `docs/schemas/`, schéma 0 en deux niveaux, page hub remplie (intention, légende, onglets, source Mermaid, sommaire), 8 sous-pages créées vides. Relecture « En clair » par Ulrich en attente. Reprise : [lot 2](prompt_reprise_schemas_lot_2.md).
- Lot 2 (13 décembre 2026) : sous-page 1 remplie. Écart : le niveau « Technique » tient en deux vues (chaîne ; états)
  au lieu d'une, pour rester lisible dans 500 px. Aucune remarque d'Ulrich reçue sur le schéma 0. Reprise :
  [lot 3](prompt_reprise_schemas_lot_3.md).
- Lot 3 (13 décembre 2026) : sous-page 2 remplie (« En clair » en 6 étapes ; « Technique » en deux diagrammes de
  séquence). Vérifié sur main `13fda01b`. Relecture « En clair » par Ulrich en attente. Reprise :
  [lot 4](prompt_reprise_schemas_lot_4.md).
- Lot 4 (13 décembre 2026) : sous-page 3 remplie. « En clair » : les six questions de la cinématique et celles de
  l'extrait ; « Technique » : deux arbres de 10 étapes et les réglages lus le 13/12. Exemples : appel noté du 12/12
  (cinématiques) et appel du 11/12 (extrait, sans note). Vérifié sur main `054445fd`. Relecture « En clair » par
  Ulrich en attente. Reprise : [lot 5](prompt_reprise_schemas_lot_5.md).
- Lot 5 (13 décembre 2026) : sous-page 4 remplie. « En clair » : une barre en 7 étapes, environ 4 s ; « Technique » :
  jalons médians et p90, sous-étapes et pistes de l'audit (seul A1 livré). Échantillon petit (80 tours Tavus, 5 appels
  de test, aucun de production). Écart : une session de test synthétique (103 tours classés « production ») écartée
  des chiffres. Vérifié sur main `0ee790fe`. Relecture « En clair » par Ulrich en attente. Reprise :
  [lot 6](prompt_reprise_schemas_lot_6.md).
- Lot 6 (13 décembre 2026) : sous-pages 5 et 6 remplies, huit schémas. Page 5 : Notion vers l'app, app vers Notion,
  réglages par environnement. Page 6 : ce qu'une partie laisse, ce que la suppression efface ou laisse, statistiques,
  plan de l'admin. Écart : « Technique » en trois vues par page au lieu d'une, pour rester lisible dans 500 px.
  Vérifié sur main `534d0921`. Relecture « En clair » par Ulrich en attente. Constats relevés sans rien changer :
  l'écran admin et l'appel d'un bac à sable ne complètent pas un champ manquant de la même façon ; supprimer une partie
  laisse des mesures, des résumés et la copie Notion du questionnaire. Reprise :
  [lot 7](prompt_reprise_schemas_lot_7.md).
- Lot 7, dernier (13 décembre 2026) : sous-pages 7 et 8 remplies (six schémas), règle d'entretien dans `AGENTS.md`,
  relecture du hub et des sous-pages. Schéma 0 redessiné (aucun texte sous 11 px) et passé à 30 fonctions ; page 1
  remise à jour après les lots cinématiques 5 à 7 (dépôt `deposit-cinematic`, « Envoyer à la production », « En test »
  abandonné). Vérifié sur main `ef3c9eb5` ; les pages 2 à 6 gardent leur SHA, le code qu'elles décrivent n'ayant pas
  changé. Plan terminé. Reste : relecture des onglets « En clair » par Ulrich (hub, sous-pages 1 à 8) ; correctifs
  facultatifs : [reprise après relecture](prompt_reprise_schemas_lot_8.md).

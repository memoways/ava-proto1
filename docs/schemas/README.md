# Schémas techniques et architecture

Sources des schémas de la page Notion Gamilab
[« Schémas techniques et architecture »](https://app.notion.com/p/43562322e595804e95c8e61f8cbcd33d).
Notion reçoit une copie de chaque fichier HTML ; **ce dossier fait référence** pour les refaire.
Plan : [plan_schemas_architecture_notion.md](../plan_schemas_architecture_notion.md).

## Règles

- **Code couleur** : IA (LLM, embedding) violet · règle, code bleu · humain orange · service externe gris · données vert.
- **Deux niveaux** par dimension : « En clair » (Benoît, Romed, site) et « Technique » (Ulrich, agents).
- **Pied** : « Vérifié le JJ/MM sur main `SHA` ». Changer le SHA seulement après avoir recontrôlé les faits dans le code.
- **Lisible** : à 510 px de large, aucun texte sous 11 px (viewBox de 480 de large).
- **Entretien** : règle dans [`AGENTS.md`](../../AGENTS.md) (« Entretien des schémas d'architecture »).
- **Autonome** : chaque HTML tient en un fichier, sans ressource externe. Le bloc commun (style, script) vient de
  [`_gabarit.html`](_gabarit.html), entre les marqueurs `gabarit:début` et `gabarit:fin`.
- **Mermaid** : un `.mmd` par schéma, même contenu, recopié dans le toggle « Source pour les agents » de Notion.
- **Régénérer** : `node docs/schemas/outils/schema_00.mjs` (contenu dans `outils/schema_NN.mjs`, rendu commun dans
  `outils/rendu.mjs`). Puis verser le HTML dans Notion (`notion-create-attachment`) et le placer dans l'heure.

## Ce que permet un bloc HTML Notion (essai du 13 décembre 2026)

- JavaScript s'exécute (iframe `allow-scripts allow-same-origin allow-popups`) ; survol, clic, `details` marchent.
- Largeur : celle de la colonne de la page (≈ 510 à 670 px, plus en pleine largeur). **Hauteur fixe de 500 px** :
  le schéma doit tenir dedans (SVG à l'échelle, fiche en surimpression).
- Mode sombre : `prefers-color-scheme` suit le thème Notion ; le gabarit a ses deux palettes.
- Choix retenu : **schéma interactif en JavaScript**, avec info-bulles `<title>` qui restent sans JavaScript.

## Inventaire

| # | Schéma | Fichiers | Sous-page Notion | Code qui le fonde |
|---|---|---|---|---|
| — | Gabarit | `_gabarit.html` | — | — |
| 0 | Vue d'ensemble, En clair | `00_vue_ensemble_en_clair.html`, `.mmd` | [hub](https://app.notion.com/p/43562322e595804e95c8e61f8cbcd33d), onglet « En clair » | idem Technique |
| 0 | Vue d'ensemble, Technique | `00_vue_ensemble_technique.html`, `.mmd` | [hub](https://app.notion.com/p/43562322e595804e95c8e61f8cbcd33d), onglet « Technique » | `src/pages/IndexPRD4.tsx`, `src/services/prd4Orchestrator.ts`, `src/services/stt/`, `src/services/tts/`, `src/services/streamingAvatar/registry.ts`, `src/services/settingsService.ts`, `src/services/posthogService.ts`, `supabase/functions/` (30), `src/integrations/supabase/types.ts`, `.github/workflows/` |
| 1 | Production des cinématiques, En clair | `01_production_cinematiques_en_clair.html`, `.mmd` | [1.](https://app.notion.com/p/43562322e59581f3b6b5ef00ec0321f9), onglet « En clair » | idem Technique |
| 1 | Production des cinématiques, Technique : chaîne et états | `01_production_cinematiques_technique.html`, `_technique_etats.html`, `.mmd` | [1.](https://app.notion.com/p/43562322e59581f3b6b5ef00ec0321f9), onglet « Technique » | `supabase/functions/import-gumlet-videos/`, `deposit-cinematic/`, `cinematic-plans/`, `_shared/gumletImport.ts`, `sync-notion/`, `videoTriggerService.ts`, `cinematicLiveRating.ts`, `cinematicFeedbackActions.ts`, `CinematicFeedbackPanel.tsx`, `docs/plan_batterie_cinematiques.md` (§ 6 bis) |
| 2 | Un tour de conversation, En clair | `02_tour_de_conversation_en_clair.html`, `.mmd` | [2.](https://app.notion.com/p/43562322e595818ea91ef21187610e86), onglet « En clair » | idem Technique |
| 2 | Un tour de conversation, Technique : micro à la voix, puis après | `02_tour_de_conversation_technique.html`, `_technique_apres.html`, `.mmd` | [2.](https://app.notion.com/p/43562322e595818ea91ef21187610e86), onglet « Technique » | `IndexPRD4.tsx`, `handsFreeVoice.ts`, `services/stt/`, `souvenirPrefetch.ts`, `ragQueryFusion.ts`, `prd4Orchestrator.ts`, `maxAgent.ts`, `streamedVoiceTurn.ts`, `streamedOutputSink.ts`, `services/tts/`, `streamingAvatar/providers/tavus.ts`, `gameMasterPRD4.ts`, `voiceTurnTelemetryV2.ts`, `functions/query-rag/`, `proxy-llm/`, `summarize-session/` |
| 3 | Algorithmes vidéo, En clair : cinématique puis extrait | `03_algorithmes_video_en_clair.html`, `_en_clair_extraits.html`, `.mmd` | [3.](https://app.notion.com/p/43562322e59581caa24dea94463fa626), onglet « En clair » | idem Technique |
| 3 | Algorithmes vidéo, Technique : deux arbres de décision | `03_algorithmes_video_technique.html`, `_technique_extraits.html`, `.mmd` | [3.](https://app.notion.com/p/43562322e59581caa24dea94463fa626), onglet « Technique » | `IndexPRD4.tsx`, `cinematicSelectionRules.ts`, `cinematicMemoryLink.ts`, `cinematicRecountSpacing.ts`, `cinematicPrewarm.ts`, `overlayVideoSelector.ts`, `extractSelection.ts`, `videoEligibility.ts`, `experienceDirector.ts`, `videoTurnPriority.ts`, `cinematicTransition.ts`, `videoTriggerService.ts`, `settingsService.ts` |
| 4 | Latence, En clair | `04_latence_en_clair.html`, `.mmd` | [4.](https://app.notion.com/p/43562322e595812e8f55c7cb6397d0ca), onglet « En clair » | idem Technique |
| 4 | Latence, Technique : jalons et pistes | `04_latence_technique.html`, `_technique_pistes.html`, `.mmd` | [4.](https://app.notion.com/p/43562322e595812e8f55c7cb6397d0ca), onglet « Technique » | `voiceTurnTelemetryV2.ts`, `voiceTelemetry.ts`, `souvenirPrefetch.ts`, `prd4Orchestrator.ts`, `IndexPRD4.tsx`, `responseIntentStream.ts`, `streamedOutputSink.ts`, `handsFreeVoice.ts`, `functions/_shared/gameRequestGuard.ts`, `query-rag/`, PostHog (projet « AVA prototype 1 », 137897) |
| 5 | Notion ↔ app, En clair | `05_notion_app_en_clair.html`, `.mmd` | [5.](https://app.notion.com/p/43562322e595810bb967d25308b26465), onglet « En clair » | idem Technique |
| 5 | Notion ↔ app, Technique : vers les tables, vers Notion, réglages | `05_notion_app_technique.html`, `_technique_retour.html`, `_technique_reglages.html`, `.mmd` | [5.](https://app.notion.com/p/43562322e595810bb967d25308b26465), onglet « Technique » | `supabase/functions/sync-notion/`, `sync-eval-items/`, `sync-questionnaire/`, `cinematic-plans/`, `deposit-cinematic/`, `update-notion-video/`, `import-gumlet-videos/`, `ragService.ts`, `environmentContext.ts`, `experienceSettings.ts` |
| 6 | Données, sessions et usages, En clair | `06_donnees_en_clair.html`, `.mmd` | [6.](https://app.notion.com/p/43562322e5958124a16ae1fa84a47480), onglet « En clair » | idem Technique |
| 6 | Données, sessions et usages, Technique : tables, statistiques, admin | `06_donnees_technique.html`, `_technique_usages.html`, `_technique_admin.html`, `.mmd` | [6.](https://app.notion.com/p/43562322e5958124a16ae1fa84a47480), onglet « Technique » | `posthogService.ts`, `grainAnalytics.ts`, `privacyConsent.ts`, `adminNavigation.ts`, `voiceTelemetry.ts`, `latencyTelemetry.ts`, `llmUsageTracker.ts`, `sessionMemoryService.ts`, `experienceDirector.ts`, `conversationTraceService.ts`, clés étrangères `session_id` de la base |
| 7 | Qualité et livraison, En clair | `07_qualite_en_clair.html`, `.mmd` | [7.](https://app.notion.com/p/43562322e595817db68ff8e02e972385), onglet « En clair » | idem Technique |
| 7 | Qualité et livraison, Technique : contrôles, puis après la fusion | `07_qualite_technique.html`, `_technique_apres.html`, `.mmd` | [7.](https://app.notion.com/p/43562322e595817db68ff8e02e972385), onglet « Technique » | `package.json`, `.github/workflows/`, `.github/scripts/ship-pr.mjs`, `AGENTS.md`, `playwright.config.ts`, `docs/adr_ci_complete_sur_pr.md` |
| 8 | IA, règles et écriture humaine, En clair | `08_ia_humain_en_clair.html`, `.mmd` | [8.](https://app.notion.com/p/43562322e59581789c94c48363855f50), onglet « En clair » | synthèse des pages 1 à 7 |
| 8 | IA, règles et écriture humaine, Technique : en jeu, puis pour l'équipe | `08_ia_humain_technique.html`, `_technique_equipe.html`, `.mmd` | [8.](https://app.notion.com/p/43562322e59581789c94c48363855f50), onglet « Technique » (avec la table des appels) | `supabase/functions/`, `src/services/`, table `llm_usage` |

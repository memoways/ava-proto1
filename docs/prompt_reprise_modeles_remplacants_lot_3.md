# Prompt de reprise — Lot 3 : mesurer les modèles remplaçants (reprend les points 1 à 3 de `prompt_reprise_modeles_lot_2.md`, hors migration déjà faite)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis ce fichier.

## État vérifié (2 décembre 2026, à revérifier sur main)

- La PR #368 est **fusionnée** (main `183d9469`) : `llmModels.ts` et `npm run check:openrouter-models` existent (à revérifier). Aucun choix de modèle n'a encore été mesuré sur banc.
- Le lot 2 a livré seulement la migration `20261202120000_voice_error_events_storage.sql` + test PGlite. Vérifier qu'Ulrich l'a fait appliquer par Lovable (`select to_regclass('public.voice_error_events')` sur sandbox).

## Objectif

1. Vérifier le redéploiement Lovable de `rewrite-query`, `summarize-session`, `rag-question-corpus`, `sync-notion`, `describe-video`, `transcribe-video` (journal `[llm-failure]`, ou `llm_usage` sans nouvelle 404 sur `prd4_gm_post_turn`).
2. Annoncer le coût, puis avec l'accord d'Ulrich mesurer sur sandbox : Game Master avec `openai/gpt-5.6-luna` (JSON complet, délai : 128 délais de 12 s avec l'ancien modèle) ; description et transcription vidéo avec `gemini-2.5-flash-lite` (qualité, texte vide dû à la réflexion) ; synthèse du corpus RAG. Comparer à `gemini-3.5-flash-lite` (réflexion par défaut, `proxy-llm` ne la coupe pas).
3. Remesurer le seuil de confiance de la note proposée (`npm run eval:questionnaire-score`, plafond 0,20 $) et vérifier que les échecs arrivent dans `voice_error_events` / Admin › Alertes.

## Limites d'autorisation

Sandbox seulement ; production non publiée ; Edge Functions déployées par Lovable (annoncer lesquelles) ; Base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; tout appel payant ou migration après accord explicite d'Ulrich.

## Validations et livraison

Tests ajoutés, `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI avec `regression-gates`. Branche de lot depuis main à jour, commit, push, PR, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` (branche locale du même nom que la tête de PR), vérification de l'arbre, nettoyage, mise à jour de docs/etat_courant.md et du CHANGELOG.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

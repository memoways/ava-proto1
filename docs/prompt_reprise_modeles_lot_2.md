# Prompt de reprise — Lot 2 : mesurer les modèles remplaçants et réparer `voice_error_events`

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main, le début du CHANGELOG, puis ce fichier.

## État vérifié (2 décembre 2026, à revérifier sur main)

`google/gemini-2.5-flash` (retiré d'OpenRouter) est remplacé : texte → `openai/gpt-5.6-luna`, description et transcription vidéo → `google/gemini-2.5-flash-lite` (`supabase/functions/_shared/llmModels.ts`). **Aucun de ces choix n'a été mesuré sur banc** (pas d'appel payant sans accord d'Ulrich). `npm run check:openrouter-models` (gratuit) confirme catalogue et modalités. La table `voice_error_events` n'existe pas dans la base sandbox : les alertes `questionnaire_score_*`, `summarize_session_failed`, `rewrite_query_failed` ne s'y enregistrent pas (la carte « Modèle LLM indisponible » lit `llm_usage`, elle fonctionne).

## Objectif

1. Vérifier d'abord que Lovable a redéployé `rewrite-query`, `summarize-session`, `rag-question-corpus`, `sync-notion`, `describe-video`, `transcribe-video` (journal `[llm-failure]`, ou `llm_usage` sans nouvelle 404 sur `prd4_gm_post_turn`).
2. Annoncer le coût puis, avec l'accord d'Ulrich, mesurer sur sandbox : le Game Master avec luna (JSON complet, délai : 128 délais de 12 s avec l'ancien modèle) ; description et transcription vidéo avec Flash-Lite sur quelques extraits connus (qualité, texte vide dû à la réflexion) ; la synthèse du corpus RAG. Comparer à `gemini-3.5-flash-lite` (les Gemini 3.x réfléchissent par défaut, `proxy-llm` ne coupe pas la réflexion).
3. Réparer `voice_error_events` : migration à faire appliquer par Lovable (coller le SQL dans son chat, il écrit `drizzle/migrations`), ou lire les alertes ailleurs. Remesurer ensuite le seuil de confiance de la note proposée (`npm run eval:questionnaire-score`, plafond 0,20 $).

## Limites d'autorisation

Sandbox seulement ; production non publiée ; Edge Functions déployées par Lovable (annoncer lesquelles) ; Base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; tout appel payant ou migration après accord explicite d'Ulrich.

## Validations et livraison

Tests ajoutés, `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI avec `regression-gates`. Branche de lot depuis main à jour, commit, push, PR, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` (branche locale du même nom que la tête de PR), vérification de l'arbre, nettoyage, mise à jour de `docs/etat_courant.md` et du CHANGELOG.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

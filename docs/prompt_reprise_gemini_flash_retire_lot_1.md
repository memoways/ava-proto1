# Prompt de reprise — Remplacer `google/gemini-2.5-flash` (retiré d'OpenRouter) là où il sert encore

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main, le début du CHANGELOG, puis ce fichier.

## État vérifié (2 décembre 2026, à revérifier sur main)

`google/gemini-2.5-flash` n'est plus au catalogue OpenRouter (`curl -s https://openrouter.ai/api/v1/models`, 404 à l'appel). La note proposée du questionnaire est déjà réparée (PR « note proposée durable » : Luna + secours flash-lite, échecs visibles dans Admin › Alertes). Le modèle retiré sert encore, **sans secours ni alerte**, à :

- Game Master : `LLM_MODEL_GM` et la table de migration de modèles de `src/services/settingsService.ts` (lignes ~108, 259, 272–286) ;
- Edge Functions : `rewrite-query` (`MODEL`), `summarize-session` (`MODEL`), `rag-question-corpus` (`SYNTHESIS_MODEL`), `_shared/situationSummaryPrompt.ts` (`SITUATION_SUMMARY_MODEL`), `_shared/videoTranscription.ts` (`TRANSCRIBE_VIDEO_MODEL`), `_shared/videoDescription.ts` (`DESCRIBE_VIDEO_MODEL`) ;
- Libellés et bancs : `PipelineSchema.tsx`, `llmLatencyBench.ts`, `questionnaireScoreBench.ts`.

## Objectif

1. Mesurer d'abord l'étendue réelle : lire `llm_usage` / télémétrie sandbox pour voir quels appels échouent aujourd'hui et ce que chaque fonction fait en cas d'échec (repli silencieux ? Game Master de secours ?). Corriger le constat avant de choisir.
2. Choisir, par usage, un modèle présent au catalogue (vérifier la liste réelle ; candidats vus le 2 décembre : `google/gemini-3.5-flash-lite`, `google/gemini-3.6-flash`, `google/gemini-3.7-flash`, `openai/gpt-5.6-luna`) ; la vision (description et transcription vidéo) demande un modèle qui accepte la vidéo/l'image : le vérifier dans `architecture.input_modalities`. Annoncer le coût de tout banc avant de l'exécuter (accord d'Ulrich requis, plafond annoncé).
3. Remplacer les constantes et leurs tests ; faire échouer un test si un modèle par défaut sort du catalogue (liste de référence versionnée, mise à jour à la main, ou contrôle en script `npm run`).
4. Rendre l'échec visible partout où ce n'est pas le cas (même mécanisme que `questionnaire_score_*` : `recordVoiceError`, carte dans Admin › Alertes ; côté Edge Function, journal exploitable).

## Limites d'autorisation

Sandbox uniquement ; production non publiée ; Edge Functions déployées par Lovable (annoncer lesquelles) ; Base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; aucun appel payant sans accord d'Ulrich ; aucune migration attendue.

## Validations

Tests ajoutés pour tout changement ; `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery` ; CI de PR avec `regression-gates`.

## Livraison

Branche de lot depuis main à jour, commit, push, PR, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` (branche locale du même nom que la tête de PR). Vérifier arbre et parent, supprimer notre branche, synchroniser en local et sur Lovable, mettre à jour `docs/etat_courant.md` et le CHANGELOG.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié (ex. remesurer le seuil de la note proposée sur le banc, avec accord pour le coût), écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

# Prompt de reprise — Lot 4 : banc vidéo et corpus RAG des modèles remplaçants

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis ce fichier.

## État vérifié (2 décembre 2026, à revérifier)

- Lot 3 livré (docs seulement) : `voice_error_events` existe en sandbox ; Game Master `openai/gpt-5.6-luna` médiane 4,6 s / p95 5,6 s ; note proposée `gpt-5.6-luna` 28/28, 0 échec ; `check:openrouter-models` vert.
- Non mesuré : description et transcription vidéo (`google/gemini-2.5-flash-lite` contre `google/gemini-3.5-flash-lite`), synthèse du corpus RAG. `proxy-llm` n'accepte que du texte ; `describe-video` appelle OpenRouter directement et écrit « Description IA » dans Notion (ne pas l'appeler pour mesurer).
- Capture applicative de `voice_error_events` jamais observée (la RLS exige un `session_id` de session récente du participant).

## Objectif

1. Concevoir un banc vidéo sans écriture Notion : soit extension de `proxy-llm` aux contenus multimodaux (annoncer l'Edge Function à redéployer par Lovable), soit script local avec clé OpenRouter via `_shared/scripts/agent-env`. Annoncer le coût, attendre l'accord d'Ulrich, puis comparer qualité, texte vide dû à la réflexion et latence sur 2 vidéos courtes.
2. Mesurer la synthèse du corpus RAG (`rag-question-corpus`) sans écrire dans Notion.
3. Confirmer qu'un échec naturel (ou une session de test récente) arrive dans `voice_error_events` / Admin › Alertes.

## Limites d'autorisation

Sandbox seulement ; production non publiée ; Edge Functions déployées par Lovable (annoncer lesquelles) ; Base Caractères Notion en lecture seule, aucune écriture « Description IA » ; Gami DigiDouble exclu ; tout appel payant après accord explicite d'Ulrich.

## Validations et livraison

Tests ajoutés, `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates`. Branche de lot depuis main à jour, commit, push, PR, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` (branche locale du même nom que la tête de PR), vérification de l'arbre, nettoyage, mise à jour de docs/etat_courant.md et du CHANGELOG.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

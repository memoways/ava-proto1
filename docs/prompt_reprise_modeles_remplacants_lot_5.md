# Prompt de reprise — Lot 5 : élargir la mesure vidéo, trancher les défauts

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, `git status`, les six derniers commits de main, le début du CHANGELOG, puis ce fichier.

## État vérifié (2 décembre 2026, à revérifier)

* Lot 4 livré : `npm run eval:media`, `eval:rag-corpus`, `eval:voice-errors` (lancer via `~/CodeProjects/_shared/scripts/agent-env ava-bench -- npm run …`).
* Vidéo, 2 clips de 10 s : `google/gemini-3.5-flash-lite` transcrit mieux et plus vite que `google/gemini-2.5-flash-lite` (défaut actuel de `DEFAULT_MEDIA_MODEL`) ; sa réflexion est obligatoire. Échantillon trop petit pour changer le défaut.
* Synthèse RAG : `gpt-5.6-luna` fiable (100 %, 0 relance), conservé.
* `voice_error_events` : 0 événement en 72 h ; capture applicative jamais observée.
* `rag-question-corpus` : prompts déplacés dans `core.ts`, redéploiement Lovable à confirmer.

## Objectif

1. Mesurer 6 à 8 clips (parlés, silencieux, bruités) avec `eval:media --videos …`, lire les textes, puis décider si `DEFAULT_MEDIA_MODEL` passe à `gemini-3.5-flash-lite` (mettre à jour `OPENROUTER_CATALOGUE_SNAPSHOT`, `modelRequestOptions`, tests, `check:openrouter-models`). Annoncer le coût avant tout appel payant.
2. Confirmer un événement réel dans `voice_error_events` / Admin › Alertes (`eval:voice-errors`), sinon proposer un essai de session de test récente.

## Limites d'autorisation

Sandbox seulement ; production non publiée ; Edge Functions déployées par Lovable (annoncer lesquelles) ; Base Caractères Notion en lecture seule, aucune écriture « Description IA » ; Gami DigiDouble exclu ; tout appel payant après accord explicite d'Ulrich.

## Validations et livraison

`npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates`. Branche de lot depuis main à jour, commit, push, PR, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` (branche locale du même nom que la tête de PR), vérification de l'arbre, nettoyage, mise à jour de docs/etat_courant.md et du CHANGELOG.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

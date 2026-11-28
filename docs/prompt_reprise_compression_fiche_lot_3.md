# Prompt de reprise — Compression de la fiche, lot 3 : choix du niveau et recette

À copier dans un nouveau chat Ava, quand Ulrich lance ce lot. Ce lot seulement.

## Objectif

Le lot 2 a mesuré la qualité des trois niveaux de fiche envoyée avec le juge. Ce lot accompagne la décision d'Ulrich : appels de recette niveau par niveau sur sandbox-ulrich, puis enregistrement du niveau choisi pour Max et Emma, **seulement s'il le demande**, et mesure de ces appels (latence, coût, ressenti).

Plan, décisions et chiffres : [plan_compression_fiche.md](plan_compression_fiche.md), sections « Juge de qualité » et « Synthèse pour le choix d'Ulrich ».

## État vérifié au 28 novembre (à revérifier sur origin/main)

- Lots 1 et 2 fusionnés sur `main` (PR et SHA dans le compte rendu du lot 2).
- Réglage : Admin › Réglages personnages › « Fiche envoyée », clé `ava_character_sheet_compression` par environnement ([characterSheetCompression.ts](../src/services/characterSheetCompression.ts)). **Aucun niveau enregistré** : tout joue « Actuel ».
- `proxy-llm` accepte 120 000 caractères ; alerte `proxy_limit_exceeded` au-delà.
- Banc (sans cache) : 0,0013 / 0,0027 / 0,0042 $ par réplique ; première phrase 735 / 782 / 1 097 ms (Actuel / Consignes entières / Fiche entière).
- Juge (lot 2, 4,18 $, runs `f77b400b…` et `07d44ab6…`, 21 questions × 2 passages) : « Consignes entières » + 0,26 sur 10 (dans le bruit, ± 0,64) ; « Fiche entière » + 0,73 (au-dessus du bruit, ± 0,52), surtout faits (`canon_timeline` + 0,71) et interdits (`must_not` + 0,42).
- Recommandation présentée : « Fiche entière » par défaut, à confirmer à l'oreille. Première recette d'Ulrich : « Consignes entières » subtilement mieux qu'« Actuel », pas de différence nette avec « Fiche entière ».
- Outils : `npm run eval:judge` (`--reference-json` / `--candidate-json` avec `sheetCompression`), `npm run eval:llm-latency -- --sheet-compression …`, `voice_turn_events` et `llm_usage` en lecture.

## Périmètre

1. Demander à Ulrich son choix de niveau (par personnage) ou l'appel de recette qu'il veut faire.
2. Enregistrer le niveau dans l'écran seulement sur sa demande explicite, environnement par environnement (sandbox-ulrich d'abord).
3. Mesurer ses appels de recette en lecture seule (premier son, coût par réplique, alertes) et consigner son ressenti.

## Hors de ce lot

- La Bible des réponses (lot suivant, sur le niveau retenu).
- Raccrocher (`[END_CALL]`), les variantes `legacy` / `compact_v1` / `rich_v2`, le doublon à tort de la mémoire en « Actuel ».
- Toute modification de fiche Notion ; un jeu de questions dédié aux tests du joueur.

## Limites

- Base Caractères Notion en lecture seule.
- Aucun appel au modèle ni au juge sans accord d'Ulrich sur le coût annoncé.
- Aucune migration ; aucun réglage enregistré sans demande d'Ulrich.
- Production non publiée. Gami DigiDouble exclu. Un seul agent actif sur Ava.

## Livraison et clôture obligatoire

- Selon `AGENTS.md` : pour du code, `npm run test:quality` et `npm run test:delivery` verts, PR, CI, fusion par la garde ; pour un lot de mesure seule, l'exception documentaire.
- Consigner les mesures et la décision dans le plan, `docs/etat_courant.md`, STORY et le CHANGELOG.
- À la clôture, écrire le prompt de reprise du lot suivant (`docs/prompt_reprise_<sujet>_lot_<id>.md`, a priori la Bible des réponses) avec cette même obligation, ou dire qu'il ne reste rien.

## Première action

Lire `AGENTS.md`, `docs/etat_courant.md`, `git status` et le plan, puis demander à Ulrich quel niveau il veut écouter ou enregistrer.
